//! Read a small Windows shell icon for a user-selected executable.
use std::path::Path;

#[cfg(windows)]
pub fn for_exe(path: &Path) -> Option<String> {
    let path = path.to_owned();
    // COM's apartment and all its handles belong to this short-lived thread.
    std::thread::spawn(move || {
        use windows::Win32::System::Com::{COINIT_APARTMENTTHREADED, CoInitializeEx, CoUninitialize};
        unsafe {
            if CoInitializeEx(None, COINIT_APARTMENTTHREADED).is_err() {
                return None;
            }
            let result = read_icon(&path);
            CoUninitialize();
            result
        }
    })
    .join()
    .ok()
    .flatten()
}

#[cfg(not(windows))]
pub fn for_exe(_path: &Path) -> Option<String> {
    None
}

#[cfg(windows)]
fn read_icon(path: &Path) -> Option<String> {
    use base64::{Engine, engine::general_purpose::STANDARD};
    use windows::Win32::Foundation::SIZE;
    use windows::Win32::Graphics::Gdi::{
        BITMAP, BITMAPINFO, BITMAPINFOHEADER, CreateCompatibleDC, DIB_RGB_COLORS, DeleteDC,
        DeleteObject, GetDIBits, GetObjectW, HGDIOBJ,
    };
    use windows::Win32::System::Com::IBindCtx;
    use windows::Win32::UI::Shell::{IShellItemImageFactory, SHCreateItemFromParsingName, SIIGBF_ICONONLY};
    use windows::core::HSTRING;

    let name = HSTRING::from(path.to_str()?);
    unsafe {
        let factory: IShellItemImageFactory =
            SHCreateItemFromParsingName(&name, None::<&IBindCtx>).ok()?;
        let bitmap = factory.GetImage(SIZE { cx: 48, cy: 48 }, SIIGBF_ICONONLY).ok()?;
        // Always release the shell's bitmap and the temporary device context.
        let result = (|| {
            let mut desc = BITMAP::default();
            if GetObjectW(
                HGDIOBJ(bitmap.0),
                std::mem::size_of::<BITMAP>() as i32,
                Some((&mut desc as *mut BITMAP).cast()),
            ) == 0
                || !(1..=128).contains(&desc.bmWidth)
                || !(1..=128).contains(&desc.bmHeight)
            {
                return None;
            }
            let width = desc.bmWidth as u32;
            let height = desc.bmHeight as u32;
            let mut info = BITMAPINFO {
                bmiHeader: BITMAPINFOHEADER {
                    biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                    biWidth: width as i32,
                    biHeight: -(height as i32),
                    biPlanes: 1,
                    biBitCount: 32,
                    ..Default::default()
                },
                ..Default::default()
            };
            let mut pixels = vec![0u8; (width * height * 4) as usize];
            let dc = CreateCompatibleDC(None);
            if dc.0.is_null() {
                return None;
            }
            let rows = GetDIBits(
                dc,
                bitmap,
                0,
                height,
                Some(pixels.as_mut_ptr().cast()),
                &mut info,
                DIB_RGB_COLORS,
            );
            let _ = DeleteDC(dc);
            if rows != height as i32 {
                return None;
            }
            let opaque = pixels.as_chunks::<4>().0.iter().all(|p| p[3] == 0);
            for p in pixels.as_chunks_mut::<4>().0 {
                p.swap(0, 2);
                if opaque {
                    p[3] = 255;
                }
            }
            let picture = crate::providers::clipboard::image::Picture {
                width,
                height,
                rgba: pixels,
            };
            let png = crate::providers::clipboard::image::encode_png(&picture).ok()?;
            Some(format!("data:image/png;base64,{}", STANDARD.encode(png)))
        })();
        let _ = DeleteObject(HGDIOBJ(bitmap.0));
        result
    }
}
