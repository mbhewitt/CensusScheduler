#!/bin/bash
# census_activity_digest.sh — post a Census signup digest to the #app-activity
# Discord webhook.
#
# Reads PROD read-only via `ssh prod-census` (no app changes, no prod writes).
# Posts only when something has changed since the last run (new shift activity
# or a change in the volunteer count) so it's a signal, not overnight spam.
# Each entry names the person it is about and, when somebody else made the
# change, that person too (#625). Who made it comes from changed_by in the
# system-versioned history (#620).
#
# Cron, on the box that holds the webhook:
#   */15 * * * * /path/to/census_activity_digest.sh >> /path/to/digest.log 2>&1
#
# Env (all optional):
#   CENSUS_ACTIVITY_DIR  where the webhook file and state file live
#                        (default: the script's folder)
#   CENSUS_SQL_CMD       command that reads SQL on stdin and prints
#                        `mysql --batch -N` rows (default: prod over ssh)
#   DRY_RUN=1            print the message; post nothing, keep the state
set -u

DIR="${CENSUS_ACTIVITY_DIR:-$(cd "$(dirname "$0")" && pwd)}"
STATE="$DIR/.census_activity_state"
WEBHOOK_FILE="$DIR/.census_activity_webhook"
WEBHOOK="$(cat "$WEBHOOK_FILE" 2>/dev/null | tr -d '[:space:]')"
if [ -z "$WEBHOOK" ] && [ -z "${DRY_RUN:-}" ]; then
  echo "$(date) no webhook at $WEBHOOK_FILE — skip"
  exit 0
fi

run_sql() {
  if [ -n "${CENSUS_SQL_CMD:-}" ]; then
    $CENSUS_SQL_CMD
  else
    ssh -o ConnectTimeout=20 prod-census 'mysql --batch -N census'
  fi
}

# --- prior state ---
PREV_VOLS=0
LAST_TS="1970-01-01 00:00:00"
if [ -f "$STATE" ]; then
  PREV_VOLS="$(sed -n 1p "$STATE")"
  LAST_TS="$(sed -n 2p "$STATE")"
fi

# --- headline numbers + current activity high-water mark ---
NUMS="$(run_sql <<SQL
SELECT
  (SELECT COUNT(*) FROM op_volunteers WHERE delete_volunteer=false),
  (SELECT COUNT(DISTINCT shiftboard_id) FROM op_volunteer_shifts WHERE remove_shift=false AND shiftboard_id>0),
  NOW();
SQL
)"
VOLS="$(printf '%s' "$NUMS" | cut -f1)"
WITH="$(printf '%s' "$NUMS" | cut -f2)"
NEWMAX="$(printf '%s' "$NUMS" | cut -f3)"
[ -z "$VOLS" ] && { echo "$(date) prod query failed — skip"; exit 0; }

# --- new activity since last run (new accounts, shift signups + removals) ---
# New accounts listed by name (the count went up with no clue who).
# Read from the signup table itself, not the email queue: attendance backfills and
# other direct edits send no email, so the count moved with nothing listed.
# actor = changed_by of the row version that made the change: the first one
# carrying that timestamp (later check-ins and edits are other people's).
EVENTS="$(run_sql <<SQL
SELECT e.kind,
       CONCAT(COALESCE(sn.shift_name, 'a shift'), ' on ', LEFT(COALESCE(st.start_time, '?'), 10)),
       COALESCE(NULLIF(v.playa_name, ''), NULLIF(v.world_name, ''), 'someone'),
       CASE
         WHEN e.actor IS NULL OR e.actor = e.shiftboard_id THEN ''
         WHEN e.actor < 0 THEN 'the system'
         ELSE COALESCE(NULLIF(a.playa_name, ''), NULLIF(a.world_name, ''), CONCAT('#', e.actor))
       END
