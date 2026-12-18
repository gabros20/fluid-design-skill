#!/bin/sh
# Regenerate the live demo's engine from the pack: `fluid generate` for ./fluid.config.json writes
# engine/ (fluid.css, fluid.js, fluid.d.ts, README.md). Never edit engine/ by hand. Run from
# anywhere after a change to the generator or to the demo's config, then re-run the `fluid explain`
# commands in ../README.md if a number on the page could have moved.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
cd "$here"
node ../../skills/fluid-design/bin/fluid generate
grep -o -- '--fluid-build: "[^"]*"' engine/fluid.css | head -1
