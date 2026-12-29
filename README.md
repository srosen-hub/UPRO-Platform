# Load Disaggregation

Five stages: a year of meter data, one day of it, patterns in the signal, the day split by
appliance, and one appliance over the year. Open `index.html` in a browser; there is nothing to install.

Arrow keys move between stages, up/down change the day, R replays the disaggregation animation.

## Colors

Appliance colors are the `Chart/Appliance/*` variables in the AWB Official design library, stacked
in AWB order. AWB has no solar variable, so solar uses `#ffb84f` from the Bidgely web appliance
palette. They are set once, in `src/mlx/data.js`. Thin lines use a darker shade of the same color so
pale ones stay visible on white.

## Structure

```
src/brand.js     Bidgely logo as a data URI
src/shell.js     helpers and tooltip
src/base.css     design tokens and base rules shared with the portal
src/mlx/         the explorer
  data.js        synthetic premises: 365 days x 96 intervals per appliance (header documents how to
                 swap in production outputs)
  analysis.js    event detection, measured characteristics, attributes, example days
  charts.js      heatmap and its color scales, SVG chart frame, heatmap to load curve transition
  icons.js       attribute and end-use icons
  explorer.js    page, shared state and the five stages
  styles.css     explorer styles
scripts/build.sh assembles src/ into index.html
```

All data is synthetic. Appliance values are the simulated loads, not model predictions. The page itself
does not say so at the moment, so say it when presenting.
