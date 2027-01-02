import { contourDensity } from 'd3-contour';
import { geoPath } from 'd3-geo';

import { shotImpact, rematch, zones, profiles, generateAttempts, compareProfiles, bootstrapGap, bootstrapDraws, minShots } from './model.mjs';

const data = generateAttempts();
const el = id => document.getElementById(id);
const scrub = el('scrub');
scrub.max = data.length;
scrub.value = data.length;
const heat = contourDensity().x(shot => shot.x).y(shot => shot.y).size([500,360]).bandwidth(19).thresholds(9);
const path = geoPath();
const replayedInZone = () => data.slice(0, Number(scrub.value)).filter(shot =>
  el('zone').selectedIndex === 0 || shot.zone === el('zone').value);
const filtered = () => replayedInZone().filter(shot =>
  el('team').selectedIndex === 0 || shot.profile === el('team').value);
function summarize(shots) {
  return { makes: shots.filter(shot => shot.made).length, perAttempt: shots.length ? (shots.reduce((sum, shot) => sum + shot.points, 0) / shots.length).toFixed(2) : '—' };
}
function render() {
  const shots = filtered();
  const density = el('mode').selectedIndex === 1;
  el('legend').textContent = density ? 'Brighter = more attempts' : '● Made / ○ Missed';
  el('density').innerHTML = density && shots.length ? heat(shots).map((contour, index) =>
    `<path d="${path(contour)}" fill="#ff934c" fill-opacity="${.18 + index * .014}"/>`).join('') : '';
  el('shots').innerHTML = density ? '' : shots.map(shot =>
    `<circle cx="${shot.x.toFixed(1)}" cy="${shot.y.toFixed(1)}" r="${shot.made ? 4 : 3.3}" fill="${shot.made ? '#ffad78' : 'none'}" stroke="#ffad78" opacity=".82"><title>Attempt ${shot.index} · ${shot.profile} · ${shot.zone} · ${shot.made ? 'Made' : 'Missed'}</title></circle>`).join('');
  const {makes, perAttempt} = summarize(shots);
  el('metrics').innerHTML = `<div><strong>${shots.length}</strong>Attempts</div><div><strong>${shots.length ? Math.round(makes / shots.length * 100) + '%' : '—'}</strong>FG%</div><div><strong>${perAttempt}</strong>Points / attempt</div>`;
  el('zones').innerHTML = zones.map(zone => {
    const attempts = shots.filter(shot => shot.zone === zone);
    const stats = summarize(attempts);
    return `<tr><th scope="row">${zone}</th><td>${stats.makes}/${attempts.length}</td><td>${stats.perAttempt}</td></tr>`;
  }).join('');
  el('progress').textContent = `${scrub.value} / ${data.length} attempts`;
  scrub.setAttribute('aria-valuetext', el('progress').textContent);
  el('export').disabled = shots.length === 0;
  renderUncertainty();
  if (impactKey !== scrub.value+':'+el('zone').value) {
    impactKey = scrub.value+':'+el('zone').value;
    renderImpact();
  }
}
const comparison = compareProfiles();
const format = value => value.toFixed(3);
const signed = value => `${value >= 0 ? '+' : '−'}${format(Math.abs(value))}`;
el('comparison').innerHTML = comparison.zones.map(row =>
  `<tr><th scope="row">${row.zone}</th><td>${Math.round(row.mix[0]*100)}%</td><td>${Math.round(row.mix[1]*100)}%</td><td>${signed(row.selection)}</td><td>${signed(row.finishing)}</td></tr>`
).join('');
el('model-summary').textContent = `Expected points per attempt: ${profiles[0]} ${format(comparison.expected[0])} · ${profiles[1]} ${format(comparison.expected[1])}. Arc Club’s gap is ${signed(comparison.gap)} (${signed(comparison.selection)} selection and ${signed(comparison.finishing)} finishing).`;
let uncertaintyKey;
function renderUncertainty() {
  if (!el('uncertainty').open) return;
  const key = `${scrub.value}:${el('zone').selectedIndex}`;
  if (key === uncertaintyKey) return;
  uncertaintyKey = key;
  const result = bootstrapGap(replayedInZone());
  const { counts, bins, extent } = result;
  el('uncertainty-counts').textContent = `${profiles[0]}: ${counts[0]} attempts · ${profiles[1]}: ${counts[1]} attempts`;
  el('uncertainty-chart').hidden = !bins;
  if (!bins) {
    el('uncertainty-result').textContent = `At least ${minShots} attempts per profile are needed for this estimate.`;
    return;
  }
  const { observed, low, high } = result;
  el('uncertainty-result').textContent = `Observed gap: ${signed(observed)} points per attempt · 95% bootstrap interval: ${signed(low)} to ${signed(high)}.`;
  const max = Math.max(...bins);
  el('uncertainty-bars').replaceChildren(...bins.map(count => {
    const bar = document.createElement('i');
    bar.style.height = `${count / max * 100}%`;
    return bar;
  }));
  el('uncertainty-min').textContent = signed(-extent);
  el('uncertainty-max').textContent = signed(extent);
}
el('uncertainty').addEventListener('toggle',renderUncertainty);
el('uncertainty-draws').textContent = bootstrapDraws.toLocaleString('en-US');
let impact, impactKey;
function displayShot() {
  const row = impact.rows.find(r => r.shot.index === Number(el('omitted').value));
  if (!row) return;
  const {shot,after,reversal} = row;
  const leader = value => value === 0 ? 'Tie' : profiles[Number(value > 0)];
  el('impact-before').textContent = signed(impact.observed);
  el('impact-after').textContent = signed(after);
  el('impact-explain').textContent = `Without #${shot.index}, ${shot.profile} would have one fewer attempt and ${shot.points ? shot.points+' fewer points' : 'the same points'}. ` +
    (reversal ? `The lead switches from ${leader(impact.observed)} to ${leader(after)}.` :
      after === 0 ? 'Both scoring rates are equal.' : `${leader(after)} ${impact.observed ? 'still leads' : 'breaks the tie'}.`);
}
function renderImpact() {
  impact = shotImpact(replayedInZone());
  const {rows,observed} = impact;
  el('impact-details').hidden = !rows.length;
  if (!rows.length) {
    el('impact-result').textContent = 'Play at least two shots per team in this zone to compare rates.';
    return;
  }
  const flips = rows.filter(r => r.reversal).length;
  const ties = rows.filter(r => r.after === 0).length;
  el('impact-result').textContent = observed === 0
    ? `The teams are tied. Removing one shot breaks the tie in ${rows.length-ties} of ${rows.length} cases.`
    : `${flips} of ${rows.length} attempts would reverse the lead if removed. ${ties} would leave a tie.`;
  const ranked = [...rows].sort((a,b) => Math.abs(b.after-observed)-Math.abs(a.after-observed));
  el('omitted').replaceChildren(...ranked.map(({shot,reversal}) => new Option(
    `#${shot.index} · ${shot.profile} · ${shot.points ? '+'+shot.points : 'Miss'}${reversal ? ' · Flip' : ''}`,shot.index)));
  displayShot();
}
el('omitted').onchange = displayShot;
function cornerExample() {
  pause();
  scrub.value = 101;
  el('zone').value = 'Corner three';
  el('team').selectedIndex = 0;
  render();
}
el('corner-example').onclick = () => { cornerExample(); el('omitted').focus(); };