FROM (
  SELECT 'new' kind, n.created_at ts, n.shiftboard_id, NULL time_position_id,
         (SELECT h.changed_by FROM op_volunteers FOR SYSTEM_TIME ALL AS h
           WHERE h.shiftboard_id = n.shiftboard_id
           ORDER BY h.ROW_START LIMIT 1) actor
    FROM op_volunteers n
   WHERE n.created_at > '$LAST_TS' AND n.created_at <= '$NEWMAX' AND n.delete_volunteer = false
  UNION ALL
  SELECT 'assignment', s.signed_up_at, s.shiftboard_id, s.time_position_id,
         (SELECT h.changed_by FROM op_volunteer_shifts FOR SYSTEM_TIME ALL AS h
           WHERE h.shiftboard_id = s.shiftboard_id AND h.time_position_id = s.time_position_id
             AND h.signed_up_at = s.signed_up_at
           ORDER BY h.ROW_START LIMIT 1)
    FROM op_volunteer_shifts s
   WHERE s.signed_up_at > '$LAST_TS' AND s.signed_up_at <= '$NEWMAX' AND s.shiftboard_id > 0
  UNION ALL
  SELECT 'removal', r.removed_at, r.shiftboard_id, r.time_position_id,
         (SELECT h.changed_by FROM op_volunteer_shifts FOR SYSTEM_TIME ALL AS h
           WHERE h.shiftboard_id = r.shiftboard_id AND h.time_position_id = r.time_position_id
             AND h.removed_at = r.removed_at
           ORDER BY h.ROW_START LIMIT 1)
    FROM op_volunteer_shifts r
   WHERE r.remove_shift = true AND r.removed_at > '$LAST_TS' AND r.removed_at <= '$NEWMAX' AND r.shiftboard_id > 0
) e
LEFT JOIN op_volunteers v ON v.shiftboard_id = e.shiftboard_id
LEFT JOIN op_volunteers a ON a.shiftboard_id = e.actor
LEFT JOIN op_shift_time_position tp ON tp.time_position_id = e.time_position_id
LEFT JOIN op_shift_times st ON st.shift_times_id = tp.shift_times_id
LEFT JOIN op_shift_name sn ON sn.shift_name_id = st.shift_name_id
ORDER BY e.ts DESC
LIMIT 12;
SQL
)" || { echo "$(date) events query failed — skip, state kept"; exit 1; }

# --- decide whether there's anything worth posting ---
DELTA=$(( VOLS - PREV_VOLS ))
if [ -z "$EVENTS" ] && [ "$DELTA" -eq 0 ]; then
  # nothing changed — stay quiet, but advance state so deltas stay accurate
  [ -z "${DRY_RUN:-}" ] && printf '%s\n%s\n' "$VOLS" "$NEWMAX" > "$STATE"
  echo "$(date) no change (vols=$VOLS) — quiet"
  exit 0
fi

# --- build the message ---
DSTR=""
[ "$DELTA" -gt 0 ] && DSTR=" (+$DELTA since last)"
[ "$DELTA" -lt 0 ] && DSTR=" ($DELTA since last)"
MSG="📊 **Census signups** · ${VOLS} volunteers${DSTR} · ${WITH} with shifts"

if [ -n "$EVENTS" ]; then
  MSG="${MSG}"$'\n'"_Recent activity:_"
  # the actor column is last: it is the only one that may be empty, and `read`
  # would fold an empty middle column into its neighbour
  while IFS=$'\t' read -r cat subj playa actor; do
    [ -z "$cat" ] && continue
    if [ "$cat" = "new" ]; then
      line="• 🆕 ${playa} joined"
      [ -n "$actor" ] && line="${line} (added by ${actor})"
    elif [ "$cat" = "removal" ]; then
      line="• ${playa} dropped ${subj}"
      [ -n "$actor" ] && line="• ${actor} removed ${playa} from ${subj}"
    else
      line="• ${playa} → ${subj}"
      [ -n "$actor" ] && line="${line} (added by ${actor})"
    fi
    MSG="${MSG}"$'\n'"${line}"
  done <<< "$EVENTS"
fi

if [ -n "${DRY_RUN:-}" ]; then
  printf '%s\n' "$MSG"
  exit 0
fi

# --- post to Discord (JSON-encode safely; a playa name must not ping anyone) ---
PAYLOAD="$(printf '%s' "$MSG" | python3 -c 'import json,sys; print(json.dumps({"content": sys.stdin.read(), "allowed_mentions": {"parse": []}}))')"
HTTP="$(curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -X POST -d "$PAYLOAD" "$WEBHOOK")"
echo "$(date) posted (vols=$VOLS delta=$DELTA events=$(printf '%s' "$EVENTS" | grep -c . )) -> HTTP $HTTP"

# --- advance state ---
printf '%s\n%s\n' "$VOLS" "$NEWMAX" > "$STATE"
