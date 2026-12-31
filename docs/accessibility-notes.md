# Accessibility notes

Manual audit notes for FreeFixBox, 31 December 2026. The automated part is
`scripts/audit-a11y.mjs`, which scans the built HTML in `out/` after every
build. This file records what was checked by reading the code and styles,
what the numbers say, and what still needs a human with a keyboard and a
screen reader.

## Checked

### Structure and semantics

- `<html lang="en">` is set in the root layout; the audit fails any page
  missing it.
- One `<h1>` per page and no skipped heading levels are enforced by the
  audit across every exported page.
- Every page carries a title and meta description (audit-enforced).
- Images must have an `alt` attribute (audit-enforced). Tool previews are
  user files, so their alt text should describe the preview, not the
  filename alone; worth a spot-check per tool.
- Form controls must be labelled with `<label>`, `aria-label` or
  `aria-labelledby` (audit-enforced). The workbench styles assume a
  `.field` wrapper with a visible label, which is the right pattern: keep
  labels visible, not placeholder-only.
- Buttons and links must have an accessible name (audit-enforced). Icon
  -only controls, if any are added, need an `aria-label`.

### Contrast (WCAG ratios, computed by the audit script)

| Pair | Ratio | Verdict |
| --- | --- | --- |
| Navy `#0b2a4a` on white (body text) | 14.54:1 | AAA |
| Muted `#5b6b7c` on white (secondary text) | 5.47:1 | AA |
| Sky `#0b7fc1` on white (links, ghost buttons) | 4.36:1 | Below AA for normal text |
| White on sky `#0b7fc1` (primary buttons) | 4.36:1 | Below AA for normal text |
| Error `#8a1f1f` on `#fff7f7` | 8.67:1 | AAA |
| Focus outline `#9fd7f5` on white | 1.55:1 | Too faint, see below |

Two real issues to fix in `globals.css`:

1. **Sky text and sky buttons sit at 4.36:1**, just under the 4.5:1 AA
   line for normal-size text. Links are also only distinguished by colour
   until hover, which fails users who cannot perceive the colour
   difference. Options: darken the text/button sky slightly (for example
   `#0a72ad` gives 5.22:1 and still reads as the same brand sky), or keep
   `#0b7fc1` for large/decorative use and use the darker shade for text
   and button backgrounds. Adding an underline to in-text links would fix
   the colour-only problem outright.
2. **The focus outline `#9fd7f5` is 1.55:1 against white.** WCAG expects
   at least 3:1 for a focus indicator. The 3px outline with offset is the
   right shape; it just needs a darker colour, for example the sky
   `#0b7fc1` (4.36:1) or navy. This is the single most important fix here:
   keyboard users currently get a very faint focus ring.

### Keyboard and focus

- `:focus-visible` outline exists globally, and inputs/selects/textareas
  get an outline plus border change on focus. Good pattern, faint colour
  (above).
- No `outline: none` without replacement was found.
- Still to verify by hand: tab order through a full tool (dropzone, file
  list actions, options, run button, download), that the dropzone is
  reachable and operable by keyboard alone (it should expose a real file
  input or button, not only drag-and-drop), and that focus is never lost
  or trapped after a tool runs and results appear.
- Skip link: there is none. With a short header this is tolerable, but a
  "Skip to content" link is cheap insurance as nav grows.

### Motion

- `@media (prefers-reduced-motion: reduce)` disables transitions and
  animations globally. The site is mostly static anyway; keep it that way,
  and make sure any future loading animation respects the same query.
- Progress indicators for heavy tools should not rely on motion alone;
  pair them with text ("Downloading OCR engine, about 3 MB, first use
  only").

### Touch targets and layout

- Buttons pad to roughly 44px tall (10px vertical padding plus 16px text
  at 1.6 line-height), which meets the common 44px guidance. Small buttons
  (`.btn-small`, 6px padding, 14px text) land nearer 36px; acceptable for
  secondary actions in file lists, but do not use them for primary actions
  on mobile.
- Checkboxes are 18px, slightly under the 24px WCAG 2.2 minimum target;
  the whole label row is clickable if the input sits inside its label,
  which makes the effective target much larger. Keep that structure.
- Inputs use 16px font size, which prevents iOS Safari auto-zoom on focus.
  Do not reduce it.
- Layout is single-column friendly: grids collapse via `auto-fit`, buttons
  stretch on small screens. Verify at 320px width and 200% zoom that
  nothing scrolls horizontally, especially stat grids and file lists with
  long filenames (`word-break: break-all` is already set for filenames).

### Dynamic content (needs human testing)

- Tool results, errors and progress appear without a page reload. Screen
  reader users need these announced: result summaries and errors should
  live in an `aria-live="polite"` region (errors `role="alert"`), and
  focus should move sensibly, for example to the download button or result
  heading after a run. This could not be verified from static HTML and is
  the biggest open item.
- Canvas-based tools (signature pad, colour picker, crop) need a text
  alternative path: numeric inputs alongside drag interactions, and labels
  describing what the canvas shows.
- Colour results must not be conveyed by swatch alone; the hex value as
  text (already in the design) covers this.

## Still to do

- [ ] Darken focus outline to at least 3:1 against white.
- [ ] Darken sky for text/buttons to at least 4.5:1, or underline in-text
      links and accept large-text-only contrast for buttons.
- [ ] Keyboard-only pass over three representative tools: one image tool
      with a dropzone, one PDF tool with a file list, one form-only tool.
- [ ] Screen reader pass (NVDA or VoiceOver) over the same three tools,
      checking result/error announcements.
- [ ] 200% zoom and 320px width pass on homepage, a tool page, and the
      info pages.
- [ ] Confirm `aria-live` regions exist for results, errors and
      first-use engine download progress.
- [ ] Re-run `node scripts/audit-a11y.mjs` on the final build and record
      the result here with the date.