let timer;
function pause() {
  clearInterval(timer);
  timer = undefined;
  el('play').textContent = 'Play replay';
}
el('play').addEventListener('click', () => {
  if (timer) { pause(); return; }
  if (Number(scrub.value) === data.length) scrub.value = 0;
  render();
  el('play').textContent = 'Pause replay';
  timer = setInterval(() => {
    scrub.value = Number(scrub.value) + 1;
    render();
    if (Number(scrub.value) === data.length) pause();
  }, 125);
});
scrub.addEventListener('input', () => { pause(); render(); });
['team','zone','mode'].forEach(id => el(id).addEventListener('change', render));
el('export').addEventListener('click', () => {
  const rows = filtered().map(s => [s.index,s.profile,s.zone,s.x.toFixed(2),s.y.toFixed(2),s.made,s.points].join(','));
  const url = URL.createObjectURL(new Blob([['attempt,profile,zone,x,y,made,points', ...rows].join('\n') + '\n'], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'shot-signal-shots.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
render();

// The observed game and the independent rematch are separate experiments.
const scores = profiles.map(profile => data.reduce((sum,shot) =>
  sum+(shot.profile===profile ? shot.points : 0),0));
el('final-score').textContent = scores[1]+'–'+scores[0];
const margin = el('margin');
for (let n=1; n<=20; n++) margin.add(new Option(n+(n===1?' point':' points'),String(n)));
const sizes = [...document.querySelectorAll('[data-size]')];
const params = new URLSearchParams(location.search);
const initial = sizes.find(b=>b.dataset.size===params.get('shots'));
margin.value = String(scores[1]-scores[0]);
if ([...margin.options].some(o=>o.value===params.get('margin'))) margin.value = params.get('margin');
const percent = value => value>0 && value<.0005 ? '<0.1%' : (100*value).toFixed(1)+'%';
let odds, attempts;
function highlightMargin() {
  const cutoff = Number(margin.value);
  const chance = odds.mass.subarray(odds.zero+cutoff).reduce((a,b)=>a+b,0);
  el('tail').textContent = percent(chance);
  for (const bar of el('margin-bars').children)
    bar.classList.toggle('included', Number(bar.dataset.lead)>=cutoff);
}
function showOdds(n) {
  attempts = n;
  odds = rematch(n);
  sizes.forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.size)===n)));
  el('rim-win').textContent = percent(odds.rimWin);
  el('tie').textContent = percent(odds.tie);
  el('arc-win').textContent = percent(odds.arcWin);
  const bins = new Float64Array(121);
  odds.mass.forEach((prob,i)=>{ bins[Math.max(0,Math.min(120,i-odds.zero+60))] += prob; });
  const peak = Math.max(...bins);
  el('margin-bars').replaceChildren(...Array.from(bins,(prob,i)=>{
    const bar = document.createElement('i');
    bar.dataset.lead = i-60;
    bar.style.height = (prob/peak*100)+'%';
    bar.className = i<60 ? 'rim' : i===60 ? 'tie' : 'arc';
    return bar;
  }));
  highlightMargin();
}
function rememberOdds() {
  const url = new URL(location.href);
  url.searchParams.set('shots',attempts);
  url.searchParams.set('margin',margin.value);
  url.hash = 'rematch';
  history.replaceState(history.state,'',url);
}
sizes.forEach(button=>button.addEventListener('click',()=>{
  showOdds(Number(button.dataset.size));
  rememberOdds();
}));
margin.addEventListener('change',()=>{ highlightMargin(); rememberOdds(); });
showOdds(initial ? Number(initial.dataset.size) : 90);

if (new URLSearchParams(location.search).get('example') === 'corner') cornerExample();
