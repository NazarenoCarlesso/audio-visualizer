use std::{
    fs,
    path::{Path, PathBuf},
};

use serde_json::{json, Value};

const ALLOWED_BG_EXTENSIONS: &[(&str, &str)] = &[
    ("jpg", "image/jpeg"),
    ("jpeg", "image/jpeg"),
    ("png", "image/png"),
    ("webp", "image/webp"),
];

fn presets_root_dir() -> Result<PathBuf, String> {
    let exe_path = std::env::current_exe()
        .map_err(|error| format!("No se pudo obtener la ruta del ejecutable: {error}"))?;
    let exe_dir = exe_path
        .parent()
        .ok_or_else(|| "El ejecutable no tiene directorio padre".to_string())?;
    Ok(exe_dir.join("presets"))
}

pub fn sanitize_id(name: &str) -> String {
    let mut slug = String::new();
    let mut last_was_dash = false;

    for ch in name.trim().chars() {
        if ch.is_ascii_alphanumeric() {
            slug.push(ch.to_ascii_lowercase());
            last_was_dash = false;
        } else if (ch == '-' || ch == '_' || ch.is_whitespace())
            && !last_was_dash
            && !slug.is_empty()
        {
            slug.push('-');
            last_was_dash = true;
        }
    }

    let trimmed = slug.trim_matches('-').to_string();
    if trimmed.is_empty() {
        "custom".to_string()
    } else {
        trimmed
    }
}

fn is_safe_id(id: &str) -> bool {
    !id.is_empty()
        && !id.contains("..")
        && !id.contains('/')
        && !id.contains('\\')
        && id
            .chars()
            .all(|ch| ch.is_ascii_alphanumeric() || ch == '-' || ch == '_')
}

fn label_from_stem(stem: &str) -> String {
    stem.split(['-', '_'])
        .filter(|part| !part.is_empty())
        .map(|part| {
            let mut chars = part.chars();
            match chars.next() {
                Some(first) => format!("{}{}", first.to_uppercase(), chars.as_str()),
                None => String::new(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn mime_for_extension(ext: &str) -> Option<&'static str> {
    let lower = ext.to_ascii_lowercase();
    ALLOWED_BG_EXTENSIONS
        .iter()
        .find(|(candidate, _)| *candidate == lower)
        .map(|(_, mime)| *mime)
}

fn encode_base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);

    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = chunk.get(1).copied().unwrap_or(0) as u32;
        let b2 = chunk.get(2).copied().unwrap_or(0) as u32;
        let triple = (b0 << 16) | (b1 << 8) | b2;

        out.push(TABLE[((triple >> 18) & 0x3F) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3F) as usize] as char);
        if chunk.len() > 1 {
            out.push(TABLE[((triple >> 6) & 0x3F) as usize] as char);
        } else {
            out.push('=');
        }
        if chunk.len() > 2 {
            out.push(TABLE[(triple & 0x3F) as usize] as char);
        } else {
            out.push('=');
        }
    }

    out
}

fn read_json_presets(dir: &Path) -> Vec<Value> {
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };

    let mut items: Vec<(String, Value)> = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) != Some("json") {
            continue;
        }
        let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
            continue;
        };
        if !is_safe_id(stem) {
            continue;
        }
        let Ok(content) = fs::read_to_string(&path) else {
            continue;
        };
        let Ok(data) = serde_json::from_str::<Value>(&content) else {
            continue;
        };

        items.push((
            stem.to_string(),
            json!({
                "id": stem,
                "label": label_from_stem(stem),
                "data": data,
            }),
        ));
    }

    items.sort_by(|a, b| a.0.cmp(&b.0));
    items.into_iter().map(|(_, value)| value).collect()
}

