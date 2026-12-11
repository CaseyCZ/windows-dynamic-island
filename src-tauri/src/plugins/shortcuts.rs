//! User-selected executable shortcuts. The plugin never supplies a path or arguments.
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use super::{Plugins, blocking, permissions::Permission};

const MAX_SHORTCUTS: usize = 32;
static PICKER: Mutex<()> = Mutex::new(());

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Shortcut {
    id: String,
    name: String,
    path: PathBuf,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    icon: Option<String>,
}

fn authorized(plugins: &Plugins, plugin: &str) -> Result<(), String> {
    if plugins.granted(plugin).contains(&Permission::UserShortcuts) {
        Ok(())
    } else {
        Err("user-selected executable permission wasn't granted".into())
    }
}

fn executable(path: &Path) -> Result<PathBuf, String> {
    if !path.is_absolute() || !path.extension().and_then(|s| s.to_str()).is_some_and(|s| s.eq_ignore_ascii_case("exe")) {
        return Err("select an executable (.exe)".into());
    }
    let path = path.canonicalize().map_err(|e| e.to_string())?;
    if !path.is_file() || !path.extension().and_then(|s| s.to_str()).is_some_and(|s| s.eq_ignore_ascii_case("exe")) {
        return Err("executable is missing or invalid".into());
    }
    Ok(path)
}

fn read(path: &Path) -> Result<Vec<Shortcut>, String> {
    match std::fs::read_to_string(path) {
        Ok(text) => serde_json::from_str(&text).map_err(|e| e.to_string()),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(Vec::new()),
        Err(e) => Err(e.to_string()),
    }
}

fn save(path: &Path, items: &[Shortcut]) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, serde_json::to_string_pretty(items).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())?;
    std::fs::rename(tmp, path).map_err(|e| e.to_string())
}

fn rename(item: &mut Shortcut, name: &str) -> Result<(), String> {
    let name = name.trim();
    if name.is_empty() || name.chars().count() > 80 || name.chars().any(char::is_control) {
        return Err("name must contain 1–80 characters".into());
    }
    item.name = name.to_owned();
    Ok(())
}

#[tauri::command]
pub async fn plugin_shortcuts(
    app: AppHandle,
    plugin: String,
    op: String,
    id: Option<String>,
    name: Option<String>,
    direction: Option<i32>,
) -> Result<Vec<Shortcut>, String> {
    blocking(move || {
        let plugins = app.state::<Plugins>();
        // Check before showing a native dialog, and again under the mutation lock.
        authorized(&plugins, &plugin)?;
        let before = plugins.get(&plugin).ok_or("unknown plugin")?.info.installed_at;
        let picked = if op == "pick" {
            let _picker = PICKER.try_lock().map_err(|_| "a file picker is already open")?;
            let title = format!("Allow {plugin} to launch a selected executable");
            crate::dialog::pick_file(&title, "*.exe")
                .map(|path| {
                    let resolved = executable(Path::new(&path))?;
                    let icon = super::shortcut_icon::for_exe(Path::new(&path));
                    Ok::<_, String>((resolved, icon))
                })
                .transpose()?
        } else {
            None
        };
        let _busy = plugins.busy.lock().unwrap();
        authorized(&plugins, &plugin)?;
        if plugins.get(&plugin).is_none_or(|p| p.info.installed_at != before) {
            return Err("plugin changed while selecting; try again".into());
        }
        let file = plugins.shortcuts_path(&plugin);
        let mut items = read(&file)?;
        if op == "list" || (op == "pick" && picked.is_none()) {
            return Ok(items);
        }
        if let Some((path, icon)) = picked {
            if items.iter().any(|item| item.path == path) {
                return Ok(items);
            }
            if items.len() >= MAX_SHORTCUTS {
                return Err("shortcut limit reached (32)".into());
            }
            let mut random = [0u8; 16];
            getrandom::fill(&mut random).map_err(|e| e.to_string())?;
            let id = random.iter().map(|b| format!("{b:02x}")).collect::<Vec<_>>().join("");
            let name = path.file_stem().unwrap_or_default().to_string_lossy().chars().take(80).collect();
            items.push(Shortcut { id, name, path, icon });
        } else {
            let index = items.iter().position(|item| Some(item.id.as_str()) == id.as_deref())
                .ok_or("unknown shortcut")?;
            match op.as_str() {
                "rename" => rename(&mut items[index], name.as_deref().unwrap_or_default())?,
                "remove" => { items.remove(index); }
                "move" => {
                    let step = direction.filter(|n| matches!(*n, -1 | 1)).ok_or("invalid direction")?;
                    let target = index as i32 + step;
                    if target >= 0 && (target as usize) < items.len() {
                        items.swap(index, target as usize);
                    }
                }
                "launch" => {
                    let path = executable(&items[index].path)?;
                    if path != items[index].path {
                        return Err("shortcut target changed; select it again".into());
                    }
                    // No shell, no arguments, no plugin-controlled working directory.
                    let mut command = std::process::Command::new(&path);
                    if let Some(parent) = path.parent() {
                        command.current_dir(parent);
                    }
                    command.spawn().map_err(|e| e.to_string())?;
                    return Ok(items);
                }
                _ => return Err("unknown shortcut operation".into()),
            }
        }
        save(&file, &items)?;
        Ok(items)
    }).await
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_relative_and_non_exe_paths() {
        assert!(executable(Path::new("steam.exe")).is_err());
        assert!(executable(Path::new("file.bat")).is_err());
    }

    #[test]
    fn validates_names() {
        let mut item = Shortcut { id: "1".into(), name: "Old".into(), path: PathBuf::new(), icon: None };
        assert!(rename(&mut item, " ").is_err());
        assert!(rename(&mut item, "bad\nname").is_err());
        assert!(rename(&mut item, "a".repeat(81).as_str()).is_err());
        rename(&mut item, " Game ").unwrap();
        assert_eq!(item.name, "Game");
    }
}
