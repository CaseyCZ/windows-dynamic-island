//! What `launch:<target>` lets a plugin start: an exe under one of the path
//! variables (`$APPDATA/Spotify/Spotify.exe`) or the app registered for a URI
//! scheme (`spotify:`).
//!
//! There's no list of known apps: the permission names exactly what will
//! run, the user sees it before installing and takes that risk. The grant is
//! that text, so a plugin update that changes the target asks again.

use std::path::PathBuf;

use super::permissions::PATH_VARS;

// Only this Store app is supported by the new SDK target. Do not accept arbitrary shell paths.
const STICKY_NOTES_TARGET: &str = "app:Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe!App";

/// Whether `text` (after `launch:`) names something a plugin may start.
pub fn valid(text: &str) -> bool {
    text == STICKY_NOTES_TARGET || valid_scheme(text) || valid_exe(text)
}

/// `spotify:`: a bare scheme, nothing after the colon.
fn valid_scheme(text: &str) -> bool {
    let Some(scheme) = text.strip_suffix(':') else {
        return false;
    };
    scheme.len() <= 64
        && scheme.starts_with(|c: char| c.is_ascii_lowercase())
        && scheme.bytes().all(|b| {
            b.is_ascii_lowercase() || b.is_ascii_digit() || matches!(b, b'+' | b'-' | b'.')
        })
}

/// `$APPDATA/Spotify/Spotify.exe`: a path variable, plain folder names, an exe.
fn valid_exe(text: &str) -> bool {
    let Some(var) = PATH_VARS.iter().find(|v| text.starts_with(**v)) else {
        return false;
    };
    let Some(rest) = text[var.len()..].strip_prefix('/') else {
        return false;
    };
    let parts: Vec<&str> = rest.split('/').collect();
    parts.iter().all(|p| {
        !p.is_empty()
            && *p != "."
            && *p != ".."
            && !p.contains(['\\', '*', '?', ':', '"', '<', '>', '|'])
    }) && parts
        .last()
        .is_some_and(|name| name.len() > 4 && name.to_ascii_lowercase().ends_with(".exe"))
}

/// A granted `launch:` target, resolved on this machine.
#[derive(Debug, PartialEq, Eq)]
pub enum Target {
    Exe {
        path: PathBuf,
        /// Lowercase file name without `.exe`, to tell whether it runs.
        stem: String,
    },
    Scheme(String),
    StickyNotes,
}

impl Target {
    /// `var` maps a path variable (`$APPDATA`) to its folder.
    pub fn resolve(text: &str, var: impl Fn(&str) -> Option<PathBuf>) -> Result<Self, String> {
        if text == STICKY_NOTES_TARGET {
            return Ok(Self::StickyNotes);
        }
        if valid_scheme(text) {
            return Ok(Self::Scheme(text.to_string()));
        }
        if !valid_exe(text) {
            return Err(format!("'{text}' isn't an exe path or a URI scheme"));
        }
        let name = PATH_VARS
            .iter()
            .find(|v| text.starts_with(**v))
            .expect("valid_exe checked it");
        let base = var(name).ok_or_else(|| format!("{name} isn't set"))?;
        let rest = &text[name.len() + 1..];
        let path = rest.split('/').fold(base, |dir, part| dir.join(part));
        let file = rest.rsplit('/').next().unwrap_or_default();
        let stem = file[..file.len() - 4].to_lowercase();
        Ok(Self::Exe { path, stem })
    }

    /// Whether the granted target is present, without starting it.
    pub fn is_available(&self) -> Result<bool, String> {
        match self {
            Self::Exe { path, .. } => Ok(path.is_file()),
            Self::Scheme(uri) if uri == "steam:" => desktop_scheme_available("steam", "steam.exe"),
            Self::Scheme(uri) if uri == "com.epicgames.launcher:" => {
                desktop_scheme_available("com.epicgames.launcher", "EpicGamesLauncher.exe")
            }
            Self::Scheme(uri) => scheme_available(uri),
            Self::StickyNotes => sticky_notes_available(),
        }
    }

    /// Whether a process with the exe's name runs (wherever it was started
    /// from: the Microsoft Store copy of an app counts). Exes only.
    pub fn is_running(&self) -> Result<bool, String> {
        match self {
            Self::Exe { stem, .. } => Ok(crate::providers::process::find_exe(stem).is_some()),
            Self::Scheme(s) => Err(format!("can't tell whether '{s}' runs: name its exe")),
            Self::StickyNotes => Err("running-state checks are only supported for executables".into()),
        }
    }

    /// Starts it. An exe that already runs isn't started again. `quiet`
    /// asks for a minimized window without focus (apps may ignore it).
    /// Whether it was started.
    pub fn launch(&self, args: &[String], quiet: bool) -> Result<bool, String> {
        match self {
            Self::Exe { path, .. } => {
                if self.is_running()? {
                    return Ok(false);
                }
                if !path.is_file() {
                    return Err(format!("{} isn't installed", path.display()));
                }
                shell_open(&path.to_string_lossy(), &command_line(args), quiet)?;
            }
            Self::StickyNotes => {
                if !args.is_empty() {
                    return Err("Sticky Notes takes no arguments".into());
                }
                if !sticky_notes_available()? {
                    return Err("Microsoft Sticky Notes is not installed for this user".into());
                }
                shell_open(
                    "shell:AppsFolder\\Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe!App",
                    "",
                    quiet,
                )?;
            }
            Self::Scheme(uri) => {
                if !args.is_empty() {
                    return Err(format!("'{uri}' takes no arguments"));
                }
                shell_open(uri, "", quiet)?;
            }
        }
        Ok(true)
    }
}

