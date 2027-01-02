# Shot Signal

An interactive basketball shot lab. Compare two fictional shot profiles with a shot map, a D3 kernel-density view, a possession replay, and zone-by-zone efficiency. Export the filtered subset as CSV.

[Open the demo](https://aveeks-dev.github.io/website/shot-signal/)

The simulation is deterministic. Each profile has distinct shot-zone weights and make probabilities. Points per attempt includes misses in the denominator and credits the appropriate shot value. The heatmap measures attempt concentration.

Run `npm ci`, then `npm run build`. Serve the directory with `python3 -m http.server 8000`. To publish an updated demo, copy `index.html`, `style.css`, `bundle.js`, and `THIRD-PARTY-LICENSES.txt` to the portfolio's `shot-signal/` directory.

## Shot selection versus finishing

Open the comparison below the replay to see which part of the model accounts for the expected scoring gap. For each zone, let `w` be its share of attempts and `p` its expected points per attempt. The selection term is the difference in `w` times the average `p`. The finishing term is the difference in `p` times the average `w`. Adding them across zones yields the difference in expected scoring. The comparison uses the configured model, so filter and replay changes affect only the observed sample above it.

Run `npm test` to check that the sample is deterministic and that the scoring identity holds for every zone.

The observed-gap panel uses a deterministic two-sample bootstrap. It independently resamples points per shot within each profile and takes the middle 95% of 1,200 simulated gaps. The chart and interval follow the replay position and shot-zone filter. The panel waits for five shots per profile. This interval describes sampling variation in the simulator and is distinct from the scoring gap computed from its configured probabilities.

## How often would the underdog win?

[Explore a rematch](https://aveeks-dev.github.io/website/shot-signal/?shots=90&margin=8#rematch). Arc Club wins the seeded game 107–99. With 90 attempts per team, the model gives Arc Club a 36.7% chance to win a fresh game and a 22.1% chance to win by eight or more. Ties stay ties.

For each team, sum zone share times make probability separately for two- and three-point shots. The remaining probability belongs to misses. Pair one attempt from each team to get the distribution of the change in Arc Club’s lead, from −3 to +3. Starting at a tie, convolve that seven-value distribution once per pair of shots. This computes every possible margin up to floating-point precision in quadratic time and linear space. The chart combines margins of 60 or more in each tail. Thresholds use the full distribution.

The two profiles have independent attempts and fixed shooting rates. There are no free throws, turnovers, clock effects or overtime. The replay and zone filters change the observed bootstrap sample only. The URL preserves the rematch shot count and margin. Tests compare every margin with exhaustive enumeration for one through five shots per team and verify probability mass and expected margin through 180 shots.

## Which attempts change the observed leader?

[Inspect the first 101 attempts](https://aveeks-dev.github.io/website/shot-signal/?example=corner#impact). Among the 18 corner threes, both profiles scored six points. Rim Runners did it in seven attempts and Arc Club in eleven. Removing either make by Rim Runners changes the gap from −0.312 to +0.045 points per attempt.

The comparison subtracts one shot and its points from the shooter's totals. It checks every omission independently, using both profiles in the selected zone through the replay cursor. It requires at least two attempts per team. A tie is tracked separately from a reversal. These are changes to the observed rates only. The actual replay, exported shots and independent rematch probabilities stay intact.
