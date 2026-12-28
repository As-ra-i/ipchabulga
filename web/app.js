(() => {
'use strict';
const { fmt, shortName, STD, weekName, genrank, genrankCar, said, changes, DIMS, words, shape } = PARKING_CORE;
let B = null; // 측정 자료
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ───────── 상태 ───────── */
const DEFAULTS = { q: 'vehicles-ev-best-general-4', car: '', std: 'legacy_medium', custom: null };
const state = { ...DEFAULTS };
const question = () => B.questions.find(q => q.slug === state.q);
const limits = () => state.std === 'custom' ? state.custom : B.standards[state.std];
const stdName = () => state.std === 'custom' ? '내 건물' : STD[state.std].name;
const judge = name => PARKING_CORE.judge(B.models[name], limits());

const easySaid = () => (question().cars_latest.find(c => c.name === state.car) || {}).easy || []; // '주차가 편하다'고 적은 AI와 문장

/* 못 들어갈 때 보여 줄 대안: 같은 질문 먼저, 없으면 비슷한 차를 추천한 다른 질문 */
function alternative() {
  const rank = { ok: 0, tight: 1 };
  const pool = (q, extra) => q.cars_latest.map(c => ({ ...c, q, extra, v: judge(c.name).v })).filter(c => c.v !== 'no' && c.name !== state.car);
  const best = l => l.sort((a, b) => rank[a.v] - rank[b.v] || b.votes - a.votes)[0];
  const here = best(pool(question()));
  if (here) return here;
  const t = B.models[state.car].type, kind = ['경', '전기', 'SUV', '세단'].find(k => t.includes(k)) || '';
  const others = B.questions.filter(q => q.slug !== state.q).flatMap(q => pool(q, true));
  return best(others.filter(c => B.models[c.name].type.includes(kind))) || best(others) || null;
}

/* ───────── 이 브라우저에 남기는 것: 내 주차타워, 후보 차, 마지막으로 본 측정 주 ───────── */
let mine = { cars: [] };
try { const m = JSON.parse(localStorage.getItem('mine')); if (m && Array.isArray(m.cars)) mine = m; } catch {}
function keepMine(next) { Object.assign(mine, next); try { localStorage.setItem('mine', JSON.stringify(mine)); return true; } catch { return false; } }
const saved = () => mine.cars.filter(n => Object.hasOwn(B.models, n));
const votesIn = (q, car) => (q.cars_latest.find(c => c.name === car) || { votes: 0 }).votes;
const bestQ = car => votesIn(question(), car) ? state.q : [...B.questions].sort((a, b) => votesIn(b, car) - votesIn(a, car))[0].slug;
let freshWeek = false, intro = '';

function renderMine() {
  const list = saved(), on = list.includes(state.car), M = B.meta;
  $('keep').setAttribute('aria-pressed', on); $('keep').querySelector('span').textContent = on ? '후보에서 빼기' : '후보 담기';
  const asked = (n, k) => B.questions.filter(q => q[k].some(c => c.name === n)).length;
  $('mineNote').textContent = list.length ? `${stdName()} 주차타워 기준이에요. 추천 횟수는 ${weekName(M.latest_week)} 측정이고 매주 바뀌어요.` : '판정 옆 책갈피를 누르면 마음에 둔 차가 여기에 모여요. 다음에 열어도 내 주차타워 기준으로 바로 견줄 수 있어요.';
  $('mineList').innerHTML = list.map(n => {
    const j = judge(n), a = asked(n, 'cars_latest'), p = asked(n, 'cars_prev');
    return `<li><button type="button" class="go" data-car="${n}"><span class="dot ${j.v}"></span>${shortName(n)}<small>${words(j).big}. 질문 ${B.questions.length}개 중 ${a}개에서 추천${a === p ? '' : `, 지난주 ${p}개`}</small></button><button type="button" class="drop" data-car="${n}" aria-label="${shortName(n)} 빼기">빼기</button></li>`;
  }).join('');
  const fit = list.filter(n => judge(n).v !== 'no').length;
  if (list.length) $('why').innerHTML = `<span>${freshWeek ? `${weekName(M.latest_week)} 추천이 새로 나왔어요.` : `${stdName()} 주차타워 기준이에요.`}</span> <span><b>내 후보 ${list.length}대 중 ${fit}대</b>가 들어가요. <a href="#mine">후보 보기</a></span>`;
  else $('why').innerHTML = intro;
}

/* ───────── 소리 ───────── */
let ac = null, soundOn = true;
try { soundOn = localStorage.getItem('sound') !== 'off'; } catch {}
function wakeAudio() {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!soundOn || !C) return;
  ac = ac || new C();
  if (ac.state === 'suspended') ac.resume();
}
function tone(type, f0, f1, at, dur, vol) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}
function play(v) {
  if (!ac || !soundOn) return;
  if (v === 'no') { tone('sine', 130, 42, 0, 0.22, 0.5); tone('square', 880, 880, 0.24, 0.13, 0.05); tone('square', 880, 880, 0.44, 0.13, 0.05); }
  else if (v === 'tight') { tone('sine', 660, 660, 0, 0.16, 0.14); tone('sine', 660, 660, 0.22, 0.16, 0.14); }
  else { tone('sine', 660, 660, 0, 0.18, 0.14); tone('sine', 990, 990, 0.14, 0.34, 0.14); }
}

