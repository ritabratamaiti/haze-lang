"""Rebuild the public PDF and slide images: python render.py (pdfLaTeX, PyMuPDF and Pillow)."""
import json
import re
import shutil
import subprocess
import tempfile
import unicodedata
from pathlib import Path

import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parent
STEM = "haze-overview"


def words(text):
    return re.findall(r"\w+", unicodedata.normalize("NFKC", text).casefold())


def main():
    slides = json.loads((ROOT / "reader.json").read_bytes())
    with tempfile.TemporaryDirectory(prefix="haze-public-slides-") as directory:
        work = Path(directory)
        for name in (f"{STEM}.tex", "delivery.hz"):
            shutil.copyfile(ROOT / name, work / name)
        for _ in range(2):
            command = ["pdflatex", "-no-shell-escape", "-interaction=nonstopmode", "-halt-on-error",
                       "-file-line-error", f"{STEM}.tex"]
            result = subprocess.run(command, cwd=work, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                    timeout=150)
            if result.returncode:
                raise RuntimeError(result.stdout.decode(errors="replace")[-3500:])
        log = (work / f"{STEM}.log").read_text(encoding="utf-8", errors="replace")
        problem = re.search(r"Overfull \\[hv]box|Missing character:|There were undefined references", log)
        if problem:
            raise ValueError(f"Check the slide layout: {log[problem.start():problem.start()+130]}")

        with pymupdf.open(work / f"{STEM}.pdf") as pdf:
            if len(pdf) != len(slides):
                raise ValueError("The PDF and reader must have the same number of slides")
            pdf_text = " ".join(" ".join(page.get_text() for page in pdf).split())
            for snippet in ("haze --json delivery.hz", (ROOT / "delivery.hz").read_text(encoding="utf-8")):
                if " ".join(snippet.split()) not in pdf_text:
                    raise ValueError(f"The PDF must preserve the literal command and model:\n{snippet}")
            for i, (page, slide) in enumerate(zip(pdf, slides), 1):
                if " ".join(words(slide["title"])) not in " ".join(words(page.get_text())):
                    raise ValueError(f"Slide {i} does not match the title in reader.json")
                pix = page.get_pixmap(matrix=pymupdf.Matrix(3.2, 3.2), alpha=False)
                img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
                preview = img.resize((1440, 810), Image.Resampling.LANCZOS)
                preview.quantize(colors=256, dither=Image.Dither.NONE).save(work / f"slide-{i:02}.png", optimize=True)
        # Replace public assets only after the entire deck has compiled and matched the reader.
        for path in [work / f"{STEM}.pdf", *sorted(work.glob("slide-*.png"))]:
            shutil.copyfile(path, ROOT / path.name)


if __name__ == "__main__":
    main()
