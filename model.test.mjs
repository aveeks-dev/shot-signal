import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bootstrapGap, bootstrapDraws, compareProfiles, generateAttempts, profiles, zones } from './model.mjs';

test('seed reproduces a full, on-court, correctly scored sample', () => {
  const attempts = generateAttempts();
  assert.equal(attempts.length, 180);
  assert.deepEqual(attempts, generateAttempts());
  assert.notDeepEqual(attempts, generateAttempts(180, 48));
  assert.equal(attempts.filter(shot => shot.profile === profiles[0]).length, 90);
  for (const [index, shot] of attempts.entries()) {
    assert.equal(shot.index, index + 1);
    assert(shot.x >= 0 && shot.x <= 500 && shot.y >= 0 && shot.y <= 360);
    const zone = zones.indexOf(shot.zone);
    assert(zone >= 0);
    assert.equal(shot.points, shot.made ? (zone < 2 ? 2 : 3) : 0);
  }
});

test('the exact scoring gap equals the summed selection and finishing effects', () => {
  const model = compareProfiles();
  const close = (got, want) => assert(Math.abs(got - want) < 1e-10);
  close(model.expected[0], .48 * 1.36 + .23 * .88 + .12 * 1.05 + .17 * .96);
  close(model.expected[1], .24 * 1.18 + .18 * .84 + .19 * 1.23 + .39 * 1.08);
  close(model.selection + model.finishing, model.gap);
  for (const row of model.zones) {
    close(row.selection + row.finishing, row.mix[1]*row.efficiency[1] - row.mix[0]*row.efficiency[0]);
  }
});

test('bootstrap interval is deterministic, counts all draws and encloses the seeded observed gap', () => {
  const sample = generateAttempts();
  const result = bootstrapGap(sample);
  assert.deepEqual(result,bootstrapGap(sample));
  assert.deepEqual(result.counts,[90,90]);
  assert(result.low < result.observed && result.observed < result.high);
  assert.equal(result.bins.reduce((a,b) => a+b,0),bootstrapDraws);
  assert(result.extent >= Math.max(Math.abs(result.low), Math.abs(result.high)));
});

test('bootstrap respects both the small-sample guard and a constant scoring gap', () => {
  assert.deepEqual(bootstrapGap(generateAttempts(8)),{counts:[4,4]});
  const sample = profiles.flatMap((profile,index) =>
    Array.from({length:5}, () => ({profile, points:index ? 3 : 2})));
  const { low, high, observed } = bootstrapGap(sample);
  assert.deepEqual([low,high,observed],[1,1,1]);
});