/* ───────── 전광판 ───────── */
function led(text, color) {
  const cv = $('ledCanvas'), c = cv.getContext('2d'), cols = 74, rows = 19, step = 3.75;
  const o = document.createElement('canvas'); o.width = cols; o.height = rows;
  const x = o.getContext('2d', { willReadFrequently: true });
  x.font = '500 17px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(text, cols / 2, rows / 2 + 1);
  const px = x.getImageData(0, 0, cols, rows).data;
  c.clearRect(0, 0, cv.width, cv.height);
  const ox = (cv.width - cols * step) / 2 + step / 2, oy = (cv.height - rows * step) / 2 + step / 2;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const a = px[(r * cols + k) * 4 + 3];
    c.fillStyle = a > 120 ? color : '#2a2a2d';
    c.beginPath(); c.arc(ox + k * step, oy + r * step, 1.55, 0, 7); c.fill();
  }
  $('ledText').textContent = text;
}
const LED = { no: ['입차불가', '#ff453a'], ok: ['입차가능', '#30d158'], tight: ['턱걸이', '#ff9f0a'], wait: ['진입 중', '#d1d1d6'] };

/* ───────── 그림: 1px 당 mm 가 고정된 입구 정면 + 한 점 투시 ───────── */
const EYE = 1350, FOCAL = 6000, Z0 = -1000, ZLEN = 2500, GATE = 0.4;
let geo = null, els = {}, J = null;
const zAt = p => Z0 + p * ZLEN;
const stopAt = j => j.v !== 'no' ? 1 : ({ height: GATE, width: GATE, length: 0.55, weight: 0.8 })[j.bad[0].k];

