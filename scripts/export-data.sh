#!/usr/bin/env bash
# Export visitor data for a private backup job. The migrations recreate items.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

if [[ $# != 2 || ( $1 != local && $1 != hosted ) || $2 != /* ]]; then
  echo "Usage: npm run export:data -- local|hosted /absolute/backup/directory" >&2
  exit 1
fi

directory=$(realpath -e "$2")
case "$directory/" in
  "$PWD/"*) echo "Choose a backup directory outside the repository." >&2; exit 1 ;;
esac

command=(bash scripts/local-db.sh db dump)
if [[ $1 == hosted ]]; then
  command=(supabase db dump --remote)
fi

# Only publish a complete file. A failed dump shouldn't replace a good one.
work=$(mktemp -d "$directory/.export.XXXXXXXX")
trap 'rm -f "$work/data.sql"; rmdir "$work"' EXIT
"${command[@]}" --data-only --schema public --exclude public.items \
  --use-copy --file "$work/data.sql"
for table in guestbook comments likes; do
  grep -Eq "^COPY \"?public\"?\.\"?${table}\"? " "$work/data.sql" || {
    echo "Missing $table in export" >&2
    exit 1
  }
done
filename="hello-$1-$(date -u +%Y%m%dT%H%M%SZ).sql"
chmod 600 "$work/data.sql"
ln "$work/data.sql" "$directory/$filename"
echo "Saved $filename"
