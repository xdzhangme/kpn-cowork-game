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

`npm run build:single` writes one self-contained `dist-single/index.html` that opens by double-click from `file://`, with no server: JS, CSS, the pixel fonts and the KPN logo are inlined, and the data the normal build fetches at runtime (the 50 KPN use cases in both languages and `theme.json`) is bundled in through the `virtual:bundled-data` module in `vite.config.js`. `scripts/check-single.mjs` fails the build if any external reference or `fetch()` remains, if a structural HTML tag appears inside an inline script, or if the logo is not inline (`static.kpn.com`, a leftover placeholder, an `<img>` with a non-`data:` src or fewer than two inline logo `<svg>` elements). Favourites, feedback and progress still persist in the browser's localStorage, scoped to the file location. The file is about 1.8 MB and is not committed; share it as an attachment when a hosted link is not an option.

The single file is also built to survive hosting sites that show an uploaded HTML file inside a sandboxed iframe (opaque origin): the bundle is emitted as a classic script at the end of `<body>` rather than a deferred `type="module"` script, no dynamic `import()` or URL resolution against the document URL remains (so `blob:` and `srcdoc` hosts work), and all storage goes through `src/storage.js`, which falls back to in-memory state when `localStorage` is blocked. A small inline script at the top of `index.html` (both builds) shows a visible error panel if a script fails, instead of a blank page. Some hosts (VibeHub) also rewrite the uploaded file by plain string insertion: a `<base>` after `<head>` and their own `<script>` / `<style>` before the *first* `</head>` and `</body>`. Because the bundle embeds whole HTML documents as JS strings (the story page, SVG markup), the single build escapes every `<script`, `</script`, `<head`, `<body`, `<html`, `<style` and `<!--` inside inline script text as `\x3C...` (`scripts/inline-script-escape.mjs`, applied in `vite.config.js`), so the file contains exactly one real `<head>`, `</head>`, `<body>`, `</body>` and `</html>`; `scripts/check-single.mjs` fails the build if that invariant breaks.

## Editing content

All content is static data; no code changes are needed.