function build() {
  const w = $('stage').clientWidth, h = $('stage').clientHeight, L = limits();
  if (!w || !h) return;
  J = judge(state.car);
  const wide = w > 600, low = h < 270, beam = wide ? 44 : low ? 16 : 26, top = (wide ? 56 : 36) + beam, bottom = wide ? 64 : 40, side = wide ? 120 : 50;
  const k = Math.min((w - side * 2) / Math.max(L.width, 1500), (h - top - bottom) / Math.max(L.height, 1200));
  const cx = w / 2, fy = h - bottom - (h - top - bottom - L.height * k) * .42, W = L.width * k, H = L.height * k, x0 = cx - W / 2, x1 = cx + W / 2, y0 = fy - H;
  const s = z => FOCAL / (FOCAL + z), gy = z => fy - EYE * k + EYE * k * s(z);
  const bs = s(5200), by = gy(5200), bx0 = cx - W / 2 * bs, bx1 = cx + W / 2 * bs, bt = by - H * bs;
  const fs = s(Z0), fY = gy(Z0), post = 18;
  geo = { k, cx, fy, s, gy };
  const poly = (p, c) => `<polygon points="${p}" style="fill:var(${c})"/>`;
  const line = (a, b, c, d, st = '--edge', sw = 1) => `<path d="M${a} ${b}L${c} ${d}" fill="none" stroke-width="${sw}" style="stroke:var(${st})"/>`;
  const tick = (x, y) => `<path d="M${x - 4} ${y + 4}l8 -8" stroke-width="1.2" style="stroke:var(--ink2)"/>`;
  const C = shape(J.m), M = J.m, bad = J.bad[0];

  /* 확대경: 실제 비례로는 안 보이는 몇 mm 를 키워 보여 준다 */
  let loupe = '';
  if (bad && (bad.k === 'height' || bad.k === 'width')) {
    const isH = bad.k === 'height', gap = bad.over * k / (isH ? 1 : 2);
    if (gap < 14) {
      const r = wide ? 56 : 37, lx = Math.min(x1 + (wide ? 50 : 10), w - r - 6), lyy = y0 + r + (wide ? 60 : 34), e = r * .62;
      const px = isH ? cx + (C.r - 190) * k : x1 + gap, py = isH ? y0 : fy - M.height * .4 * k;
      const a = Math.atan2(lyy - py, lx - px);
      loupe = `<g class="loupe" id="loupe" role="button" tabindex="0" aria-label="${fmt(bad.over)}mm를 실제 크기로 보기">${line(px, py, lx - Math.cos(a) * r, lyy - Math.sin(a) * r, '--ink', 1)}
        <circle cx="${lx}" cy="${lyy}" r="${r}" style="fill:var(--back)"/><g clip-path="url(#lc)">` +
        (isH ? `<rect x="${lx - r}" y="${lyy - r}" width="${2 * r}" height="${r * 1.15}" fill="url(#hatch)"/>
          <rect x="${lx - r}" y="${lyy + r * .15 - e}" width="${r * 1.5}" height="${3 * r}" rx="8" style="fill:var(--car)"/>
          <rect x="${lx - r}" y="${lyy + r * .15 - e}" width="${r * 1.5}" height="${e}" style="fill:var(--redF)"/>${line(lx - r, lyy + r * .15, lx + r, lyy + r * .15, '--ink', 1.5)}`
        : `<rect x="${lx - r * .15}" y="${lyy - r}" width="${2 * r}" height="${2 * r}" fill="url(#hatch)"/>
          <rect x="${lx - 2 * r}" y="${lyy - r * .5}" width="${r * 1.85 + e}" height="${3 * r}" rx="8" style="fill:var(--car)"/>
          <rect x="${lx - r * .15}" y="${lyy - r * .5}" width="${e}" height="${3 * r}" style="fill:var(--redF)"/>${line(lx - r * .15, lyy - r, lx - r * .15, lyy + r, '--ink', 1.5)}`) +
        `</g><circle cx="${lx}" cy="${lyy}" r="${r}" fill="none" stroke-width="1.5" style="stroke:var(--ink)"/>
        <rect x="${lx - 37}" y="${lyy + r + 4}" width="74" height="22" rx="11" style="fill:var(--ink)"/><text x="${lx}" y="${lyy + r + 19}" text-anchor="middle" class="lt">실제 크기로</text></g>`;
      loupe = `<clipPath id="lc"><circle cx="${lx}" cy="${lyy}" r="${r}"/></clipPath>` + loupe;
    }
  }

  $('scene').setAttribute('viewBox', `0 0 ${w} ${h}`);
  $('scene').innerHTML = `<title id="sceneTitle">${stdName()} 주차타워 입구와 ${state.car}의 뒷모습. 같은 비례로 그렸어요.</title>
  <defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" style="fill:var(--frame)"/><path d="M0 0V6" stroke-width="1.6" style="stroke:var(--hatch)"/></pattern>
  <clipPath id="body"><path d="${C.body}"/></clipPath>
  <clipPath id="open"><rect x="${x0}" y="${y0}" width="${W}" height="${h}"/></clipPath></defs>
  <g id="world">
    ${poly(`${cx - W / 2 * fs},${fY} ${cx + W / 2 * fs},${fY} ${x1},${fy} ${x0},${fy}`, '--fill')}
    ${line(x0, fy, cx - W / 2 * fs, fY, '--hatch')}${line(x1, fy, cx + W / 2 * fs, fY, '--hatch')}
    ${poly(`${x0},${y0} ${x1},${y0} ${bx1},${bt} ${bx0},${bt}`, '--ceil')}
    ${poly(`${x0},${y0} ${bx0},${bt} ${bx0},${by} ${x0},${fy}`, '--wall')}${poly(`${x1},${y0} ${bx1},${bt} ${bx1},${by} ${x1},${fy}`, '--wall')}
    <rect x="${bx0}" y="${bt}" width="${bx1 - bx0}" height="${by - bt}" style="fill:var(--back)"/>
    <g id="pallet">${poly(`${x0},${fy} ${x1},${fy} ${bx1},${by} ${bx0},${by}`, '--floor')}
      ${[-.4, -.28, .28, .4].map(f => line(cx + W * f, fy, cx + W * f * bs, by, '--edge', .8)).join('')}</g>
    <g id="inside" clip-path="url(#open)"></g>
    <rect x="${x0 - post}" y="${y0 - beam}" width="${W + post * 2}" height="${beam}" fill="url(#hatch)"/>
    <rect x="${x0 - post}" y="${y0}" width="${post}" height="${H + 7}" fill="url(#hatch)"/><rect x="${x1}" y="${y0}" width="${post}" height="${H + 7}" fill="url(#hatch)"/>
    <path d="M${x0 - post} ${fy + 7}V${y0 - beam}H${x1 + post}V${fy + 7}M${x0} ${fy + 7}V${y0}H${x1}V${fy + 7}" fill="none" stroke-width="1.5" style="stroke:var(--ink)"/>
    <rect id="scale" x="${x0}" y="${fy}" width="${W}" height="7" stroke-width="1.5" style="fill:var(--floor);stroke:var(--ink)"/>
    <g id="arm"><rect x="${x0 - 9}" y="${fy - 800 * k - 3.5}" width="${W + 4}" height="7" rx="3.5" style="fill:var(--frame);stroke:var(--ink)"/>
      <path d="M${x0 + 12} ${fy - 800 * k}H${x1 - 12}" stroke-width="4" stroke-dasharray="14 14" style="stroke:var(--edge)"/></g>
    <circle cx="${x0 - 9}" cy="${fy - 800 * k}" r="5" style="fill:var(--ink)"/>
    <g>${line(x0 - 32, y0, x0 - 32, fy, '--ink2')}${tick(x0 - 32, y0)}${tick(x0 - 32, fy)}
      <text transform="translate(${x0 - 37} ${(y0 + fy) / 2}) rotate(-90)" text-anchor="middle">${fmt(L.height)}</text></g>
    <g>${line(x0, fy + 22, x1, fy + 22, '--ink2')}${tick(x0, fy + 22)}${tick(x1, fy + 22)}
      <text x="${cx}" y="${fy + 35}" text-anchor="middle">${fmt(L.width)}</text></g>
    <g id="outside"></g>${loupe}
  </g>`;
  const ns = 'http://www.w3.org/2000/svg', car = document.createElementNS(ns, 'g');
  car.innerHTML = C.svg + `<g class="overlap" clip-path="url(#body)" style="fill:var(--redF)"><rect x="-3000" y="-5000" width="6000" height="${5000 - L.height}"/><rect x="${L.width / 2}" y="-5000" width="3000" height="5000"/><rect x="${-L.width / 2 - 3000}" y="-5000" width="3000" height="5000"/></g>`;
  els = { car, world: $('world'), inside: $('inside'), outside: $('outside'), arm: $('arm'), pallet: $('pallet'), pivot: [x0 - 9, fy - 800 * k] };
  draw(pos);
}

