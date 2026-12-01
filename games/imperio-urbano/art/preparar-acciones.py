"""Exporta las ilustraciones de sucesos para la pantalla compartida."""
from pathlib import Path

from PIL import Image

art = Path(__file__).resolve().parent
assets = art.parent / "public" / "assets"
output = assets / "acciones"
output.mkdir(exist_ok=True)

for source in sorted((art / "acciones").glob("*.png")):
    with Image.open(source) as original:
        image = original.convert("RGB")
        image.thumbnail((580, 390), Image.Resampling.LANCZOS)
        image.save(output / f"{source.stem}.webp", quality=83, method=6)

with Image.open(art / "renders" / "die.webp") as original:
    original.save(output / "dados.webp", quality=88, method=6)
