#!/usr/bin/env python3
"""
Metriche di processo SE2 da export YouTrack.

Calcola, per sprint e in totale:
  - Velocity (SP delle user story Done)
  - Cycle time (mediana e 85° percentile, giorni)
  - Lead time (mediana e 85° percentile, giorni), da inizio sprint (default) o da creazione
  - Throughput (task Done)
  - MMRE (Mean Magnitude of Relative Error)
  - Escaped defects (da lista di ID classificati a mano)

Uso:
  python calcola_metriche.py --issues Issues.csv --dates first_in_progress.csv
  python calcola_metriche.py --issues Issues.csv --dates first_in_progress.csv \
      --project MH --escaped MH-60 MH-71 MH-138

Input:
  --issues  export della lista issue di YouTrack (colonne: Issue Id, Type, State,
            Sprints, Story points, Estimation, Spent time). Estimation e Spent time
            sono in minuti.
  --dates   CSV dello script API (colonne: Issue Id, Created, First In Progress,
            Resolved).
"""
import argparse
import sys

import pandas as pd

# Task classificati a mano come "correzione di lavoro già dichiarato Done".
# Modifica questa lista oppure passa --escaped dalla riga di comando.
DEFAULT_ESCAPED = ["MH-60", "MH-71", "MH-138", "MH-123", "MH-145", "MH-165", "MH-173"]

# Inizio di ogni sprint (dedotto dalla creazione in blocco dei task di ciascuno sprint).
# Modifica le date se le tue sono diverse, oppure passa --sprint-starts dalla riga di comando.
DEFAULT_SPRINT_STARTS = {
    "Sprint 1": "2026-10-25",
    "Sprint 2": "2026-11-07",
    "Sprint 3": "2026-11-20",
    "Sprint 4": "2026-12-04",
}

DONE_STATE = "Done"
TASK_TYPE = "Task"
STORY_TYPE = "User Story"


def p85(s):
    return s.quantile(0.85)


def load(issues_path, dates_path, project):
    issues = pd.read_csv(issues_path, encoding="utf-8-sig")
    dates = pd.read_csv(
        dates_path, parse_dates=["Created", "First In Progress", "Resolved"]
    )

    issues = issues[issues["Issue Id"].str.startswith(project + "-")].copy()
    # Se un'issue è in più sprint, si usa l'ultimo
    issues["Sprint"] = issues["Sprints"].fillna("").str.split(",").str[-1].str.strip()
    issues = issues[issues["Sprint"].str.startswith("Sprint")]

    cols = ["Issue Id", "Created", "First In Progress", "Resolved"]
    if "Parent" in dates.columns:
        cols.append("Parent")
    df = issues.merge(
        dates[cols],
        on="Issue Id",
        how="left",
        suffixes=("_csv", ""),
    )
    return df


def days(a, b):
    return (b - a).dt.total_seconds() / 86400


