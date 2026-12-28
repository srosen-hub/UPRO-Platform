#!/usr/bin/env bash
# Assemble src/ into index.html, a single file that opens locally or can be hosted anywhere.
set -euo pipefail
cd "$(dirname "$0")/.."
{
  echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
  echo '<title>Load Disaggregation · UtilityAI Pro</title>'
  echo '<meta name="description" content="From a year of smart meter data to appliance-level usage, shown with synthetic demonstration data.">'
  echo '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
  echo '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap">'
  echo '<style>'; cat src/base.css src/mlx/styles.css; echo '</style></head><body>'
  echo '<div class="tip" id="tip" hidden></div>'
  echo '<script>(() => {"use strict";'; for f in brand shell mlx/data mlx/analysis mlx/charts mlx/engines mlx/explorer init; do cat src/$f.js; echo; done; echo '})();</script></body></html>'
} > index.html
echo "built index.html"
