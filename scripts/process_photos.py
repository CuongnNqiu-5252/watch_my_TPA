"""
Deterministic Python image curation, background removal, clean-plate inpainting,
and WebP optimization pipeline for Tạ Phương Anh — Graduation Monograph 2026.

STRICT RULE: 100% real photographs from the source folder. Zero generative AI.
"""

from __future__ import annotations

import argparse
import json
import os
import time
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageOps
from rembg import new_session, remove
from scipy.ndimage import distance_transform_edt

SOURCE_ROOT = Path(r"C:\Users\Admin\Downloads\20261024T135336Z-1-001")
PROJECT_ROOT = Path(__file__).resolve().parent.parent
CUTOUT_DIR = PROJECT_ROOT / "public" / "assets" / "cutouts"
PHOTO_DIR = PROJECT_ROOT / "public" / "assets" / "photos"
QA_SHEET_PATH = Path(
    r"C:\Users\Admin\.gemini\antigravity\brain\be67f286-f48c-4924-ba00-109bc9008565\scratch\cutout_qa.jpg"
)

# Cutout specs: (relative_source, output_cutout_name, optional_bg_plate_name, max_dim, preferred_model, bg_mode, bokeh_sigma)
CUTOUT_SPECS = [
    ("edited/DSC08137.png", "hero-regalia-cutout.png", None, 1800, "birefnet-general", "bokeh", 12.0),
    ("edited/DSC07912.png", "diploma-cutout.png", "diploma-bg-clean.webp", 1600, "birefnet-general", "bokeh", 13.0),
    ("edited/DSC08885.jpg", "flying-stole-cutout.png", "flying-stole-bg-clean.webp", 1800, "birefnet-general", "columns", 3.5),
    ("edited/DSC08899.jpg", "flying-stole-2-cutout.png", "flying-stole-2-bg-clean.webp", 1800, "birefnet-general", "columns", 3.5),
    ("edited/DSC07871.png", "satin-turn-cutout.png", "satin-turn-bg-clean.webp", 1600, "birefnet-general", "bokeh", 11.0),
    ("edited/DSC07887.png", "sunlit-cutout.png", None, 1600, "birefnet-general", "bokeh", 12.0),
]

# Full-frame editorial WebP photos: (relative_source, output_name, max_long_edge, is_raw_jpg)
PHOTO_SPECS = [
    ("edited/DSC08137.png", "01-hero-regalia.webp", 1600, False),
    ("edited/DSC07887.png", "02-sunlit-sky.webp", 1600, False),
    ("edited/DSC07868.png", "03-playful-portrait.webp", 1600, False),
    ("edited/DSC07871.png", "04-satin-architecture.webp", 1600, False),
    ("edited/DSC07892.png", "05-campus-facade.webp", 1600, False),
    ("edited/DSC07912.png", "06-red-diploma.webp", 1600, False),
    ("edited/DSC07920.png", "07-gown-closeup.webp", 1600, False),
    ("DSC08013.JPG", "08-ctu-admin-walk.webp", 1920, True),
    ("edited/DSC08076.png", "09-tree-avenue.webp", 1920, False),
    ("edited/DSC08160.png", "10-stone-colonnade.webp", 1920, False),
    ("edited/DSC08162.jpg", "11-stone-ledge.webp", 1600, False),
    ("edited/DSC08362.jpg", "12-soap-bubbles.webp", 1920, False),
    ("edited/DSC08885.jpg", "13-flying-stole-1.webp", 1920, False),
    ("edited/DSC08899.jpg", "14-flying-stole-2.webp", 1920, False),
    ("edited/DSC08910.jpg", "15-white-terrace.webp", 1600, False),
    ("edited/DSC09062.jpg", "16-rain-cap-finale.webp", 1600, False),
    ("DSC09097.JPG", "17-closing-smile.webp", 1920, True),
]


def load_oriented_rgb(path: Path, max_long_edge: int) -> Image.Image:
    with Image.open(path) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        w, h = im.size
        long_edge = max(w, h)
        if long_edge > max_long_edge:
            scale = max_long_edge / long_edge
            im = im.resize((round(w * scale), round(h * scale)), Image.Resampling.LANCZOS)
        return im


