#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
source_dir="${1:-../../JR Manager/ui}"
for type in js css; do
    cp "$source_dir/jr-ui.$type" "assets/components/planpoint/$type/"
done
