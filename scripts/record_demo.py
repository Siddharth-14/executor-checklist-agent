"""Record a true screen recording of the live demo (about 50 seconds).

video/demo.mp4 in this repo is built from screenshots, because the cloud
machine it was made on could not download a browser for recording. Run this on
your own computer for a real recording of the same steps.

  pip install playwright && playwright install chromium
  python scripts/record_demo.py
  # then, to burn in the captions (needs ffmpeg):
  ffmpeg -i video/raw/<file>.webm -vf subtitles=video/captions.srt \
    -c:v libx264 -crf 20 -pix_fmt yuv420p video/demo-recorded.mp4

The ASIC beat in captions.srt (5 to 12 s) is a page on asic.gov.au; the script
opens it so the timings line up.
"""
from pathlib import Path

from playwright.sync_api import sync_playwright

SITE = "https://executorchecklistagent.netlify.app/"
ASIC = ("https://asic.gov.au/about-asic/news-centre/find-a-media-release/2026-releases/"
        "26-116mr-super-stragglers-dampen-progress-on-death-benefits-delivery-for-grieving-australians/")
OUT = Path("video/raw")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 1920, "height": 1080},
                                  record_video_dir=str(OUT),
                                  record_video_size={"width": 1920, "height": 1080})
        page = ctx.new_page()
        page.goto(SITE + "#sample", wait_until="networkidle")
        page.wait_for_timeout(5000)                       # beat 1: Margaret Hale
        page.goto(ASIC, wait_until="domcontentloaded")
        page.wait_for_timeout(7000)                       # beat 2: ASIC 26-116MR
        page.goto(SITE, wait_until="networkidle")
        page.wait_for_timeout(3000)                       # beat 3: cold load
        page.select_option("select", label="Peter Nguyen, VIC, large term deposit")
        page.wait_for_timeout(4000)
        page.get_by_role("heading", name="Grant of Probate or Letters of Administration").first.scroll_into_view_if_needed()
        page.wait_for_timeout(6000)
        page.locator("summary", has_text="ANZ").first.click()
        page.get_by_role("button", name="Copy notice").first.scroll_into_view_if_needed()
        page.wait_for_timeout(9000)
        page.goto(SITE + "#sources", wait_until="networkidle")
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(13500)                      # beat 4: where the pages disagree
        ctx.close()
        browser.close()
    print("Saved to", OUT)


if __name__ == "__main__":
    main()
