# executor-checklist-agent

**Live demo:** https://executorchecklistagent.netlify.app/

When someone dies in Australia, the executor has to notify every bank, super fund and insurer the person used. Each one publishes its own list of documents, its own forms and its own rule for when a grant of probate is needed. Safewill's A$15M Series C (Nov 2026) is partly aimed at automating this paperwork, and ASIC's 2026 reviews of super death-benefit handling (26-116MR, 26-265MR) show how slow it still is.

This demo takes one estate and gives one merged checklist:

- **Documents to gather**, with every institution that asks for each one, whether it wants a certified copy, and the exact sentence from its public page.
- **Might be asked for**, kept apart, because a lot of these pages say "may" and an executor can't tell in advance.
- **Certified copies to prepare**, counted per institution.
- **A draft first notice** for each institution, filled from the estate.
- **Not needed for this estate**, with the reason (for example, "solely held balance is $42,300, under $100,000").
- **Check the rules**: a review page where a person marks each extracted rule right or wrong.

Five synthetic estates are built in, and "Build your own" rebuilds the checklist as you change the inputs.

## What it found on the pages

- Three ways to count the $100,000 probate line: ANZ and Westpac use "$100,000 or more" in solely held accounts, CommBank says "more than $100,000", and NAB counts every account in credit, joint ones included.
- AustralianSuper and Aware Super don't list the documents publicly. They arrive in a claim pack.
- UniSuper and TAL put most documents behind "may".

## How it works

| Part | File |
|---|---|
| Sources (9 public pages, read 11 Dec 2026) and the 62 rules, each with its quote | `scripts/rules_source.py` → `site/data/rules.json` |
| Five synthetic estates | `site/data/estates.json` |
| Merge: conditions, thresholds, dedupe, copy counts, notices | `site/merge.js` |
| UI (plain HTML, CSS and JS, no framework) | `site/index.html`, `site/app.js`, `site/style.css` |
| Checks (31) run on every Netlify build | `tests/merge.test.mjs` |

Run it locally: `npm run data && npm test && npm start`, then open http://localhost:8000.

There is no AI call at runtime and no API key anywhere. The same estate always gives the same list. Hosting is Netlify's free tier, so it costs $0.

## Limits, stated plainly

- **The rule extraction hasn't been checked by a person yet.** Claude read each page and chose which sentence became which rule, which document it maps to, and whether it applies always, only under a condition, or "may". The quotes are copied from the pages, but the mapping is Claude's judgement. The "Check the rules" tab is where a person marks each one. Until that's done, the demo makes no accuracy claim.
- The original plan was a small local open model doing the extraction, scored against 25 hand-labelled rows. The build machine couldn't download model weights, so Claude did the extraction directly and the eval became the in-app review.
- Raw page HTML isn't cached in the repo. Each rule keeps its exact quote and URL instead.
- Super funds and insurers send their full lists in claim packs, so their public pages give a thinner picture than the banks'.
- Nine institutions only. No NZ, no tax, no probate court steps.
- Synthetic estates. Not legal or financial advice.

VIDEO: [video/demo.mp4](video/demo.mp4), 54 seconds, captions burned in, no sound. It's built from screenshots of the live site with `scripts/make_demo_video.py`. For a true screen recording of the same steps, run `scripts/record_demo.py` on your own computer.
