# StickCue

**Subtitle preflight for editors.** Find timing, readability and structural issues in SRT captions before delivery, with a local-first workspace and reviewable exports.

[Open the web tool](https://infoarshad.github.io/stickcue/) · [Report an issue](https://github.com/infoarshad/stickcue/issues)

## The problem

A subtitle export can look fine in a text editor yet contain timing overlaps, repeated indices, impossible durations or unreadably fast captions. Existing full-featured editors such as [Subtitle Edit](https://github.com/SubtitleEdit/subtitleedit) are excellent for detailed editing. StickCue is intentionally smaller: a quick, browser-based preflight and handoff tool.

Evidence of the workflow: [overlaps in SRT exports and downstream translation validation](https://github.com/lingarr-translate/lingarr/issues/479), [timing overlap workflow discussion](https://github.com/SubtitleEdit/subtitleedit/issues/7560), and [subtitle QA checks documented by Subtitle Edit](https://github.com/SubtitleEdit/subtitleedit/blob/main/docs/features/list-errors.md). These show a real technical pain point; demand for this particular tool has not been validated with users.

## Features

- **Import or paste UTF-8 SRT** with a maximum of 5 MB / 10,000 blocks. Load a fictional example instantly.
- **Preflight**: flag malformed timing, missing or repeated cue indices, zero/reversed duration, out-of-order cues, actual overlapping time ranges, short gaps, long/short duration, line count, line length, and reading speed.
- **Timing map**: inspect flagged cues visually and navigate from a bar to its row. Search, severity filters and paginated results keep large files manageable.
- **Safe retime**: apply an exact signed millisecond offset to the entire file, with optional sequential cue renumbering. Reject negative timestamps and malformed cues instead of silently clipping or deleting them. A warning requires confirmation if timing overlaps or out-of-order cues remain.
- **CSV issue report** for QA handoff; quote escaping and spreadsheet formula-prefix protection. SRT text and optional timing metadata are retained on successful export; line endings/index formatting may normalize.

## Quick start

Open the hosted website, or download/clone the public repo and open `index.html` in a modern browser. No dependencies, account, API, network service or subscription. The interface runs entirely on your device; not stored in the browser across reloads. Saving a CSV/SRT intentionally writes a local file.

1. Choose or drag a local `.srt` file or paste its text.
2. Set QA thresholds to your delivery specifications, then click **Run preflight** after any edit.
3. Review flagged cues and malformed blocks. QA includes estimated grapheme counts (common markup stripped, supported entity approximation), not a listening or linguistic check.
4. Export the CSV for review or select a signed offset and download a separate SRT. The original file is never overwritten. Fix text/structural errors in your editing workflow first.
5. Verify the retimed output against the video and the client's specifications.

## Scope & limitations

Defaults (20 characters/second, 42 characters/line, at most two lines, 0.8–7 seconds, zero gap) are general review thresholds, **not certification** for a particular platform. UTF-8 SRT only, with comma or dot milliseconds; WebVTT, ASS, audio, video and auto-transcription are not supported. Blank lines delimit SRT blocks. Reading speed is an estimate; not a language-specific measure. Does not detect missing spoken words, sync to audio, or auto-fix overlaps. Overlap checks report the earlier-starting cue extending farthest into the current one, not every pair. Browser media compatibility and human QA remain necessary.

## Development

```sh
npm test
```

33 deterministic core tests cover malformed input, formatting, nested/disjoint overlaps, timing precision, underflow, duplicate indices, Unicode, CSV escaping and large-file roundtrip. An optional desktop/mobile browser workflow test is at `tests/browser.test.js`; install Playwright and Chromium locally to run it:
```sh
npm install --no-save playwright
npx playwright install chromium
node tests/browser.test.js
```

CI runs the core tests. Built using plain HTML/CSS/JS with no runtime dependencies.

Built by [Arshad (@infoarshad)](https://github.com/infoarshad) / [Stickbyte](https://stickbyte.com/) with AI-assisted development. Public preview v0.1.0. Don't attach private caption files to public issue reports.
