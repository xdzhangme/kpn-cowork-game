# KPN Cowork game

A static 2D pixel-art office tutorial game for KPN employees, built with Vite and a plain HTML Canvas. No backend, no frameworks. Players walk through a pixel office, open one of 50 real KPN Cowork use cases and watch a short four-act scenario (Situation, Prompt, Run, Outcome) that shows what Cowork does with that case and why it beats pasting files into Copilot Chat. See `docs/PRD.md`, `docs/VISUAL-SPEC.md` and `docs/USE-CASE-SCHEMA.md`.

This repository was generated from the template `xdzhangme/simple-game-art-try` and customised for KPN (logo, brand colours, departments and use cases).

## Run locally

Requires Node.js 20+.

```sh
npm install
npm run dev      # dev server with hot reload
npm run build    # production build into dist/
npm run preview  # serve the built site locally
```

### Single-file offline build

`npm run build:single` writes one self-contained `dist-single/index.html` that opens by double-click from `file://`, with no server: JS, CSS, the pixel fonts and the KPN logo are inlined, and the data the normal build fetches at runtime (the 50 KPN use cases in both languages and `theme.json`) is bundled in through the `virtual:bundled-data` module in `vite.config.js`. `scripts/check-single.mjs` fails the build if any external reference or `fetch()` remains. Favourites, feedback and progress still persist in the browser's localStorage, scoped to the file location. The file is about 1.8 MB and is not committed; share it as an attachment when a hosted link is not an option.

The single file is also built to survive hosting sites that show an uploaded HTML file inside a sandboxed iframe (opaque origin): the bundle is emitted as a classic script at the end of `<body>` rather than a deferred `type="module"` script, no dynamic `import()` or URL resolution against the document URL remains (so `blob:` and `srcdoc` hosts work), and all storage goes through `src/storage.js`, which falls back to in-memory state when `localStorage` is blocked. A small inline script at the top of `index.html` (both builds) shows a visible error panel if a script fails, instead of a blank page.

## Editing content

All content is static data; no code changes are needed.

