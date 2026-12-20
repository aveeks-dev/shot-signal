# Shot Signal

An interactive basketball shot lab. Compare two fictional shot profiles with a shot map, a D3 kernel-density view, a possession replay, and zone-by-zone efficiency. Export the filtered subset as CSV.

[Open the demo](https://aveeks-dev.github.io/website/shot-signal/)

The simulation is deterministic. Each profile has distinct shot-zone weights and make probabilities. Points per attempt includes misses in the denominator and credits the appropriate shot value. The heatmap measures attempt concentration.

Run `npm ci`, then `npm run build`. Serve the directory with `python3 -m http.server 8000`. To publish an updated demo, copy `index.html`, `style.css`, `bundle.js`, and `THIRD-PARTY-LICENSES.txt` to the portfolio's `shot-signal/` directory.

## Shot selection versus finishing

Open the comparison below the replay to see which part of the model accounts for the expected scoring gap. For each zone, let `w` be its share of attempts and `p` its expected points per attempt. The selection term is the difference in `w` times the average `p`. The finishing term is the difference in `p` times the average `w`. Adding them across zones yields the difference in expected scoring. The comparison uses the configured model, so filter and replay changes affect only the observed sample above it.

Run `npm test` to check that the sample is deterministic and that the scoring identity holds for every zone.

The observed-gap panel uses a deterministic two-sample bootstrap. It independently resamples points per shot within each profile and takes the middle 95% of 1,200 simulated gaps. The chart and interval follow the replay position and shot-zone filter. The panel waits for five shots per profile. This interval describes sampling variation in the simulator and is distinct from the scoring gap computed from its configured probabilities.