fn read_background_presets(dir: &Path) -> Vec<Value> {
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };

    let mut items: Vec<(String, Value)> = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
            continue;
        };
        let Some(mime) = mime_for_extension(ext) else {
            continue;
        };
        let Some(stem) = path.file_stem().and_then(|s| s.to_str()) else {
            continue;
        };
        if !is_safe_id(stem) {
            continue;
        }
        let Ok(bytes) = fs::read(&path) else {
            continue;
        };
        let data_url = format!("data:{mime};base64,{}", encode_base64(&bytes));

        items.push((
            stem.to_string(),
            json!({
                "id": stem,
                "label": label_from_stem(stem),
                "file": data_url,
            }),
        ));
    }

    items.sort_by(|a, b| a.0.cmp(&b.0));
    items.into_iter().map(|(_, value)| value).collect()
}

pub fn list_user_presets_in(root: &Path) -> Value {
    json!({
        "sphere": read_json_presets(&root.join("sphere")),
        "equalizer": read_json_presets(&root.join("equalizer")),
        "background": read_background_presets(&root.join("backgrounds")),
    })
}

pub fn save_user_preset_in(
    root: &Path,
    kind: &str,
    name: &str,
    data: Value,
) -> Result<Value, String> {
    if kind != "sphere" && kind != "equalizer" {
        return Err(format!("Tipo de preset no válido: {kind}"));
    }
    let label = name.trim();
    if label.is_empty() {
        return Err("El nombre del preset no puede estar vacío".to_string());
    }
    let id = sanitize_id(label);
    let dir = root.join(kind);
    fs::create_dir_all(&dir)
        .map_err(|error| format!("No se pudo crear la carpeta de presets: {error}"))?;

    let serialized = serde_json::to_string_pretty(&data)
        .map_err(|error| format!("No se pudo serializar el preset: {error}"))?;
    fs::write(dir.join(format!("{id}.json")), serialized)
        .map_err(|error| format!("No se pudo guardar el preset: {error}"))?;

    Ok(json!({
        "id": id,
        "label": label,
        "data": data,
    }))
}

pub fn save_user_background_in(
    root: &Path,
    name: &str,
    extension: &str,
    bytes: &[u8],
) -> Result<Value, String> {
    let label = name.trim();
    if label.is_empty() {
        return Err("El nombre del fondo no puede estar vacío".to_string());
    }
    let ext = extension
        .trim()
        .trim_start_matches('.')
        .to_ascii_lowercase();
    let mime = mime_for_extension(&ext)
        .ok_or_else(|| format!("Formato de imagen no soportado: {extension}"))?;

    let id = sanitize_id(label);
    let dir = root.join("backgrounds");
    fs::create_dir_all(&dir)
        .map_err(|error| format!("No se pudo crear la carpeta de fondos: {error}"))?;

    // Eliminar cualquier extensión previa con el mismo id para evitar duplicados
    for (candidate, _) in ALLOWED_BG_EXTENSIONS {
        let old_path = dir.join(format!("{id}.{candidate}"));
        if old_path.exists() {
            let _ = fs::remove_file(old_path);
        }
    }

    fs::write(dir.join(format!("{id}.{ext}")), bytes)
        .map_err(|error| format!("No se pudo guardar la imagen de fondo: {error}"))?;

    let data_url = format!("data:{mime};base64,{}", encode_base64(bytes));
    Ok(json!({
        "id": id,
        "label": label,
        "file": data_url,
    }))
}

pub fn delete_user_preset_in(root: &Path, kind: &str, id: &str) -> Result<(), String> {
    if !is_safe_id(id) {
        return Err(format!("Identificador de preset no válido: {id}"));
    }

    match kind {
        "sphere" | "equalizer" => {
            let path = root.join(kind).join(format!("{id}.json"));
            if path.exists() {
                fs::remove_file(path)
                    .map_err(|error| format!("No se pudo eliminar el preset: {error}"))?;
            }
            Ok(())
        }
        "background" => {
            let dir = root.join("backgrounds");
            for (ext, _) in ALLOWED_BG_EXTENSIONS {
                let path = dir.join(format!("{id}.{ext}"));
                if path.exists() {
                    fs::remove_file(path)
                        .map_err(|error| format!("No se pudo eliminar el fondo: {error}"))?;
                }
            }
            Ok(())
        }
        _ => Err(format!("Tipo de preset no válido: {kind}")),
    }
}