let pos = 0, armOpen = 0, sink = 0, shake = 0;
function draw(p) {
  if (!geo) return;
  const z = zAt(p), s = geo.s(z), host = z > 0 ? els.inside : els.outside;
  if (els.car.parentNode !== host) host.appendChild(els.car);
  els.car.setAttribute('transform', `translate(${geo.cx} ${geo.gy(z) + sink}) scale(${geo.k * s})`);
  els.pallet.setAttribute('transform', `translate(0 ${sink * .6})`);
  els.arm.setAttribute('transform', `translate(${els.pivot[0]} ${els.pivot[1]}) rotate(${-88 * armOpen}) scale(${1 - .5 * armOpen} 1) translate(${-els.pivot[0]} ${-els.pivot[1]})`);
  els.world.setAttribute('transform', `translate(${shake} 0)`);
  const track = $('slide').clientWidth - 52, x = Math.max(0, Math.min(1, p)) * track;
  $('slide').querySelector('.thumb').style.transform = `translateX(${x}px)`;
  $('slide').querySelector('.fill').style.width = x + 52 + 'px';
  // 글자는 손잡이가 비켜 준 쪽 가운데에 둔다
  const lb = $('slideLabel').style, right = x < track * .6;
  lb.left = right ? x + 52 + 'px' : '0'; lb.right = right ? '0' : track - x + 52 + 'px';
}
/* 차단봉은 입구에서 막히지 않는 차에만 열린다 */
const armFor = p => stopAt(J) > GATE ? Math.max(0, Math.min(1, (p - .08) / .24)) : 0;

/* ───────── 움직임 ───────── */
let raf = 0, done = false;
function animate(ms, step) {
  cancelAnimationFrame(raf);
  return new Promise(res => {
    let t0 = 0;
    const f = t => { t0 = t0 || t; const u = Math.min(1, (t - t0) / ms); step(u); u < 1 ? raf = requestAnimationFrame(f) : res(); };
    raf = requestAnimationFrame(f);
  });
}
function settle(loud) {           // 판정이 나온 순간
  if (done) return;
  done = true; show(J.v);
  if (loud) { play(J.v); if (J.v === 'no' && soundOn && ac && navigator.vibrate) navigator.vibrate([40, 60, 40]); }
}
async function run() {            // 끝까지 밀어 넣기
  const end = stopAt(J), no = J.v === 'no';
  if (calm.matches || document.hidden) { pos = end; armOpen = armFor(end); sink = shake = 0; draw(pos); settle(true); return; }
  if (pos >= end - .02) pos = 0;
  waiting(); sink = shake = 0;
  const from = pos, ease = no ? u => u * u * (1.6 - .6 * u) : u => u < .5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2;
  await animate((no ? 850 : 1350) * Math.max(.35, (end - from) / end), u => { pos = from + (end - from) * ease(u); armOpen = armFor(pos); draw(pos); });
  settle(true);
  if (no) bounce(end);
}
function bounce(end) {
  if (calm.matches) return;
  const weight = J.bad[0].k === 'weight';
  animate(420, u => {
    const d = (1 - u) ** 2;
    pos = end - (weight ? 0 : .045 * Math.abs(Math.sin(u * Math.PI * 2)) * d);
    shake = 3 * Math.sin(u * Math.PI * 7) * d; sink = weight ? 5 * Math.min(1, u * 6) : 0;
    draw(pos);
  });
}

/* ───────── 화면 글 ───────── */
function setV(v) { document.querySelector('.app').dataset.v = v; $('stage').classList.toggle('hit', v === 'no'); }
function waiting() {
  done = false; setV('wait'); led(...LED.wait);
  $('big').textContent = '들어갈까요?'; $('callout').textContent = ''; $('sub').textContent = '';
  $('slideLabel').textContent = '리프트에 밀어 넣기';
}
function show(v) {
  const t = words(J), n = easySaid().length, praise = n && v !== 'tight' ? `<button type="button" class="said">AI ${n}곳은 이 차가 주차하기 편하다고 했어요</button>` : '';
  setV(v); led(...LED[v]);
  $('big').textContent = t.big; $('callout').textContent = t.call; $('sub').innerHTML = praise || t.sub;
  $('slideLabel').textContent = '다시 밀어 넣기';
}

