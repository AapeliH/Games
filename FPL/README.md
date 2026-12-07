# FPL League Dashboard

A weekly look at your Fantasy Premier League mini-leagues: who won each gameweek, what they played, and where everyone stands. All data comes from the official FPL API.

## Using the page

- **League** – the dropdown on the left switches between leagues.
- **Gameweek** – use the arrows or the dropdown on the right, or click a row in *Previous weeks' winners*. Everything on the page follows the gameweek you pick.
- **Share a view** – the address bar updates as you browse, for example `#league=96638&gw=5`. Copy the address to link a specific league and week. Without it, the page opens the first league at the latest gameweek.
- **ⓘ button** – the **i** at the top right of the page shows a short version of this guide.

## What you see

| Part | What it shows |
|---|---|
| **Status bar** | Left: *GW 13: Live* until FPL has locked the week's points, then *GW 13: Finished*. Right: *Matches* counts finished fixtures, for example *Live 5/10* and later *Finished 10/10*. |
| **GW Top 3** | The highest scores of the week. Managers on the same score share a rank. |
| **Most captained** | The most popular captain picks in the league. |
| **Top transfers in / out** | The most transferred players of the week, with how many managers in the league made the move. |
| **Winner's team** | The week's winner on a pitch: points per player, **C** and **V** armbands, the bench below, and a badge for any chip they played. |
| **Previous weeks' winners** | Collapsed by default. Winner, team and points for every gameweek so far, newest first. Click a row to open that week. |
| **League status** | Collapsed by default. The table as it stood *after* the selected gameweek: rank, that week's points, total points and the chips each manager has. |

### Ties

If managers tie for the top score they are shown as **joint winners**: both are listed in the winners table, and the buttons above the pitch switch between their teams. No tie-break rule is applied.

### Points and transfer hits

The *league status* table uses points **after transfer hits** (the same totals FPL shows in the league table). Top 3 and the winners table use the week's points before hits; so far this has not changed any gameweek winner.

### Chips

Each chip (Wildcard, Free Hit, Bench Boost, Triple Captain) can be used once in GW1–19 and once more in GW20–38. In *league status*:

- **purple** chips can still be played from the next gameweek on,
- **green** chips were played in the selected gameweek,
- a dash means the manager has no chips left in the current half of the season.

## How often is the data updated?

Automatically, at these times (**Finnish time**):

- every day at **00:00** and **21:00**
- on **Saturdays and Sundays** also at **14:00**, **16:00** and **18:00**

Things to know:

- Updates can arrive **late, sometimes by several hours**. GitHub runs scheduled jobs on a best-effort basis, so the workflow checks every hour and catches up on a missed slot.
- The **Updated** time under the page title is when the data last *actually changed*, not when it was last checked.
- Scores during a live gameweek are **provisional**. Bonus points are confirmed after the last match, and FPL locks the week's points some time after that, usually by the next day. When the status bar says *GW: Finished*, the points are final.
- If the page looks out of date, reload it (**Cmd + Shift + R** on a Mac, **Ctrl + F5** on Windows).

---

## For maintainers

### How it works

The page is a static site served by GitHub Pages. It has no server: a scheduled GitHub Action fetches the data and commits it as JSON files, and the page reads those files.

```
FPL/
├── index.html                 the dashboard
├── update_data.py             fetches data from the FPL API (Python, standard library only)
└── data/
    ├── leagues.json           leagues offered in the picker
    ├── players.json           player names, club codes, chip rules (shared)
    └── <league id>/
        ├── league.json        managers, standings, points per gameweek, chips played
        └── gw<N>.json         one file per gameweek: captains, transfers, chips, winners' rosters, status
.github/workflows/update-fpl.yml   the schedule
```

A `gw<N>.json` file is rebuilt on every run until FPL has locked that gameweek's points. After that it is frozen and never fetched again, so normal runs only touch the current gameweek.

### Update schedule

GitHub's scheduler is best-effort and was seen skipping triggers and starting runs about 4 hours late, so the workflow triggers every hour. Its first step checks the real Europe/Helsinki time and only continues within 5 hours after a slot, which makes a late or skipped trigger harmless. Change the slots in the `Check Helsinki time` step and the `cron` line of `.github/workflows/update-fpl.yml`.

To refresh immediately: **Actions → Update FPL data → Run workflow**, or

```bash
gh workflow run "Update FPL data" -R AapeliH/Games
```

A manual run skips the time check.

### Adding a league

Append the league id to `LEAGUE_IDS` at the top of `update_data.py` and run the script (or the workflow). The league appears in the dropdown, and its past gameweeks are filled in automatically.

### Running locally

```bash
python3 FPL/update_data.py          # fetch and write FPL/data/
python3 -m http.server --directory FPL 8000   # then open http://localhost:8000
```
