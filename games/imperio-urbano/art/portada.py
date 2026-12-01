"""Genera la portada, el logotipo y las ilustraciones de interfaz a partir de los originales."""
from base64 import b64encode
from io import BytesIO
from pathlib import Path

from PIL import Image

art = Path(__file__).resolve().parent
assets = art.parent / "public" / "assets"
illustrations = assets / "identidad"
illustrations.mkdir(exist_ok=True)


def webp_uri(image, quality):
    buffer = BytesIO()
    image.save(buffer, format="WEBP", quality=quality, method=6)
    encoded = b64encode(buffer.getvalue()).decode("ascii")
    return f"data:image/webp;base64,{encoded}"


def svg(name, view_box, body):
    (assets / name).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view_box}">'
        f'<title>Imperio Urbano</title>{body}</svg>\n',
        encoding="utf-8",
    )


for scene in ("television", "jugador", "victoria", "derrota"):
    with Image.open(art / "identidad" / f"{scene}.png") as original:
        image = original.convert("RGB")
        image.thumbnail((960, 640), Image.Resampling.LANCZOS)
        image.save(illustrations / f"{scene}.webp", quality=85, method=6)

with Image.open(art / "identidad" / "emblema.png") as original:
    icon = original.convert("RGBA")
    bounds = icon.getchannel("A").point(lambda alpha: 255 if alpha > 96 else 0).getbbox()
    icon = icon.crop(bounds)
    icon.thumbnail((176, 176), Image.Resampling.LANCZOS)
    emblem_uri = webp_uri(icon, 85)

svg("icon.svg", "0 0 176 176", f'<image width="176" height="176" href="{emblem_uri}"/>')

mark = f'''
<rect x="5" y="5" width="570" height="200" rx="27" fill="#07333d" stroke="#e6ba70" stroke-width="4"/>
<rect x="14" y="14" width="552" height="182" rx="20" fill="none" stroke="#a17e47"/>
<image x="25" y="26" width="158" height="158" href="{emblem_uri}"/>
<path d="M202 40v130" fill="none" stroke="#ae8a53" stroke-width="2"/>
<g fill="#fff0c8" font-family="Georgia,serif" font-weight="bold">
  <text x="222" y="94" font-size="60" letter-spacing="4">IMPERIO</text>
  <text x="222" y="164" font-size="74" letter-spacing="1">URBANO</text>
</g>'''
svg("logo.svg", "0 0 580 210", mark)

with Image.open(art / "portada.png") as original:
    cover = original.convert("RGB")
    cover.thumbnail((1152, 768), Image.Resampling.LANCZOS)
    cover.save(assets / "puerto.webp", quality=83, method=6)
    cover.thumbnail((720, 480), Image.Resampling.LANCZOS)
    cover_uri = webp_uri(cover, 82)

svg("cover.svg", "0 0 720 480", f'''
<defs><linearGradient id="sombra"><stop stop-color="#042c41" stop-opacity=".83"/>
<stop offset="1" stop-color="#042c41" stop-opacity="0"/></linearGradient></defs>
<image width="720" height="480" href="{cover_uri}"/>
<path d="M0 0H440V480H0Z" fill="url(#sombra)"/>
<g transform="translate(25 177) scale(.57)">{mark}</g>''')