function render() {
  const q = question(), L = limits(), j = J = judge(state.car);
  $('question').value = state.q; $('standard').value = state.std;
  $('standard').querySelector('[value=custom]').textContent = state.custom ? `내 건물 ${state.custom.width}×${state.custom.height} · ${state.custom.weight}kg` : '내 건물 안내판 직접 입력';
  const edit = $('standard').querySelector('[value=edit]'); edit.hidden = edit.disabled = !state.custom;
  const votes = (q.cars_latest.find(c => c.name === state.car) || {}).votes;
  $('who').textContent = `AI ${q.ok_latest}곳 중 ${votes}곳이 추천한 ${shortName(state.car)}`;
  $('cars').innerHTML = q.cars_latest.map(c => {
    const v = judge(c.name).v;
    return `<button type="button" class="chip" data-car="${c.name}" aria-pressed="${c.name === state.car}"><span class="dot ${v}"></span>${shortName(c.name)}<small>${c.votes}곳</small><span class="sr">${LED[v][0]}</span></button>`;
  }).join('');
  const on = $('cars').querySelector('[aria-pressed=true]');
  $('cars').scrollLeft = on.offsetLeft - 16;

  for (const [id, r] of [['gLength', j.rows[2]], ['gWeight', j.rows[3]]]) {
    const g = $(id); g.className = 'gauge ' + r.v;
    g.querySelector('i').style.width = Math.min(100, r.val / r.lim * 80) + '%';
    g.querySelector('output').textContent = `${fmt(r.val)} / ${fmt(r.lim)}${r.u}`;
  }

  const a = j.v === 'no' ? alternative() : null;
  $('alt').hidden = !a; $('alt')._to = a;
  if (a) $('alt').innerHTML = `${shortName(a.name)} 넣어 보기<small>${a.extra ? `추천 ${q.cars_latest.length}대 모두 입차불가 · 다른 질문에서` : `이 타워에 들어가는 추천 · ${a.votes}곳`}</small>`;

  $('tableNote').textContent = `‘${q.text}’에 AI ${q.ok_latest}곳이 추천한 차 (${weekName(B.meta.latest_week)}), ${stdName()} 기준. 숫자 아래는 넘친 만큼이에요.`;
  const lim = `<tr><th scope="row"><b>제한</b></th>${DIMS.map(d => `<td><b>${fmt(L[d.k])}</b></td>`).join('')}</tr>`;
  $('table').tBodies[0].innerHTML = lim + q.cars_latest.map(c => {
    const x = judge(c.name);
    return `<tr><th scope="row"><span class="dot ${x.v}"></span>${shortName(c.name)}<small>${c.votes}곳, ${LED[x.v][0]}${genrankCar(x.m) ? `, <a href="${genrankCar(x.m)}" target="_blank" rel="noopener" aria-label="${shortName(c.name)}의 GenRank.com 자료, 새 창">원문</a>` : ''}</small></th>` +
      x.rows.map(r => `<td class="${r.v}">${fmt(r.val)}${r.v === 'no' ? `<small>+${fmt(r.over)}</small>` : r.heavy ? `<small>최대 ${fmt(x.m.weight_max)}</small>` : ''}</td>`).join('') + '</tr>';
  }).join('');

  $('src').innerHTML = `출처: <a href="${genrank(q.slug)}" target="_blank" rel="noopener">GenRank.com 질문 원문</a>, ${weekName(B.meta.latest_week)} 측정`;
  const ch = changes(q), row = (c, t) => { const x = judge(c.name); return `<li><span><span class="dot ${x.v}"></span>${shortName(c.name)}<small>${words(x).big}</small></span><b>${t}</b></li>`; };
  $('diffNote').textContent = `${weekName(B.meta.prev_week)}와 ${weekName(B.meta.latest_week)}의 답변을 견줬어요.` + (ch.added.length + ch.gone.length ? '' : ' 추천된 차가 같아요.');
  $('diff').innerHTML = ch.added.map(c => row(c, '새로 추천')).join('') + ch.gone.map(c => row(c, '빠짐')).join('');
  renderMine();

  $('rates').innerHTML = Object.keys(B.standards).map(k => `<div class="rate${k === state.std ? ' on' : ''}"><span>${STD[k].name}<br><small>질문별 1위 차 ${B.meta.rank1_fail_latest[k].replace('/', '대 중 ').replace(/^(\d+)대 중 (\d+)$/, '$2대 중 $1대')} 입차불가</small></span><b>${B.meta.fail_rates_4w[k].toFixed(1)}%</b><span><i style="width:${B.meta.fail_rates_4w[k]}%"></i></span></div>`).join('');
  $('srcQ').href = genrank(q.slug);
  $('srcQ').textContent = `GenRank.com ‘${q.text}’ 원문`;
  $('srcQNote').textContent = `이 질문의 4주 답변 ${q.ok_4w}편 중 ‘기계식’을 언급한 답변은 ${q.mech_4w}편이에요.`;
  $('srcLaw').textContent = state.std === 'custom' ? '지금은 직접 입력한 안내판 숫자로 판정하고 있어요.' : `${stdName()}: ${STD[state.std].law}`;
  build();
}

function pick(next, go = true) {  // 상태를 바꾸고 바로 밀어 넣는다
  cancelAnimationFrame(raf);
  Object.assign(state, next);
  if (!question().cars_latest.some(c => c.name === state.car)) state.car = question().cars_latest[0].name;
  pos = 0; armOpen = sink = shake = 0;
  waiting(); render(); saveHash();
  if (go) run();
}

/* ───────── 주소 ───────── */
function hash() {
  const p = new URLSearchParams({ q: state.q, car: state.car, std: state.std });
  if (state.std === 'custom') p.set('dim', ['length', 'width', 'height', 'weight'].map(k => state.custom[k]).join('x'));
  return '#' + p;
}
function saveHash() { try { history.replaceState(null, '', hash()); } catch { location.hash = hash(); } }
const RANGE = { length: [3000, 7000], width: [1400, 2600], height: [1200, 3000], weight: [800, 5000] };
const inRange = o => Object.keys(RANGE).find(k => !(o[k] >= RANGE[k][0] && o[k] <= RANGE[k][1]));
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1)), n = { ...DEFAULTS }; n.q = ''; // 틀린 값은 버리고 기본값으로 연다
  const car = p.get('car'), votes = q => (q.cars_latest.find(c => c.name === car) || { votes: 0 }).votes;
  if (B.questions.some(q => q.slug === p.get('q'))) n.q = p.get('q');
  if (Object.hasOwn(B.models, car)) {
    n.car = car;
    if (!n.q) n.q = [...B.questions].sort((a, b) => votes(b) - votes(a))[0].slug; // 차만 있으면 그 차를 가장 많이 추천한 질문
  }
  if (Object.hasOwn(B.standards, p.get('std'))) n.std = p.get('std');
  if (p.get('std') === 'custom') {
    const [length, width, height, weight] = (p.get('dim') || '').split('x').map(Number), c = { length, width, height, weight };
    if (!inRange(c)) { n.std = 'custom'; n.custom = c; }
  }
  if (!p.has('std')) { // 받은 링크가 아니면 지난번에 고른 내 주차타워로 연다
    if (Object.hasOwn(B.standards, mine.std)) n.std = mine.std;
    else if (mine.std === 'custom' && mine.custom && !inRange(mine.custom)) { n.std = 'custom'; n.custom = mine.custom; }
  }
  n.q = n.q || DEFAULTS.q;
  return n;
}