- **Story entry page:** the first screen is the KPN story "One day. One network." (`src/content/kpn-story-experience.html`, authored separately and kept as is). `src/main.js` loads it as a string (`?raw`) and shows it in an `iframe srcdoc` inside the `#intro` view of `index.html`, under a bar with the logo, the EN | NL toggle and Disclaimer and above the green Enter button. The story's two logo slots are `<!--KPN_LOGO_SVG-->` placeholders filled with the inline SVG at build time (see Logo below), so the story needs no network. The outer toggle and the story's own toggle stay in sync through `postMessage`; Enter removes the iframe (which stops the story) and only then boots the game. The only edits inside the story file are the block after `/*HOOK*/` (language sync), the two logo placeholders with their CSS, the "Works offline" footer line, the Sources note on the logo and one CSS line hiding its Download button. Replace the file with a newer export and re-apply those edits to update the story.
- **Use cases:** the KPN source data lives in `public/data/kpn-use-cases-en.json` and `public/data/kpn-use-cases-nl.json` (50 cases each, same ids in the same order). The schema is described in `docs/USE-CASE-SCHEMA.md`. The `credits` field is never displayed. Replace both files with a newer export to update the content.
- **Hand-polished scenarios:** `src/data/scenario-overrides.json` adds a colleague message, file lists with status tags and deliverable previews for selected cases (currently CON-01, GEN-01 and FIN-01). Anything not overridden is generated from the use-case fields. Dutch falls back to English per field.
- **Short scenario copy:** `src/data/scenario-short-en.json` and `src/data/scenario-short-nl.json` hold the plain-language lines the scenario player shows for every case (Act 1 scene line, the player's speech bubble, pain chips and goal; Act 4 done-when and why bullets). Lines are capped at 120 characters with no bracketed placeholders. The Dutch file is machine-drafted and should be reviewed by a native speaker. The Act 1 pixel scene itself is drawn by `src/scenario-scene.js` from the room tiles, the file count and words such as deadline or missing.
- **Chat vs Cowork explainer:** `src/content/intro.json` (the screens shown in the intro room).
- **Use Case Library, Cowork task generator, How to start and Responsible AI tabs:** these four panes follow the approved KPN use-case landing page design (same tokens, Segoe UI typography, card layout and section structure). The library cards are built from the KPN JSON by `src/doc-card.js` (prompt, See it run, Fit it into your work, How it works, Why Cowork with the Chat/Cowork toggle) and the pane shell (search, Try chips, department/role rail, more filters, active-filter chips, count) by `src/library-ui.js`. How to start is `src/start-pane.js`, Responsible AI is `src/governance-pane.js`; all EN/NL strings for the three panes live in `src/content/doc-strings.json`. Their CSS is the reference page's `card-styles` and `shell-styles` blocks, re-scoped under `.kpn-doc` so the pixel game keeps its own tokens (`src/styles/ref-cards.css`, `src/styles/ref-shell.css`), plus the KPN brand overrides in `src/styles/kpn-doc.css`. The reference page's "company landing" (the Choose-a-department tile grid shown when the Library opens with no search or filter) is adopted in src/library-ui.js; its separate opening screen with an embedded multi-megabyte preview is not.
- **Disclaimer dialog:** edit `src/content/pages.json` (one block per language).
- **How to play guide:** the seven first-visit screens (reopened with the header Guide button or How to play in the bottom bar) are the `tutorial.*` strings in `src/i18n.js`.
- **UI strings and translations:** edit `src/i18n.js` (room names, scenario labels, comparison panel text).
- **Theme colors:** edit `public/theme.json` (KPN tokens by default; outline, wall, floor, accent, panel, marker, done, locked, ink and so on). It is loaded at runtime, so it can be changed in the deployed `dist/` without a rebuild. Site chrome tokens live at the top of `src/style.css`.
- **Logo, name and Cowork link:** `src/config.js` (`companyName`, `badge`, `logo`, `coworkUrl`); the logo file is `public/kpn-logo.svg`. The logo is never loaded over the network: `scripts/kpn-logo-inline.mjs` (a Vite plugin registered first in `vite.config.js`) reads that file at build time, strips its XML prolog, comments, `<style>` and ids, turns class fills into `fill` attributes and substitutes the markup for every `<!--KPN_LOGO_SVG ...-->` placeholder in `index.html` and in `?raw` HTML modules such as the story page, as a real `<svg role="img" aria-label="KPN">` element with the placeholder's attributes (`class`, `id`, `width`, `height`). This works identically in dev, the hosted build and the single file, needs no `<img>`, `data:` URI or external host, and therefore also survives `<base href>` rewriting and a strict `img-src` Content Security Policy. To change the logo, replace `public/kpn-logo.svg` (plain paths, no scripts or embedded images) and rebuild. `coworkUrl` is the target of every Open Cowork button and currently points to the generic Microsoft 365 Copilot entry point; replace it with KPN's Cowork entry URL when available.
- **Office map:** `src/data/office-map.json` is generated by `npm run build:map` (`scripts/build-map.mjs`). The lobby (spawn point) sits in the centre band of the map with the Chat vs Cowork room (explainer) on its left and the Cowork task generator room on its right, so a new player sees both from the start. Department rooms fill the upper floors, the General room (GEN cases) sits on the central spine, and the functional rooms (print room, workspace, cafeteria, lounge) line the bottom band. The Map overlay (bottom bar) supports click-to-jump to any room.
- **Cowork task generator:** `src/data/generator-archetypes.json` holds the ten task archetypes, the official source list, the trigger / input / output / rule chips and the FAQ rows; `src/generator.js` is the local rule engine and `src/generator-ui.js` the form (see [Cowork task generator](#cowork-task-generator)). Run `node scripts/test-generator.mjs` after editing.
- **NPCs and their tips:** `src/data/npcs.json` places the characters (room and look); every NPC can be talked to with E and gives one short Cowork usage tip from `src/data/npc-tips.json` (EN and NL, each with a `source` URL shown in the dialog). Tips are paraphrased from the official Microsoft pages listed under [NPC tip sources](#npc-tip-sources); add new tips there with a source, never invent product claims.

Check your edits with:

```sh
npm run validate    # use-case JSON (en + nl parity), scenario overrides and short copy
npm run check:map   # every use-case object is reachable on the map
```

Progress (completed case ids, "tried at work" flags), language and sound settings are stored in the browser's `localStorage`. Favourites (`favourites`, a list of case ids) and feedback (`feedback`, per case: stars 1-5, optional comment, date, language) are stored there too by `src/favfeedback.js`; they survive "Reset progress". Players can toggle a heart on any case in the game or the library; finishing a case opens a one-time five-star feedback dialog (`src/feedback-dialog.js`) and ratings can be changed from Act 4, a library card or My book. **My book** (`src/book-view.js`, shared by the game overlay and the library section) lists every favourited or rated case with All / Favourites / Rated filters and ends with a share bar: *Create share image* (a 1200x630 PNG drawn on a canvas by `src/share-image.js`, downloaded and copied to the clipboard when available), *Export CSV* (`id,title,department,favourite,stars,comment,date,lang`), *Copy summary* (plain text to the clipboard, `.txt` download as fallback) and *Clear book* (after confirmation). There is no backend: exports are generated in the browser.

Copying uses one shared helper, `src/clipboard.js`: `navigator.clipboard.writeText`, then `document.execCommand('copy')` through a hidden textarea, and finally a read-only panel with the text already selected and a "Press Ctrl+C / Cmd+C" hint when neither is allowed (for example inside a sandboxed iframe). "Copied!" is only shown when the write really succeeded.

## Cowork task generator

The **Cowork task generator** has two entries that share one logic module (`src/generator.js`) and one form module (`src/generator-ui.js`): the pixel dialog opened from the generator room next to the lobby (or the side-panel card), and the top-level **Cowork task generator** page tab next to the Use Case Library (`src/generator-pane.js`; the Library's "Build your own Cowork task" tile and a custom task's Play button in My book jump to it). Free text comes first ("What do you want to get done?"); the optional controls are department, output chips, how often it runs (on demand / scheduled / when an email or Teams message arrives) and the inputs you have. The result updates live while you type: a Copilot Chat vs Copilot Cowork comparison (two cards on the page tab, a table in the game; rows what it is, best for, speed, how you would do it, what you get, trigger; Cowork carries a "Recommended" pill when an archetype matched), official example quotes, a ready-to-paste Cowork assignment (Goal / Inputs / Steps / Checkpoints & approvals / Final result / Constraints, with `[brackets]` for unknowns), Copy assignment, Open Copilot and a heart that saves the task into My book as a "Custom task" (it also appears in the CSV and the share image).

Everything runs locally in the browser (`src/generator.js`, no network). Keyword and chip matching picks one of ten archetypes; if nothing scores above the threshold the form shows the general FAQ comparison and a prompt you can paste into Copilot to assess the task yourself.

| Archetype | Typical ask |
|---|---|
| Brief | one-page summary or briefing from several sources |
| Pack | document + analysis + deck, audience-tailored comms, extract the relevant sections |
| Review / readiness | check a draft, contract or plan for gaps, conflicts and readiness |
| Reconciliation / compare | match two lists, flag discrepancies, month-end style checks |
| Research -> decision | compare options and recommend one with a decision memo |
| Inbox -> actions | triage mail or chats, draft replies, sort and archive |
| Meeting pack | prepare, recap or schedule meetings (agenda, pre-read, follow-ups) |
| Status digest / report | recurring status update for a group |
| Interactive dashboard / app | build a dashboard or small app from data |
| Workspace setup / organise | folders, naming, handover documents, clean-up |

**Official-source policy.** Every sentence about what Chat or Cowork does, every example quote and every link in the Sources list comes from official Microsoft pages only: the [Cowork FAQ](https://learn.microsoft.com/en-us/copilot/cowork/cowork-faq), the [Cowork overview](https://learn.microsoft.com/en-us/copilot/cowork/), [Use Cowork](https://learn.microsoft.com/en-us/copilot/cowork/use-cowork), the [Cowork product page](https://www.microsoft.com/en-us/copilot/features/cowork), the Microsoft 365 blog announcements and the Microsoft Adoption Cowork task packs. Speed wording is limited to the FAQ ranges ("seconds to minutes" for Chat, "minutes to hours" for Cowork). The generator never shows credits, prices, workload tiers or invented time savings, and every result carries the line "Comparison generated locally from official Microsoft descriptions; not a Microsoft estimate." `scripts/test-generator.mjs` enforces the forbidden vocabulary and the source domains.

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

Before a release, run `npm run validate`, `npm run check:map`, `node scripts/test-generator.mjs` and `npm run build`, then walk through `docs/SMOKE-CHECKLIST.md` on the deployed site.

## Deploy

`.github/workflows/deploy.yml` builds the site and publishes `dist/` to GitHub Pages on every push to `main` (or manually via "Run workflow"). The site is served under `/kpn-cowork-game/`; the build uses relative asset paths so no base-path change is needed.

One-time setup: in the repository, go to **Settings > Pages** and set **Source** to **GitHub Actions**.
