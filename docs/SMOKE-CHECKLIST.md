# Manual smoke checklist

Run against the deployed GitHub Pages site (or `npm run preview`) in a desktop browser. Open the developer console first and keep it visible.

## Load
- [ ] The first screen is the KPN story entry page, not the game: a white bar with the KPN logo, an EN | NL toggle and a Disclaimer button; below it the "One day. One network." story fills a wide band and starts playing on its own (clock, "Chapter n / 11", headline, its own play/pause, chapter bars, speed, "n / 66 services discovered", All services and Sources); a thin black strip under it carries the Cowork-generated disclaimer and "Offline version"; then "Created with Copilot Cowork.", "Enter to explore Cowork use cases, getting-started guidance and governance.", a large green Enter button and the "Independent training reference" line. No game, header, tabs or first-visit dialog is shown yet.
- [ ] The outer NL button switches both the story (its own toggle follows) and the Enter section to Dutch; the story's own EN button switches the whole page back. Disclaimer opens the dialog with the Cowork-generated and not-endorsed sentences first.
- [ ] Enter removes the story page (its animation stops) and shows the normal app below; the story is shown again on the next reload.
- [ ] On first visit a department picker appears, followed by the six-screen "How to play" guide (movement and E, talking to colleagues for tips, yellow bubbles, the four acts, the Chat vs Cowork room, progress, taking a prompt to work). Next walks through it; the last button reads "Start playing"; Esc or x closes it at any time.
- [ ] The guide can be reopened with the green Guide button in the header (also from other tabs; it switches to the game) and with How to play in the bottom bar. It always restarts at screen 1.
- [ ] Page loads with no errors or warnings in the console.
- [ ] Header shows the KPN logo, "Cowork tutorial game", the Guide button and the Disclaimer button; fonts render as pixel/legible fonts (no fallback serif). The browser tab title is "KPN Cowork game".
- [ ] The office map renders on the canvas and the player is visible in the lobby at the bottom of the building. Room signs read Consumer, Business SME, Tailored Solutions, Business LCE, Network Ops & IT, Wholesale, People & Learning, Finance & Control, General and Chat vs Cowork.

## Tabs
- [ ] Five tabs are present: Tutorial Game, Use Case Library, Cowork task generator, How to start, Responsible AI.
- [ ] Clicking each tab shows only its panel; the selected tab is highlighted.
- [ ] How to start shows the hero with the mock Cowork run (steps light up, Approve completes it, Replay restarts), the Cowork vs Chat toggle, the five steps, Extend Cowork cards, the library folder (click the yellow folder: six pages fan out; hover or focus a page to preview it in the right card; its link switches tab) and the recurring-workflows ring (five stages auto-advance about every 4.5 s while on screen; hovering pauses, clicking a stage selects it and stops auto-advance; the marker dot and yellow pill move to the active stage). Responsible AI shows four groups (Data, Oversight, Region and cost, Limits), ten tiles, the two "off" tenant chips and the banner; hovering or focusing a tile lifts and tilts it and fades in the green pixel texture. Both panes switch to Dutch with NL.
- [ ] Disclaimer button opens the dialog; Close dismisses it.

## Language
- [ ] Open the menu in the bottom bar and switch to Dutch: tabs, bottom bar, library cards, scenario player and info pages are all translated (case titles come from the NL data file).
- [ ] Reload the page: Dutch is still selected.
- [ ] Switch back to English.

## Intro room
- [ ] The side panel starts with two clickable cards (Chat vs Cowork, Cowork task generator) and nudges new players to visit the Chat vs Cowork room first; clicking the nudge or the Chat vs Cowork card jumps the player next to the explainer and opens it. Case titles in the panel are clickable and open that scenario directly.
- [ ] Press E at the explainer object: the monitor overlay opens with the Chat vs Cowork introduction; Next walks through all screens; the last screen's button says Done and closes the overlay.
- [ ] After that, the nudge in the side panel disappears.