/* ───────── 판정표 복사 ───────── */
function report() {
  const q = question(), L = limits(), j = judge(state.car), mark = { no: '[불가]', ok: '[가능]', tight: '[주의]' };
  const lines = [`${state.car}, ${stdName()} 주차타워 ${LED[j.v][0]}`, words(j).call, '',
    ...(easySaid().length ? [`${easySaid().map(x => x.ai).join(', ')}: 주차하기 편한 차라고 소개`, ''] : []),
    ...j.rows.map(r => `${r.ko} ${fmt(r.val)} / 제한 ${fmt(r.lim)}${r.u}` + (r.v === 'no' ? ` (${fmt(r.over)}${r.u} 초과)` : r.heavy ? ` (무거운 트림 ${fmt(j.m.weight_max)}kg)` : '')), '',
    `‘${q.text}’에 AI ${q.ok_latest}곳이 추천한 차`,
    ...q.cars_latest.map(c => { const x = judge(c.name), r = x.bad[0]; return `${mark[x.v]} ${shortName(c.name)} (${c.votes}곳)` + (r ? ` ${r.ko} +${fmt(r.over)}${r.u}` : ''); }), '',
    `출처: GenRank.com ${weekName(B.meta.latest_week)} 측정. 계약 전에 건물 안내판을 확인하세요.`];
  if (/^http/.test(location.protocol)) lines.push(location.href.split('#')[0] + hash());
  return lines.join('\n');
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch {}
  const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok;
}
let toastT;
function toast(t) { $('toast').textContent = t; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), 1800); }

/* ───────── AI가 뭐라고 했는지 ───────── */
function openEasy() {
  const l = easySaid(), m = B.models[state.car], L = limits(), q = question(), r = J.bad[0] || J.rows[0];
  $('easyTitle').textContent = `AI ${l.length}곳은 주차하기 편하다고 했어요`;
  $('easyNote').textContent = `${shortName(state.car)}의 ${r.ko}는 ${fmt(r.val)}${r.u}, ${stdName()} 주차타워의 제한은 ${fmt(r.lim)}${r.u}예요.`;
  $('easyList').replaceChildren(...l.map(x => { const li = document.createElement('li'), b = document.createElement('b'), p = document.createElement('p'); b.textContent = x.ai; p.textContent = `“${said(x.text)}”`; li.append(b, p); return li; }));
  $('easySrc').innerHTML = `출처: <a href="${genrank(q.slug)}" target="_blank" rel="noopener">GenRank.com ‘${q.text}’ 답변 원문</a>, ${weekName(B.meta.latest_week)} 측정. 주차 이야기가 나온 문장만 옮겼어요.`;
  $('easy').showModal();
}

/* ───────── 실제 크기: 넘친 만큼을 화면에 1:1로 그린다 ─────────
   CSS 1mm 가 휴대폰의 실제 1mm 와 다르다. 기기별 어림값으로 시작하고 신용카드(짧은 변 53.98mm)로 맞춘 값을 기억한다. */
const CARD = 53.98, guess = () => /iPhone/.test(navigator.userAgent) ? 6.04 : /Android/.test(navigator.userAgent) ? 6.3 : 4.4;
const pxmm = () => mine.pxmm >= 3 && mine.pxmm <= 9 ? mine.pxmm : guess();
function drawReal() {
  const r = J.bad[0], u = pxmm(), g = r.over * u, w = $('real').clientWidth - 40, top = 34, h = top + g + 40, isH = r.k === 'height';
  const ruler = [...Array(Math.floor(r.over) + 1).keys()].map(i => `<path d="M0 ${top + i * u}h${i % 10 ? i % 5 ? 7 : 11 : 16}" stroke-width="1" style="stroke:var(--ink)"/>` + (i % 10 || !i ? '' : `<text x="20" y="${top + i * u + 4}">${i}</text>`)).join('');
  $('realDraw').setAttribute('viewBox', `0 0 ${w} ${h}`); $('realDraw').style.height = h + 'px';
  $('realDraw').innerHTML = `<defs><pattern id="hatch2" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" style="fill:var(--frame)"/><path d="M0 0V6" stroke-width="1.6" style="stroke:var(--hatch)"/></pattern></defs>
    <rect x="46" width="${w - 46}" height="${top}" fill="url(#hatch2)"/><path d="M46 ${top}H${w}" stroke-width="1.5" style="stroke:var(--ink)"/>
    <rect id="realGap" x="46" y="${top}" width="${w - 46}" height="${g}" style="fill:var(--redF)"/><rect x="46" y="${top + g}" width="${w - 46}" height="40" style="fill:var(--car)"/>
    <text x="${46 + (w - 46) / 2}" y="22" text-anchor="middle" class="on">${isH ? '천장에 막히는 높이' : '틀에 막히는 너비'}</text><text x="${46 + (w - 46) / 2}" y="${top + g + 25}" text-anchor="middle" class="in">여기까지만 들어가요</text>${ruler}`;
  $('fitCard').style.width = CARD * u + 'px'; $('fitRange').value = u;
}
function openReal() {
  const r = J.bad[0]; if (!r) return;
  $('realTitle').textContent = `${fmt(r.over)}mm는 실제로 이만큼이에요`;
  $('realNote').textContent = `빨간 부분이 ${stdName()} 주차타워를 넘는 ${shortName(state.car)}의 ${r.ko}예요.`;
  $('fitBox').hidden = true; $('fitOpen').hidden = false;
  $('real').showModal(); drawReal();
}

