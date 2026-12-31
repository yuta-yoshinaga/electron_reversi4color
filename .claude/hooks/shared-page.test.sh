#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
PASS=0 FAIL=0
check() { local name=$1 expected=$2; shift 2; local rc=0; "$@" >"$TMP/out" 2>&1 || rc=$?; if [ "$rc" = "$expected" ]; then echo "ok - $name"; PASS=$((PASS+1)); else echo "FAIL - $name (expected $expected, got $rc)"; cat "$TMP/out"; FAIL=$((FAIL+1)); fi; }
repo="$TMP/repo" source="$TMP/source"
mkdir -p "$repo/scripts" "$repo/docs" "$source/public"
for name in js css images fonts; do mkdir -p "$source/public/$name"; printf 'source\n' > "$source/public/$name/file name.txt"; done
write_index() {
cat > "$source/public/index.html" <<'HTML'
<html>
    <meta name="description" content="CPU や友だちと遊べるリバーシ。強さ、盤の大きさ、色を選べます。">
    <meta property="og:title" content="Reversi">
    <meta property="og:description" content="CPU や友だちと遊べるリバーシ。強さ、盤の大きさ、色を選べます。">
    <meta property="og:image" content="https://reversigo.onrender.com/images/preview.png">
    <title>Reversi</title>
    <link href="./css/bootstrap.min.css" rel="stylesheet">
    <link href="./css/bootstrap-theme.min.css" rel="stylesheet">
    <link href="./css/jquery.minicolors.css" rel="stylesheet">
    <link href="./css/style.css" rel="stylesheet">
    <script src="./js/jquery-9.9.9.min.js"></script>
    <script src="./js/jQuery.stringify.js"></script>
    <script src="./js/bootstrap.min.js"></script>
    <script src="./js/jquery.minicolors.min.js"></script>
    <script src="./js/ReversiSetting.js"></script>
    <script src="./js/markup.js"></script>
    <script src="./js/func.js"></script>
        Reversi.start('#reversi');
</html>
HTML
cat > "$source/public/manifest.json" <<'JSON'
{"name": "Reversi", "short_name": "Reversi", "description": "CPU や友だちと遊べるリバーシ"}
JSON
}
write_index
export SHARED_PAGE_ROOT="$repo" SHARED_PAGE_SOURCE="$source"
script="$ROOT/scripts/shared-page.sh"
invoke() { bash "$script" "$@"; }
snapshot() { (cd "$repo/docs" && find . -type f -print0 | sort -z | xargs -0 -r sha256sum); }
check 'invalid tag fails' 1 invoke sync v1.2
check 'sync succeeds' 0 invoke sync v1.2.3
check 'check succeeds after sync' 0 invoke check
check 'startup transformed' 0 grep -Fq "Reversi.start('#reversi', { players: 4, url: 'local:game', storage: 'electron4color', features: ['resume', 'redraw', 'undo', 'changeSettings', 'Moves', 'GameResult', 'Type3'] });" "$repo/docs/index.html"
check 'engine reference injected' 0 grep -Fq './local/engine.js' "$repo/docs/index.html"
check 'engine reference has no version' 1 grep -E 'local/engine\.js.*\?v=' "$repo/docs/index.html"
check 'image host transformed' 0 grep -Fq 'electron_reversi4color/images/preview.png' "$repo/docs/index.html"
check 'sync tag applied' 0 grep -Fq '?v=v1.2.3' "$repo/docs/index.html"
check 'renamed jquery reference versioned' 0 grep -Fq './js/jquery-9.9.9.min.js?v=v1.2.3' "$repo/docs/index.html"
check 'page title transformed' 0 grep -Fq 'Reversi4Color' "$repo/docs/index.html"
check 'manifest transformed' 0 grep -Fq '4 色の石で競うリバーシ' "$repo/docs/manifest.json"
check 'all JS references versioned' 0 bash -c '! grep -E "(src|href)=\"\./js/[^\"]+\.js\"" "$1"' _ "$repo/docs/index.html"
check 'all CSS references versioned' 0 bash -c '! grep -E "(src|href)=\"\./css/[^\"]+\.css\"" "$1"' _ "$repo/docs/index.html"
check 'sync with another tag replaces old version' 0 invoke sync v2.3.4
check 'new tag is used' 0 grep -Fq '?v=v2.3.4' "$repo/docs/index.html"
check 'old tag is gone' 1 grep -Fq '?v=v1.2.3' "$repo/docs/index.html"
check 'check succeeds after second sync' 0 invoke check
printf 'v3.4.5\n' > "$repo/scripts/shared-page.version"
check 'check rejects mismatched version file' 1 invoke check
printf 'v2.3.4\n' > "$repo/scripts/shared-page.version"
# Every literal conversion must reject both a missing and duplicate source without changing docs.
for item in startup image description ogtitle ogdescription title manifestname manifestshort manifestdescription; do
  for count in 0 2; do
    write_index
    python3 -I - "$source/public/index.html" "$source/public/manifest.json" "$item" "$count" <<'PY'
