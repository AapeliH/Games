#!/usr/bin/env python3
"""Fetch FPL league data server-side.

Writes, under FPL/data/:
  leagues.json           the leagues the page offers (id + name)
  players.json           shared by all leagues: player names, club codes, chip rules
  <league>/league.json   managers, standings, points per gameweek, chips played
  <league>/gw<N>.json    per-gameweek detail: captains, transfers, chips, winners' rosters, status

A gameweek file is rebuilt until FPL has locked the gameweek's points (data_checked);
after that it is frozen and never fetched again. Missing gameweeks are backfilled.

To add a league, append its id to LEAGUE_IDS. The first one is the page's default.

Run on a schedule by .github/workflows/update-fpl.yml. Standard library only.
"""
import json
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

LEAGUE_IDS = [1130463, 96638]
BASE = "https://fantasy.premierleague.com/api/"
DATA_DIR = Path(__file__).parent / "data"
HEADERS = {"User-Agent": "Mozilla/5.0 (fpl-dashboard-updater)"}
WORKERS = 6

_cache = {}   # one run = one answer per URL, so managers/gameweeks shared by leagues are fetched once


def get(path, retries=4):
    if path in _cache:
        return _cache[path]
    last = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(BASE + path, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=30) as r:
                _cache[path] = json.load(r)
                return _cache[path]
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
            old_cmp, new_cmp = (strip(old), strip(data)) if isinstance(data, dict) else (old, data)
            if old_cmp == new_cmp:
                return False
        except ValueError:
            pass
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, separators=(",", ":")))
    return True


def gw_is_frozen(league_dir, n):
    f = league_dir / f"gw{n}.json"
    if not f.exists():
        return False
    try:
        return bool(json.loads(f.read_text())["status"]["dataChecked"])
    except (ValueError, KeyError):
        return False


def build_league(league_id, events):
    out_dir = DATA_DIR / str(league_id)

    # Standings (paged)
    teams, page, name = [], 1, str(league_id)
    while True:
        d = get(f"leagues-classic/{league_id}/standings/?page_standings={page}")
        name = d["league"]["name"]
        teams += d["standings"]["results"]
        if not d["standings"]["has_next"]:
            break
        page += 1

    ids = [t["entry"] for t in teams]
    meta = {str(t["entry"]): {"team": t["entry_name"], "manager": t["player_name"]} for t in teams}

    full_history = dict(zip(ids, pmap(lambda i: get(f"entry/{i}/history/"), ids)))
    histories = {i: h["current"] for i, h in full_history.items()}
    max_gw = max((e["event"] for h in histories.values() for e in h), default=0)

    def gw_points(i, n):
        return next((e["points"] for e in histories[i] if e["event"] == n), None)

    # ── Per-gameweek detail files ──────────────────────────────────────────
    todo = [n for n in range(1, max_gw + 1) if not gw_is_frozen(out_dir, n)]
    print(f"[{league_id}] {name}: {len(ids)} managers, GW1-{max_gw}, "
          f"{len(todo)} to build ({', '.join(map(str, todo)) or 'none'})")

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
        changed = write_if_changed(out_dir / f"gw{n}.json", gw)
        print(f"  GW{n}: {'written' if changed else 'unchanged'}")

    # ── League file ────────────────────────────────────────────────────────
    data = {
        "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "leagueId": league_id,
        "name": name,
        "maxGW": max_gw,
        "meta": meta,
        # league table as FPL reports it
        "standings": [
            {"entry": t["entry"], "rank": t["rank"], "total": t["total"], "eventTotal": t["event_total"]}
            for t in teams
        ],
        # chips each manager has played
        "chipsUsed": {
            str(i): [{"name": c["name"], "event": c["event"]} for c in h.get("chips", [])]
            for i, h in full_history.items()
        },
        "histories": {
            str(i): [
                {"event": e["event"], "points": e["points"], "cost": e.get("event_transfers_cost", 0)}
                for e in h
            ]
            for i, h in histories.items()
        },
    }
    changed = write_if_changed(out_dir / "league.json", data, ignore=("updated",))
    print(f"  league.json: {'written' if changed else 'unchanged'}")
    return {"id": league_id, "name": name}


def main():
    # If the game is mid-update FPL answers 503; get() raises, the job fails and old files stay.
    bootstrap = get("bootstrap-static/")
    team_code = {t["id"]: t["code"] for t in bootstrap["teams"]}
    players = {
        "playerName": {str(p["id"]): p["web_name"] for p in bootstrap["elements"]},
        # element_type (1 GK, 2 DEF, 3 MID, 4 FWD), club code for the shirt image
        "playerInfo": {
            str(p["id"]): [p["element_type"], team_code.get(p["team"])] for p in bootstrap["elements"]
        },
        # windows in which each chip can be played
        "chipRules": [
            {"name": c["name"], "start": c["start_event"], "stop": c["stop_event"]}
            for c in bootstrap["chips"]
        ],
    }
    events = {e["id"]: e for e in bootstrap["events"]}

    leagues = [build_league(lid, events) for lid in LEAGUE_IDS]

    write_if_changed(DATA_DIR / "players.json", players)
    write_if_changed(DATA_DIR / "leagues.json", leagues)
    print("done")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # noqa: BLE001
        print(e, file=sys.stderr)
        sys.exit(1)
