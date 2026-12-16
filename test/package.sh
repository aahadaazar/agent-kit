#!/usr/bin/env bash
# Pass the release tarball to test the exact bytes that will be published.
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
archive=${1:-}
if [[ -z "$archive" ]]; then
  archive="$tmp/$(npm pack --silent --ignore-scripts --pack-destination "$tmp")"
fi
version=$(node -p "require('./package.json').version")
# Compare the actual tarball against tracked runtime assets and public docs.
git ls-files bin presets templates agents skills docs/errors.md package.json \
  README.md KIT.md CHANGELOG.md SECURITY.md CONTRIBUTING.md LICENSE NOTICE | LC_ALL=C sort > "$tmp/expected"
tar -tzf "$archive" | sed 's|^package/||' | LC_ALL=C sort > "$tmp/actual"
diff -u "$tmp/expected" "$tmp/actual"

npm install --global --prefix "$tmp/install" --offline --no-audit --no-fund --ignore-scripts "$archive"
kit="$tmp/install/bin/kit"
mkdir "$tmp/project"
cd "$tmp/project"
git init -q
test "$("$kit" --version)" = "$version"
"$kit" init --dry-run
test ! -e .kit
"$kit" init --yes
test "$(node .kit/cli/bin/kit.js --version)" = "$version"
"$kit" init --upgrade
"$kit" skills add tdd
test -s .kit/skills/tdd/SKILL.md
"$kit" uninstall --dry-run
test -f .kit/cli/bin/kit.js
"$kit" uninstall
test ! -e .kit/cli
test ! -e .kit/skills/tdd/SKILL.md
echo "Packed CLI $version passed"
