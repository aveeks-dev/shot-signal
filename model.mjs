export const zones = ['Rim', 'Midrange', 'Corner three', 'Above-break three'];
export const profiles = ['Rim Runners', 'Arc Club'];

const shotMix = [[48, 23, 12, 17], [24, 18, 19, 39]];
const accuracy = [[.68, .44, .35, .32], [.59, .42, .41, .36]];
const shotValue = [2, 2, 3, 3];

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function generateAttempts(count = 180, seed = 47) {
  const random = seededRandom(seed);
  return Array.from({ length: count }, (_, index) => {
    const profile = index % 2;
    const roll = random() * 100;
    let cumulative = 0;
    const zone = shotMix[profile].findIndex(share => {
      cumulative += share;
      return roll < cumulative;
    });
    const angle = Math.PI * (zone === 3 ? .23 + .54 * random() : .13 + .74 * random());
    const distance = [12 + random() * 35, 70 + random() * 143, 0, 245 + random() * 48][zone];
    const x = zone === 2 ? (random() < .5 ? 12 + random() * 15 : 473 + random() * 15) : 250 + Math.cos(angle) * distance;
    const y = zone === 2 ? 269 + random() * 74 : 309 - Math.sin(angle) * distance;
    const made = random() < accuracy[profile][zone];
    return { index: index + 1, profile: profiles[profile], zone: zones[zone], x, y, made, points: made ? shotValue[zone] : 0 };
  });
}

export function compareProfiles() {
  const rows = zones.map((zone, index) => {
    const mix = shotMix.map(profile => profile[index] / 100);
    const efficiency = accuracy.map(profile => profile[index] * shotValue[index]);

    // Midpoint weighting assigns the mix/rate interaction symmetrically.
    const selection = (mix[1] - mix[0]) * (efficiency[1] + efficiency[0]) / 2;
    const finishing = (efficiency[1] - efficiency[0]) * (mix[1] + mix[0]) / 2;
    return { zone, mix, efficiency, selection, finishing };
  });
  const expected = profiles.map((_, i) => rows.reduce((sum, row) => sum + row.mix[i] * row.efficiency[i], 0));
  return {
    zones: rows,
    expected,
    gap: expected[1] - expected[0],
    selection: rows.reduce((sum, row) => sum + row.selection, 0),
    finishing: rows.reduce((sum, row) => sum + row.finishing, 0),
  };
}

const mean = values => values.reduce((sum, point) => sum + point, 0) / values.length;

export const bootstrapDraws = 1200;
export const minShots = 5;

export function bootstrapGap(attempts) {
  const points = profiles.map(profile => attempts.filter(shot => shot.profile === profile).map(shot => shot.points));
  const counts = points.map(sample => sample.length);
  if (counts.some(count => count < minShots)) return { counts };

  const random = seededRandom(8327);
  const resampleMean = sample => {
    let sum = 0;
    for (let draw = 0; draw < sample.length; draw++) sum += sample[Math.floor(random() * sample.length)];
    return sum / sample.length;
  };
  const draws = Array.from({ length:bootstrapDraws }, () => {
    const baseline = resampleMean(points[0]);
    return resampleMean(points[1]) - baseline;
  }).sort((a,b) => a-b);
  const quantile = p => {
    const index = (draws.length - 1) * p;
    const before = Math.floor(index);
    return draws[before] + (draws[Math.ceil(index)] - draws[before]) * (index - before);
  };
  const extent = Math.max(.05, Math.abs(draws[0]), Math.abs(draws.at(-1)));
  const bins = Array(25).fill(0);
  for (const draw of draws) {
    const index = Math.floor((draw / extent + 1) * bins.length / 2);
    bins[Math.min(bins.length - 1, Math.max(0,index))]++;
  }
  return { counts, observed:mean(points[1]) - mean(points[0]), low:quantile(.025), high:quantile(.975), extent, bins };
}
