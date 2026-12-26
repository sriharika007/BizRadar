"""
Draws the pictures that the 3D scene cannot draw for itself:

  signs   the two shop boards, with Telugu set in Anek Telugu (public/textures)
  stills  frames of the finished scene, shown before it loads, with reduced
          motion, and on devices without WebGL (public/images)
  card    the picture shown when a link to the site is shared (src/app)

Needs Playwright (pip install playwright pillow; playwright install chromium).
For the stills and the card, the site must be running in development:

  npm run dev -- -p 3100
  python scripts/render-pictures.py signs stills card http://localhost:3100
"""

import base64
import io
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

PUBLIC = Path(__file__).resolve().parent.parent / "public"
GPU = ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"]

SIGN = """<!doctype html><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anek+Telugu:wdth,wght@75..125,400..800&display=block">
<style>*{{margin:0}}body{{width:1280px;height:256px;background:{back};color:{ink};font-family:"Anek Telugu";display:flex;align-items:center;justify-content:center;gap:64px;white-space:nowrap}}
b{{font-size:{big}px;line-height:1;font-weight:700;letter-spacing:-.02em;font-stretch:100%}}i{{font-style:normal;font-size:{small}px;line-height:1.2;font-weight:600;font-stretch:88%}}</style>{body}"""

SIGNS = {
    "to-let": dict(back="#fbfcfa", ink="#0b3b40", big=176, small=92, body="<b>To let</b><i>అద్దెకు ఇవ్వబడును</i>"),
    "your-shop": dict(back="#f6ae2d", ink="#072a2e", big=158, small=132, body="<i>మీ షాప్</i><b>Your shop</b>"),
}

# name, how far through the story, width, height, seen from across the road
STILLS = [
    ("street-wide", 0.0, 1600, 1000, False),
    ("street-tall", 0.0, 860, 1864, False),
    ("street-around", 0.56, 1600, 1000, False),
    ("street-open", 1.0, 1600, 1000, False),
    ("street-front", 1.0, 2400, 900, True),
]


def signs(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 256})
    for name, look in SIGNS.items():
        page.set_content(SIGN.format(**look), wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        picture = Image.open(io.BytesIO(page.screenshot()))
        picture.resize((1024, 205), Image.LANCZOS).convert("RGB").save(PUBLIC / "textures" / f"{name}.webp", quality=88)
        print("textures", name)


def take(page, progress, width, height, across=False):
    data = page.evaluate("([p, w, h, a]) => window.bizStill(p, w, h, a)", [progress, width, height, across])
    return Image.open(io.BytesIO(base64.b64decode(data.split(",")[1])))


def open_scene(browser, base):
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.on("console", lambda m: print(m.type, m.text[:400]) if m.type in ("error", "warning") and "GPU" not in m.text else None)
    page.on("pageerror", lambda e: print("page error", e))
    page.goto(base, wait_until="load")
    page.wait_for_function("() => window.bizStill", timeout=30_000)
    return page


def stills(browser, base):
    page = open_scene(browser, base)
    for name, progress, width, height, across in STILLS:
        picture = take(page, progress, width, height, across)
        picture.save(PUBLIC / "images" / f"{name}.webp", quality=82, alpha_quality=85, method=6)
        print("images", name, picture.size)


CARD = """<!doctype html><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anek+Latin:wdth,wght@75..125,400..800&display=block">
<style>*{{margin:0}}body{{width:1200px;height:630px;background:#edf1ed;color:#0b3b40;font-family:"Anek Latin";position:relative;overflow:hidden}}
img{{position:absolute;right:-150px;top:-30px;height:700px}}h1{{position:absolute;left:64px;bottom:56px;font-size:112px;line-height:.9;font-weight:650;letter-spacing:-.035em;font-stretch:92%}}
p{{position:absolute;left:66px;top:56px;font-size:38px;font-weight:660;letter-spacing:-.03em}}</style><img src="data:image/png;base64,{picture}"><p>BizRadar AI</p><h1>Look around<br>before you sign.</h1>"""


def card(browser, base):
    picture = io.BytesIO()
    take(open_scene(browser, base), 0.56, 1600, 1000).save(picture, "PNG")
    page = browser.new_page(viewport={"width": 1200, "height": 630})
    page.set_content(CARD.format(picture=base64.b64encode(picture.getvalue()).decode()), wait_until="networkidle")
    page.evaluate("document.fonts.ready")
    Image.open(io.BytesIO(page.screenshot())).convert("RGB").save(PUBLIC.parent / "src" / "app" / "opengraph-image.jpg", quality=86)
    print("share card")


if __name__ == "__main__":
    wanted = [a for a in sys.argv[1:] if not a.startswith("http")] or ["signs"]
    base = next((a for a in sys.argv[1:] if a.startswith("http")), "http://localhost:3000")
    with sync_playwright() as p:
        browser = p.chromium.launch(args=GPU)
        if "signs" in wanted:
            signs(browser)
        if "stills" in wanted:
            stills(browser, base)
        if "card" in wanted:
            card(browser, base)
        browser.close()