## Cowork task generator
- [ ] From the lobby, the generator room is directly to the right; its desk (or the panel card) opens the "Build your own Cowork task" dialog. The NPC in the room gives a Chat-vs-Cowork tip with a Microsoft Learn source.
- [ ] Generate with a one-word task shows the "describe your task" error; "Clean up my inbox: triage the unread mails, draft replies and archive the noise" matches *Inbox -> actions*; "Reconcile the supplier invoices against the purchase orders" matches *Reconciliation*; "please do stuff" shows the no-match guidance with the FAQ table and a "Copy a prompt to ask Copilot" button.
- [ ] The result table has Copilot Chat on the left and Copilot Cowork (green) on the right; the Speed row reads "Seconds to minutes ..." / "Minutes to hours ..."; nowhere are credits, prices, Light/Medium/Heavy tiers or hours-saved figures shown.
- [ ] Changing "How often?" to Scheduled adds a Trigger row and a "Run this [every ...]" constraint to the assignment without pressing Generate again (live update); ticking an output chip changes "What you get" and "Final result".
- [ ] Copy assignment shows "Copied!" and the clipboard holds the Goal/Inputs/Steps text; Open Copilot opens the Cowork link in a new tab; Sources expands to official Microsoft links only; the disclaimer line is present.
- [ ] The heart saves the task into My book as "Custom task" (also in Export CSV and the share image); its Play button reopens the generator with the same text.
- [ ] The "Cowork task generator" tab shows the KPN-style page: green hero band with the "Chat answers. Cowork finishes." sticker, white form card overlapping the hero, pill chips that fill yellow when selected, segmented "How often?" pills, lime "Generate comparison" + outlined "Clear"; the result shows two cards side by side at >= 1024px (Cowork with a "Recommended" pill), the assignment card with Copy / Open Copilot / Save to My book, Sources and the disclaimer. Library > "Build your own Cowork task" tile and a custom task's Play button in My book (Library side) switch to this tab. EN/NL switches labels (NL assignment starts with "Doel:").
- [ ] In the game the generator dialog is the same width/height class as the Map and My book dialogs (min(900px, 94vw), 86vh, 3px borders, Jersey 10 labels) and scrolls inside itself at 1280x720; no page scroll on the Tutorial Game tab from 1280x720 to 1920x1080.

## Copy fallback
- [ ] In a sandboxed iframe without clipboard permission (or with `window.__forceCopyFallback = true` in the console), every Copy button opens a panel with the text selected and a "Press Ctrl+C / Cmd+C" hint instead of a false "Copied!".

