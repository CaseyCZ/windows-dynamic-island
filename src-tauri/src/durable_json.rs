//! Durable local JSON files, with one validated previous generation.
use std::io::{self, Write};
use std::path::{Path, PathBuf};

use serde::{Serialize, de::DeserializeOwned};

pub fn backup_path(path: &Path) -> PathBuf {
    path.with_extension("json.bak")
}

fn read_one<T: DeserializeOwned>(path: &Path) -> io::Result<T> {
    let bytes = std::fs::read(path)?;
    serde_json::from_slice(&bytes).map_err(io::Error::other)
}

/// Authorization stores must fail closed instead of restoring old grants.
pub fn read_primary<T: DeserializeOwned>(path: &Path) -> io::Result<Option<T>> {
    match read_one(path) {
        Ok(value) => Ok(Some(value)),
        Err(e) if e.kind() == io::ErrorKind::NotFound && !backup_path(path).exists() => Ok(None),
        Err(e) => Err(e),
    }
}

/// Missing files are distinct from corrupt files. Never silently replace corrupt data.
pub fn read<T: DeserializeOwned>(path: &Path) -> io::Result<Option<T>> {
    match read_one(path) {
        Ok(value) => Ok(Some(value)),
        Err(primary) => match read_one(&backup_path(path)) {
            Ok(value) => {
                log::warn!("Recovered JSON from backup: {}", path.display());
                Ok(Some(value))
            }
            Err(backup) if primary.kind() == io::ErrorKind::NotFound
                && backup.kind() == io::ErrorKind::NotFound => Ok(None),
            Err(_) => Err(primary),
        },
    }
}

fn replace(path: &Path, bytes: &[u8]) -> io::Result<()> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let tmp = path.with_extension("tmp");
    {
        let mut file = std::fs::File::create(&tmp)?;
        file.write_all(bytes)?;
        file.sync_all()?;
    }
    std::fs::rename(&tmp, path)
}

pub fn write<T: Serialize + DeserializeOwned>(path: &Path, value: &T) -> io::Result<()> {
    let bytes = serde_json::to_vec_pretty(value).map_err(io::Error::other)?;
    // Refuse to overwrite the only corrupt copy; an intact backup is sufficient
    // for recovery, but must never itself be overwritten with corrupt bytes.
    let _ = read::<T>(path)?;
    if let Ok(previous) = std::fs::read(path)
        && serde_json::from_slice::<T>(&previous).is_ok()
    {
        replace(&backup_path(path), &previous)?;
    }
    replace(path, &bytes)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn restores_previous_generation_and_refuses_unrecoverable_corruption() {
        let dir = std::env::temp_dir().join(format!(
            "island-durable-{}-{}",
            std::process::id(),
            crate::providers::now_ms()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("data.json");
        assert!(read::<serde_json::Value>(&path).unwrap().is_none());
        write(&path, &json!({"n": 1})).unwrap();
        write(&path, &json!({"n": 2})).unwrap();
        assert_eq!(read::<serde_json::Value>(&path).unwrap(), Some(json!({"n": 2})));
        std::fs::write(&path, b"broken").unwrap();
        assert!(read_primary::<serde_json::Value>(&path).is_err());
        assert_eq!(read::<serde_json::Value>(&path).unwrap(), Some(json!({"n": 1})));
        write(&path, &json!({"n": 3})).unwrap();
        assert_eq!(read::<serde_json::Value>(&path).unwrap(), Some(json!({"n": 3})));
        std::fs::write(&path, b"broken").unwrap();
        std::fs::write(backup_path(&path), b"broken too").unwrap();
        assert!(write(&path, &json!({"n": 4})).is_err());
        assert_eq!(std::fs::read(&path).unwrap(), b"broken");
        std::fs::remove_dir_all(dir).unwrap();
    }
}
