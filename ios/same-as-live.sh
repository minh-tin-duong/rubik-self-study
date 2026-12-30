#!/bin/bash
# Is the web app inside the iPhone and iPad app the same as the live one? Compares every file, byte by byte, in both directions.
#   ios/same-as-live.sh APP     APP: a built .app, .xcarchive or .ipa
set -euo pipefail
live=${LIVE:-https://minh-tin-duong.github.io/rubik-self-study}; here=$(cd "$(dirname "$0")" && pwd); app=${1:?a built .app, .xcarchive or .ipa}
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
case "$app" in *.ipa) unzip -q "$app" -d "$tmp/ipa"; app="$tmp/ipa" ;; esac
web=$(find "$app" -type d -name Web -path '*.app/Web' | head -1)
[ -n "$web" ] || { echo "No web app found in $1"; exit 1; }
mkdir "$tmp/live"
(cd "$web" && find . -type f | sed 's|^\./||' | LC_ALL=C sort) > "$tmp/app.txt"
# what the app should hold: the files of this checkout that copy-web.sh takes
(cd "$here/.." && { ls index.html privacy.html ./*.js ./*.css manifest.webmanifest icon-180.png icon-192.png | sed 's|^\./||'; find fonts voice -type f; } | grep -vxE 'sw\.js|voice/README\.md' | grep -v '\.DS_Store$' | LC_ALL=C sort -u) > "$tmp/checkout.txt"
bad=0
diff "$tmp/checkout.txt" "$tmp/app.txt" > "$tmp/lists" || { echo "The app does not hold the same list of files as this checkout (< missing, > too many):"; grep '^[<>]' "$tmp/lists"; bad=1; }
while IFS= read -r f; do printf 'url = "%s/%s?compare=%s"\noutput = "%s/live/%s"\n' "$live" "$f" "$$" "$tmp" "$f"; done < "$tmp/app.txt" > "$tmp/get"
curl -sS --fail --retry 3 --create-dirs --parallel --parallel-max 12 -K "$tmp/get" || true
while IFS= read -r f; do
  [ -f "$tmp/live/$f" ] || { echo "Not live: $f"; bad=1; continue; }
  cmp -s "$web/$f" "$tmp/live/$f" || { echo "Different: $f"; bad=1; }
done < "$tmp/app.txt"
version=$(sed -nE 's/.*app\.js\?v=([0-9]+).*/\1/p' "$web/index.html" | head -1)
[ $bad = 0 ] && echo "The same: all $(wc -l < "$tmp/app.txt" | tr -d ' ') files of the app are equal to the live web app, version $version." || { echo "NOT the same as the live web app (version $version in the app)."; exit 1; }