- **Story entry page:** the first screen is the KPN story "One day. One network." (`src/content/kpn-story-experience.html`, authored separately and kept as is). `src/main.js` loads it as a string (`?raw`), swaps its external logo URL for the app's own logo and shows it in an `iframe srcdoc` inside the `#intro` view of `index.html`, under a bar with the logo, the EN | NL toggle and Disclaimer and above the green Enter button. The outer toggle and the story's own toggle stay in sync through `postMessage`; Enter removes the iframe (which stops the story) and only then boots the game. The only edits inside the story file are the block after `/*HOOK*/` (language sync, the "Offline version" footer line) and one CSS line hiding its Download button. Replace the file with a newer export and re-apply those two edits to update the story.
- **Use cases:** the KPN source data lives in `public/data/kpn-use-cases-en.json` and `public/data/kpn-use-cases-nl.json` (50 cases each, same ids in the same order). The schema is described in `docs/USE-CASE-SCHEMA.md`. The `credits` field is never displayed. Replace both files with a newer export to update the content.
- **Hand-polished scenarios:** `src/data/scenario-overrides.json` adds a colleague message, file lists with status tags and deliverable previews for selected cases (currently CON-01, GEN-01 and FIN-01). Anything not overridden is generated from the use-case fields. Dutch falls back to English per field.
- **Short scenario copy:** `src/data/scenario-short-en.json` and `src/data/scenario-short-nl.json` hold the plain-language lines the scenario player shows for every case (Act 1 scene line, the player's speech bubble, pain chips and goal; Act 4 done-when and why bullets). Lines are capped at 120 characters with no bracketed placeholders. The Dutch file is machine-drafted and should be reviewed by a native speaker. The Act 1 pixel scene itself is drawn by `src/scenario-scene.js` from the room tiles, the file count and words such as deadline or missing.
- **Chat vs Cowork explainer:** `src/content/intro.json` (the screens shown in the intro room).
- **Use Case Library, How to start and Responsible AI tabs:** these three panes follow the approved KPN use-case landing page design (same tokens, Segoe UI typography, card layout and section structure). The library cards are built from the KPN JSON by `src/doc-card.js` (prompt, See it run, Fit it into your work, How it works, Why Cowork with the Chat/Cowork toggle) and the pane shell (search, Try chips, department/role rail, more filters, active-filter chips, count) by `src/library-ui.js`. How to start is `src/start-pane.js`, Responsible AI is `src/governance-pane.js`; all EN/NL strings for the three panes live in `src/content/doc-strings.json`. Their CSS is the reference page's `card-styles` and `shell-styles` blocks, re-scoped under `.kpn-doc` so the pixel game keeps its own tokens (`src/styles/ref-cards.css`, `src/styles/ref-shell.css`), plus the KPN brand overrides in `src/styles/kpn-doc.css`. The reference page's "company landing" (the Choose-a-department tile grid shown when the Library opens with no search or filter) is adopted in src/library-ui.js; its separate opening screen with an embedded multi-megabyte preview is not.
- **Disclaimer dialog:** edit `src/content/pages.json` (one block per language).
- **How to play guide:** the six first-visit screens (reopened with the header Guide button or How to play in the bottom bar) are the `tutorial.*` strings in `src/i18n.js`.
- **UI strings and translations:** edit `src/i18n.js` (room names, scenario labels, comparison panel text).
- **Theme colors:** edit `public/theme.json` (KPN tokens by default; outline, wall, floor, accent, panel, marker, done, locked, ink and so on). It is loaded at runtime, so it can be changed in the deployed `dist/` without a rebuild. Site chrome tokens live at the top of `src/style.css`.
- **Logo, name and Cowork link:** `src/config.js` (`companyName`, `badge`, `logo`, `coworkUrl`); the logo file is `public/kpn-logo.svg`. `coworkUrl` is the target of every Open Cowork button and currently points to the generic Microsoft 365 Copilot entry point; replace it with KPN's Cowork entry URL when available.
- **Office map:** `src/data/office-map.json` is generated by `npm run build:map` (`scripts/build-map.mjs`). Department rooms fill the upper and middle floors, the General room (GEN cases) and the Chat vs Cowork room (explainer) sit on the right of the main corridor, and the functional rooms (lobby, print room, workspace, cafeteria, lounge) are scattered along the bottom.
- **NPCs and their tips:** `src/data/npcs.json` places the characters (room and look); every NPC can be talked to with E and gives one short Cowork usage tip from `src/data/npc-tips.json` (EN and NL, each with a `source` URL shown in the dialog). Tips are paraphrased from the official Microsoft pages listed under [NPC tip sources](#npc-tip-sources); add new tips there with a source, never invent product claims.

Check your edits with:

```sh
npm run validate    # use-case JSON (en + nl parity), scenario overrides and short copy
npm run check:map   # every use-case object is reachable on the map
```

Progress (completed case ids, "tried at work" flags), language and sound settings are stored in the browser's `localStorage`. Favourites (`favourites`, a list of case ids) and feedback (`feedback`, per case: stars 1-5, optional comment, date, language) are stored there too by `src/favfeedback.js`; they survive "Reset progress". Players can toggle a heart on any case in the game or the library; finishing a case opens a one-time five-star feedback dialog (`src/feedback-dialog.js`) and ratings can be changed from Act 4, a library card or My book. **My book** (`src/book-view.js`, shared by the game overlay and the library section) lists every favourited or rated case with All / Favourites / Rated filters and ends with a share bar: *Create share image* (a 1200x630 PNG drawn on a canvas by `src/share-image.js`, downloaded and copied to the clipboard when available), *Export CSV* (`id,title,department,favourite,stars,comment,date,lang`), *Copy summary* (plain text to the clipboard, `.txt` download as fallback) and *Clear book* (after confirmation). There is no backend: exports are generated in the browser.

## NPC tip sources

All NPC tips are short paraphrases of these Microsoft Learn and Microsoft Adoption pages (fetched November 2026). No text is copied verbatim.

Microsoft Learn:

- [Write an effective prompt (Training)](https://learn.microsoft.com/en-us/training/modules/write-effective-prompts-do-more-prompting/2-write-effective-prompt)
- [Review prompting best practices (Training)](https://learn.microsoft.com/en-us/training/modules/write-effective-prompts-do-more-prompting/3-review-prompting-best-practices)
- [Discover, share, and save prompts with Prompt Lab (Training)](https://learn.microsoft.com/en-us/training/modules/write-effective-prompts-do-more-prompting/4-discover-share-save-prompts-copilot-prompt-gallery)
- [Copilot Cowork overview](https://learn.microsoft.com/en-us/copilot/cowork/)
- [Get started with Copilot Cowork](https://learn.microsoft.com/en-us/copilot/cowork/get-started)
- [Use Copilot Cowork](https://learn.microsoft.com/en-us/copilot/cowork/use-cowork)
- [Best practices for Copilot Cowork](https://learn.microsoft.com/en-us/copilot/cowork/best-practices)
- [Copilot Cowork common questions](https://learn.microsoft.com/en-us/copilot/cowork/cowork-faq)
- [Data, Privacy, and Security for Microsoft Copilot](https://learn.microsoft.com/en-us/copilot/plan/microsoft-365-copilot-privacy)
- [Security for Microsoft Copilot](https://learn.microsoft.com/en-us/copilot/plan/security-microsoft-copilot)
- [What is Microsoft Copilot?](https://learn.microsoft.com/en-us/copilot/plan/copilot-overview)
- [Introduction to agents](https://learn.microsoft.com/en-us/agents/design-guidelines/intro-to-agents)

Microsoft Adoption:

- [Microsoft Copilot for AI users](https://adoption.microsoft.com/en-us/copilot/users/)
- [Microsoft 365 Copilot Cowork](https://adoption.microsoft.com/en-us/copilot/cowork/ai-user/)
- [Prompt Gallery](https://adoption.microsoft.com/en-us/copilot/prompt-gallery/)
- [Set guardrails before you scale your AI initiative](https://adoption.microsoft.com/en-gb/copilot/set-guardrails/)
- [Microsoft Copilot for Champions](https://adoption.microsoft.com/en-us/copilot/champions/)
- [Microsoft Champions Community](https://adoption.microsoft.com/en-us/champions-community/)

## Testing

Before a release, run `npm run validate`, `npm run check:map` and `npm run build`, then walk through `docs/SMOKE-CHECKLIST.md` on the deployed site.

## Deploy

`.github/workflows/deploy.yml` builds the site and publishes `dist/` to GitHub Pages on every push to `main` (or manually via "Run workflow"). The site is served under `/kpn-cowork-game/`; the build uses relative asset paths so no base-path change is needed.

One-time setup: in the repository, go to **Settings > Pages** and set **Source** to **GitHub Actions**.
