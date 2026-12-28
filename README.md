# Load Disaggregation

Standalone version of the Load Disaggregation explorer from the UtilityAI Pro portal. Six stages go
from a year of interval data, to one day, to appliance signatures, to appliance estimates, to
attributes, to engine outputs. Open `index.html` in a browser; there is nothing to install.

Arrow keys move between stages, up/down change the day, P starts presentation mode, R replays.

## Colors

Appliance colors are the `Chart/Appliance/*` variables in the AWB Official design library, stacked
in AWB order. AWB has no solar variable, so solar uses `#ffb84f` from the Bidgely web appliance
palette. They are set once, in `src/mlx/data.js`. Thin lines use a darker shade of the same color so
pale ones stay visible on white.

## Structure

```
src/brand.js     Bidgely logo as a data URI
src/shell.js     helpers, tooltip and the model specification shown in the drawer
src/base.css     design tokens and base rules shared with the portal
src/mlx/         the explorer, same files as in the portal
  data.js        synthetic premises: 365 days x 96 intervals per appliance (header documents how to
                 swap in production outputs)
  analysis.js    event detection, measured characteristics, attributes, recommended days
  charts.js      heatmap and its color scales, SVG chart frame, heatmap to load curve transition
  engines.js     the six engine examples in stage 6
  explorer.js    shell, shared state, stages, comparison, drawer
  styles.css     explorer styles
scripts/build.sh assembles src/ into index.html
```

All data is synthetic. Appliance values are the simulated loads, not model predictions, and no
accuracy or confidence figures are shown.