from pathlib import Path
import sys
index, manifest = Path(sys.argv[1]), Path(sys.argv[2])
kind, count = sys.argv[3], int(sys.argv[4])
items = {
    'startup': (index, b"        Reversi.start('#reversi');"),
    'image': (index, b'    <meta property="og:image" content="https://reversigo.onrender.com/images/preview.png">'),
    'description': (index, '    <meta name="description" content="CPU や友だちと遊べるリバーシ。強さ、盤の大きさ、色を選べます。">'.encode()),
    'ogtitle': (index, b'    <meta property="og:title" content="Reversi">'),
    'ogdescription': (index, '    <meta property="og:description" content="CPU や友だちと遊べるリバーシ。強さ、盤の大きさ、色を選べます。">'.encode()),
    'title': (index, b'    <title>Reversi</title>'),
    'manifestname': (manifest, b'"name": "Reversi"'),
    'manifestshort': (manifest, b'"short_name": "Reversi"'),
    'manifestdescription': (manifest, '"description": "CPU や友だちと遊べるリバーシ"'.encode()),
}
path, target = items[kind]
data = path.read_bytes()
if count == 0:
    data = data.replace(target, b'', 1)
else:
    data += b'\n' + target + b'\n'
path.write_bytes(data)
PY
    before=$(snapshot)
    check "$item count $count rejected" 1 invoke sync v9.9.9
    [ "$(snapshot)" = "$before" ] && { echo "ok - $item count $count leaves docs unchanged"; PASS=$((PASS+1)); } || { echo "FAIL - $item count $count changed docs"; FAIL=$((FAIL+1)); }
  done
done
for kind in js css; do
  write_index
  python3 -I - "$source/public/index.html" "$kind" <<'PY'
from pathlib import Path
import re
import sys
path = Path(sys.argv[1])
kind = sys.argv[2]
data = path.read_bytes()
pattern = rb'    <(?:script src="\./js/[^" ]+"|link href="\./css/[^" ]+"[^>]*></link>)'
if kind == 'js':
    data = re.sub(rb'    <script src="\./js/[^" ]+"></script>\n', b'', data)
else:
    data = re.sub(rb'    <link href="\./css/[^" ]+" rel="stylesheet">\n', b'', data)
path.write_bytes(data)
PY
  before=$(snapshot)
  check "no $kind references rejected" 1 invoke sync v9.9.9
  [ "$(snapshot)" = "$before" ] && { echo "ok - no $kind references leaves docs unchanged"; PASS=$((PASS+1)); } || { echo "FAIL - no $kind references changed docs"; FAIL=$((FAIL+1)); }
done
mkdir -p "$repo/docs/local"; printf engine > "$repo/docs/local/engine.js"; printf main > "$repo/docs/main.js"
write_index; check 'sync preserves local files' 0 invoke sync v1.2.4
[ "$(cat "$repo/docs/local/engine.js")" = engine ] && [ "$(cat "$repo/docs/main.js")" = main ] && { echo 'ok - local files preserved'; PASS=$((PASS+1)); } || { echo 'FAIL - local files changed'; FAIL=$((FAIL+1)); }
printf 'changed\n' > "$repo/docs/manifest.json"
check 'check detects transformed manifest drift' 1 invoke check
printf 'keep\n' > "$repo/docs/keep.txt"; mkdir -p "$repo/docs/js"; printf old > "$repo/docs/js/old.js"
check 'sync removes stale shared assets' 0 invoke sync v1.2.5
[ ! -e "$repo/docs/js/old.js" ] && [ -e "$repo/docs/keep.txt" ] && { echo 'ok - sync replaces shared dirs only'; PASS=$((PASS+1)); } || { echo 'FAIL - stale shared asset or local file'; FAIL=$((FAIL+1)); }
echo "$PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
