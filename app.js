import { contourDensity } from 'd3-contour';
import { geoPath } from 'd3-geo';

const zones = ['Rim', 'Midrange', 'Corner three', 'Above-break three'];
const profiles = ['Rim Runners', 'Arc Club'];
let seed = 47;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function attempt(index) {
  const profile = index % 2;
  const thresholds = profile ? [.24, .42, .61] : [.48, .71, .83];
  const roll = random();
  const zone = thresholds.filter(threshold => roll >= threshold).length;
  const angle = Math.PI * (zone === 3 ? .23 + .54 * random() : .13 + .74 * random());
  const distance = [12 + random()*35, 70 + random()*143, 0, 245 + random()*48][zone];
  const x = zone === 2 ? (random() < .5 ? 12 + random()*15 : 473 + random()*15) : 250 + Math.cos(angle)*distance;
  const y = zone === 2 ? 269 + random()*74 : 309 - Math.sin(angle)*distance;
  const made = random() < (profile ? [.59,.42,.41,.36] : [.68,.44,.35,.32])[zone];
  return { index: index + 1, profile: profiles[profile], zone: zones[zone], x, y, made, points: made ? (zone < 2 ? 2 : 3) : 0 };
}

const data = Array.from({ length: 180 }, (_, index) => attempt(index));
const el = id => document.getElementById(id);
const scrub = el('scrub');
scrub.max = data.length;
scrub.value = data.length;
const heat = contourDensity().x(shot => shot.x).y(shot => shot.y).size([500,360]).bandwidth(19).thresholds(9);
const path = geoPath();
const filtered = () => data.slice(0, Number(scrub.value)).filter(shot =>
  (el('zone').selectedIndex === 0 || shot.zone === el('zone').value) &&
  (el('team').selectedIndex === 0 || shot.profile === el('team').value));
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
}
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
  link.download = 'court-atlas-shots.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
render();
