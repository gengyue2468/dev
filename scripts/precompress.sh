#!/usr/bin/env bash
set -euo pipefail

immutable=${1:?pass the immutable asset directory}
test -d "$immutable"
count=0
while IFS= read -r -d '' asset; do
    gzip -n -4 -c -- "$asset" > "$asset.gz"
    zstd -q -3 -c -- "$asset" > "$asset.zst"
    ((count += 1))
done < <(find "$immutable" -type f -size +1023c \( -name '*.js' -o -name '*.css' \) -print0)
test "$count" -gt 0
printf 'Precompressed %d immutable JS/CSS files\n' "$count"
