#!/usr/bin/env bash
set -euo pipefail

root=${SHARED_PAGE_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}
version_file="$root/scripts/shared-page.version"
source_dirs=(js css images fonts)
source_files=(manifest.json)
usage() {
  echo "usage: shared-page.sh sync <tag> | check" >&2
  exit 2
}

[[ $# -ge 1 ]] || usage
command=$1
case "$command" in
  sync)
    [[ $# -eq 2 ]] || usage
    tag=$2
    [[ $tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "invalid tag: $tag" >&2; exit 1; }
    ;;
  check)
    [[ $# -eq 1 ]] || usage
    ;;
  *) usage ;;
esac

temp=$(mktemp -d)
cleanup() { rm -rf "$temp"; }
trap cleanup EXIT

if [[ -n ${SHARED_PAGE_SOURCE:-} ]]; then
  source_root=$SHARED_PAGE_SOURCE
else
  if [[ $command == sync ]]; then
    source_tag=$tag
  else
    [[ -f $version_file ]] || { echo "missing $version_file" >&2; exit 1; }
    IFS= read -r source_tag < "$version_file" || true
    [[ $source_tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "invalid tag in $version_file" >&2; exit 1; }
  fi
  archive="$temp/source.tar.gz"
  curl -fsSL --retry 5 --retry-all-errors --max-time 60 "https://github.com/yuta-yoshinaga/reversigo/archive/refs/tags/$source_tag.tar.gz" -o "$archive"
  mkdir "$temp/archive"
  tar -xzf "$archive" -C "$temp/archive"
  source_root=$(find "$temp/archive" -mindepth 1 -maxdepth 1 -type d -print -quit)
fi

for entry in "$source_root"/public/.[!.]* "$source_root"/public/..?* "$source_root"/public/*; do
  [[ -e $entry || -L $entry ]] || continue
  name=${entry##*/}
  if [[ $name != index.html && ! " ${source_dirs[*]} " =~ " $name " && ! " ${source_files[*]} " =~ " $name " ]]; then
    echo "unknown entry in source public/: $name" >&2
    exit 1
  fi
done
for name in "${source_dirs[@]}"; do
  [[ -d "$source_root/public/$name" ]] || { echo "missing source public/$name" >&2; exit 1; }
done
[[ -f "$source_root/public/index.html" ]] || { echo "missing source public/index.html" >&2; exit 1; }
for name in "${source_files[@]}"; do
  entry="$source_root/public/$name"
  if [[ -e $entry || -L $entry ]]; then
    [[ -f $entry && ! -L $entry ]] || { echo "source public/$name is not a regular file" >&2; exit 1; }
  fi
done

if [[ $command == sync ]]; then
  index_tag=$tag
else
  [[ -f $version_file ]] || { echo "missing $version_file" >&2; exit 1; }
  IFS= read -r index_tag < "$version_file" || true
  [[ $index_tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "invalid tag in $version_file" >&2; exit 1; }
fi
python3 -I - "$source_root/public/index.html" "$temp/index.html" "$index_tag" <<'PY'
import pathlib
import re
import sys

source = pathlib.Path(sys.argv[1]).read_bytes()
tag = sys.argv[3].encode()
replacements = [
    ("        Reversi.start('#reversi');", "        Reversi.start('#reversi', { players: 4, url: 'local:game', storage: 'electron4color', features: ['resume', 'redraw', 'undo', 'changeSettings', 'Moves', 'GameResult', 'Type3'] });"),
    ('    <script src="./js/func.js"></script>', '    <script src="./local/engine.js"></script>\n    <script src="./js/func.js"></script>'),
    ('    <meta property="og:image" content="https://reversigo.onrender.com/images/preview.png">', '    <meta property="og:image" content="https://yuta-yoshinaga.github.io/electron_reversi4color/images/preview.png">'),
    ('    <meta name="description" content="CPU や友だちと遊べるリバーシ。強さ、盤の大きさ、色を選べます。">', '    <meta name="description" content="4 色の石で競うリバーシ。CPU や友だちと遊べます。強さ、盤の大きさ、色を選べます。">'),
    ('    <meta property="og:title" content="Reversi">', '    <meta property="og:title" content="Reversi4Color">'),
    ('    <meta property="og:description" content="CPU や友だちと遊べるリバーシ。強さ、盤の大きさ、色を選べます。">', '    <meta property="og:description" content="4 色の石で競うリバーシ。CPU や友だちと遊べます。強さ、盤の大きさ、色を選べます。">'),
    ('    <title>Reversi</title>', '    <title>Reversi4Color</title>'),
]
lines = source.splitlines(keepends=True)
counts = [sum(line.removesuffix(b"\n").removesuffix(b"\r") == old.encode() for line in lines) for old, _ in replacements]
if any(count != 1 for count in counts):
    raise SystemExit(f"expected exactly one index.html line for each replacement, found {counts}")
for old, new in replacements:
    old, new = old.encode(), new.encode()
    for i, line in enumerate(lines):
        ending = b"\r\n" if line.endswith(b"\r\n") else b"\n" if line.endswith(b"\n") else b""
        if line.removesuffix(b"\n").removesuffix(b"\r") == old:
            lines[i] = (new.replace(b"\n", ending) if ending else new) + ending
            break
result = b"".join(lines)
pattern = rb'((?:src|href)="\./(?:js/[^"/]+\.js|css/[^"/]+\.css))("(?:\s|>))'
refs = list(re.finditer(pattern, result))
js_count = sum(b"./js/" in match.group(1) for match in refs)
css_count = sum(b"./css/" in match.group(1) for match in refs)
if not js_count or not css_count:
    raise SystemExit(f"expected js and css references, found js={js_count} css={css_count}")
result = re.sub(pattern, lambda match: match.group(1) + b"?v=" + tag + match.group(2), result)
pathlib.Path(sys.argv[2]).write_bytes(result)
PY

if [[ -f "$source_root/public/manifest.json" ]]; then
  python3 -I - "$source_root/public/manifest.json" "$temp/manifest.json" <<'PY'
import pathlib
import sys

source = pathlib.Path(sys.argv[1]).read_bytes()
replacements = [
    ('"name": "Reversi"', '"name": "Reversi4Color"'),
    ('"short_name": "Reversi"', '"short_name": "Reversi4Color"'),
    ('"description": "CPU や友だちと遊べるリバーシ"', '"description": "4 色の石で競うリバーシ"'),
]
for old, new in replacements:
    old, new = old.encode(), new.encode()
    count = source.count(old)
    if count != 1:
        raise SystemExit(f"expected exactly one manifest replacement for {old!r}, found {count}")
    source = source.replace(old, new, 1)
pathlib.Path(sys.argv[2]).write_bytes(source)
PY
fi

if [[ $command == sync ]]; then
  for name in "${source_files[@]}"; do
    entry="$root/docs/$name"
    if [[ -e $entry || -L $entry ]]; then
      [[ -f $entry && ! -L $entry ]] || { echo "docs/$name is not a regular file" >&2; exit 1; }
    fi
  done
  stage="$temp/public"
  mkdir "$stage"
  for name in "${source_dirs[@]}"; do cp -a "$source_root/public/$name" "$stage/$name"; done
  cp "$temp/index.html" "$stage/index.html"
  for name in "${source_files[@]}"; do
    if [[ -f "$source_root/public/$name" ]]; then cp "$temp/$name" "$stage/$name"; fi
  done
  for name in "${source_dirs[@]}"; do
    rm -rf "$root/docs/$name"
    cp -a "$stage/$name" "$root/docs/$name"
  done
  cp "$stage/index.html" "$root/docs/index.html"
  for name in "${source_files[@]}"; do
    rm -f "$root/docs/$name"
    if [[ -f "$stage/$name" ]]; then cp "$stage/$name" "$root/docs/$name"; fi
  done
  printf '%s\n' "$tag" > "$version_file"
  exit 0
fi

[[ -f $version_file ]] || { echo "missing $version_file" >&2; exit 1; }
IFS= read -r tag < "$version_file" || true
[[ $tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "invalid tag in $version_file" >&2; exit 1; }
status=0
# Short names keep the report readable.
ln -s "$(cd "$source_root/public" && pwd)" "$temp/expected"
ln -s "$(cd "$root/docs" && pwd)" "$temp/actual"
for name in "${source_dirs[@]}"; do
  if ! (cd "$temp" && diff -rq -- "expected/$name" "actual/$name") >&2; then status=1; fi
done
for name in "${source_files[@]}"; do
  expected="$source_root/public/$name"
  actual="$root/docs/$name"
  if [[ -e $expected || -L $expected ]]; then
    if [[ -e $actual || -L $actual ]]; then
      if [[ -f $actual && ! -L $actual ]]; then
        transformed="$temp/$name"
        [[ -f $transformed ]] || transformed=$expected
        if ! cmp -s "$transformed" "$actual"; then
          diff -u --label="expected docs/$name" --label="actual docs/$name" "$transformed" "$actual" >&2 || true
          status=1
        fi
      else
        echo "actual docs/$name is not a regular file" >&2
        status=1
      fi
    else
      echo "missing actual docs/$name" >&2
      status=1
    fi
  elif [[ -e $actual || -L $actual ]]; then
    echo "unexpected actual docs/$name" >&2
    status=1
  fi
done
if ! cmp -s "$temp/index.html" "$root/docs/index.html"; then
  diff -u --label="expected docs/index.html" --label="actual docs/index.html" "$temp/index.html" "$root/docs/index.html" >&2 || true
  status=1
fi
if [[ $status -eq 0 ]]; then
  echo "docs/ matches reversigo $tag"
fi
exit "$status"