#[tauri::command]
pub fn list_user_presets() -> Result<Value, String> {
    let root = presets_root_dir()?;
    Ok(list_user_presets_in(&root))
}

#[tauri::command]
pub fn save_user_preset(kind: String, name: String, data: Value) -> Result<Value, String> {
    let root = presets_root_dir()?;
    save_user_preset_in(&root, &kind, &name, data)
}

#[tauri::command]
pub fn save_user_background(
    name: String,
    extension: String,
    bytes: Vec<u8>,
) -> Result<Value, String> {
    let root = presets_root_dir()?;
    save_user_background_in(&root, &name, &extension, &bytes)
}

#[tauri::command]
pub fn delete_user_preset(kind: String, id: String) -> Result<(), String> {
    let root = presets_root_dir()?;
    delete_user_preset_in(&root, &kind, &id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn temp_dir(prefix: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("audio-visualizer-{prefix}-{nanos}"));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn sanitizes_names_into_safe_ids() {
        assert_eq!(sanitize_id("Mi Esfera Neon!"), "mi-esfera-neon");
        assert_eq!(sanitize_id("  ___  "), "custom");
        assert_eq!(sanitize_id("../hack"), "hack");
    }

    #[test]
    fn saves_lists_and_deletes_sphere_and_background_presets() {
        let root = temp_dir("presets");

        let saved_sphere =
            save_user_preset_in(&root, "sphere", "Mi Esfera", json!({ "sphereSize": 3.5 }))
                .unwrap();
        assert_eq!(saved_sphere["id"], "mi-esfera");

        let saved_bg = save_user_background_in(&root, "Noche", "png", &[137, 80, 78, 71]).unwrap();
        assert_eq!(saved_bg["id"], "noche");
        assert!(saved_bg["file"]
            .as_str()
            .unwrap()
            .starts_with("data:image/png;base64,"));

        let listed = list_user_presets_in(&root);
        assert_eq!(listed["sphere"].as_array().unwrap().len(), 1);
        assert_eq!(listed["background"].as_array().unwrap().len(), 1);

        delete_user_preset_in(&root, "sphere", "mi-esfera").unwrap();
        delete_user_preset_in(&root, "background", "noche").unwrap();

        let after_delete = list_user_presets_in(&root);
        assert_eq!(after_delete["sphere"].as_array().unwrap().len(), 0);
        assert_eq!(after_delete["background"].as_array().unwrap().len(), 0);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn rejects_path_traversal_on_delete() {
        let root = temp_dir("traversal");
        assert!(delete_user_preset_in(&root, "sphere", "../secret").is_err());
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn rejects_empty_names_invalid_kinds_and_unsupported_image_extensions() {
        let root = temp_dir("validation");
        assert!(save_user_preset_in(&root, "sphere", "   ", json!({})).is_err());
        assert!(save_user_preset_in(&root, "invalid", "Test", json!({})).is_err());
        assert!(save_user_background_in(&root, "Fondo", "gif", &[1, 2, 3]).is_err());
        assert!(save_user_background_in(&root, "   ", "png", &[1, 2, 3]).is_err());
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn replaces_background_with_new_extension_and_ignores_corrupt_json() {
        let root = temp_dir("edge");
        save_user_background_in(&root, "Noche", "png", &[1, 2, 3]).unwrap();
        save_user_background_in(&root, "Noche", "webp", &[4, 5, 6]).unwrap();

        assert!(!root.join("backgrounds/noche.png").exists());
        assert!(root.join("backgrounds/noche.webp").exists());

        fs::create_dir_all(root.join("sphere")).unwrap();
        fs::write(root.join("sphere/corrupto.json"), "{ invalid json").unwrap();

        let listed = list_user_presets_in(&root);
        assert_eq!(listed["background"].as_array().unwrap().len(), 1);
        assert_eq!(listed["sphere"].as_array().unwrap().len(), 0);

        let _ = fs::remove_dir_all(&root);
    }
}