/// Joins arguments the way the C runtime splits them back.
fn command_line(args: &[String]) -> String {
    let mut out = String::new();
    for arg in args {
        if !out.is_empty() {
            out.push(' ');
        }
        if !arg.is_empty() && !arg.contains([' ', '\t', '\n', '\x0b', '"']) {
            out.push_str(arg);
            continue;
        }
        out.push('"');
        let mut backslashes = 0;
        for c in arg.chars() {
            match c {
                '\\' => backslashes += 1,
                '"' => {
                    out.extend(std::iter::repeat_n('\\', backslashes * 2 + 1));
                    out.push('"');
                    backslashes = 0;
                }
                _ => {
                    out.extend(std::iter::repeat_n('\\', backslashes));
                    out.push(c);
                    backslashes = 0;
                }
            }
        }
        out.extend(std::iter::repeat_n('\\', backslashes * 2));
        out.push('"');
    }
    out
}

/// Query only the named package for the current Windows user.
#[cfg(windows)]
fn sticky_notes_available() -> Result<bool, String> {
    use windows::Management::Deployment::PackageManager;
    use windows::core::HSTRING;
    let manager = PackageManager::new().map_err(|e| e.to_string())?;
    let packages = manager
        .FindPackagesByUserSecurityIdPackageFamilyName(
            &HSTRING::new(),
            &HSTRING::from("Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe"),
        )
        .map_err(|e| e.to_string())?;
    packages
        .First()
        .and_then(|it| it.HasCurrent())
        .map_err(|e| e.to_string())
}

#[cfg(not(windows))]
fn sticky_notes_available() -> Result<bool, String> {
    Err("Sticky Notes is only supported on Windows".into())
}

/// A registered URI alone can outlive an uninstall. For these known desktop
/// clients verify the handler executable itself without launching anything.
#[cfg(windows)]
fn desktop_scheme_available(scheme: &str, expected: &str) -> Result<bool, String> {
    use windows::Win32::UI::Shell::{ASSOCF_IS_PROTOCOL, ASSOCSTR_EXECUTABLE, AssocQueryStringW};
    use windows::core::{HSTRING, PCWSTR, PWSTR};

    let mut buffer = vec![0u16; 32768];
    let mut length = buffer.len() as u32;
    let scheme = HSTRING::from(scheme);
    let status = unsafe {
        AssocQueryStringW(
            ASSOCF_IS_PROTOCOL,
            ASSOCSTR_EXECUTABLE,
            &scheme,
            PCWSTR::null(),
            Some(PWSTR(buffer.as_mut_ptr())),
            &mut length,
        )
    };
    if status.is_err() {
        return Ok(false);
    }
    let end = buffer.iter().position(|&c| c == 0).unwrap_or(buffer.len());
    let path = PathBuf::from(String::from_utf16_lossy(&buffer[..end]));
    Ok(matches_desktop_exe(&path, expected))
}

#[cfg(not(windows))]
fn desktop_scheme_available(_scheme: &str, _expected: &str) -> Result<bool, String> {
    Err("desktop application detection is only supported on Windows".into())
}

#[cfg(any(windows, test))]
fn matches_desktop_exe(path: &std::path::Path, expected: &str) -> bool {
    path.is_absolute()
        && path
            .file_name()
            .and_then(|name| name.to_str())
            .is_some_and(|name| name.eq_ignore_ascii_case(expected))
        && path.is_file()
}

/// Ask Windows about the registered URI handler, including Microsoft Store apps.
#[cfg(windows)]
fn scheme_available(scheme: &str) -> Result<bool, String> {
    use windows::Foundation::Uri;
    use windows::System::{LaunchQuerySupportStatus, LaunchQuerySupportType, Launcher};
    use windows::core::HSTRING;
    let uri = Uri::CreateUri(&HSTRING::from(scheme)).map_err(|e| e.to_string())?;
    let status = Launcher::QueryUriSupportAsync(&uri, LaunchQuerySupportType::Uri)
        .and_then(|op| op.join())
        .map_err(|e| e.to_string())?;
    Ok(status == LaunchQuerySupportStatus::Available)
}

#[cfg(not(windows))]
fn scheme_available(_scheme: &str) -> Result<bool, String> {
    Err("URI availability is only supported on Windows".into())
}

