# Court Atlas

An interactive basketball shot lab. Compare two fictional shot profiles with a shot map, a D3 kernel-density view, a possession replay, and zone-by-zone efficiency. Export the filtered subset as CSV.

[Open the demo](https://aveeks-dev.github.io/website/court-atlas/)

The simulation is deterministic. Each profile has distinct shot-zone weights and make probabilities. Points per attempt includes misses in the denominator and credits the appropriate shot value. The heatmap measures attempt concentration.

Run `npm ci`, then `npm run build`. Serve the directory with `python3 -m http.server 8000`. To publish an updated demo, copy `index.html`, `style.css`, `bundle.js`, and `THIRD-PARTY-LICENSES.txt` to the portfolio's `court-atlas/` directory.
