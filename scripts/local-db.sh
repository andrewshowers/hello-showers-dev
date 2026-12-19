#!/usr/bin/env bash
set -euo pipefail

# The CLI reads SUPABASE_* overrides before the defaults in config.jsonc.
# Keep the last two digits of the usual ports and leave the base for Vite.
if [[ -n ${AGENT_PORT_BASE:-} ]]; then
  if [[ ! $AGENT_PORT_BASE =~ ^[1-9][0-9]{0,4}$ ]] || (( AGENT_PORT_BASE > 65506 )); then
    echo "AGENT_PORT_BASE must be a port between 1 and 65506." >&2
    exit 1
  fi
  export SUPABASE_PROJECT_ID="hello-showers-dev-$AGENT_PORT_BASE"
  export SUPABASE_DB_SHADOW_PORT=$((AGENT_PORT_BASE + 20))
  export SUPABASE_API_PORT=$((AGENT_PORT_BASE + 21))
  export SUPABASE_DB_PORT=$((AGENT_PORT_BASE + 22))
  export SUPABASE_STUDIO_PORT=$((AGENT_PORT_BASE + 23))
  export SUPABASE_LOCAL_SMTP_PORT=$((AGENT_PORT_BASE + 24))
  export SUPABASE_ANALYTICS_PORT=$((AGENT_PORT_BASE + 27))
  export SUPABASE_EDGE_RUNTIME_INSPECTOR_PORT=$((AGENT_PORT_BASE + 28))
  export SUPABASE_DB_POOLER_PORT=$((AGENT_PORT_BASE + 29))
fi

# All three commands (including the query in check-items) need the same stack.
if [[ $1 == test ]]; then
  supabase db start
  supabase test db
  node scripts/check-items.mjs
else
  exec supabase "$@"
fi
