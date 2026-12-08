"""Draw the link-preview picture (react-app/public/og-image.png, 1200x630).

The picture is the app's own data: headcount by term, undergraduate and graduate,
from react-app/public/data/dashboard.json, beside the title and the table counts.
The institution is synthetic and the picture says so. Re-run it after
tools\\build-data.py when the dataset is regenerated.

    PowerShell or cmd:  cd C:\\projects\\IR_ReportingSandbox; python tools\\make-og-image.py

Needs Pillow (pip install pillow).
"""
import json
from collections import defaultdict
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "react-app" / "public" / "data" / "dashboard.json"
OUT = ROOT / "react-app" / "public" / "og-image.png"
W, H, S = 1200, 630, 2  # drawn at 2x and reduced, for smooth lines
BG = (26, 42, 58)       # the fleet's theme colour, #1a2a3a
SOFT = (200, 214, 232)
DIM = (140, 160, 190)
UG, GR = (72, 160, 232), (240, 150, 40)


def font(size, bold=False):
    names = ["segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"] if bold else ["segoeui.ttf", "arial.ttf", "DejaVuSans.ttf"]
    for name in names:
        try:
            return ImageFont.truetype(name, size * S)
        except OSError:
            continue
    return ImageFont.load_default()


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    head = defaultdict(lambda: {"UG": 0, "GR": 0})
    for row in data["headcount"]:
        if row["STUDENT_LEVEL"] in ("UG", "GR"):
            head[row["ACADEMIC_PERIOD"]][row["STUDENT_LEVEL"]] += row["N"]
    terms = [(t["ACADEMIC_PERIOD_DESC"], head[t["ACADEMIC_PERIOD"]]) for t in data["terms"] if t["ACADEMIC_PERIOD"] in head]
    top = max(v["UG"] + v["GR"] for _, v in terms)

    im = Image.new("RGB", (W * S, H * S), BG)
    d = ImageDraw.Draw(im, "RGBA")
    # chart, right-hand side
    x0, x1, base, tall = 640, 1150, 520, 350
    d.rounded_rectangle([600 * S, 40 * S, (W - 30) * S, (H - 40) * S], radius=14 * S, fill=(34, 54, 74))
    d.text((x0 * S, 62 * S), "Headcount by term", font=font(24, True), fill="white")
    step = (x1 - x0) / len(terms)
    bw = step * 0.62
    for i, (label, v) in enumerate(terms):
        bx = x0 + i * step + (step - bw) / 2
        hu, hg = v["UG"] / top * tall, v["GR"] / top * tall
        d.rectangle([bx * S, (base - hu) * S, (bx + bw) * S, base * S], fill=UG)
        d.rectangle([bx * S, (base - hu - hg) * S, (bx + bw) * S, (base - hu) * S], fill=GR)
        n = f"{v['UG'] + v['GR']:,}"
        d.text(((bx + bw / 2) * S - d.textlength(n, font=font(18, True)) / 2, (base - hu - hg - 26) * S), n, font=font(18, True), fill="white")
        season, year = label.split(" ")
        for k, part in enumerate((season, year)):
            d.text(((bx + bw / 2) * S - d.textlength(part, font=font(16)) / 2, (base + 8 + 20 * k) * S), part, font=font(16), fill=SOFT)
    for k, (colour, name) in enumerate(((UG, "undergraduate"), (GR, "graduate"))):
        lx = 640 + k * 150
        d.rectangle([lx * S, 100 * S, (lx + 14) * S, 114 * S], fill=colour)
        d.text(((lx + 20) * S, 96 * S), name, font=font(16), fill=SOFT)

    # words, left-hand side
    counts = data["tableCounts"]
    d.text((48 * S, 62 * S), "IR Reporting", font=font(60, True), fill="white")
    d.text((48 * S, 132 * S), "Sandbox", font=font(60, True), fill="white")
    d.text((50 * S, 222 * S), "A Banner ODS-shaped practice", font=font(27), fill=SOFT)
    d.text((50 * S, 257 * S), "dataset, with IPEDS and Ohio HEI", font=font(27), fill=SOFT)
    d.text((50 * S, 292 * S), "files, edit checks and dashboards", font=font(27), fill=SOFT)
    y = 356
    for n, what in ((counts["PERSON_DETAIL"], "students"), (counts["ENROLLMENT"], "term enrollments"), (counts["STUDENT_COURSE"], "course registrations")):
        d.text((50 * S, y * S), f"{n:,}", font=font(28, True), fill="white")
        d.text((50 * S + d.textlength(f"{n:,}", font=font(28, True)) + 10 * S, (y + 4) * S), what, font=font(24), fill=SOFT)
        y += 44
    d.text((50 * S, 508 * S), "Synthetic data: the university is fictional", font=font(20), fill=DIM)
    d.text((50 * S, 572 * S), "mikecostarella.github.io/IR_ReportingSandbox", font=font(22), fill=DIM)
    im.resize((W, H), Image.LANCZOS).save(OUT, optimize=True)
    print(f"wrote {OUT} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