#[cfg(windows)]
fn shell_open(target: &str, args: &str, quiet: bool) -> Result<(), String> {
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::{SW_SHOWMINNOACTIVE, SW_SHOWNORMAL};
    use windows::core::{HSTRING, PCWSTR, w};
    let args = HSTRING::from(args);
    let result = unsafe {
        ShellExecuteW(
            None,
            w!("open"),
            &HSTRING::from(target),
            if args.is_empty() {
                PCWSTR::null()
            } else {
                PCWSTR(args.as_ptr())
            },
            PCWSTR::null(),
            if quiet {
                SW_SHOWMINNOACTIVE
            } else {
                SW_SHOWNORMAL
            },
        )
    };
    // Values above 32 mean success (documented HINSTANCE quirk).
    if result.0 as usize > 32 {
        Ok(())
    } else {
        Err(format!("couldn't start {target} ({})", result.0 as usize))
    }
}

#[cfg(not(windows))]
fn shell_open(target: &str, _args: &str, _quiet: bool) -> Result<(), String> {
    Err(format!("couldn't start {target}: not supported here"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_explicit_sticky_notes_package_is_supported() {
        assert!(valid(STICKY_NOTES_TARGET));
        assert_eq!(
            Target::resolve(STICKY_NOTES_TARGET, |_| None),
            Ok(Target::StickyNotes)
        );
        assert!(!valid("app:Microsoft.WindowsCalculator_8wekyb3d8bbwe!App"));
        assert!(!valid("shell:AppsFolder\\Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe!App"));
        assert!(!valid("app:Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe!App --extra"));
        assert!(Target::StickyNotes.launch(&["--extra".into()], false).is_err());
    }

    #[test]
    fn accepts_exe_paths_and_schemes() {
        for ok in [
            "spotify:",
            "ms-settings:",
            "x.y+z-1:",
            "$APPDATA/Spotify/Spotify.exe",
            "$PROGRAMFILES/Mozilla Firefox/firefox.EXE",
            "$LOCALAPPDATA/a.exe",
        ] {
            assert!(valid(ok), "{ok}");
        }
        for bad in [
            "",
            "spotify",
            ":",
            "Spotify:",
            "spotify:track:1",
            "1password:",
            "C:/Windows/System32/cmd.exe",
            "$APPDATA",
            "$APPDATA/",
            "$APPDATA/Spotify",
            "$APPDATA/Spotify/Spotify.bat",
            "$APPDATA/.exe",
            "$APPDATA/../x.exe",
            "$APPDATA/a//b.exe",
            "$APPDATA/a\\b.exe",
            "$APPDATA/*/b.exe",
            "$APPDATAX/b.exe",
            "$TEMP/b.exe",
        ] {
            assert!(!valid(bad), "{bad}");
        }
    }

    #[test]
    fn resolves_under_its_folder() {
        let var = |name: &str| (name == "$APPDATA").then(|| PathBuf::from("C:/Users/me/AppData"));
        assert_eq!(
            Target::resolve("$APPDATA/Spotify/Spotify.exe", var),
            Ok(Target::Exe {
                path: PathBuf::from("C:/Users/me/AppData")
                    .join("Spotify")
                    .join("Spotify.exe"),
                stem: "spotify".into(),
            })
        );
        assert_eq!(
            Target::resolve("spotify:", var),
            Ok(Target::Scheme("spotify:".into()))
        );
        assert!(Target::resolve("$HOME/a.exe", var).is_err());
        assert!(Target::resolve("cmd.exe", var).is_err());
    }

    #[test]
    fn missing_exe_is_not_available() {
        let target = Target::Exe {
            path: std::env::temp_dir().join("caseycz-island-nonexistent-app-test.exe"),
            stem: "caseycz-island-nonexistent-app-test".into(),
        };
        assert_eq!(target.is_available(), Ok(false));
    }

    #[test]
    fn desktop_detection_requires_the_expected_existing_executable() {
        let missing = std::env::temp_dir()
            .join("caseycz-island-missing-steam-test")
            .join("steam.exe");
        assert!(!matches_desktop_exe(&missing, "steam.exe"));
        let actual = std::env::current_exe().unwrap();
        assert!(!matches_desktop_exe(&actual, "steam.exe"));
        assert!(matches_desktop_exe(
            &actual,
            actual.file_name().unwrap().to_str().unwrap()
        ));
        assert!(!matches_desktop_exe(std::path::Path::new("steam.exe"), "steam.exe"));
    }

    #[test]
    fn schemes_take_no_arguments() {
        assert!(Target::Scheme("spotify:".into()).is_running().is_err());
        assert!(
            Target::Scheme("spotify:".into())
                .launch(&["--x".into()], false)
                .is_err()
        );
    }

    #[test]
    fn quotes_arguments() {
        let line =
            |args: &[&str]| command_line(&args.iter().map(|a| a.to_string()).collect::<Vec<_>>());
        assert_eq!(line(&[]), "");
        assert_eq!(line(&["--minimized"]), "--minimized");
        assert_eq!(line(&["a b", ""]), r#""a b" """#);
        assert_eq!(line(&[r#"say "hi""#]), r#""say \"hi\"""#);
        assert_eq!(line(&[r"C:\dir\ x\"]), r#""C:\dir\ x\\""#);
        assert_eq!(line(&[r"C:\dir\x"]), r"C:\dir\x");
    }
}
