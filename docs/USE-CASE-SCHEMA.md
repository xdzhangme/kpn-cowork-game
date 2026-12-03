# Use Case Data Schema

Implements the content model of PRD section 5 and the data contract of section 6.

- Data files: `public/data/kpn-use-cases-en.json` and `public/data/kpn-use-cases-nl.json` (one JSON array each, one entry per use case, same ids in the same order). They are KPN's exported use-case library and are treated as the source of truth; do not hand-edit them in this repo, replace them with a newer export.
- Loaded at runtime by `src/usecases.js`, which merges both languages into one record per case and exposes `text(uc)` for the current language.
- Shared by the Library tab, the game objects and the scenario player. Map objects reference a use case by `id`.
- Hand-polished scenario content lives separately in `src/data/scenario-overrides.json`; plain-language short copy for all 50 cases lives in `src/data/scenario-short-en.json` / `-nl.json` (see below).
- Validate with `npm run validate` (`scripts/validate-use-cases.mjs`). It checks required fields, enum values, duplicate ids, en/nl parity (same ids, order, department, workload, step count), at least one `pause` step per case, that overrides reference known ids with the documented shape and length limits, and that the short copy covers every id with no line over 120 characters and no `[placeholders]`.

## Use case fields (per language file)

| Field | Type | Shown as |
| --- | --- | --- |
| `id` | `ABC-01` style, unique | Object binding, deep links, progress key |
| `icon` | string (emoji) | Card and object icon |
| `title`, `hook` | string | Title and one-line hook |
| `department` | one of the 8 KPN departments, or `null` for GEN cases | Room assignment and department chip |
| `roles` | string[] | Roles line; `roles[0]` is the sender of the first situation message |
| `workload` | `Light`, `Medium`, `Heavy` | Chip |
| `executionMode` | `On-demand` | Chip |
| `collaborationScope` | `Personal`, `Group`, `Cross-team` | Chip |
| `capabilities` | subset of `Word`, `Excel`, `PowerPoint`, `Outlook`, `Teams`, `HTML`, `Dashboard` | Chips; first entry picks the deliverable preview window |
| `situation` | string | Library card only; Act 1 uses the short copy (see below) |
| `prompt.outcome`, `prompt.inputs`, `prompt.doneWhen`, `prompt.constraints`, `prompt.approval` | string | Full prompt (Act 2), done-when checklist and approval pause (Acts 3-4) |
| `safety.sources[]` | `{name, detail}` | Act 1 file icons (kind inferred from the name) |
| `run.userMsg`, `run.coworkMsg` | string | Act 2 typewriter prompt and Cowork reply |
| `run.steps[]` | `{text, note?, pause?}` | Act 3 steps; `pause: true` shows the approval card |
| `run.good` | `{title, items[{text, src}], gap, notTouched, ask, why}` | Act 4 deliverable preview (fallback when not overridden) |
| `fit`, `how`, `why` | objects | Library card sections; `why.chat/cowork` feed the Chat vs Cowork panel |
| `credits` | number | **Never displayed** (qualitative value only) |

Departments: `Consumer`, `Business - SME`, `Business - Tailored Solutions`, `Business - LCE`, `Network, Operations & IT (NOI)`, `Wholesale`, `People, Learning & Adoption`, `Finance, Tax & Business Control`. `src/usecases.js` maps them to room ids (`con`, `sme`, `tso`, `lce`, `noi`, `who`, `pla`, `fin`, `general`).

## Scenario overrides (`src/data/scenario-overrides.json`)

An object keyed by use-case id. Each id has optional `en` and `nl` blocks; every field is optional and falls back to the generated template (Dutch falls back to English for the whole block when `nl` is absent).

```json
{
  "CON-01": {
    "en": {
      "situation": {
        "lead": "Monday morning on the technical service desk...",
        "files": [{ "name": "contact-reasons_oct.xlsx", "detail": "4,120 rows", "kind": "excel", "tag": "4,120 rows" }],
        "messages": [{ "from": "Team lead", "kind": "them", "text": "..." }]
      },
      "outcome": {
        "kind": "word",
        "title": "Customer issue signal brief, October",
        "fileName": "Customer-issue-signal-brief_Oct.docx",
        "lines": [{ "text": "1. WiFi drops after a router restart: 412 contacts", "src": "contact-reasons_oct.xlsx" }]
      }
    }
  }
}
```

- `messages[].kind`: `them` (colleague), `you` (the player) or `cowork`. Act 1 shows at most one colleague bubble; the player's own line comes from the short copy (below).
- `files[].kind` and `outcome.kind`: `word`, `excel`, `powerpoint`, `outlook`, `teams` or `file`. `files[].tag` is the one-or-two-word status shown under the icon in Act 1 (otherwise guessed from the name).
- `situation.lead` must stay under 100 characters and `messages[].text` under 75; the validator enforces this.
- Keys starting with `$` (such as `$comment`) are ignored.

## Short copy (`src/data/scenario-short-en.json`, `src/data/scenario-short-nl.json`)

Plain-language copy for every use case, written by hand so the scenario player never shows a paragraph. The KPN source JSON stays untouched. One entry per id, same ids in both languages (the Dutch file is machine-drafted and should be reviewed by a native speaker):

```json
{
  "FIN-02": {
    "goal": "One Excel register: complete, partial or missing per control.",
    "scene": "Evidence sits in separate folders. Nobody knows what is still missing.",
    "you": "I collect control evidence every quarter. The files are everywhere.",
    "tags": ["4 folders", "no sign-off dates", "audit ahead"],
    "done": ["One row per control with status and gap", "Summary tab with the counts", "Draft evidence request per owner, not sent"],
    "why": ["Each status names its evidence file", "Missing dates say 'not recorded', never guessed", "You review one register"]
  }
}
```

| Field | Where it shows |
|---|---|
| `scene` | Act 1 lead line above the pixel scene |
| `you` | Act 1 speech bubble next to the player portrait |
| `tags` (max 3) | Act 1 red "pain" chips; words such as *folders*, *deadline*, *missing* also drive the props drawn in the scene |
| `goal` | Act 1 "You need" strip |
| `done` (max 3) | Act 4 "Done when" checklist |
| `why` (max 3) | Act 4 "Why this matters" bullets (the bold line above them is `why.coworkVerdict` from the source JSON) |

Every line is capped at 120 characters and may not contain `[bracketed placeholders]`; `npm run validate` checks both files.