def gentle_warm_grade(im: Image.Image) -> Image.Image:
    """Deterministic filmic tone match for unedited raw JPGs to harmonize with edited/."""
    arr = np.asarray(im, dtype=np.float32) / 255.0
    # Slight warm highlight & neutral shadow curve (no artificial saturation boost)
    arr = np.clip((arr - 0.5) * 1.05 + 0.505, 0.0, 1.0)
    arr[:, :, 0] = np.clip(arr[:, :, 0] * 1.025, 0.0, 1.0)
    arr[:, :, 2] = np.clip(arr[:, :, 2] * 0.978, 0.0, 1.0)
    out = Image.fromarray((arr * 255.0).astype(np.uint8), mode="RGB")
    out = ImageEnhance.Color(out).enhance(0.96)
    return out


def decontaminate_edges(rgba_np: np.ndarray) -> np.ndarray:
    """Remove bright/dark background color bleed on semi-transparent boundary pixels."""
    rgb = rgba_np[:, :, :3].astype(np.float32)
    alpha = rgba_np[:, :, 3].astype(np.uint8)

    # Identify confident foreground interior pixels
    solid_mask = (alpha > 240).astype(np.uint8)
    edge_band = ((alpha > 8) & (alpha < 245)).astype(np.uint8)

    if not np.any(solid_mask) or not np.any(edge_band):
        return rgba_np

    # Smooth color bleed outward from solid foreground using OpenCV Telea inpainting on RGB
    inv_solid = (1 - solid_mask).astype(np.uint8)
    # Only expand a narrow rim for speed & sharpness
    near_fg = cv2.dilate(solid_mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    inpaint_mask = ((near_fg == 1) & (inv_solid == 1)).astype(np.uint8) * 255

    bgr_u8 = np.ascontiguousarray(rgba_np[:, :, [2, 1, 0]])
    bleed_bgr = cv2.inpaint(bgr_u8, inpaint_mask, inpaintRadius=5, flags=cv2.INPAINT_TELEA)
    bleed_rgb = bleed_bgr[:, :, [2, 1, 0]].astype(np.float32)

    # Blend edge pixels progressively toward pure foreground color to erase background halo
    a_norm = alpha.astype(np.float32) / 255.0
    strength = np.clip(1.0 - a_norm, 0.0, 1.0)[:, :, None] * 0.72
    out_rgb = np.where(edge_band[:, :, None] == 1, rgb * (1.0 - strength) + bleed_rgb * strength, rgb)

    # Clean near-zero alpha noise specks
    clean_alpha = np.where(alpha < 10, 0, alpha).astype(np.uint8)
    # Mild anti-aliased edge smoothing on alpha only
    smooth_a = cv2.GaussianBlur(clean_alpha, (3, 3), 0.5)
    final_alpha = np.where((clean_alpha > 0) & (clean_alpha < 252), smooth_a, clean_alpha).astype(np.uint8)

    result = np.empty_like(rgba_np)
    result[:, :, :3] = np.clip(out_rgb, 0, 255).astype(np.uint8)
    result[:, :, 3] = final_alpha
    return result


def _fill_edt_smooth(rgb_np: np.ndarray, hole_mask: np.ndarray, smooth_sigma: float = 30.0) -> np.ndarray:
    """Fill hole pixels from nearest valid bg pixel via EDT, then smooth heavily inside hole."""
    invalid = hole_mask > 0
    if not np.any(~invalid):
        return rgb_np.copy()
    _, indices = distance_transform_edt(invalid, return_distances=True, return_indices=True)
    nearest = rgb_np[tuple(indices)].astype(np.float32)
    cur = nearest.copy()
    for sig in (smooth_sigma * 1.4, smooth_sigma * 0.7):
        k = min(251, max(3, int(round(sig * 4)) | 1))
        bl = cv2.GaussianBlur(cur, (k, k), sig)
        cur = np.where(invalid[:, :, None], bl, rgb_np.astype(np.float32))
    soft = cv2.GaussianBlur(invalid.astype(np.float32), (45, 45), 14.0)[:, :, None]
    out = rgb_np.astype(np.float32) * (1.0 - soft) + cur * soft
    return np.clip(out, 0, 255).astype(np.uint8)


def _fill_columns(rgb_np: np.ndarray, hole_mask: np.ndarray) -> np.ndarray:
    """Clean vertical architectural colonnade reconstruction preserving per-column median ribs."""
    h, w, _ = rgb_np.shape
    base = _fill_edt_smooth(rgb_np, hole_mask, smooth_sigma=22.0).astype(np.float32)
    valid = hole_mask == 0
    col_est = base.copy()
    for x in range(w):
        ys = np.where(valid[:, x])[0]
        if len(ys) >= max(20, int(h * 0.14)):
            upper = ys[ys < h * 0.45]
            use = upper if len(upper) >= 15 else ys
            med = np.median(rgb_np[use, x], axis=0).astype(np.float32)
            col_est[:, x] = med * 0.80 + base[:, x] * 0.20
    col_blur = cv2.GaussianBlur(col_est, (9, 45), 0)
    soft = cv2.GaussianBlur((hole_mask > 0).astype(np.float32), (41, 41), 13.0)[:, :, None]
    out = rgb_np.astype(np.float32) * (1.0 - soft) + col_blur * soft
    return np.clip(out, 0, 255).astype(np.uint8)


def build_clean_bg_plate(
    rgb_im: Image.Image, alpha_mask: np.ndarray, mode: str = "bokeh", blur_sigma: float = 12.0
) -> Image.Image:
    """Deterministic EDT normalized diffusion / vertical column reconstruction + optical bokeh."""
    orig_w, orig_h = rgb_im.size
    rgb = np.asarray(rgb_im)
    sh, sw = max(1, orig_h // 2), max(1, orig_w // 2)
    rgb_s = cv2.resize(rgb, (sw, sh), interpolation=cv2.INTER_AREA)
    alpha_s = cv2.resize(alpha_mask, (sw, sh), interpolation=cv2.INTER_AREA)
    hole_s = cv2.dilate((alpha_s > 6).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))

    filled_s = _fill_columns(rgb_s, hole_s) if mode == "columns" else _fill_edt_smooth(rgb_s, hole_s, smooth_sigma=30.0)
    filled = cv2.resize(filled_s, (orig_w, orig_h), interpolation=cv2.INTER_CUBIC)
    k = max(3, int(round(blur_sigma * 4)) | 1)
    bokeh = cv2.GaussianBlur(filled, (k, k), blur_sigma)
    return Image.fromarray(bokeh, mode="RGB")


def generate_qa_sheet(cutout_paths: list[Path], bg_plate_paths: list[Path], out_path: Path) -> None:
    """Composite every cutout over BOTH ivory (#F6F1EA) and obsidian (#141214) halves + show bg plates."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cell_w, cell_h = 420, 500
    cols = 3
    items = [(p, "cutout") for p in cutout_paths if p.exists()] + [
        (p, "plate") for p in bg_plate_paths if p.exists()
    ]
    rows = (len(items) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (28, 26, 28))
    draw = ImageDraw.Draw(sheet)

    ivory = (246, 241, 234)
    obsidian = (20, 18, 20)

    for idx, (p, kind) in enumerate(items):
        r, c = divmod(idx, cols)
        x0, y0 = c * cell_w, r * cell_h
        img_area_h = cell_h - 38
        if kind == "cutout":
            # Split backdrop: left ivory, right obsidian
            draw.rectangle([x0, y0, x0 + cell_w // 2, y0 + img_area_h], fill=ivory)
            draw.rectangle([x0 + cell_w // 2, y0, x0 + cell_w, y0 + img_area_h], fill=obsidian)
            with Image.open(p) as im:
                im = im.convert("RGBA")
                ow, oh = im.size
                im.thumbnail((cell_w - 16, img_area_h - 16), Image.Resampling.LANCZOS)
                px = x0 + (cell_w - im.width) // 2
                py = y0 + (img_area_h - im.height) // 2
                sheet.paste(im, (px, py), mask=im)
            label = f"CUTOUT: {p.name} ({ow}x{oh})"
        else:
            draw.rectangle([x0, y0, x0 + cell_w, y0 + img_area_h], fill=(35, 32, 34))
            with Image.open(p) as im:
                im = im.convert("RGB")
                ow, oh = im.size
                im.thumbnail((cell_w - 16, img_area_h - 16), Image.Resampling.LANCZOS)
                px = x0 + (cell_w - im.width) // 2
                py = y0 + (img_area_h - im.height) // 2
                sheet.paste(im, (px, py))
            label = f"BG PLATE: {p.name} ({ow}x{oh})"

        draw.rectangle([x0, y0 + img_area_h, x0 + cell_w, y0 + cell_h], fill=(16, 14, 16))
        draw.text((x0 + 10, y0 + img_area_h + 10), label, fill=(242, 236, 228))

    sheet.save(out_path, "JPEG", quality=88)
    print(f"[QA] Saved {out_path} ({sheet.size[0]}x{sheet.size[1]})")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", help="Only regenerate cutouts whose output filename contains this string")
    parser.add_argument("--model", help="Override rembg model name (e.g. isnet-general-use, birefnet-portrait)")
    parser.add_argument("--skip-photos", action="store_true", help="Skip full-frame WebP generation")
    parser.add_argument("--qa-only", action="store_true", help="Only regenerate QA contact sheet")
    args = parser.parse_args()

    CUTOUT_DIR.mkdir(parents=True, exist_ok=True)
    PHOTO_DIR.mkdir(parents=True, exist_ok=True)

    manifest: dict = {"cutouts": [], "bg_plates": [], "photos": []}

    if not args.qa_only:
        sessions: dict[str, object] = {}

        def get_session(model_name: str):
            if model_name not in sessions:
                print(f"[rembg] Initializing session: {model_name} ...")
                t0 = time.time()
                sessions[model_name] = new_session(model_name)
                print(f"[rembg] Ready ({model_name}) in {time.time() - t0:.1f}s")
            return sessions[model_name]

        for rel_src, out_name, bg_name, max_dim, default_model, bg_mode, bokeh_sig in CUTOUT_SPECS:
            if args.only and args.only not in out_name and args.only not in rel_src:
                continue
            src_path = SOURCE_ROOT / rel_src
            if not src_path.exists():
                raise FileNotFoundError(f"Missing source photo: {src_path}")

            model_name = args.model or default_model
            print(f"[CUTOUT] {rel_src} -> {out_name} (model={model_name}, max={max_dim})")
            t0 = time.time()
            rgb_im = load_oriented_rgb(src_path, max_dim)

            sess = get_session(model_name)
            raw_rgba = remove(rgb_im, session=sess, alpha_matting=False)
            rgba_np = np.asarray(raw_rgba.convert("RGBA"))
            clean_np = decontaminate_edges(rgba_np)

            out_path = CUTOUT_DIR / out_name
            Image.fromarray(clean_np, mode="RGBA").save(out_path, "PNG", optimize=True)
            size_kb = out_path.stat().st_size / 1024
            print(
                f"  saved {out_path.name} ({clean_np.shape[1]}x{clean_np.shape[0]}, {size_kb:.0f} KB) in {time.time()-t0:.1f}s"
            )
            manifest["cutouts"].append(
                {
                    "name": out_name,
                    "source": rel_src,
                    "width": int(clean_np.shape[1]),
                    "height": int(clean_np.shape[0]),
                    "kb": round(size_kb, 1),
                    "model": model_name,
                }
            )

            if bg_name:
                t1 = time.time()
                bg_im = build_clean_bg_plate(rgb_im, clean_np[:, :, 3], mode=bg_mode, blur_sigma=bokeh_sig)
                bg_path = CUTOUT_DIR / bg_name
                bg_im.save(bg_path, "WEBP", quality=88, method=5)
                bg_kb = bg_path.stat().st_size / 1024
                print(
                    f"  saved {bg_path.name} ({bg_im.size[0]}x{bg_im.size[1]}, {bg_kb:.0f} KB) in {time.time()-t1:.1f}s"
                )
                manifest["bg_plates"].append(
                    {
                        "name": bg_name,
                        "source": rel_src,
                        "width": bg_im.size[0],
                        "height": bg_im.size[1],
                        "kb": round(bg_kb, 1),
                    }
                )

        if not args.skip_photos and not args.only:
            print("[PHOTOS] Generating optimized WebP editorial gallery...")
            for rel_src, out_name, max_edge, is_raw in PHOTO_SPECS:
                src_path = SOURCE_ROOT / rel_src
                if not src_path.exists():
                    raise FileNotFoundError(f"Missing source photo: {src_path}")
                im = load_oriented_rgb(src_path, max_edge)
                if is_raw:
                    im = gentle_warm_grade(im)
                out_path = PHOTO_DIR / out_name
                im.save(out_path, "WEBP", quality=88, method=5)
                kb = out_path.stat().st_size / 1024
                print(f"  saved {out_name} ({im.size[0]}x{im.size[1]}, {kb:.0f} KB)")
                manifest["photos"].append(
                    {
                        "name": out_name,
                        "source": rel_src,
                        "width": im.size[0],
                        "height": im.size[1],
                        "kb": round(kb, 1),
                    }
                )

    cutout_paths = [CUTOUT_DIR / spec[1] for spec in CUTOUT_SPECS]
    bg_paths = [CUTOUT_DIR / spec[2] for spec in CUTOUT_SPECS if spec[2]]
    generate_qa_sheet(cutout_paths, bg_paths, QA_SHEET_PATH)

    manifest_path = PROJECT_ROOT / "scripts" / "asset_manifest.json"
    if not args.only and not args.qa_only:
        manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"[MANIFEST] Wrote {manifest_path}")


if __name__ == "__main__":
    main()
