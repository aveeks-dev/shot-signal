import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shotImpact, rematch, bootstrapGap, bootstrapDraws, compareProfiles, generateAttempts, profiles, zones } from './model.mjs';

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

test('every margin agrees with enumeration of scoring sequences', () => {
  // Compute the two profiles separately, without pairing attempts.
  function scores(n,two,three) {
    const totals = Array(3*n+1).fill(0);
    function visit(left,points,weight) {
      if (!left) { totals[points] += weight; return; }
      visit(left-1,points,weight*(1-two-three));
      visit(left-1,points+2,weight*two);
      visit(left-1,points+3,weight*three);
    }
    visit(n,0,1);
    return totals;
  }
  for (let n=1; n<=5; n++) {
    const rim = scores(n,.48*.68+.23*.44,.12*.35+.17*.32);
    const arc = scores(n,.24*.59+.18*.42,.19*.41+.39*.36);
    const {mass,zero} = rematch(n);
    const expected = Array(6*n+1).fill(0);
    arc.forEach((a,i)=>rim.forEach((r,j)=>expected[3*n+i-j]+=a*r));
    assert.equal(zero,3*n);
    assert.equal(mass.length,expected.length);
    mass.forEach((value,i)=>assert(Math.abs(value-expected[i])<1e-12));
  }
});

test('rematch odds conserve probability and the configured scoring advantage', () => {
  for (const n of [1,10,30,90,180]) {
    const {mass,zero,rimWin,tie,arcWin} = rematch(n);
    assert(Math.abs(rimWin+tie+arcWin-1)<1e-12);
    assert(mass.every(p=>p>=0));
    assert.equal(tie,mass[zero]);
    const mean = mass.reduce((total,p,i)=>total+p*(i-zero),0);
    assert(Math.abs(mean-compareProfiles().gap*n)<1e-10);
  }
  assert(rematch(90).rimWin > rematch(90).arcWin);
  for (const n of [0,-1,1.1,181,NaN]) assert.throws(()=>rematch(n),RangeError);
});

test('all single omissions agree with direct recomputation for each zone',()=>{
  const shots=generateAttempts();
  for(const zone of [null,...zones]){
    const sample=shots.filter(s=>!zone||s.zone===zone);
    const {rows,observed}=shotImpact(sample);
    assert.equal(rows.length,sample.length);
    for(const {shot,after,reversal} of rows){
      const rates=profiles.map(profile=>{
        const kept=sample.filter(s=>s!==shot&&s.profile===profile);
        return kept.reduce((sum,s)=>sum+s.points,0)/kept.length;
      });
      assert.ok(Math.abs(rates[1]-rates[0]-after)<1e-12);
      assert.equal(reversal,(rates[1]-rates[0])*observed<0);
    }
  }
});

test('only two makes reverse the observed corner-three lead after 101 shots',()=>{
  const sample=generateAttempts(101).filter(s=>s.zone==='Corner three');
  const result=shotImpact(sample);
  assert.deepEqual(result.counts,[7,11]);
  assert.deepEqual(result.rows.filter(r=>r.reversal).map(r=>r.shot.index),[11,45]);
  assert.equal(result.rows[1].after,1/22);
});

test('withhold undefined comparisons and distinguish a broken tie from a reversal',()=>{
  const shots=generateAttempts(4).map(shot=>({...shot,points:shot.index<=2?2:0}));
  assert.deepEqual(shotImpact(shots.slice(1)).rows,[]);
  const {observed,rows}=shotImpact(shots);
  assert.equal(observed,0);
  assert.ok(rows.every(row=>!row.reversal&&row.after!==0));
});