## Scenario player
- [ ] Walk next to a use-case object and press E: a large monitor overlay opens over the map (not a side card). Movement is blocked while it is open.
- [ ] Act 1 Situation: one short lead line (no paragraph), a pixel scene of the situation (office floor in the room's colours, player at a desk, folders with "?" marks, a clock with a red "!" when a deadline is mentioned, a red badge when something is missing), a "Your role" name tag, the player's one-line speech bubble next to the pixel portrait, up to three red pain chips, a green "You need" goal strip and the file icons coloured per app (Word blue, Excel green, PowerPoint orange, Outlook, Teams purple) each with a short status tag under its name. No bracketed placeholders anywhere.
- [ ] Act 2 Prompt: the Cowork prompt types itself; the Next button reads Skip while typing and finishes the text instantly; a Cowork reply bubble follows; "The Cowork prompt" expands the labelled prompt (Outcome, Inputs, Done when, Constraints, Approval) as real text with highlighted [placeholders], never "[object ...]". A green "Take it to work" box with Copy prompt and Open Cowork appears once typing has finished. The player never has to type or choose anything.
- [ ] Act 3 Run: steps light up one by one with a progress bar; the approval step shows a highlighted approval card with a one-line hint (no long approval paragraph); Next reads "Approve and continue" and is disabled until the steps have finished.
- [ ] Act 4 Outcome: a "Scenario completed" banner, a mock deliverable window (Word/Excel/PowerPoint/Outlook/Teams per case), a "Done when" checklist of at most three short lines, "Why this matters" as one bold verdict line plus at most three short bullets (no paragraph, no bracketed placeholders, no block longer than about 220 characters), the "Take it to work" box (Copy prompt, Open Cowork) in the right column and the two-column Chat vs Cowork comparison (Copilot Chat on the left, Cowork in green on the right). No empty boxes in either column. Check FIN-02, CON-01 and GEN-01 in both EN and NL.
- [ ] Back returns to the previous act; Esc, the x button or clicking the backdrop closes the overlay. Arrow keys and Enter also advance.
- [ ] Reaching Act 4 marks the case complete: the room sign counter increases, a reward appears in the room and the bottom bar counter increases (out of 50).
- [ ] "I tried this at work" checkbox toggles and survives a reload. Copy prompt copies the full labelled prompt and the button reads "Copied!" for a moment; Open Cowork opens the Cowork link (`coworkUrl` in `src/config.js`) in a new tab.
- [ ] Check at least CON-01, GEN-01 and FIN-01 (hand-polished: named files, several messages, a specific deliverable), one unpolished case (template-generated content, e.g. LCE-02) and NOI-05 (two approval pauses).
- [ ] Act 1 scenes differ per case: NOI-01 shows server racks and a status panel, GEN-01 a meeting table with colleagues, FIN-03 spreadsheets on the wall with binder stacks, GEN-04 envelopes everywhere, PLA-03 a presentation screen and chairs, CON-01 a service counter with a queue, PLA-02 boxes and a trolley, LCE-04 a lone desk with folders. Reopening the same case shows the identical picture.
- [ ] Act 4 shows a smaller "after" picture of the same room above the deliverable: no folders / envelopes / tickets, output icons matching the case's apps (Word page, slide, Excel grid, sent mail, Teams card) and a green check in the corner; no red badges remain.

## Favourites and feedback
- [ ] The heart in the scenario header toggles a favourite (filled red when on) and stays on across all four acts; the Tasks panel shows "1 favourite case" with "Browse favourites" and "Open My book" buttons.
- [ ] Finish a case (Finish on Act 4): the "How was this case?" pixel dialog opens once. Submit is disabled until a star is chosen; arrow keys / digits 1-5 pick stars; the comment is optional. "Skip for now", Esc, the x button and the backdrop all dismiss it without a rating.
- [ ] Submit 4 stars with a comment: Act 4 of the same case now shows the four stars with a "Change rating" button, the Tasks panel shows "1 case rated" with "Browse ratings", and finishing the case again does not reopen the dialog.
- [ ] Library: hearts on every card, a "Favourites only" option at the top of the rail with a count, a Favourites tile on the department grid when there is at least one favourite, and a removable Favourites chip while the filter is on. Unticking the heart on a card removes it from the filtered list; clearing the filter returns to the grid.
- [ ] Rated cards show your stars with "Change rating"; unrated cards show "Not rated yet" with "Rate". Rate opens the same dialog pre-filled; a new rating repaints the card at once. In Dutch the labels read "Alleen favorieten", "Beoordelen".

## My book and the share bar
- [ ] Game: the bottom bar has a "My book" button (also reachable from the Tasks panel buttons). The pixel overlay shows a summary line ("2 favourites · 1 rated · average 4/5"), All / Favourites / Rated filter tabs with counts, and one card per favourited or rated case: id, department, title, your stars with date, your comment in a quote box, and Play / Rate (again) / Unfavourite buttons. Play closes the book and opens that scenario.
- [ ] Below the cards, a dashed rule then four pill buttons: red "Create share image", "Export CSV", "Copy summary" and, on a second row, "Clear book". All four are disabled while the book is empty.
- [ ] Create share image downloads `cowork-my-book-<date>.png` (1200x630, KPN green header, favourites list left, ratings with average right) and shows the toast "Image saved and copied" (or "Image saved" when the clipboard is unavailable).
- [ ] Export CSV downloads `cowork-my-book-<date>.csv` with header `id,title,department,favourite,stars,comment,date,lang` and one row per favourited or rated case (favourite = yes/no, stars empty when unrated).
- [ ] Copy summary puts a plain-text list (favourites, then ratings with stars and comments) on the clipboard and shows "Copied!"; when the clipboard is unavailable it downloads a `.txt` instead.
- [ ] Clear book asks for confirmation; Cancel keeps everything, "Yes, clear" empties favourites and feedback, the book shows its empty state and the pills are disabled.
- [ ] Library: the department landing has a "My book" tile with counts; the toolbar (top right) shows "N favourites · N rated" and an "Open My book" button. The My book section replaces the results with the same cards (kpn-doc style), filters and share bar; typing in search or picking a filter leaves it, Reset / All departments returns to the landing.
- [ ] Dutch: "Mijn boek", "Deelafbeelding maken", "CSV exporteren", "Samenvatting kopiëren", "Boek wissen".

## Library
- [ ] The Use Case Library opens on the "Choose a department" grid: eight department tiles (green / black / yellow fills, "5 use cases" each) under Business areas and one white General tile ("10 use cases"). Clicking Consumer shows its 5 cards with a Consumer chip and an "All departments" back link; removing the chip (or Reset) returns to the grid. Typing in search or ticking any filter also leaves the grid; "Show all use cases" lists all 50.
- [ ] With "Show all use cases" the library shows "50 of 50 use cases shown"; the search box narrows the list and shows title suggestions (clicking one opens that card); Try chips fill the search; ticking a Department or Role narrows the count and adds a removable chip; More filters reveals Workload, Scope, Capability and Execution mode; the Reset button in the empty state clears everything. No credits are shown anywhere.
- [ ] Opening a card shows the prompt with highlighted brackets, Copy prompt copies it ("Copied"), See it run opens the run dialog (steps appear one by one, Proposed / Check / Weak tabs, flags and "Show me all" reveal), Fit it into your work rewrites the prompt from the chips and fields, and Why Cowork toggles between Chat and Cowork lists with a verdict.
- [ ] Completed cases are marked as done.
- [ ] "Play scenario" on a card opens the Tutorial Game tab with the scenario player for that case.

## Game loop
- [ ] Move with arrow keys / WASD; the player cannot walk through walls or furniture.
- [ ] Click a floor tile (also in another room): a pulsing target marker appears and the player walks there along the corridors; pressing a movement key cancels the route. Clicking a wall or furniture shows a brief x and does nothing.
- [ ] Click a desk with a bubble: the player walks next to it and the scenario opens. Click an NPC: the player walks over and the tip dialog opens. Canvas clicks are ignored while any dialog is open.
- [ ] Tasks panel shows progress, unlocked rewards and the next recommended case.
- [ ] Today's tasks lists only "Start here" (the explainer) and "Required" (your department plus the general cases); there is no "Optional exploration" section.
- [ ] Map button shows the whole office: the lobby in the centre with Chat vs Cowork on its left and the Cowork task generator on its right, department rooms across the upper floors along branching corridors, General on the central spine, and the workspace, cafeteria, lounge and print room along the bottom. Every room's short name is drawn inside its rectangle; clicking a room on the map or its button in the list moves the player there (check a top-door room such as Finance and a left-door room such as General). The department picker shows an arrow to the chosen room's door. The How-to-play guide has a "Jump anywhere with the Map" step.
- [ ] Reload the page: progress and rewards are kept.

## Talking NPCs
- [ ] Walk next to any NPC (human, robot or creature; there is at least one in every room): the yellow E prompt appears above the NPC and the NPC turns to face you.
- [ ] Press E: a small speech dialog opens with the NPC's name (or Colleague / Office bot / Office critter), a portrait, one short Cowork tip and a "Source: Microsoft Learn" (or "Microsoft Adoption") link that opens the official page in a new tab. Movement is blocked while it is open.
- [ ] E, Enter, Esc, the x button or Thanks! closes the dialog and the game does not reopen it on the same key press.
- [ ] Talk to three NPCs in the same room: they give different tips. In Dutch the dialog shows "Collega" / "Bron:" / "Bedankt!" and a Dutch tip.
- [ ] Standing between a use-case desk and an NPC, E opens the scenario (desks win over NPCs).
- [ ] Debugging aid: open the site with `?debug` to get `window.__kpnGame` (`player`, `npcs`, `objects`, `map`) in the console.

## Reset
- [ ] Menu > Reset progress shows a confirmation.
- [ ] Cancel keeps all progress.
- [ ] "Yes, reset" clears completed cases and rewards; the counter returns to 0. Favourites and feedback are kept.

## Single-file build
- [ ] `npm run build:single` passes its self-contained check and writes `dist-single/index.html`.
- [ ] Double-clicking that file (file://, no server) shows the story entry page with the KPN logo (inlined, no network request) and, after Enter, the game; the Library landing opens; a scenario plays to Act 4 and the feedback dialog appears; My book opens and Create share image / Export CSV produce files.
- [ ] Browser devtools show no requests other than the file itself.
- [ ] The file also runs when a hosting site embeds it in a sandboxed iframe (`sandbox="allow-scripts"`, opaque origin, no localStorage): the entry page, story, Enter and game render; favourites, ratings and My book work for the session (not persisted). If a script fails, a white "KPN Cowork game could not start" panel with the error appears instead of a blank page.
- [ ] The file also survives a host that rewrites it by string insertion (VibeHub: `<base href>` after `<head>`, a script before the first `</head>`, a toolbar `<style>`/`<script>` before the first `</body>`): `npm run build:single` prints "structural tags <head x1, </head> x1, <body x1, </body> x1, </html> x1; no structural tags inside inline scripts", and the uploaded page shows the entry page with the KPN logo rather than "Unexpected end of input".
- [ ] The KPN logo is real inline `<svg>` markup everywhere (entry bar, story top-left, story chapter 11 centre, game header, all page tabs): devtools show no `<img>` element, no `data:` image and no request to `static.kpn.com`; it still renders offline, under `<base href>` rewriting and under a `Content-Security-Policy: img-src 'self'` header. The story footer reads "Works offline - external links open on request" and its Sources note says the logo file is embedded in the page.

## Final
- [ ] Console still has no errors after all steps above.
