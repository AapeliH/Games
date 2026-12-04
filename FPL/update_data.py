#!/usr/bin/env python3
"""Fetch FPL league data server-side and write FPL/data.json.

Run daily by .github/workflows/update-fpl.yml. Standard library only.
"""
import json
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

LEAGUE_ID = 1130463
BASE = "https://fantasy.premierleague.com/api/"
OUT = Path(__file__).with_name("data.json")
HEADERS = {"User-Agent": "Mozilla/5.0 (fpl-dashboard-updater)"}


def get(path, retries=4):
    last = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(BASE + path, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"Failed {path}: {last}")


def main():
    # Standings (paged)
    teams, page = [], 1
    while True:
        d = get(f"leagues-classic/{LEAGUE_ID}/standings/?page_standings={page}")
        teams += d["standings"]["results"]
        if not d["standings"]["has_next"]:
            break
        page += 1

    bootstrap = get("bootstrap-static/")
    # Game is updating between gameweeks: FPL API returns 503 / HTML. get() raises -> job fails,
    # the previous data.json stays in place.
    player_name = {str(p["id"]): p["web_name"] for p in bootstrap["elements"]}

    ids = [t["entry"] for t in teams]
    meta = {str(t["entry"]): {"team": t["entry_name"], "manager": t["player_name"]} for t in teams}

    with ThreadPoolExecutor(max_workers=6) as ex:
        histories = dict(zip(ids, ex.map(lambda i: get(f"entry/{i}/history/")["current"], ids)))

    max_gw = max((e["event"] for h in histories.values() for e in h), default=0)

    def picks_and_transfers(i):
        try:
            pr = get(f"entry/{i}/event/{max_gw}/picks/")
        except Exception:  # noqa: BLE001
            pr = {"picks": [], "active_chip": None, "entry_history": {}}
        transfers = [t for t in get(f"entry/{i}/transfers/") if t["event"] == max_gw]
        return pr["picks"], transfers, pr.get("active_chip"), pr.get("entry_history") or {}

    with ThreadPoolExecutor(max_workers=6) as ex:
        extra = dict(zip(ids, ex.map(picks_and_transfers, ids)))

    # Gameweek status flags: finished = all matches done, data_checked = points final
    gw_event = next((e for e in bootstrap["events"] if e["id"] == max_gw), {})
    fixtures = get(f"fixtures/?event={max_gw}")

    # Gameweek winner(s): everyone on the highest score (ties = joint winners), with full rosters
    def gw_points(i):
        return next((e["points"] for e in histories[i] if e["event"] == max_gw), -1)

    best = max(gw_points(i) for i in ids)
    winner_ids = [i for i in ids if gw_points(i) == best]
    live = {e["id"]: e["stats"]["total_points"] for e in get(f"event/{max_gw}/live/")["elements"]}
    team_code = {t["id"]: t["code"] for t in bootstrap["teams"]}
    player_info = {  # element_type (1 GK, 2 DEF, 3 MID, 4 FWD), club code for shirt image
        str(p["id"]): [p["element_type"], team_code.get(p["team"])] for p in bootstrap["elements"]
    }

    def roster(i):
        w_picks, _, w_chip, w_hist = extra[i]
        return {
            "entry": i,
            "points": gw_points(i),
            "chip": w_chip,
            "transferCost": w_hist.get("event_transfers_cost", 0),
            "benchPoints": w_hist.get("points_on_bench", 0),
            "picks": [
                {
                    "element": p["element"],
                    "position": p["position"],
                    "multiplier": p["multiplier"],
                    "is_captain": p["is_captain"],
                    "is_vice_captain": p["is_vice_captain"],
                    "pts": live.get(p["element"], 0),
                }
                for p in w_picks
            ],
        }

    winners = [roster(i) for i in winner_ids]

    data = {
        "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "leagueId": LEAGUE_ID,
        "maxGW": max_gw,
        "playerName": player_name,
        "gwStatus": {
            "finished": bool(gw_event.get("finished")),
            "dataChecked": bool(gw_event.get("data_checked")),
            "matchesTotal": len(fixtures),
            "matchesStarted": sum(1 for f in fixtures if f.get("started")),
            "matchesFinished": sum(1 for f in fixtures if f.get("finished") or f.get("finished_provisional")),
        },
        "playerInfo": player_info,
        "winners": winners,
        "chips": {str(i): extra[i][2] for i in ids if extra[i][2]},
        "meta": meta,
        # keep only what the page uses
        "histories": {
            str(i): [{"event": e["event"], "points": e["points"]} for e in h]
            for i, h in histories.items()
        },
        "picks": {
            str(i): [
                {"element": p["element"], "is_captain": p["is_captain"], "multiplier": p["multiplier"]}
                for p in extra[i][0]
            ]
            for i in ids
        },
        "transfers": {
            str(i): [
                {"event": t["event"], "element_in": t["element_in"], "element_out": t["element_out"]}
                for t in extra[i][1]
            ]
            for i in ids
        },
    }
    # Skip the write when nothing but the timestamp changed, so git sees no diff.
    if OUT.exists():
        try:
            old = json.loads(OUT.read_text())
            if {**old, "updated": None} == {**data, "updated": None}:
                print("Data unchanged — keeping existing data.json")
                return
        except ValueError:
            pass
    OUT.write_text(json.dumps(data, separators=(",", ":")))
    print(f"Wrote {OUT} — {len(ids)} teams, GW{max_gw}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # noqa: BLE001
        print(e, file=sys.stderr)
        sys.exit(1)
