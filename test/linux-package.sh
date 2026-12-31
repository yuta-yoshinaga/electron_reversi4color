#!/usr/bin/env bash
# Installs, starts and removes the package: linux-package.sh <deb> <version>. Runs in CI: it changes the system.
set -euo pipefail
deb=$(realpath "${1:?usage: linux-package.sh <deb> <version>}")
version=${2:?usage: linux-package.sh <deb> <version>}
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
app=/opt/Reversi4Color
check() {
  local message=$1
  shift
  if ! "$@"; then echo "FAILED: $message" >&2; exit 1; fi
  echo "ok: $message"
}
installed() { [[ $(dpkg-query -W -f '${Version} ${db:Status-Status}' reversi4color 2>/dev/null) == "$version installed" ]]; }
gone() { [[ ! -e $app && ! -L /usr/bin/reversi4color && ! -e /usr/share/applications/Reversi4Color.desktop && ! -e /usr/share/icons/hicolor/256x256/apps/reversi4color.png ]]; }

check 'nothing is installed yet' gone
sudo apt-get update -q
sudo apt-get install -yq "$deb" desktop-file-utils xvfb
check "version $version is installed" installed
check 'the installed files equal the build' diff -r "$root/Reversi4Color-linux-x64" "$app"
check 'the sandbox helper belongs to root and runs as root' test "$(stat -c '%U %a' "$app/chrome-sandbox")" = 'root 4755'
check 'nobody else can change the app' test -z "$(find "$app" ! -user root -o -perm /022 ! -type l)"
check 'the menu entry is valid' desktop-file-validate /usr/share/applications/Reversi4Color.desktop
check 'all libraries are there' test -z "$(ldd "$app/Reversi4Color" | grep 'not found')"

cd "$root/e2e"
check 'the installed app starts and plays' env REVERSI_APP=/usr/bin/reversi4color REVERSI_VERSION="$version" xvfb-run -a npm test -- --project=electron

sudo apt-get remove -yq reversi4color
check 'the package manager removes everything' gone
