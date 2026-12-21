# Cricket Views

A responsive, zero-backend web dashboard that summarizes our `Team`'s `Season` performance, competition `Ladder`, `Last Match Result` (with next upcoming match preview), `Leaderboard` cards, and official PlayHQ `Season Statistics` combined with team-tracked `Manual Tallies`.

Published via GitHub Pages at **`https://haggis-breath.github.io/cricket_views/`**.

---

## Quick Weekly Update Workflow

After each round, update the dashboard in four steps:

### 1. Drop the PlayHQ CSV exports into the repository root

Export the two latest CSV files for the `Season` from the PlayHQ admin portal and save them in the repository root with date-stamped filenames:

1. **Match Results CSV** as `YYYY-MM-DD-match-results.csv` (powers the `Last Match Result` and next `UPCOMING` match callout)
2. **Combined Batting, Bowling & Fielding CSV** as `YYYY-MM-DD-combined-batting-bowling-fielding.csv` (powers `Season Statistics` and PlayHQ `Leaderboard` metrics)

No code changes are needed: the dashboard automatically uses the newest date-stamped file of each type, so the filename date must be the export date in `YYYY-MM-DD` form.

> **Note:** Keep the `2026-10-23-*.csv` files. They are fixed test fixtures used by the tests, not live data. Older weekly exports can be deleted once replaced.

### 2. Update `data/season.json`

Open `data/season.json` and update:

- **`Last Match Result` selection (`season`)**:
  - Nothing to do each week. The dashboard picks the most recent non-upcoming match from the Match Results CSV, and takes the "Last updated" label from it too. To pin a different match, set the optional `"selectedLastMatchDate"` field (e.g., `"2026-10-17"`).
- **Competition `Ladder` (`ladder`)**:
  - Update each team's `"position"`, `"played"`, `"won"`, `"lost"`, `"drawnOrNoResult"`, `"points"`, and `"nrr"` (net run rate, shown as `NRR`) from the current PlayHQ `Ladder`. Rows are displayed in `"position"` order, so copy positions exactly as PlayHQ shows them.
  - If PlayHQ's points for a team aren't 3 per win, 1 per loss and 2 per draw or no result (a penalty, for example), add `"pointsAdjustment"` with the difference (e.g., `-2`) to that row.
- **`Manual Tallies` (`manualTallies`)**:
  - Update `"droppedCatches"` per player (merges into the Fielding `Season Statistics` table as `Drops` and powers the **Butterfingers** `Leaderboard` card).
  - Add one entry per round holding only that round's drops. The dashboard adds up the `Season` totals. Every played round needs an entry, so use `{}` for a round with no drops.
  - Player names can be written in either `"Last, First"` or `"First Last"` format (case-insensitive). If you use a name that differs from PlayHQ's, add it to `"nicknames"`.
  - To track additional custom `Manual Tallies` on the `Leaderboard`, add another key alongside `"droppedCatches"`, by round or as plain player totals. Each extra key becomes its own `Leaderboard` card, titled from the key name (`"finesTin"` → **Fines Tin**):
    ```json
    "manualTallies": {
      "droppedCatches": {
        "Rounds 1-6": { "Craig Hearnden": 4, "Moffat, Andrew": 2 },
        "Round 7": { "Ty Cameron": 1 },
        "Round 8": {}
      },
      "finesTin": {
        "Thomas Peeters": 3,
        "Kale Hook": 1
      }
    },
    "nicknames": {
      "Ty Cameron": "Tyran Cameron"
    }
    ```

### 3. Check the data

```bash
npm run check-data
```

This lists anything wrong with the round's data: a CSV that isn't the expected export, the two CSVs having different dates, a tally name that isn't in PlayHQ, a played round with no drops entry, a missing or misplaced ladder team, ladder rows that don't add up, or a ladder that disagrees with our match results. The same check runs as part of `npm test`, so a mistake stops the deploy and the live site stays as it was.

### 4. Commit and push to `main`

```bash
git add .
git commit -m "chore: update Round X stats and ladder"
git push origin main
```

Pushing to `main` triggers the `.github/workflows/deploy.yml` GitHub Actions workflow, which runs `npm run typecheck`, `npm test`, and `npm run build` before automatically publishing the static `./dist` artifact to GitHub Pages.

> **Note:** The repository's Pages source must be set to **GitHub Actions** (Settings → Pages → Build and deployment → Source). If it is set to "Deploy from a branch", GitHub publishes the raw source instead of `./dist` and the site renders as a blank page.

---

## Local Development

```bash
# Install dependencies
npm install

# Start the local dev server
npm run dev

# Run typechecking
npm run typecheck

# Run the automated test suite
npm test

# Build the production static bundle (configured with base: '/cricket_views/')
npm run build
```
