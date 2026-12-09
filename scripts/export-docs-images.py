"""Export compressed screenshots for the GitHub README.

Usage: python scripts/export-docs-images.py
Requires Pillow (available in the DSH runtime).
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "screenshots"
OUT = ROOT / "docs" / "screenshots"

# source -> (target name, target width)
IMAGES = {
    "01-auth.png": ("auth.jpg", 1200),
    "02-map-classic.png": ("map-classic.jpg", 1200),
    "03-map-cyberpunk.png": ("map-cyberpunk.jpg", 1200),
    "04-map-gta6.png": ("map-gta6.jpg", 1200),
    "05-list.png": ("list.jpg", 1200),
    "07-shared-map.png": ("shared-map.jpg", 1200),
    "08-share.png": ("share.jpg", 1000),
    "mobile/m02-map.png": ("mobile-map.jpg", 620),
    "mobile/m04-list.png": ("mobile-list.jpg", 620),
}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for source_name, (target_name, width) in IMAGES.items():
        src = SOURCE / source_name
        if not src.exists():
            print(f"skip missing {src}")
            continue
        image = Image.open(src).convert("RGB")
        if image.width > width:
            height = round(image.height * width / image.width)
            image = image.resize((width, height), Image.Resampling.LANCZOS)
        target = OUT / target_name
        image.save(target, "JPEG", quality=84, optimize=True, progressive=True)
        print(f"{target.relative_to(ROOT)} — {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
