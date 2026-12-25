# Summit personal plan prototype

The owner approved one user-facing creation flow. From a single Add entry, people describe the action or outcome in their own words, choose how to track it, then confirm an editable plan. This standalone first pass opens immediately inside that entry. It uses in-memory demo data.

## Try it

From the repository root run `python3 -m http.server 4186 --bind 127.0.0.1`. Open <http://127.0.0.1:4186/docs/summit/review/create/>. The page uses the existing native fonts, mountain photograph and Summit mark. The page reads device safe-area insets when available.

Try “Drink more water,” review the 80 oz daily target, confirm, and add 8 oz. Advance one demo day to see the daily amount reset. Try “Make time for reading” and check off today. That single event also earns one of 30 distinct days. Advance the demo day to log another. “Finish my reading list” carries each finished book toward the yearly total. “Stretch after breakfast” shows a simple once-per-day action. Choose Back to edit a name, or start with your own text and select any tracking method manually.

## Design rationale

Native SummitApp at `2d3bf7717ea0e4dbcbdedc44f143ba3ff57d2244` opens a shared editor from separate Add habit and Add goal controls. The prototype brings the person's intention first. Examples lead straight into editable settings. A distinct-days target is available inside a check-off plan so a recurring action can support a destination with one entry. Free text supplies the plan name directly. The browser holds the demo in memory until reset or reload.

The approved principle concerns the user-facing flow. Exact labels, cadence controls, target periods, correction behavior, existing-goal linking, migration and storage mapping remain open. The yearly target illustrates a time frame. Calendar expiry and historical edits require separate design. See [the preceding review](../../tasks-tracking-review-03-04.md).

## Review evidence

Chromium 154 at 390 × 844 CSS pixels, 2× pixel density. The four screenshots in [screens](screens/) show the opening page, daily quantity editor, book target review and reading-day check-in. All four examples exercised edit, confirmation, logging and next-day progression. A keyboard pass at 320px covered free text, mode selection, edited targets and review. Physical safe-area behavior, native screen readers and device dictation still need device testing.
