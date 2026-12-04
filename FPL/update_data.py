#!/usr/bin/env python3
"""Fetch FPL league data server-side.

Writes:
  FPL/data.json        shared data: managers, player names, every manager's points per gameweek
  FPL/data/gw<N>.json  per-gameweek detail: captains, transfers, chips, winners' rosters, status

A gameweek file is rebuilt until FPL has locked the gameweek's points (data_checked);
after that it is frozen and never fetched again. Missing gameweeks are backfilled.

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
HERE = Path(__file__).parent
OUT = HERE / "data.json"
GW_DIR = HERE / "data"
HEADERS = {"User-Agent": "Mozilla/5.0 (fpl-dashboard-updater)"}
WORKERS = 6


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


def pmap(fn, items):
    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        return list(ex.map(fn, items))


def write_if_changed(path, data, ignore=()):
    """Write JSON unless nothing but the ignored keys changed (keeps git diffs empty)."""
    if path.exists():
        try:
            old = json.loads(path.read_text())
            strip = lambda d: {k: v for k, v in d.items() if k not in ignore}  # noqa: E731
            if strip(old) == strip(data):
                return False
        except ValueError:
            pass
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, separators=(",", ":")))
    return True


def gw_is_frozen(n):
    f = GW_DIR / f"gw{n}.json"
    if not f.exists():
        return False
    try:
        return bool(json.loads(f.read_text())["status"]["dataChecked"])
    except (ValueError, KeyError):
        return False


def main():
    # Standings (paged)
    teams, page = [], 1
    while True:
        d = get(f"leagues-classic/{LEAGUE_ID}/standings/?page_standings={page}")
        teams += d["standings"]["results"]
        if not d["standings"]["has_next"]:
            break
        page += 1

    # If the game is mid-update FPL answers 503; get() raises, the job fails and old files stay.
    bootstrap = get("bootstrap-static/")
    player_name = {str(p["id"]): p["web_name"] for p in bootstrap["elements"]}
    team_code = {t["id"]: t["code"] for t in bootstrap["teams"]}
    player_info = {  # element_type (1 GK, 2 DEF, 3 MID, 4 FWD), club code for the shirt image
        str(p["id"]): [p["element_type"], team_code.get(p["team"])] for p in bootstrap["elements"]
    }
    events = {e["id"]: e for e in bootstrap["events"]}

    ids = [t["entry"] for t in teams]
    meta = {str(t["entry"]): {"team": t["entry_name"], "manager": t["player_name"]} for t in teams}

    full_history = dict(zip(ids, pmap(lambda i: get(f"entry/{i}/history/"), ids)))
    histories = {i: h["current"] for i, h in full_history.items()}
    max_gw = max((e["event"] for h in histories.values() for e in h), default=0)

    def gw_points(i, n):
        return next((e["points"] for e in histories[i] if e["event"] == n), None)

    # ── Per-gameweek detail files ──────────────────────────────────────────
    todo = [n for n in range(1, max_gw + 1) if not gw_is_frozen(n)]
    print(f"GW1-{max_gw}: {len(todo)} to build ({', '.join(map(str, todo)) or 'none'})")

    if todo:
        transfers_all = dict(zip(ids, pmap(lambda i: get(f"entry/{i}/transfers/"), ids)))

    for n in todo:
        live = {e["id"]: e["stats"]["total_points"] for e in get(f"event/{n}/live/")["elements"]}
        fixtures = get(f"fixtures/?event={n}")
        ev = events.get(n, {})

        def fetch_picks(i):
            if gw_points(i, n) is None:          # manager had no entry in this gameweek
                return None
            return get(f"entry/{i}/event/{n}/picks/")

        picks = dict(zip(ids, pmap(fetch_picks, ids)))

        # captain / vice-captain per manager: [captain id, vice id, captain pts, vice pts]
        captains = {}
        for i in ids:
            pr = picks[i]
            if not pr:
                continue
            cap = next((p for p in pr["picks"] if p["is_captain"]), None)
            vice = next((p for p in pr["picks"] if p["is_vice_captain"]), None)
            if cap:
                captains[str(i)] = [
                    cap["element"],
                    vice["element"] if vice else None,
                    live.get(cap["element"], 0),
                    live.get(vice["element"], 0) if vice else 0,
                ]

        transfers = {
            str(i): [[t["element_in"], t["element_out"]] for t in transfers_all[i] if t["event"] == n]
            for i in ids
        }
        transfers = {k: v for k, v in transfers.items() if v}
        chips = {str(i): picks[i]["active_chip"] for i in ids if picks[i] and picks[i].get("active_chip")}

        # Winners = everyone on the top score (ties = joint winners), with full rosters
        scored = [i for i in ids if gw_points(i, n) is not None]
        best = max((gw_points(i, n) for i in scored), default=None)
        winners = []
        for i in scored:
            if gw_points(i, n) != best:
                continue
            pr = picks[i]
            hist = pr.get("entry_history") or {}
            winners.append({
                "entry": i,
                "points": best,
                "chip": pr.get("active_chip"),
                "transferCost": hist.get("event_transfers_cost", 0),
                "benchPoints": hist.get("points_on_bench", 0),
                "picks": [
                    {
                        "element": p["element"],
                        "position": p["position"],
                        "multiplier": p["multiplier"],
                        "is_captain": p["is_captain"],
                        "is_vice_captain": p["is_vice_captain"],
                        "pts": live.get(p["element"], 0),
                    }
                    for p in pr["picks"]
                ],
            })

        gw = {
            "gw": n,
            "status": {
                "finished": bool(ev.get("finished")),
                "dataChecked": bool(ev.get("data_checked")),
                "matchesTotal": len(fixtures),
                "matchesStarted": sum(1 for f in fixtures if f.get("started")),
                "matchesFinished": sum(
                    1 for f in fixtures if f.get("finished") or f.get("finished_provisional")
                ),
            },
            "captains": captains,
            "transfers": transfers,
            "chips": chips,
            "winners": winners,
        }
        changed = write_if_changed(GW_DIR / f"gw{n}.json", gw)
        print(f"  GW{n}: {'written' if changed else 'unchanged'}")

    # ── Shared index file ──────────────────────────────────────────────────
    data = {
        "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "leagueId": LEAGUE_ID,
        "maxGW": max_gw,
        "playerName": player_name,
        "playerInfo": player_info,
        "meta": meta,
        # league table as FPL reports it
        "standings": [
            {"entry": t["entry"], "rank": t["rank"], "total": t["total"], "eventTotal": t["event_total"]}
            for t in teams
        ],
        # chips each manager has played, and the windows in which each chip can be played
        "chipsUsed": {
            str(i): [{"name": c["name"], "event": c["event"]} for c in h.get("chips", [])]
            for i, h in full_history.items()
        },
        "chipRules": [
            {"name": c["name"], "start": c["start_event"], "stop": c["stop_event"]}
            for c in bootstrap["chips"]
        ],
        "histories": {
            str(i): [
                {"event": e["event"], "points": e["points"], "cost": e.get("event_transfers_cost", 0)}
                for e in h
            ]
            for i, h in histories.items()
        },
    }
    changed = write_if_changed(OUT, data, ignore=("updated",))
    print(f"data.json: {'written' if changed else 'unchanged'} — {len(ids)} teams, GW{max_gw}")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # noqa: BLE001
        print(e, file=sys.stderr)
        sys.exit(1)