/* ───────── 조작 ───────── */
function openCustom() {
  const f = $('custom').querySelector('form'), base = state.custom || limits();
  for (const k in RANGE) f[k].value = base[k];
  $('customError').textContent = ''; $('custom').showModal(); f.width.select();
}
function bind() {
  const S = $('standard');
  $('question').innerHTML = B.questions.map(q => `<option value="${q.slug}">${q.text}</option>`).join('');
  S.innerHTML = Object.entries(B.standards).map(([k, s]) => `<option value="${k}">${STD[k].name} ${s.width}×${s.height} · ${s.weight}kg</option>`).join('') + '<option value="custom"></option><option value="edit" hidden disabled>안내판 숫자 고치기</option>';
  document.addEventListener('pointerdown', wakeAudio, { passive: true });
  document.addEventListener('pointerup', wakeAudio, { passive: true });
  document.addEventListener('keydown', wakeAudio);

  $('question').onchange = e => pick({ q: e.target.value, car: '' });
  S.onchange = () => { if (S.value === 'edit' || S.value === 'custom' && !state.custom) { S.value = state.std; openCustom(); } else { keepMine({ std: S.value }); pick({ std: S.value }); } };
  $('customCancel').onclick = () => $('custom').close();
  $('custom').querySelector('form').onsubmit = e => {
    e.preventDefault();
    const f = e.target, c = {};
    for (const k in RANGE) c[k] = Number(f[k].value.replace(/[,\s]|mm|kg/g, ''));
    const wrong = inRange(c);
    if (wrong) {
      const d = DIMS.find(x => x.k === wrong);
      $('customError').textContent = `${d.ko}는 ${fmt(RANGE[wrong][0])}에서 ${fmt(RANGE[wrong][1])}${d.u} 사이로 적어 주세요.`; f[wrong].focus(); return;
    }
    $('custom').close(); keepMine({ std: 'custom', custom: c }); pick({ std: 'custom', custom: c });
  };
  $('cars').onclick = e => { const b = e.target.closest('.chip'); if (b) pick({ car: b.dataset.car }); };
  $('alt').onclick = () => { const a = $('alt')._to; if (a) pick({ q: a.q.slug, car: a.name }); };
  $('copy').onclick = async () => toast(await copyText(report()) ? '판정표를 복사했어요' : '복사하지 못했어요');
  $('keep').onclick = () => {
    const on = mine.cars.includes(state.car), ok = keepMine({ cars: on ? mine.cars.filter(n => n !== state.car) : [...mine.cars, state.car] });
    renderMine(); toast(!ok ? '이 브라우저에는 저장되지 않아요. 창을 닫으면 사라져요' : on ? '후보에서 뺐어요' : `${shortName(state.car)}, 후보에 담았어요`);
  };
  $('mineList').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.className === 'drop') { keepMine({ cars: mine.cars.filter(n => n !== b.dataset.car) }); renderMine(); return; }
    pick({ q: bestQ(b.dataset.car), car: b.dataset.car }); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
  };
  $('why').onclick = e => { if (e.target.closest('a[href="#mine"]')) { e.preventDefault(); $('mine').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); } };
  $('stage').onclick = e => { if (e.target.closest('#loupe') && $('stage').classList.contains('hit')) openReal(); else run(); };
  $('stage').onkeydown = e => { if (e.target.closest('#loupe') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openReal(); } };
  $('sub').onclick = e => { if (e.target.closest('.said')) openEasy(); };
  $('fitOpen').onclick = () => { $('fitBox').hidden = false; $('fitOpen').hidden = true; };
  $('fitRange').oninput = e => { keepMine({ pxmm: Number(e.target.value) }); drawReal(); };
  for (const d of [$('easy'), $('real')]) d.onclick = e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); };
  const sound = () => $('sound').setAttribute('aria-pressed', soundOn);
  $('sound').onclick = () => { soundOn = !soundOn; sound(); wakeAudio(); try { localStorage.setItem('sound', soundOn ? 'on' : 'off'); } catch {} };
  sound();

  /* 밀기: 손가락 위치가 곧 차의 위치. 막히는 곳에서 손잡이도 멈춘다 */
  const sl = $('slide'); let d = null, moved = false;
  sl.onpointerdown = e => { d = { x: e.clientX, p: pos, id: e.pointerId }; moved = false; };
  sl.onpointermove = e => {
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!moved) {
      if (Math.abs(dx) < 5) return;
      moved = true; cancelAnimationFrame(raf); try { sl.setPointerCapture(d.id); } catch {}
      if (d.p >= stopAt(J) - .05 && dx > 0) { d.p = 0; pos = 0; }
      sink = shake = 0;
    }
    const end = stopAt(J), want = d.p + dx / (sl.clientWidth - 52);
    pos = Math.max(0, want <= end ? want : end + Math.min(.02, (want - end) * .06) * (J.v === 'no'));
    if (pos < end - .06 && done) waiting();
    armOpen = armFor(pos); draw(pos);
    if (want >= end && !done) { settle(true); if (J.v === 'no') { shake = 0; } }
  };
  const up = () => {
    if (!d) return; d = null;
    if (!moved) return;
    if (done) { if (J.v === 'no') bounce(stopAt(J)); }
    else if (pos > .12) run();
    else { const f = pos; animate(200, u => { pos = f * (1 - u); armOpen = armFor(pos); draw(pos); }); }
  };
  sl.onpointerup = up; sl.onpointercancel = up;
  sl.onclick = e => { if (moved && e.detail) { moved = false; return; } moved = false; run(); };

  new ResizeObserver(() => { if (J) build(); }).observe($('stage'));
  addEventListener('hashchange', () => pick(readHash()));
}

