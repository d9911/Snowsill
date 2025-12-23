"""Rebuilds the icons in src/img. Needs: pip install cairosvg pillow. Run from the repository root."""
import io

import cairosvg
from PIL import Image

SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" rx="14" fill="#17244a"/>
<circle cx="50" cy="13" r="5" fill="#ffcf6b"/>
<circle cx="29" cy="40" r="16" fill="#fff"/><circle cx="29" cy="20" r="11" fill="#fff"/>
<path d="M19 28q10 6 20 0" fill="none" stroke="#b8322f" stroke-width="6" stroke-linecap="round"/>
<path d="M35 31v8" stroke="#b8322f" stroke-width="6" stroke-linecap="round"/>
<circle cx="27" cy="17" r="1.9" fill="#20242a"/><circle cx="34.500" cy="17" r="1.900" fill="#20242a"/>
<path d="M31 19.500l13 3.500-13 2.500z" fill="#e0702a"/>
<path d="M0 50q10-5 22-2t24-1 18 2v1a14 14 0 0 1-14 14H14A14 14 0 0 1 0 50z" fill="#dfe9f5"/>
</svg>"""


def draw(size):
    return Image.open(io.BytesIO(cairosvg.svg2png(SVG.encode(), output_width=size, output_height=size)))


for size in (32, 48, 192, 512):
    draw(size).save(f"src/img/icon-{size}x{size}.png")
draw(48).save("src/img/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
