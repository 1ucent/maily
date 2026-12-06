# Ciao by Novaris

**Ciao by Novaris is a modular email builder that runs entirely in your browser.**
Stack six kinds of module, slide them into place, restyle them, and export clean,
sanitised email HTML. No account, no build step, no server, no AI, no tracking.

```
Home   →  library of your saved baseplates (localStorage)
Create →  baseplate editor + live, sandboxed preview + export
```

---

## What a “baseplate” is

A baseplate is your own slidable list of modules. Reorder anything by dragging the
grip, then drag a module's chip onto **Left / Center / Right** to set its spacing.
Every baseplate is saved to your browser's local storage as you type, and exports a
single self-contained HTML email.

## The six modules

| Module      | What it does                                                        |
| ----------- | ------------------------------------------------------------------- |
| Title       | Large headline, left/center/right                                    |
| Subtitle    | Supporting line under the headline                                   |
| Normal text | Body copy, optional bold/italic/links (sanitised), small-print style |
| Image       | Any hosted image by link, optional link-out, width + corner radius   |
| Spacer      | Vertical breathing room, 4–160px                                     |
| Divider     | Solid / dashed / dotted / double rule, or a custom ornament          |

Each module owns its defaults, its validation and its email HTML in
`assets/modules.js`, and the editor UI is generated from the module's `fields`
array — so a module can change in one place and the controls, the preview and the
export all follow.

## Editor features

- **Live preview sidebar**, collapsible, with a desktop/mobile toggle.
- **Themes & custom colours** — seven themes plus colour pickers for background,
  text and accent, a typeface selector, and a content-width slider.
- **More settings → Brand logo** — upload a PNG/JPG/GIF/WebP (kept local as a data
  URL) or paste a hosted link. Choose top or bottom placement, left/center/right
  alignment, logo size, and **slide the logo right** with a slider.
- **Optional compliance footer** — a quiet “Add unsubscribe & address placeholders”
  action in the module panel inserts the standard `{{Unsubscribe_Link}}` and
  `{{Physical_Address}}` block. Nothing is added unless you ask for it.
- **Copy HTML / Download .html** with a one-line anti-spam note under the buttons.
- **Built-in templates** — Blank, Announcement, Newsletter, Product launch, Event
  invite. Plain starting points; no legal footer is pre-inserted.
- Keyboard support: arrow keys on the spacing control, `Ctrl/Cmd+S` to save,
  `Esc` to close the mobile preview overlay.

## Security guardrails (all verified by `tools/selftest.mjs`)

1. **Preview & HTML safety**
   - The live preview renders inside a sandboxed `<iframe sandbox="allow-same-origin">`
     (no `allow-scripts`, no forms, no popups, no top navigation), and the preview
     document carries its own CSP that forbids scripts, objects, frames and form
     submission.
   - Every user-entered string is sanitised when the preview *and* the export are
     built: `<script>`, `<style>`, `<object>`, `<embed>`, `<iframe>`, `<svg>`, `<form>`
     and friends are stripped, inline event handlers (`onload`, `onerror`, `onclick`, …)
     are removed, and URLs are restricted to `http`, `https`, `mailto` and `tel`.
     `javascript:`, `vbscript:`, `data:text/html`, `blob:` and relative URLs are rejected,
     including character-entity and whitespace obfuscation (`&#106;avascript:`).
     Base64 raster data URLs are allowed for images only — never SVG.
   - Rich text fields run through a DOM-based allowlist sanitizer (bold/italic/links
     only, all attributes stripped, link targets forced to `rel="noopener noreferrer"`).
   - Input caps: 60 chars for names, 160 for titles, 220 for subtitles, 4 000 for body
     text, 2 048 for URLs, 24 for ornaments, 140 for preheaders.
2. **Anti-phishing & compliance helpers**
   - Nothing is forced: templates ship without a legal footer, and the placeholder
     block is opt-in from the module panel.
   - A single quiet line under the export buttons reminds users to follow anti-spam
     law (CAN-SPAM) and never send phishing or unsolicited bulk email.
3. **Legal pages** — [`/terms`](terms/index.html) and [`/privacy`](privacy/index.html),
   linked from the footer of every page.

## Data & privacy

- Zero personal data collected. No analytics, no tracking cookies, no accounts,
  no server-side processing, no AI.
- Baseplates, preferences and uploaded logos live in this browser's `localStorage`
  under the `ciao.v1.*` keys. Nothing is uploaded. Baseplates saved before the
  rebrand (under the old `maily.v1.*` keys) are migrated automatically on load.
- Clearing site data removes everything; Ciao cannot restore it.
- If storage is unavailable (private mode), Ciao falls back to in-memory storage for
  the session and says so under the baseplate name.

## Run it locally

It is a static site — no build step. Either open `index.html` directly, or serve the
folder so the extensionless `/terms/` and `/privacy/` URLs resolve:

```bash
python -m http.server 8753
# then open http://127.0.0.1:8753/
```

## Tests

```bash
node tools/selftest.mjs .
```

17 assertions covering escaping, script/handler stripping, URL allowlisting,
data-URL policy, length caps, hostile-storage normalisation, export safety, the
opt-in compliance footer, theme/colour propagation, logo placement and spacing.

## Regenerate the icons

```bash
node tools/make-icons.mjs assets
```

Writes `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (180×180) and
`favicon-32.png` using a tiny SDF renderer and a zero-dependency PNG encoder.
`assets/favicon.svg` and `assets/logo.svg` are the vector versions.

## iOS / PWA

`manifest.webmanifest` plus `apple-touch-icon` and the `apple-mobile-web-app-*` meta
tags make Ciao installable to the home screen. All icons are full-bleed squares so
iOS/Android masking looks right. No service worker is registered.

## File map

```
index.html                  app shell: Home + Create, preview sidebar, dialogs
assets/core.js              limits, colour/date helpers, themes, font stacks
assets/sanitize.js          escaping, length caps, URL/HTML sanitizers
assets/modules.js           the six modules: defaults, validation, email HTML
assets/templates.js         built-in baseplates (no pre-inserted footer)
assets/store.js             localStorage library, normalisation, preferences
assets/email.js             email document builder (one source for preview + export)
assets/preview.js           sandboxed iframe controller + preview CSP
assets/app.js               UI glue: tabs, drag reorder, drag-to-align, export
assets/styles.css           app, editor, preview and legal styling
terms/index.html            Terms of Use
privacy/index.html          Privacy Policy
manifest.webmanifest        PWA / iOS web app manifest
tools/make-icons.mjs        icon generator
tools/selftest.mjs          security + builder test suite
```

## Recommended hosting headers

Static hosting works as-is. If your host supports custom headers (Cloudflare Pages,
Netlify, Vercel), a CSP like this hardens the app shell further:

```
Content-Security-Policy: default-src 'self'; img-src 'self' data: http: https:;
  style-src 'self' 'unsafe-inline'; script-src 'self'; object-src 'none';
  base-uri 'none'; form-action 'none'; frame-src 'self'
```

The preview's own CSP is injected at runtime by `assets/preview.js`; it is stricter
(`script-src 'none'`) and applies to the sandboxed document only.

## Status

Live at **<https://ciao.novaris.icu>** — GitHub Pages (branch `main`, root), with the custom
domain in `CNAME`, Cloudflare DNS `ciao` → `1ucent.github.io` (DNS-only), and HTTPS enforced.

The default Pages URL `https://1ucent.github.io/ciao/` redirects to the custom domain.