/* ───────── 자료 불러오기 ─────────
   ?state=error 와 ?state=slow 로 실패와 지연을 재현한다. 다시 시도하면 실제로 불러온다. */
const LOAD = {
  loading: ['', ''],
  slow: ['연결이 느려요', '측정 자료를 아직 받고 있어요. 조금만 기다려 주세요.'],
  error: ['자료를 불러오지 못했어요', '인터넷 연결을 확인한 뒤 다시 시도해 주세요.'],
};
let demo = new URLSearchParams(location.search).get('state'), attempt = 0, timers = [];
const valid = b => !!(b && b.meta && b.standards && b.models && Array.isArray(b.questions) && b.questions.length &&
  b.standards[DEFAULTS.std] && b.questions.every(q => q.cars_latest.length && q.cars_latest.every(c => b.models[c.name])));
function phase(s) {
  document.querySelector('.app').dataset.load = s;
  if (!LOAD[s]) return;
  $('loadTitle').textContent = LOAD[s][0]; $('loadText').textContent = LOAD[s][1];
  $('retry').hidden = s === 'loading';
  if (s === 'error') led('점검 중', '#d1d1d6');
}
function fetchBundle(id) {
  if (valid(window.PARKING_BUNDLE)) return Promise.resolve(window.PARKING_BUNDLE);
  return new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'data/bundle.js' + (id > 1 && /^http/.test(location.protocol) ? '?r=' + Date.now() : '');
    s.onload = () => valid(window.PARKING_BUNDLE) ? ok(window.PARKING_BUNDLE) : no(Error('자료 형식'));
    s.onerror = () => no(Error('자료 없음'));
    document.head.append(s);
  });
}
async function load() {
  const id = ++attempt, mine = f => (...a) => { if (id === attempt && !B) return f(...a); };
  timers.forEach(clearTimeout);
  phase('loading'); led('연결 중', '#d1d1d6');
  timers = [setTimeout(mine(() => phase('slow')), demo === 'slow' ? 300 : 2500), setTimeout(mine(() => { attempt++; phase('error'); }), 15000)];
  try {
    if (demo === 'error') throw Error('재현');
    if (demo === 'slow') await new Promise(r => setTimeout(r, 4000));
    const b = await fetchBundle(id);
    if (id !== attempt || B) return;
    timers.forEach(clearTimeout); start(b);
  } catch { if (id === attempt && !B) { timers.forEach(clearTimeout); phase('error'); } }
}

/* ───────── 시작 ───────── */
function start(b) {
  B = b;
  const M = B.meta, pct = n => (n / M.total_ok_responses * 100).toFixed(1), mech = M.kw_hits['기계식'], rate = M.fail_rates_4w.legacy_medium;
  phase('ready');
  freshWeek = !!mine.week && mine.week < M.latest_week; keepMine({ week: M.latest_week });
  intro = `<span>AI가 <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener" aria-label="GenRank.com이 모은 AI 답변 ${M.total_ok_responses}편, 새 창">주차하기 편하다</a>고 한 추천 ${M.easy_4w}번 중 <b>${M.easy_fail_4w}번</b>은</span> <span><b>구축 중형 기계식 주차타워에 못 들어가요.</b></span>`;
  $('evTitle').textContent = `AI 답변 ${M.total_ok_responses}편 중 기계식 주차를 말한 건 ${mech}편`;
  $('evBody').textContent = `주차하기 편하다는 말은 추천에 ${M.easy_4w}번 붙었고, 그중 ${M.easy_fail_4w}번(${Math.round(M.easy_fail_4w / M.easy_4w * 100)}%)은 구축 중형에 못 들어가는 차였어요. 자동차 추천 질문 ${M.total_questions}개를 ${M.weeks.length}주 동안 모은 답변이에요. ‘기계식’은 ${pct(mech)}%, ‘중량’은 ${M.kw_hits['중량']}편(${pct(M.kw_hits['중량'])}%)에만 나왔어요. 그런데 구축 중형 주차타워에는 추천의 ${rate}%가 못 들어가요.`;
  const [bad, all] = M.fail_counts_4w.legacy_medium.split('/');
  $('evNote').textContent = `출처: GenRank.com, ${weekName(M.weeks[0])}부터 ${weekName(M.latest_week)}까지 측정, ${M.collected_at} 수집. 구축 중형 ${rate}%는 제원을 확인한 ${M.total_models}개 차종의 추천 ${fmt(all)}번 중 ${fmt(bad)}번이에요. 이 차종들이 전체 언급 ${fmt(M.total_mentions_4w)}번의 ${M.coverage_4w}%예요. 1위 차는 마지막 주 기준이에요.`;
  bind();
  pick(readHash(), false);
  setTimeout(() => { if (!done && pos === 0) run(); }, 500);
}
$('retry').onclick = () => { demo = null; load(); };
load();
})();