def with_total(by_sprint, total, name):
    s = by_sprint.copy()
    s["Totale"] = total
    s.name = name
    return s


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    ap.add_argument("--issues", required=True)
    ap.add_argument("--dates", required=True)
    ap.add_argument("--project", default="MH", help="prefisso del progetto (default: MH)")
    ap.add_argument("--escaped", nargs="*", default=DEFAULT_ESCAPED,
                    help="ID dei task classificati come escaped defects")
    ap.add_argument("--lead-from", choices=["sprint", "created"], default="sprint",
                    help="origine del lead time: inizio sprint (default; se il task è creato dopo\n"
                         "l'inizio si usa la sua creazione) oppure data di creazione dell'issue")
    ap.add_argument("--sprint-starts", nargs="*", metavar="SPRINT=AAAA-MM-GG",
                    help='es. "Sprint 1=2026-10-25" "Sprint 2=2026-11-07" ...')
    ap.add_argument("--exclude-uncategorized", action="store_true",
                    help="esclude da cycle e lead time i task senza user story padre\n"
                         "(serve la colonna Parent nel CSV --dates)")
    ap.add_argument("--uncategorized-ids", nargs="*", metavar="ID",
                    help="in alternativa a Parent: ID dei task della swimlane Uncategorized cards\n"
                         "(copiati a mano dalla board); vengono esclusi da cycle e lead time")
    ap.add_argument("--out", default="metriche.csv", help="file CSV di output")
    args = ap.parse_args()

    df = load(args.issues, args.dates, args.project)
    if df.empty:
        sys.exit("Nessuna issue trovata: controlla --project e i nomi dei file.")

    done = df[df["State"] == DONE_STATE]
    sprints = sorted(df["Sprint"].unique())
    rows = {}

    # --- Velocity -----------------------------------------------------------
    stories = done[done["Type"] == STORY_TYPE]
    vel = stories.groupby("Sprint")["Story points"].sum().reindex(sprints)
    rows["Velocity (SP)"] = with_total(vel, vel.mean(), "Velocity (SP)")  # totale = media

    # --- Cycle time e Lead time (solo task Done con data di primo In Progress)
    t = done[(done["Type"] == TASK_TYPE)].copy()
    n_uncat = 0
    if args.uncategorized_ids:
        uncat = t["Issue Id"].isin(args.uncategorized_ids)
        n_uncat = int(uncat.sum())
        t = t[~uncat]
    elif args.exclude_uncategorized:
        if "Parent" not in df.columns:
            sys.exit("Manca la colonna Parent nel CSV --dates: rilancia lo script API aggiornato.")
        uncat = t["Parent"].isna() | (t["Parent"].astype(str).str.strip() == "")
        n_uncat = int(uncat.sum())
        t = t[~uncat]
    n_no_fip = t["First In Progress"].isna().sum()
    t = t.dropna(subset=["First In Progress", "Resolved", "Created"])
    t["cycle"] = days(t["First In Progress"], t["Resolved"])
    if args.lead_from == "sprint":
        starts = dict(DEFAULT_SPRINT_STARTS)
        for item in args.sprint_starts or []:
            k, v = item.split("=")
            starts[k.strip()] = v.strip()
        start = t["Sprint"].map(lambda x: pd.Timestamp(starts[x]))
        origin = t["Created"].where(t["Created"] > start, start)  # max(Created, inizio sprint)
        t["lead"] = days(origin, t["Resolved"])
    else:
        t["lead"] = days(t["Created"], t["Resolved"])

    lead_label = "Lead time (da inizio sprint)" if args.lead_from == "sprint" else "Lead time (da creazione)"
    for col, label in [("cycle", "Cycle time"), ("lead", lead_label)]:
        med = t.groupby("Sprint")[col].median().reindex(sprints)
        q85 = t.groupby("Sprint")[col].apply(p85).reindex(sprints)
        rows[f"{label}, mediana (gg)"] = with_total(med, t[col].median(), f"{label}, mediana (gg)")
        rows[f"{label}, 85° perc. (gg)"] = with_total(q85, p85(t[col]), f"{label}, 85° perc. (gg)")

    # --- Throughput (task Done per sprint) ----------------------------------
    thr = done[done["Type"] == TASK_TYPE].groupby("Sprint").size().reindex(sprints)
    rows["Throughput (task Done)"] = with_total(thr, thr.sum(), "Throughput (task Done)")

    # --- MMRE: |speso - stima| / speso, su issue Done con entrambi i valori --
    m = done[(done["Type"] == TASK_TYPE)].copy()
    m = m.dropna(subset=["Estimation", "Spent time"])
    m = m[m["Spent time"] > 0]
    m["re"] = (m["Spent time"] - m["Estimation"]).abs() / m["Spent time"]
    mmre = m.groupby("Sprint")["re"].mean().reindex(sprints)
    rows["MMRE"] = with_total(mmre, m["re"].mean(), "MMRE")


    result = pd.DataFrame(rows).T
    result.columns = list(sprints) + ["Totale"]

    pd.set_option("display.width", 200)
    print(result.round(2).to_string())
    print()
    print(f"Task Done senza data di In Progress (esclusi da cycle/lead time): {n_no_fip}")
    print(f"Task usati per cycle/lead time: {len(t)}   |   per MMRE: {len(m)}")
    if args.exclude_uncategorized or args.uncategorized_ids:
        print(f"Task senza user story padre esclusi da cycle/lead time: {n_uncat}")
    missing = set(args.escaped) - set(df["Issue Id"])
    if missing:
        print(f"ATTENZIONE: ID escaped non trovati o fuori progetto: {sorted(missing)}")
    print("Nota: il totale della velocity è la media per sprint.")

    result.round(3).to_csv(args.out, encoding="utf-8-sig")
    print(f"\nRisultati salvati in {args.out}")


if __name__ == "__main__":
    main()
