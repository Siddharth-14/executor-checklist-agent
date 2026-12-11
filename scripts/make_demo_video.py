"""Build video/demo.mp4 from screenshots of the live site.

Each shot is a real screenshot (no generated footage). This script scales it
to 1920x1080, burns in the caption (white text on a dark box, bottom third),
adds an end card and joins the shots with short crossfades. No audio.

Usage:
  pip install pillow imageio-ffmpeg
  python scripts/make_demo_video.py FRAMES_DIR video/demo.mp4

FRAMES_DIR must hold the PNG names listed in SHOTS below.
For a true screen recording instead, see scripts/record_demo.py.
"""
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

W, H = 1920, 1080
FADE = 0.5
FONT_DIRS = ["/usr/share/fonts/opentype/inter", "/Library/Fonts", "C:/Windows/Fonts"]

C1 = "One estate, four institutions, one checklist to follow"
C2 = "ASIC says some super funds still lag on death claims"
C3 = "Every line links to the institution's own public page"
C4 = "Four big banks, three ways to count the $100,000 line"
C5 = "executor-checklist-agent. Synthetic estates, public pages only"

# (file, seconds, caption). Seconds include the crossfade into the next shot.
SHOTS = [
    ("01-sample.png", 5.5, C1),
    ("02-asic.png", 7.5, C2),
    ("03a-cold.png", 3.5, C3),
    ("03b-peter.png", 5.0, C3),
    ("03c-probate.png", 7.0, C3),
    ("03d-anz-open.png", 3.5, C3),
    ("03e-notice.png", 5.5, C3),
    ("04-sources.png", 14.0, C4),
    ("END", 7.0, C5),
]


def font(name, size):
    for d in FONT_DIRS:
        p = Path(d) / name
        if p.exists():
            return ImageFont.truetype(str(p), size)
    return ImageFont.load_default(size)


def caption(img, text):
    d = ImageDraw.Draw(img, "RGBA")
    f = font("Inter-SemiBold.otf", 46)
    tw = d.textlength(text, font=f)
    pad_x, pad_y = 36, 22
    box_w, box_h = tw + 2 * pad_x, 46 + 2 * pad_y + 8
    x0 = (W - box_w) / 2
    y0 = H * 0.80
    d.rounded_rectangle([x0, y0, x0 + box_w, y0 + box_h], radius=14, fill=(10, 14, 22, 225))
    d.text((W / 2, y0 + box_h / 2), text, font=f, fill="white", anchor="mm")
    return img


def end_card():
    img = Image.new("RGB", (W, H), (21, 27, 38))
    d = ImageDraw.Draw(img)
    d.text((W / 2, 330), "executor-checklist-agent", font=font("Inter-Bold.otf", 84), fill="white", anchor="mm")
    d.text((W / 2, 430), "One checklist for every bank, super fund and insurer after a death",
           font=font("Inter-Regular.otf", 40), fill=(200, 208, 220), anchor="mm")
    d.text((W / 2, 560), "executorchecklistagent.netlify.app", font=font("Inter-SemiBold.otf", 48),
           fill=(126, 211, 196), anchor="mm")
    d.text((W / 2, 630), "github.com/Siddharth-14/executor-checklist-agent", font=font("Inter-Regular.otf", 36),
           fill=(200, 208, 220), anchor="mm")
    return img


def main(frames_dir, out):
    frames_dir, out = Path(frames_dir), Path(out)
    tmp = out.parent / "_shots"
    tmp.mkdir(parents=True, exist_ok=True)
    stills = []
    for i, (name, secs, text) in enumerate(SHOTS):
        img = end_card() if name == "END" else Image.open(frames_dir / name).convert("RGB").resize((W, H), Image.LANCZOS)
        p = tmp / f"{i:02d}.png"
        caption(img, text).save(p)
        stills.append((p, secs))

    ff = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [ff, "-y", "-loglevel", "error"]
    for p, secs in stills:
        cmd += ["-loop", "1", "-t", f"{secs}", "-framerate", "30", "-i", str(p)]
    parts, last, offset = [], "[0:v]", 0.0
    for i in range(1, len(stills)):
        offset += stills[i - 1][1] - FADE
        label = f"[v{i}]"
        parts.append(f"{last}[{i}:v]xfade=transition=fade:duration={FADE}:offset={offset:.2f}{label}")
        last = label
    parts.append(f"{last}format=yuv420p[out]")
    cmd += ["-filter_complex", ";".join(parts), "-map", "[out]", "-r", "30",
            "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-movflags", "+faststart", str(out)]
    subprocess.run(cmd, check=True)
    for p, _ in stills:
        p.unlink()
    tmp.rmdir()
    total = sum(s for _, s in stills) - FADE * (len(stills) - 1)
    print(f"wrote {out} ({total:.1f}s)")


if __name__ == "__main__":
    main(*sys.argv[1:3])
