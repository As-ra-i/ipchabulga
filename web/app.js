(() => {
'use strict';
const { readCars, askText, fmt, josa, shortName, SIZE, day, eraAt, rules, yearCar, passes, parsePlaces, placeAddr, placeName, findPlaces, weekName, genrank, genrankCar, genrankCats, said, changes, DIMS, words, shape } = PARKING_CORE;
let B = null; // GenRank.com API v2 응답(data/answers/)에서 build_bundle.py가 만든 측정 자료
const VER = document.documentElement.dataset.v, ver = VER ? '?v=' + VER : ''; // 배포본의 판 번호. 새 화면이 예전 파일과 섞이지 않게 붙인다
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ───────── 자료 불러오기: 빈 결과, 느린 응답, API 오류를 화면에서 안내 ─────────
   ?state=slow, ?state=empty, ?state=error 로 각 상태를 재현할 수 있다. 다시 시도하면 실제로 불러온다. */
const LOAD = {
  loading: ['', ''],
  slow: ['연결이 느려요', 'GenRank.com 측정 자료를 아직 받고 있어요. 조금만 기다려 주세요.'],
  empty: ['표시할 추천 자료가 없어요', '이번 주 측정 결과에 일치하는 차가 아직 없어요. 잠시 뒤 다시 시도해 주세요.'],
  error: ['자료를 불러오지 못했어요', 'API 자료 응답을 받지 못했거나 인터넷 연결이 끊겼어요. 잠시 뒤 다시 시도해 주세요.'],
};
let demo = new URLSearchParams(location.search).get('state'), attempt = 0, timers = [];
const hasShape = b => !!(b && b.meta && b.eras && b.models && Array.isArray(b.questions) && b.nation && b.years && Array.isArray(b.ai_models));
const isEmpty = b => hasShape(b) && (!b.questions.length || b.questions.every(q => !q.cars_latest || !q.cars_latest.length));
const valid = b => hasShape(b) && b.questions.length > 0 && b.questions.every(q => q.cars_latest.length && q.cars_latest.every(c => b.models[c.name]));
function phase(s) {
  document.querySelector('.app').dataset.load = s;
  if (!LOAD[s]) return;
  $('loadTitle').textContent = LOAD[s][0]; $('loadText').textContent = LOAD[s][1];
  $('retry').hidden = s === 'loading';
  if (s === 'error' || s === 'empty') led('점검 중', '#d1d1d6');
}
function fetchBundle(id) {
  if (hasShape(window.PARKING_BUNDLE)) return Promise.resolve(window.PARKING_BUNDLE);
  return new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'data/bundle.js' + (id > 1 && /^http/.test(location.protocol) ? '?r=' + Date.now() : ver);
    s.onload = () => hasShape(window.PARKING_BUNDLE) ? ok(window.PARKING_BUNDLE) : no(Error('자료 형식'));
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
    if (demo === 'empty') { timers.forEach(clearTimeout); phase('empty'); return; }
    if (demo === 'slow') await new Promise(r => setTimeout(r, 4000));
    const b = await fetchBundle(id);
    if (id !== attempt || B) return;
    timers.forEach(clearTimeout);
    if (isEmpty(b)) { phase('empty'); return; }
    if (!valid(b)) throw Error('자료 형식');
    start(b);
  } catch { if (id === attempt && !B) { timers.forEach(clearTimeout); phase('error'); } }
}

/* ───────── 상태 ─────────
   t: 건물이 허가받은 날짜, size: 중형 m 대형 l, b: 고른 건물, custom: 입구 안내판 숫자 */
const DEFAULTS = { q: 'vehicles-ev-best-general-4', car: '', t: '2002', size: 'm', b: '', custom: null };
const state = { ...DEFAULTS };
let here = null; // 고른 건물의 이름과 주소
const question = () => B.questions.find(q => q.slug === state.q);
const year = () => +state.t.slice(0, 4);
const limits = () => state.custom || B.eras[eraAt(B, state.t)][state.size];
const ruleName = () => state.custom ? '입구 안내판' : `${year()}년 허가 ${SIZE[state.size]}`;
const placeLabel = () => state.custom ? '우리 건물' : here ? placeName(here) : `${year()}년 허가 건물`;
const judge = name => PARKING_CORE.judge(B.models[name], limits());
const era = () => state.custom ? null : yearCar(B, state.t); // 허가받은 해에 가장 많이 팔린 차
const eraFits = () => { const e = era(); return !!e && PARKING_CORE.judge(e, limits()).v !== 'no'; };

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

/* ───────── 이 브라우저에 남기는 것: 우리 건물, 후보 차, 마지막으로 본 측정 주 ───────── */
let mine = { cars: [] };
try { const m = JSON.parse(localStorage.getItem('mine')); if (m && Array.isArray(m.cars)) mine = m; } catch {}
function keepMine(next) { Object.assign(mine, next); try { localStorage.setItem('mine', JSON.stringify(mine)); return true; } catch { return false; } }
const saved = () => mine.cars.filter(n => Object.hasOwn(B.models, n));
const votesIn = (q, car) => (q.cars_latest.find(c => c.name === car) || { votes: 0 }).votes;
const bestQ = car => votesIn(question(), car) ? state.q : [...B.questions].sort((a, b) => votesIn(b, car) - votesIn(a, car))[0].slug;
let freshWeek = false;

function renderMine() {
  const list = saved(), on = list.includes(state.car), M = B.meta;
  $('keep').setAttribute('aria-pressed', on); $('keep').querySelector('span').textContent = on ? '후보에서 빼기' : '후보 담기';
  const asked = (n, k) => B.questions.filter(q => q[k].some(c => c.name === n)).length;
  $('mineNote').innerHTML = list.length ? `${josa(placeLabel(), '을', '를')} 기준으로 봤어요. 추천 횟수는 GenRank.com ${genrankCats(B)} ${weekName(M.latest_week)} 측정이고 매주 바뀌어요.` : '판정 옆 책갈피를 누르면 마음에 둔 차가 여기에 모여요. 다음에 열어도 우리 건물 기준으로 바로 견줄 수 있어요.';
  $('mineList').innerHTML = list.map(n => {
    const j = judge(n), a = asked(n, 'cars_latest'), p = asked(n, 'cars_prev'), u = genrankCar(B.models[n]);
    return `<li><button type="button" class="go" data-car="${n}"><span class="dot ${j.v}"></span>${shortName(n)}<small>${words(j).big}. 질문 ${B.questions.length}개 중 ${a}개에서 추천${a === p ? '' : `, 지난주 ${p}개`}</small></button>${u ? `<a class="orig" href="${u}" target="_blank" rel="noopener" aria-label="${shortName(n)}의 GenRank.com 자료, 새 창">원문</a>` : ''}<button type="button" class="drop" data-car="${n}" aria-label="${shortName(n)} 빼기">빼기</button></li>`;
  }).join('');
  const fit = list.filter(n => judge(n).v !== 'no').length;
  $('why').innerHTML = list.length ? `${freshWeek ? `${weekName(M.latest_week)} 추천이 새로 나왔어요. ` : ''}<b>내 후보 ${list.length}대 중 ${fit}대</b>가 들어가요. <a href="#mine">후보 보기</a>` : 'AI에게 이미 추천받았다면 <a href="#paste">답변을 붙여 넣어 보세요</a>';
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
let geo = null, els = {}, J = null, cast = 'ai'; // cast: 무대에 선 차. era 는 허가받은 해의 1위 차
const zAt = p => Z0 + p * ZLEN;
const stopAt = j => j.v !== 'no' ? 1 : ({ height: GATE, width: GATE, length: 0.55, weight: 0.8 })[j.bad[0].k];

function build() {
  const w = $('stage').clientWidth, h = $('stage').clientHeight, L = limits(), E = era();
  if (!w || !h) return;
  J = cast === 'era' && E ? PARKING_CORE.judge(E, L) : judge(state.car);
  const wide = w > 600, low = h < 270, beam = wide ? 46 : low ? 20 : 28, top = (wide ? 56 : 34) + beam, bottom = wide ? 64 : 40, side = wide ? 120 : 50;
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
      const r = wide ? 56 : 37, lx = Math.min(x1 + r + 12, w - r - 6), lyy = y0 + r + (wide ? 60 : 34), e = r * .62;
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
  /* 입구 위 표지: 이 주차타워의 규칙을 정한 해 */
  const fsz = wide ? 19 : low ? 12 : 14, sign = state.custom ? '우리 건물 안내판' : `${year()}년 허가${state.size === 'l' ? ' 대형' : ''}`, sw = sign.length * fsz * .86 + 18, sy = y0 - beam / 2;
  /* 허가받은 해의 1위 차를 같은 비례의 점선으로 겹쳐 둔다 */
  const old = cast === 'ai' && E && shape(E), G = old ? old.line : '', tag = old ? `${E.y}년 1위 ${E.name}` : ''; // 지붕보다 긴 글은 이름만 적는다
  $('scene').setAttribute('viewBox', `0 0 ${w} ${h}`);
  $('scene').innerHTML = `<title id="sceneTitle">${ruleName()} 주차타워 입구와 ${cast === 'era' ? `${E.y}년 1위 ${E.name}` : state.car}의 뒷모습. 같은 비례로 그렸어요.</title>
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
    <g id="sign"><rect x="${cx - sw / 2}" y="${sy - fsz * .82}" width="${sw}" height="${fsz * 1.64}" rx="4"/><text x="${cx}" y="${sy + fsz * .36}" text-anchor="middle" style="font-size:${fsz}px">${sign}</text></g>
    <rect id="scale" x="${x0}" y="${fy}" width="${W}" height="7" stroke-width="1.5" style="fill:var(--floor);stroke:var(--ink)"/>
    <g id="arm"><rect x="${x0 - 9}" y="${fy - 800 * k - 3.5}" width="${W + 4}" height="7" rx="3.5" style="fill:var(--frame);stroke:var(--ink)"/>
      <path d="M${x0 + 12} ${fy - 800 * k}H${x1 - 12}" stroke-width="4" stroke-dasharray="14 14" style="stroke:var(--edge)"/></g>
    <circle cx="${x0 - 9}" cy="${fy - 800 * k}" r="5" style="fill:var(--ink)"/>
    <g>${line(x0 - 32, y0, x0 - 32, fy, '--ink2')}${tick(x0 - 32, y0)}${tick(x0 - 32, fy)}
      <text transform="translate(${x0 - 37} ${(y0 + fy) / 2}) rotate(-90)" text-anchor="middle">${fmt(L.height)}</text></g>
    <g>${line(x0, fy + 22, x1, fy + 22, '--ink2')}${tick(x0, fy + 22)}${tick(x1, fy + 22)}
      <text x="${cx}" y="${fy + 35}" text-anchor="middle">${fmt(L.width)}</text></g>
    <g id="outside"></g>
    ${G ? `<g id="ghost"><path d="${G}" transform="translate(${cx} ${fy}) scale(${k})" vector-effect="non-scaling-stroke"/><text x="${cx}" y="${fy - E.height * k + (wide ? 21 : low ? 19 : 15)}" text-anchor="middle">${tag.length * 7.5 + 40 < old.r * 2 * k ? tag : E.name}</text></g>` : ''}${loupe}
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
let raf = 0, done = false, turn = 0;
const nap = ms => new Promise(r => setTimeout(r, ms));
function animate(ms, step) {
  cancelAnimationFrame(raf);
  return new Promise(res => {
    let t0 = 0;
    const f = t => { t0 = t0 || t; const u = Math.min(1, (t - t0) / ms); step(u); u < 1 ? raf = requestAnimationFrame(f) : res(); };
    raf = requestAnimationFrame(f);
  });
}
function push(speed = 1) {        // 지금 자리에서 막히는 곳이나 끝까지
  const end = stopAt(J), no = J.v === 'no', from = pos, ease = no ? u => u * u * (1.6 - .6 * u) : u => u < .5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2;
  return animate((no ? 850 : 1350) * speed * Math.max(.35, (end - from) / end), u => { pos = from + (end - from) * ease(u); armOpen = armFor(pos); draw(pos); });
}
function settle(loud) {           // 판정이 나온 순간
  if (done) return;
  done = true; show(J.v);
  if (loud) { play(J.v); if (J.v === 'no' && soundOn && ac && navigator.vibrate) navigator.vibrate([40, 60, 40]); }
}
async function run() {            // AI 추천 차를 끝까지 밀어 넣기
  const my = ++turn; if (cast !== 'ai') toAI();
  const end = stopAt(J), no = J.v === 'no';
  if (calm.matches || document.hidden) { pos = end; armOpen = armFor(end); sink = shake = 0; draw(pos); settle(true); return; }
  if (pos >= end - .02) pos = 0;
  waiting(); sink = shake = 0;
  await push(); if (my !== turn) return;
  settle(true);
  if (no) bounce(end);
}
/* 새 건물을 고르면 허가받은 해의 1위 차가 먼저 들어가 보고, 이어서 AI 추천 차가 간다 */
async function intro() {
  const e = era(), my = ++turn, gone = () => my !== turn;
  if (!e || calm.matches || document.hidden) return run();
  cast = 'era'; $('app').dataset.cast = 'era'; pos = 0; armOpen = sink = shake = 0; build(); gauges(J); waiting();
  led(`${year()}년`, '#ffd60a'); $('who').textContent = `${e.y}년에 가장 많이 팔린 ${e.name}`;
  await nap(350); if (gone()) return;
  led(...LED.wait); await push(.55); if (gone()) return;
  setV(J.v); led(...LED[J.v]); play(J.v); $('big').textContent = J.v === 'no' ? words(J).big : '들어가요'; $('sub').textContent = `높이 ${fmt(e.height)}mm, 너비 ${fmt(e.width)}mm`;
  if (J.v === 'no') bounce(stopAt(J));
  await nap(800); if (gone()) return;
  toAI(); await nap(120); if (gone()) return;
  run();
}
function toAI() { cancelAnimationFrame(raf); cast = 'ai'; delete $('app').dataset.cast; pos = 0; armOpen = sink = shake = 0; waiting(); render(); }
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
function setV(v) { $('app').dataset.v = v; $('stage').classList.toggle('hit', v === 'no'); }
function waiting() {
  done = false; setV('wait'); led(...LED.wait);
  $('big').textContent = '들어갈까요?'; $('callout').textContent = $('sub').textContent = $('country').textContent = '';
  $('slideLabel').textContent = '리프트에 밀어 넣기';
}
const allPlaces = () => B.nation.places;
/* 전국 몇 곳에 들어가는지. 규칙이 정한 크기로만 센다 */
const nationText = (n, z) => PARKING_CORE.nationText(B, n, z);
function show(v) {
  const t = words(J), n = easySaid().length, e = era(), praise = n && v !== 'tight' ? `<button type="button" class="said">AI ${n}곳은 이 차가 주차하기 편하다고 했어요</button>` : '';
  setV(v); led(...LED[v]);
  $('big').textContent = t.big; $('callout').textContent = t.call; $('sub').innerHTML = praise || t.sub || (v === 'no' && e && eraFits() ? `${e.y}년 1위 ${josa(e.name, '은', '는')} 들어가요.` : '');
  $('country').innerHTML = `<a href="#nation">${nationText(passes(B, B.models[state.car], state.size), state.size)}</a>`;
  $('slideLabel').textContent = '다시 밀어 넣기';
}
const chips = pressed => question().cars_latest.map(c => {
  const v = judge(c.name).v;
  return `<button type="button" class="chip" data-car="${c.name}" aria-pressed="${c.name === pressed}"><span class="dot ${v}"></span>${shortName(c.name)}<small>${c.votes}곳</small><span class="sr">${LED[v][0]}</span></button>`;
}).join('');

function gauges(j) {               // 무대에 선 차의 길이와 무게
  for (const [id, r] of [['gLength', j.rows[2]], ['gWeight', j.rows[3]]]) {
    const g = $(id); g.className = 'gauge ' + r.v;
    g.querySelector('i').style.width = Math.min(100, r.val / r.lim * 80) + '%';
    g.querySelector('output').textContent = `${fmt(r.val)} / ${fmt(r.lim)}${r.u}`;
  }
}
let tableMode = 'q';
function renderTable() {
  const q = question(), L = limits(), M = B.meta;
  const askedCount = n => B.questions.filter(x => x.cars_latest.some(c => c.name === n)).length;
  const fitCars = Object.keys(B.models).map(name => ({ name, x: judge(name), asked: askedCount(name) }))
    .filter(c => c.x.v !== 'no')
    .sort((a, b) => (a.x.v === 'ok' ? 0 : 1) - (b.x.v === 'ok' ? 0 : 1) || b.asked - a.asked || a.name.localeCompare(b.name, 'ko'));
  const [bQ, bFit] = $('tableMode').children;
  bQ.setAttribute('aria-pressed', tableMode === 'q'); bQ.textContent = `이 질문 추천 (${q.cars_latest.length}대)`;
  bFit.setAttribute('aria-pressed', tableMode === 'fit'); bFit.textContent = `들어가는 차 (${fitCars.length}종)`;
  const lim = `<tr><th scope="row"><b>제한</b></th>${DIMS.map(d => `<td><b>${fmt(L[d.k])}</b></td>`).join('')}</tr>`;
  const rowCells = x => x.rows.map(r => `<td class="${r.v}">${fmt(r.val)}${r.v === 'no' ? `<small>+${fmt(r.over)}</small>` : r.heavy ? `<small>최대 ${fmt(x.m.weight_max)}</small>` : ''}</td>`).join('');
  if (tableMode === 'fit') {
    $('tableNote').innerHTML = `${placeLabel()}(${ruleName()})에 들어가는 AI 추천 차 ${fitCars.length}종이에요 (전체 ${M.total_models}종 중, ${weekName(M.latest_week)} 측정). 차 이름을 누르면 입구에 바로 넣어 봐요. 출처: GenRank.com ${genrankCats(B)}.`;
    $('table').tBodies[0].innerHTML = lim + (fitCars.length ? fitCars.map(({ name, x, asked }) =>
      `<tr><th scope="row"><span class="dot ${x.v}"></span><button type="button" class="pickCar" data-car="${name}">${shortName(name)}</button><small>질문 ${asked}개 추천, ${LED[x.v][0]}${genrankCar(x.m) ? `, <a href="${genrankCar(x.m)}" target="_blank" rel="noopener" aria-label="${shortName(name)}의 GenRank.com 자료, 새 창">원문</a>` : ''}</small></th>${rowCells(x)}</tr>`
    ).join('') : `<tr><th scope="row" colspan="5">이 규격에 들어가는 AI 추천 차가 없어요.</th></tr>`);
    return;
  }
  $('tableNote').innerHTML = `<a href="${genrank(q.slug)}" target="_blank" rel="noopener">‘${q.text}’</a>에 AI ${q.ok_latest}곳이 추천한 차 (${weekName(M.latest_week)}), ${ruleName()} 기준. 숫자 아래는 넘친 만큼이에요.`;
  $('table').tBodies[0].innerHTML = lim + q.cars_latest.map(c => {
    const x = judge(c.name);
    return `<tr><th scope="row"><span class="dot ${x.v}"></span>${shortName(c.name)}<small>${c.votes}곳, ${LED[x.v][0]}${genrankCar(x.m) ? `, <a href="${genrankCar(x.m)}" target="_blank" rel="noopener" aria-label="${shortName(c.name)}의 GenRank.com 자료, 새 창">원문</a>` : ''}</small></th>${rowCells(x)}</tr>`;
  }).join('');
}
function render() {
  const q = question(), L = limits(), E = era(); let j = J = judge(state.car);
  $('question').value = state.q;
  $('place').innerHTML = ''; $('place').append(state.custom ? `안내판 ${fmt(L.width)}×${fmt(L.height)}` : placeLabel());
  if (here && !state.custom) { const y = document.createElement('small'); y.textContent = `${year()}년 허가`; $('place').append(y); }
  $('findLabel').textContent = here || state.custom ? '바꾸기' : '우리 건물 찾기';
  const votes = (q.cars_latest.find(c => c.name === state.car) || {}).votes;
  const page = genrankCar(B.models[state.car]), name = shortName(state.car);
  $('who').innerHTML = `AI ${q.ok_latest}곳 중 ${votes}곳이 추천한 ${page ? `<a href="${page}" target="_blank" rel="noopener" aria-label="${name}의 GenRank.com 자료, 새 창">${name}</a>` : name}`;
  $('cars').innerHTML = (E ? `<button type="button" class="chip old" id="eraChip"><span class="dot ${PARKING_CORE.judge(E, L).v}"></span>${E.name}<small>${E.y}년 1위</small></button>` : '') + chips(state.car);
  const on = $('cars').querySelector('[aria-pressed=true]');
  $('cars').scrollLeft = q.cars_latest[0].name === state.car ? 0 : on.offsetLeft - 16;

  gauges(j);
  const a = j.v === 'no' ? alternative() : null;
  $('alt').hidden = !a; $('alt')._to = a;
  if (a) $('alt').innerHTML = `${shortName(a.name)} 넣어 보기<small>${a.extra ? `추천 ${q.cars_latest.length}대 모두 입차불가 · 다른 질문에서` : `여기에 들어가는 추천 · ${a.votes}곳`}</small>`;

  renderTable();

  const cat = B.cats.find(c => c[0] === q.cat);
  $('src').innerHTML = `출처: <a href="${genrank(q.slug)}" target="_blank" rel="noopener">GenRank.com 질문</a>${cat ? ` · <a href="https://www.genrank.com/ko-kr/c/${cat[0]}" target="_blank" rel="noopener">${cat[1]}</a>` : ''}, ${weekName(B.meta.latest_week)} 측정`;
  const ch = changes(q), row = (c, t) => { const x = judge(c.name), u = genrankCar(x.m); return `<li><span><span class="dot ${x.v}"></span>${shortName(c.name)}<small>${words(x).big}${u ? `, <a href="${u}" target="_blank" rel="noopener">원문</a>` : ''}</small></span><b>${t}</b></li>`; };
  $('diffNote').innerHTML = `${weekName(B.meta.prev_week)}와 ${weekName(B.meta.latest_week)}의 <a href="${genrank(q.slug)}" target="_blank" rel="noopener">GenRank.com 답변</a>을 견줬어요.` + (ch.added.length + ch.gone.length ? '' : ' 추천된 차가 같아요.');
  $('diff').innerHTML = ch.added.map(c => row(c, '새로 추천')).join('') + ch.gone.map(c => row(c, '빠짐')).join('');
  renderMine(); renderNation(); renderAsk(); renderAI(); renderRates();

  $('srcQ').href = genrank(q.slug);
  $('srcQ').textContent = `GenRank.com ‘${q.text}’ 원문`;
  $('srcQNote').textContent = `이 질문의 4주 답변 ${q.ok_4w}편 중 ‘기계식’을 언급한 답변은 ${q.mech_4w}편이에요.`;
  const r = B.eras[eraAt(B, state.t)], old = state.t.slice(0, 4) < '1996' || state.t.slice(0, 6) === '199601';
  $('srcRule').href = r.law; $('srcLaw').textContent = state.custom ? '지금은 직접 입력한 안내판 숫자로 판정하고 있어요.' : `지금 보는 기준은 ${r.act}, ${day(r.from)} 시행이에요. 중형은 높이 ${fmt(r.m.height)} 너비 ${fmt(r.m.width)} 길이 ${fmt(r.m.length)}mm 무게 ${fmt(r.m.weight)}kg, 대형은 ${fmt(r.l.height)} ${fmt(r.l.width)} ${fmt(r.l.length)}mm ${fmt(r.l.weight)}kg까지예요.${old ? ' 크기 숫자는 1996년 6월에 처음 생겨서, 그 전에 허가받은 건물은 첫 숫자로 봐요.' : ''}`;
  build();
}
function renderAI() {
  const L = limits(), M = B.meta;
  const list = B.ai_models.map(a => {
    let tot = 0, bad = 0;
    for (const [car, n] of Object.entries(a.cars)) { tot += n; if (PARKING_CORE.judge(B.models[car], L).v === 'no') bad += n; }
    return { ...a, tot, bad, pct: tot ? bad / tot * 100 : 0 };
  }).sort((a, b) => b.pct - a.pct || b.tot - a.tot);
  const zero = list.filter(a => !a.mech), zeroResp = zero.reduce((n, a) => n + a.responses, 0), top = list[0]?.pct || 0;
  $('aiTitle').textContent = `${placeLabel()} 기준, AI ${list.length}곳의 입차불가 추천 비율`;
  $('aiNote').innerHTML = (zero.length ? `${josa(zero.map(a => a.name).join(', '), '은', '는')} 4주 답변 ${zeroResp}편 동안 ‘기계식’을 한 번도 말하지 않았어요. ` : '') + `출처: GenRank.com ${genrankCats(B)}, ${weekName(M.weeks[0])}~${weekName(M.latest_week)} 측정.`;
  $('aiRates').innerHTML = list.map(a => `<div class="rate${a.pct === top && top > 0 ? ' on' : ''}"><span>${a.name}<br><small>추천 ${fmt(a.tot)}번 중 ${fmt(a.bad)}번 입차불가 · ‘기계식’ 언급 ${a.mech}편</small></span><b>${a.pct.toFixed(1)}%</b><span><i style="width:${a.pct}%"></i></span></div>`).join('');
}
function renderRates() {
  const F = B.meta.fail_4w[state.size], known = B.meta.matched_mentions_4w, now = state.custom ? -1 : eraAt(B, state.t);
  $('rates').innerHTML = rules(B, state.size).map(r => { const p = F[r.eras[0]] / known * 100; return `<div class="rate${r.eras.includes(now) ? ' on' : ''}"><span>${r.name} ${SIZE[state.size]}<br><small>전국 ${fmt(r.n)}곳. 질문별 1위 차 ${B.questions.length}대 중 ${B.meta.rank1_fail_latest[state.size][r.eras[0]]}대 입차불가</small></span><b>${p.toFixed(1)}%</b><span><i style="width:${p}%"></i></span></div>`; }).join('');
}

function pick(next, how = 'run') { // 상태를 바꾸고 밀어 넣는다. how: run 바로, intro 그해 1위 차부터, still 그대로 두기
  turn++; cancelAnimationFrame(raf);
  Object.assign(state, next);
  if (here && here.id !== state.b) here = null;
  if (!question().cars_latest.some(c => c.name === state.car)) state.car = question().cars_latest[0].name;
  cast = 'ai'; delete $('app').dataset.cast; pos = 0; armOpen = sink = shake = 0;
  waiting(); render(); saveHash();
  if (how === 'intro') intro(); else if (how === 'run') run();
}

/* ───────── 전국 그림 ─────────
   점 벽: 점 하나가 기계식 주차가 있는 한 곳. 규칙이 같은 시기끼리 묶고 허가받은 해 순서로 깔아 둔다 */
const Y0 = 1983;                  // 해마다 그림의 첫 칸은 1983년까지
let field = null, sweep = 0;
function columns() {
  const end = Math.max(...B.nation.years.map(x => x[0])), cols = [...Array(end - Y0 + 1)].map((_, i) => ({ y: Y0 + i, n: 0 }));
  for (const [y, , n] of B.nation.years) cols[Math.max(0, y - Y0)].n += n;
  return cols;
}
const ink = () => { const css = getComputedStyle(document.documentElement); return k => css.getPropertyValue(k).trim(); };
const ratio = () => Math.min(3, window.devicePixelRatio || 1);
/* 캔버스를 새로 만들지 않고 다시 쓴다. 아이폰은 캔버스가 쌓이면 그림이 비어 버린다 */
function sheet(cv, w, h) { const c = cv.getContext('2d'); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } else { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); } return c; }
const tiles = {};
function tile(color, u) {          // 점 하나를 그린 무늬 조각
  const k = color + u; if (tiles[k]) return tiles[k];
  const t = tiles[k] = document.createElement('canvas'); t.width = t.height = u; const x = t.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, u - 1, u - 1); return t;
}
/* 고른 건물이 그 묶음에서 몇 번째 점인지. 같은 해 안의 순서는 정해져 있지 않아 번지로 고르게 나눈다 */
function spot(r) {
  const e = here ? eraAt(B, here.t) : -1; if (!r.eras.includes(e)) return -1;
  const y = +here.t.slice(0, 4), before = B.nation.years.reduce((n, x) => n + (r.eras.includes(x[1]) && (x[0] < y || x[0] === y && x[1] < e) ? x[2] : 0), 0), own = B.nation.years.find(x => x[0] === y && x[1] === e);
  return before + [...here.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % (own ? own[2] : 1);
}
function drawWall(f = 1) {        // f: 왼쪽부터 새 색으로 바뀐 비율
  const W = $('wall').clientWidth; if (!W) return;
  const col = ink(), dpr = ratio(), u = Math.max(2, Math.floor((W > 600 ? 3 : 1.7) * dpr)), per = Math.floor(W * dpr / u);
  const paint = { no: col('--redF'), ok: col('--greenF'), tight: col('--amberF') };
  for (const li of $('wall').children) {
    const cv = li.lastChild, { r, v, was } = li._, full = Math.floor(r.n / per), at = spot(r), pad = at < 0 ? 0 : Math.round(7 * dpr), c = sheet(cv, per * u, Math.ceil(r.n / per) * u + pad * 2);
    cv.style.width = cv.width / dpr + 'px'; cv.style.height = cv.height / dpr + 'px'; cv.style.margin = `${8 - pad / dpr}px 0 ${-pad / dpr}px`;
    const fill = (k, a, b) => { c.save(); c.translate(0, pad); c.beginPath(); c.rect(a, 0, b - a, cv.height); c.clip(); c.fillStyle = c.createPattern(tile(paint[k], u), 'repeat'); c.fillRect(0, 0, cv.width, full * u); c.fillRect(0, full * u, r.n % per * u, u); c.restore(); };
    const cut = was && was !== v ? Math.round(f * cv.width) : cv.width; fill(v, 0, cut); if (cut < cv.width) fill(was, cut, cv.width);
    if (at < 0) continue;
    const x = Math.max(pad, Math.min(cv.width - pad, (at % per + .5) * u)), y = pad + (Math.floor(at / per) + .5) * u, ring = (rad, w, k) => { c.beginPath(); c.arc(x, y, rad * dpr, 0, 7); c.lineWidth = w * dpr; c.strokeStyle = col(k); c.stroke(); };
    c.beginPath(); c.arc(x, y, 4.6 * dpr, 0, 7); c.fillStyle = col('--card'); c.fill(); ring(4.6, 2, '--ink'); c.fillStyle = paint[v]; c.fillRect(x - 1.2 * dpr, y - 1.2 * dpr, 2.4 * dpr, 2.4 * dpr);
  }
}

/* 해마다 1위 차의 크기와 그해 제한. 지금 고른 차가 가장 많이 걸리는 항목을 보여 준다 */
function nationDim() {
  const m = B.models[state.car], miss = DIMS.map(d => ({ d, n: B.eras.reduce((n, e, i) => n + (m[d.k] > e[state.size][d.k] ? B.nation.eras[i] : 0), 0) }));
  const top = miss.reduce((a, b) => b.n > a.n ? b : a); return top.n ? top.d : DIMS[0];
}
function drawYears() {
  const cv = $('field'), W = $('plot').clientWidth; if (!W) return;
  const col = ink(), dpr = ratio(), wide = W > 600, H = wide ? 230 : 190, cols = field, cw = W / cols.length, dim = nationDim(), m = B.models[state.car], c = sheet(cv, Math.round(W * dpr), Math.round(H * dpr));
  cv.style.height = H + 'px'; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cars = cols.map(x => yearCar(B, String(x.y))), lim = B.eras.map(e => e[state.size][dim.k]), sel = Math.max(Y0, year()), all = [...cars.map(x => x[dim.k]), ...lim, m[dim.k]], lo = Math.min(...all), hi = Math.max(...all);
  const y0 = 24, y1 = H - 40, Y = v => y0 + (y1 - y0) * (1 - (v - lo) / (hi - lo)), X = y => (y - Y0) * cw, when = s => +s.slice(0, 4) + (+s.slice(4, 6) - 1 + (+s.slice(6) - 1) / 31) / 12;
  const write = (t, x, y, o = {}) => { c.font = `${o.w || 400} ${o.s || (wide ? 12 : 11)}px -apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif`; c.textAlign = o.a || 'left'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = col('--card'); c.strokeText(t, x, y); c.fillStyle = o.c || col('--ink2'); c.fillText(t, x, y); };
  if (!state.custom) { c.fillStyle = col('--fill'); c.fillRect(X(sel), y0 - 14, cw, H - 22 - y0 + 14); }
  cars.forEach((x, i) => { const over = x[dim.k] > lim[eraAt(B, String(cols[i].y))]; c.fillStyle = col(over ? '--redF' : cols[i].y === sel && !state.custom ? '--ink' : '--edge'); c.fillRect(i * cw + .5, Y(x[dim.k]) - 2, cw - 1, 4); });
  const over = m[dim.k] > lim[0], car = Y(m[dim.k]), base = Y(lim[0]);
  c.strokeStyle = col('--ink'); c.lineWidth = 1.6; c.beginPath();
  B.eras.forEach((e, i) => { c[i ? 'lineTo' : 'moveTo'](i ? X(when(e.from)) : 0, Y(lim[i])); c.lineTo(B.eras[i + 1] ? X(when(B.eras[i + 1].from)) : W, Y(lim[i])); }); c.stroke();
  c.setLineDash([4, 3]); c.strokeStyle = col(over ? '--red' : '--green'); c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, car); c.lineTo(W, car); c.stroke(); c.setLineDash([]);
  const mine = `${shortName(state.car)} ${fmt(m[dim.k])}`, rule = `제한 ${fmt(lim[0])}${dim.u}`;
  write(over ? mine : rule, 2, Math.min(car, base) - 6, { c: col(over ? '--red' : '--ink'), w: 600 }); write(over ? rule : mine, 2, Math.max(car, base) + 14, { c: col(over ? '--ink' : '--green'), w: 600 });
  const last = lim.findLastIndex((v, i) => i && v !== lim[i - 1]); if (last > 0) write(fmt(lim[last]), Math.min(W, X(when(B.eras[last].from)) + (last > 3 ? cw : 44)), Y(lim[last]) - 6, { c: col('--ink'), w: 600, a: 'right' });
  for (let y = 1985; y <= cols[cols.length - 1].y; y += wide ? 5 : 10) if (Math.abs(y - sel) > (wide ? 2 : 4) || state.custom) write(String(y), Math.min(W - 13, X(y) + cw / 2), H - 6, { a: 'center' });
  if (!state.custom) write(String(sel), Math.min(W - 15, Math.max(15, X(sel) + cw / 2)), H - 6, { a: 'center', c: col('--ink'), w: 700 });
}

let wallKey = '';
function renderNation() {
  const m = B.models[state.car], s = shortName(state.car), z = state.size, n = passes(B, m, z), all = allPlaces(), E = era(), M = B.meta, dim = nationDim(), newest = B.nation.eras[B.nation.eras.length - 1];
  field = field || columns();
  $('natTitle').textContent = `${josa(s, '은', '는')} ${nationText(n)}`;
  $('natBody').textContent = `건축물대장 ${fmt(Math.floor(B.nation.registered / 10000))}만 동에서 기계식 주차가 있는 곳을 모두 찾아, 허가받은 해의 규칙에 넣어 봤어요. 점 하나가 한 곳이에요.${here ? ` 동그라미 속 점이 ${josa(placeName(here), '이에요', '예요')}.` : ''}`;
  $('natCars').innerHTML = chips(state.car);
  for (const b of $('natSize').children) b.setAttribute('aria-pressed', b.dataset.size === z);
  const wall = $('wall'), R = rules(B, z), kept = wall.children.length === R.length && wall.firstChild._; // 배포본의 첫 HTML 에는 글만 있다
  if (!kept) wall.innerHTML = R.map(() => '<li><p><span></span><em></em></p><canvas aria-hidden="true"></canvas></li>').join('');
  R.forEach((r, i) => {             // 크기가 같으면 묶음도 같아서 색만 왼쪽부터 바뀐다
    const li = wall.children[i], j = PARKING_CORE.judge(m, r.L), [a, e] = li.firstChild.children; li._ = { r, v: j.v, was: kept && wallKey === z ? li._.v : null };
    a.innerHTML = `${r.name} 허가 <b>${fmt(r.n)}곳</b>`; e.className = j.v; e.textContent = j.v === 'ok' ? '들어가요' : words(j).big;
  });
  wallKey = z;
  const few = Object.values(B.models).filter(x => passes(B, x, z) <= newest).length;
  $('facts').innerHTML = [[`${few}종`, `AI가 추천한 ${M.total_models}종 가운데, ${SIZE[z]} 기준으로 들어가는 곳이 전국에 ${newest}곳 이하인 차예요.`],
    [`${M.nation_fail_4w[z]}%`, `4주 동안 추천된 차 ${fmt(M.matched_mentions_4w)}번을 전국 모든 곳의 ${SIZE[z]} 기준에 넣으면 이만큼이 입차불가예요.`],
    [`${B.nation.finished_after_new}곳`, `높이 제한을 올린 새 규칙이 ${day(B.eras[4].from)} 시행된 뒤 완공된 ${fmt(B.nation.finished_after)}곳 가운데 새 규칙으로 허가받은 곳이에요.`]].map(([b, t]) => `<div><dt>${b}</dt><dd>${t}</dd></div>`).join('');
  $('natSrc').innerHTML = `출처: GenRank.com ${genrankCats(B)}, ${weekName(M.weeks[0])}~${weekName(M.latest_week)} 측정. <a href="https://www.data.go.kr/data/15044720/fileData.do" target="_blank" rel="noopener">국토교통부 건축물대장</a>, ${B.nation.asof.replace('-', '년 ')}월`;
  $('natDim').textContent = `해마다 가장 많이 팔린 차의 ${josa(dim.ko, '과', '와')} 그해 제한`;
  const c = field.find(x => x.y === Math.max(Y0, year())), j = judge(state.car);
  $('natYear').innerHTML = state.custom ? '입구 안내판 숫자로 보는 중이에요. 그림에서 해를 누르면 그해 건물로 바뀌어요.' : `<b>${year() < Y0 ? `${Y0}년까지` : `${year()}년에`} 허가받은 ${fmt(c ? c.n : 0)}곳.</b> ${E.y === year() ? '그해' : `${E.y}년`} 1위 ${josa(E.name, '은', '는')} ${eraFits() ? '들어가고' : '못 들어가고'}, ${josa(s, '은', '는')} ${words(j).big}. <a href="#app">입구에서 보기</a>`;
  $('field').setAttribute('aria-label', `해마다 가장 많이 팔린 승용차의 ${josa(dim.ko, '과', '와')} 그해 ${SIZE[z]} 제한, ${s} ${fmt(m[dim.k])}${dim.u}`);
  cancelAnimationFrame(sweep); drawYears();
  const seen = $('wall').getBoundingClientRect(), move = !calm.matches && !document.hidden && seen.top < innerHeight && seen.bottom > 0 && [...$('wall').children].some(li => li._.was && li._.was !== li._.v);
  if (!move) return drawWall();
  let t0 = 0; const step = t => { t0 = t0 || t; const f = Math.min(1, (t - t0) / 600); drawWall(f); if (f < 1) sweep = requestAnimationFrame(step); };
  drawWall(0); sweep = requestAnimationFrame(step);
}

/* ───────── 건물 찾기 ───────── */
let places = null, waitPlaces = null, moved2 = false;
function loadPlaces() {           // 1.6MB 라서 찾을 때만 받는다
  if (places) return Promise.resolve(places);
  return waitPlaces = waitPlaces || new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'data/buildings.js' + ver;
    s.onload = () => { if (typeof window.PARKING_BUILDINGS !== 'string') return no(Error('자료 형식')); places = parsePlaces(window.PARKING_BUILDINGS); window.PARKING_BUILDINGS = null; ok(places); };
    s.onerror = () => { s.remove(); no(Error('자료 없음')); };
    document.head.append(s);
  }).catch(e => { waitPlaces = null; throw e; });
}
const YEARS = () => { // 규칙이 해 중간에 바뀐 해는 둘로 나눈다
  const cut = Object.fromEntries(B.eras.slice(1).map(e => [e.from.slice(0, 4), e.from])), l = [];
  for (let y = +B.nation.asof.slice(0, 4); y >= 1990; y--) { const c = cut[y]; if (!c) l.push([String(y), `${y}년`]); else l.push([c, `${day(c)}부터`], [`${y}0101`, `${y}년 ${c.slice(4) === '0701' ? '6월' : day(String(+c - 1)).replace(/^\d+년 /, '')}까지`]); }
  l.push(['1989', '1989년까지']); return l;
};
function renderSet() {
  const L = limits(), t = state.t.length > 6 ? state.t : state.t + '01'.repeat((8 - state.t.length) / 2), opt = [...$('fyear').options].map(o => o.value);
  $('fsetTitle').textContent = here ? placeName(here) : state.custom ? '입구 안내판 숫자로 보는 중' : '건물을 못 찾아도 돼요';
  $('fsetNote').textContent = here ? `${placeAddr(here)}. ${day(here.t.length > 4 ? here.t.padEnd(8, '01') : here.t + '0101')} 허가, 기계식 ${fmt(here.k)}대.` : state.custom ? `높이 ${fmt(L.height)} 너비 ${fmt(L.width)} 길이 ${fmt(L.length)}mm, 무게 ${fmt(L.weight)}kg` : '허가받은 때만 골라도 그때 규칙으로 넣어 볼 수 있어요.';
  $('fyear').value = opt.includes(state.t) ? state.t : year() < 1990 ? '1989' : opt.find(v => v.length === 8 && +v.slice(0, 4) === year() && (v.endsWith('0101') ? eraAt(B, t) === eraAt(B, v) : t >= v)) || String(year());
  for (const b of $('fsize').children) b.setAttribute('aria-pressed', !state.custom && b.dataset.size === state.size);
  $('fhelp').textContent = state.custom ? '허가받은 때나 크기를 고르면 규칙으로 돌아가요.' : `이때 ${SIZE[state.size]}은 높이 ${fmt(L.height)} 너비 ${fmt(L.width)} 길이 ${fmt(L.length)}mm, 무게 ${fmt(L.weight)}kg까지예요. 건축물대장에는 중형과 대형 구분이 없으니, 모르면 중형으로 두세요.${here && here.k <= 10 ? ' 대수가 적어서 위아래로 쌓는 2단식일 수도 있어요.' : ''}`;
}
function openFinder() {
  moved2 = false; $('fq').value = ''; renderSet(); search();
  $('finder').showModal(); $('fq').focus();
  loadPlaces().then(search, () => { $('fnote').innerHTML = '건물 목록을 받지 못했어요. <button type="button" class="again">다시 받기</button>'; });
}
function search(e) {
  const q = $('fq').value.trim(), F = $('finder');
  if (!q) { F.dataset.mode = 'set'; $('flist').replaceChildren(); $('fnote').textContent = `기계식 주차가 있는 전국 ${fmt(allPlaces())}곳에서 찾아요.`; return; }
  if (!places) { F.dataset.mode = 'list'; $('fnote').textContent = '건물 목록을 받고 있어요.'; return; }
  const r = findPlaces(places, q);
  if (!r.total && e && e.isComposing && $('flist').children.length) return; // 글자를 조합하는 중에는 앞 결과를 그대로 둔다
  F.dataset.mode = r.total ? 'list' : 'set';
  $('fnote').textContent = r.total ? `${fmt(r.total)}곳${r.total > r.list.length ? ` 가운데 ${r.list.length}곳이에요. 동 이름이나 번지를 더 적으면 좁혀져요.` : ''}` : q.replace(/\s/g, '').length < 2 ? '두 글자부터 찾아요.' : `건축물대장에 기계식 주차가 적힌 곳 가운데 ‘${q}’ 검색 결과가 없어요. 도로명 주소로 다시 찾거나 허가받은 때를 고르세요.`;
  $('flist').replaceChildren(...r.list.map(p => {
    const li = document.createElement('li'), b = document.createElement('button'), a = document.createElement('span'), n = document.createElement('b'), d = document.createElement('small'), y = document.createElement('em'), k = document.createElement('small');
    b.type = 'button'; b._p = p; n.textContent = placeName(p); d.textContent = placeAddr(p); y.textContent = `${+p.t.slice(0, 4)}년`; k.textContent = `${fmt(p.k)}대`; a.append(n, d); y.append(k); b.append(a, y); li.append(b); return li;
  }));
  $('flist').scrollTop = 0;
}
function choose(p) {
  here = p; const { id, name, area, num, road, t, k } = p; moved2 = false;
  keepMine({ tower: { t, size: state.size, b: id, custom: null }, place: { id, name, area, num, road, t, k } });
  $('finder').close(); pick({ t, b: id, custom: null }, 'intro');
}
function setTower(next) {         // 찾기 창에서 때나 크기를 바꾼다. 창을 닫으면 차가 들어간다
  const s = { t: state.t, size: state.size, b: state.b, custom: null, ...next }; moved2 = true;
  pick(s, 'still'); keepMine({ tower: { t: s.t, size: s.size, b: s.b, custom: s.custom }, place: here ? mine.place : null }); renderSet();
}

/* ───────── 주소 ───────── */
const LEGACY = { legacy_medium: ['2020', 'm'], legacy_medium_strict: ['2008', 'm'], legacy_large_sedan: ['2008', 'l'], legacy_large_rv: ['2020', 'l'], new_2025_medium: ['2026', 'm'] }; // 예전 판이 쓰던 규격 이름
function hash() {
  const p = new URLSearchParams({ q: state.q, car: state.car });
  if (state.custom) p.set('dim', ['length', 'width', 'height', 'weight'].map(k => state.custom[k]).join('x'));
  else { p.set('t', state.t); if (state.size === 'l') p.set('s', 'l'); if (state.b) p.set('b', state.b); }
  return '#' + p;
}
function saveHash() { try { history.replaceState(null, '', hash()); } catch { location.hash = hash(); } }
const RANGE = { length: [3000, 7000], width: [1400, 2600], height: [1200, 3000], weight: [800, 5000] };
const inRange = o => Object.keys(RANGE).find(k => !(o[k] >= RANGE[k][0] && o[k] <= RANGE[k][1]));
const okDate = t => typeof t === 'string' && /^(19[5-9]\d|20\d\d)((0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])?)?$/.test(t) && t.slice(0, 4) <= B.nation.asof.slice(0, 4);
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1)), n = { ...DEFAULTS }; n.q = ''; // 틀린 값은 버리고 기본값으로 연다
  const car = p.get('car'), votes = q => (q.cars_latest.find(c => c.name === car) || { votes: 0 }).votes;
  if (B.questions.some(q => q.slug === p.get('q'))) n.q = p.get('q');
  if (Object.hasOwn(B.models, car)) {
    n.car = car;
    if (!n.q) n.q = [...B.questions].sort((a, b) => votes(b) - votes(a))[0].slug; // 차만 있으면 그 차를 가장 많이 추천한 질문
  }
  n.q = n.q || DEFAULTS.q;
  const [length, width, height, weight] = (p.get('dim') || '').split('x').map(Number), c = { length, width, height, weight };
  if (p.has('dim') && !inRange(c)) n.custom = c;
  else if (okDate(p.get('t'))) { n.t = p.get('t'); if (p.get('s') === 'l') n.size = 'l'; if (/^\d{10}\.[^<>]{1,40}$/.test(p.get('b') || '')) n.b = p.get('b'); }
  else if (Object.hasOwn(LEGACY, p.get('std'))) [n.t, n.size] = LEGACY[p.get('std')];
  else if (!p.has('t') && !p.has('dim') && !p.has('std')) { // 받은 링크가 아니면 지난번에 고른 우리 건물로 연다
    const m = mine.tower || (Object.hasOwn(LEGACY, mine.std) ? { t: LEGACY[mine.std][0], size: LEGACY[mine.std][1] } : mine.std === 'custom' ? { custom: mine.custom } : null);
    if (m && m.custom && !inRange(m.custom)) n.custom = m.custom;
    else if (m && okDate(m.t)) { n.t = m.t; n.size = m.size === 'l' ? 'l' : 'm'; if (m.b && mine.place && mine.place.id === m.b) { n.b = m.b; here = mine.place; } }
  }
  return n;
}
function findHere() {             // 받은 링크에 건물이 있으면 이름과 허가 날짜를 목록에서 확인한다
  const id = state.b; if (!id || here && here.id === id) return;
  loadPlaces().then(l => {
    if (state.b !== id) return;
    const p = l.find(x => x.id === id); if (!p) { state.b = ''; saveHash(); return; }
    here = p; if (p.t !== state.t) return pick({ t: p.t, b: id }, 'intro');
    $('place').textContent = placeName(p); const y = document.createElement('small'); y.textContent = `${year()}년 허가`; $('place').append(y); $('findLabel').textContent = '바꾸기'; renderMine(); renderNation();
  }, () => {});
}

/* ───────── 결과 보내기, 판정표 복사 ───────── */
function link() {                 // 해마다 미리보기 그림이 다른 주소. 열면 바로 이 화면으로 온다
  if (!/^http/.test(location.protocol)) return '';
  const base = location.href.split(/[?#]/)[0];
  return (VER && !state.custom ? new URL(`y/${Math.max(Y0, year())}/`, base).href : base) + hash();
}
const headline = () => state.custom ? '우리 건물 입구 안내판 기준' : here ? `${placeName(here)}(${year()}년 허가)` : `${year()}년 허가 건물`;
function summary() {
  const j = judge(state.car), E = era(), n = passes(B, B.models[state.car], state.size);
  return [`${headline()} 기계식 주차타워에 AI 추천 차를 넣어 봤어요.`, `${shortName(state.car)}: ${LED[j.v][0]}, ${words(j).big}`,
    ...(E ? [`${E.y}년 1위 ${E.name}: ${eraFits() ? '입차가능' : '입차불가'}`] : []), `${nationText(n, state.size)}.`].join('\n');
}
function report() {
  const q = question(), L = limits(), j = judge(state.car), mark = { no: '[불가]', ok: '[가능]', tight: '[주의]' };
  const lines = [`${state.car}, ${headline()} ${LED[j.v][0]}`, words(j).call, '',
    ...(easySaid().length ? [`${easySaid().map(x => x.ai).join(', ')}: 주차하기 편한 차라고 소개`, ''] : []),
    ...j.rows.map(r => `${r.ko} ${fmt(r.val)} / 제한 ${fmt(r.lim)}${r.u}` + (r.v === 'no' ? ` (${fmt(r.over)}${r.u} 초과)` : r.heavy ? ` (무거운 트림 ${fmt(j.m.weight_max)}kg)` : '')), '',
    `‘${q.text}’에 AI ${q.ok_latest}곳이 추천한 차`,
    ...q.cars_latest.map(c => { const x = judge(c.name), r = x.bad[0]; return `${mark[x.v]} ${shortName(c.name)} (${c.votes}곳)` + (r ? ` ${r.ko} +${fmt(r.over)}${r.u}` : ''); }), '',
    `출처: GenRank.com ${weekName(B.meta.latest_week)} 측정, ${state.custom ? '입구 안내판 숫자' : `${year()}년 ${SIZE[state.size]} 규칙`}. 계약 전에 건물 안내판을 확인하세요.`];
  if (link()) lines.push(link());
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
  const l = easySaid(), q = question(), r = J.bad[0] || J.rows[0];
  $('easyTitle').textContent = `AI ${l.length}곳은 주차하기 편하다고 했어요`;
  $('easyNote').textContent = `${shortName(state.car)}의 ${josa(r.ko, '은', '는')} ${fmt(r.val)}${r.u}, ${ruleName()} 주차타워의 제한은 ${fmt(r.lim)}${r.u}예요.`;
  $('easyList').replaceChildren(...l.map(x => { const li = document.createElement('li'), b = document.createElement('b'), p = document.createElement('p'); b.textContent = x.ai; p.textContent = `“${said(x.text)}”`; li.append(b, p); return li; }));
  $('easySrc').innerHTML = `출처: <a href="${genrank(q.slug)}" target="_blank" rel="noopener">GenRank.com ‘${q.text}’ 답변 원문</a>, ${weekName(B.meta.latest_week)} 측정. 주차 이야기가 나온 문장만 옮겼어요.`;
  $('easy').showModal();
}

/* ───────── 다시 묻기와 받은 답변 확인 ─────────
   AI 는 주차타워 크기를 먼저 묻지 않는다. 우리 건물 제한을 넣은 질문을 만들어 주고, 받은 답변 속 차를 모두 판정한다.
   붙여 넣은 글은 이 화면에서만 읽고 보내거나 저장하지 않는다. */
function renderAsk() {
  const M = B.meta;
  $('askBody').innerHTML = `AI 답변 ${M.total_ok_responses}편 가운데 기계식 주차를 말한 건 ${M.kw_hits['기계식']}편이에요. ${placeLabel()}의 제한을 질문에 함께 적어 주세요.`;
  $('askText').textContent = askText(question().text, limits());
  $('askSrc').innerHTML = `첫 줄은 <a href="${genrank(question().slug)}" target="_blank" rel="noopener">GenRank.com 질문</a> 그대로예요. 출처: GenRank.com ${genrankCats(B)}, ${weekName(M.weeks[0])}~${weekName(M.latest_week)} 측정.`;
}
function renderPaste() {
  const text = $('pasteText').value.trim(), { cars, others } = readCars(B, text), L = cars.map(n => ({ n, j: judge(n) })), fit = L.filter(x => x.j.v !== 'no'), add = fit.filter(x => !mine.cars.includes(x.n));
  $('pasteSum').textContent = !text ? '' : !L.length ? '판정할 수 있는 차를 찾지 못했어요' : fit.length === L.length ? `${L.length}대 모두 들어가요` : fit.length ? `${L.length}대 중 ${fit.length}대가 들어가요` : `${L.length}대 모두 못 들어가요`;
  $('pasteList').innerHTML = L.map(({ n, j }) => { const u = genrankCar(B.models[n]); return `<li><button type="button" class="go" data-car="${n}"><span class="dot ${j.v}"></span>${shortName(n)}<small>${words(j).big}</small></button>${u ? `<a class="orig" href="${u}" target="_blank" rel="noopener" aria-label="${shortName(n)}의 GenRank.com 자료, 새 창">GenRank.com</a>` : ''}</li>`; }).join('');
  $('pasteMore').textContent = !text ? '' : others.length ? `제원을 확인하지 못해 판정하지 않은 차: ${others.join(', ')}` : L.length ? '' : `제원을 확인한 ${B.meta.total_models}종을 찾아요. 차 이름이 들어 있는 부분을 붙여 넣어 주세요.`;
  $('pasteDemo').hidden = !!text;
  const again = L.length && !fit.length; // 모두 못 들어가면 제한을 넣어 다시 묻게 한다
  $('pasteKeep').hidden = !add.length && !again; $('pasteKeep')._add = add.map(x => x.n); $('pasteKeep').textContent = again ? '다시 물을 질문 복사' : `들어가는 ${add.length}대 담기`;
}
function openPaste() {
  $('pasteNote').textContent = `글에 나온 차를 모두 ${placeLabel()} 기준으로 판정해요. 붙여 넣은 글은 이 화면에서만 읽어요.`;
  $('pasteClip').hidden = !(navigator.clipboard && navigator.clipboard.readText);
  renderPaste(); $('paste').showModal(); $('paste').scrollTop = 0;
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
  $('realNote').textContent = `빨간 부분이 ${ruleName()} 주차타워를 넘는 ${shortName(state.car)}의 ${josa(r.ko, '이에요', '예요')}.`;
  $('fitBox').hidden = true; $('fitOpen').hidden = false;
  $('real').showModal(); drawReal();
}

/* ───────── 조작 ───────── */
function openCustom() {
  const f = $('custom').querySelector('form'), base = limits();
  for (const k in RANGE) f[k].value = base[k];
  $('customError').textContent = ''; $('custom').showModal(); f.width.select();
}
const toTop = () => scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
function bind() {
  $('question').innerHTML = B.questions.map(q => `<option value="${q.slug}">${q.text}</option>`).join('') + '<option value="paste">AI에게 받은 답변 붙여 넣기</option>';
  $('fex').replaceChildren(...parsePlaces(B.nation.examples).map(p => { const b = document.createElement('button'), y = document.createElement('small'); b.type = 'button'; b.className = 'chip'; b._p = p; y.textContent = `${p.t.slice(0, 4)}년`; b.append(placeName(p), y); return b; }));
  $('fyear').innerHTML = YEARS().map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
  document.addEventListener('pointerdown', wakeAudio, { passive: true });
  document.addEventListener('pointerup', wakeAudio, { passive: true });
  document.addEventListener('keydown', wakeAudio);

  $('question').onchange = e => { if (e.target.value === 'paste') { e.target.value = state.q; openPaste(); } else pick({ q: e.target.value, car: '' }); };
  $('askOpen').onclick = openPaste;
  const copyAsk = $('askCopy').onclick = async () => toast(await copyText($('askText').textContent) ? '질문을 복사했어요. 쓰는 AI에 붙여 넣으세요' : '복사하지 못했어요');
  $('pasteText').oninput = renderPaste;
  $('pasteClip').onclick = async () => { try { $('pasteText').value = await navigator.clipboard.readText(); renderPaste(); } catch { $('pasteText').focus(); } };
  $('pasteDemo').onclick = () => { const q = question(); $('pasteText').value = `${q.text}\n${q.cars_latest.map(c => c.name).join(', ')}`; renderPaste(); };
  $('pasteList').onclick = e => { const b = e.target.closest('button'); if (b) { $('paste').close(); pick({ q: bestQ(b.dataset.car), car: b.dataset.car }); toTop(); } };
  $('pasteKeep').onclick = e => { const l = e.target._add; if (!l.length) return copyAsk(); const ok = keepMine({ cars: [...mine.cars, ...l] }); renderMine(); renderPaste(); toast(ok ? `${l.length}대를 후보에 담았어요` : '이 브라우저에는 저장되지 않아요. 창을 닫으면 사라져요'); };
  $('find').onclick = openFinder;
  $('fq').oninput = search;
  $('fq').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const b = $('flist').querySelector('button'); if (b) choose(b._p); } };
  $('flist').onclick = $('fex').onclick = e => { const b = e.target.closest('button'); if (b) choose(b._p); };
  $('fnote').onclick = e => { if (e.target.closest('.again')) { $('fnote').textContent = '건물 목록을 받고 있어요.'; loadPlaces().then(search, () => { $('fnote').textContent = '아직 받지 못했어요. 허가받은 때를 고르면 바로 볼 수 있어요.'; }); } };
  $('fyear').onchange = e => setTower({ t: e.target.value, b: '' });
  $('fsize').onclick = e => { const b = e.target.closest('button'); if (b) setTower({ size: b.dataset.size }); };
  $('fsign').onclick = () => { moved2 = false; $('finder').close(); openCustom(); };
  $('fdone').onclick = () => $('finder').close();
  $('finder').addEventListener('close', () => { if (moved2) { moved2 = false; intro(); } });
  $('customCancel').onclick = () => $('custom').close();
  $('custom').querySelector('form').onsubmit = e => {
    e.preventDefault();
    const f = e.target, c = {};
    for (const k in RANGE) c[k] = Number(f[k].value.replace(/[,\s]|mm|kg/g, ''));
    const wrong = inRange(c);
    if (wrong) {
      const d = DIMS.find(x => x.k === wrong);
      $('customError').textContent = `${josa(d.ko, '은', '는')} ${fmt(RANGE[wrong][0])}에서 ${fmt(RANGE[wrong][1])}${d.u} 사이로 적어 주세요.`; f[wrong].focus(); return;
    }
    $('custom').close(); keepMine({ tower: { custom: c }, place: null }); pick({ custom: c, b: '' });
  };
  $('cars').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; if (b.id === 'eraChip') intro(); else pick({ car: b.dataset.car }); };
  $('natCars').onclick = e => { const b = e.target.closest('.chip'), x = $('natCars').scrollLeft; if (b) { pick({ car: b.dataset.car }); $('natCars').scrollLeft = x; } };
  $('natSize').onclick = e => { const b = e.target.closest('button'); if (b) pick({ size: b.dataset.size }); };
  $('plot').onclick = e => { const r = $('plot').getBoundingClientRect(), i = Math.floor((e.clientX - r.left) / r.width * field.length), c = field[Math.max(0, Math.min(field.length - 1, i))]; pick({ t: String(c.y), b: '', custom: null }); };
  $('natYear').onclick = e => { if (e.target.closest('a')) { e.preventDefault(); toTop(); intro(); } };
  $('alt').onclick = () => { const a = $('alt')._to; if (a) pick({ q: a.q.slug, car: a.name }); };
  $('tableMode').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.mode !== tableMode) { tableMode = b.dataset.mode; renderTable(); } };
  $('table').onclick = e => { const b = e.target.closest('.pickCar'); if (b) { pick({ q: bestQ(b.dataset.car), car: b.dataset.car }); toTop(); } };
  $('copy').onclick = async () => toast(await copyText(report()) ? '판정표를 복사했어요' : '복사하지 못했어요');
  $('send').onclick = async () => {
    const text = summary(), url = link();
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: '입차불가', text, ...(url ? { url } : {}) }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    toast(await copyText(url ? `${text}\n${url}` : text) ? '결과를 복사했어요. 붙여 넣어 보내세요' : '복사하지 못했어요');
  };
  $('keep').onclick = () => {
    const on = mine.cars.includes(state.car), ok = keepMine({ cars: on ? mine.cars.filter(n => n !== state.car) : [...mine.cars, state.car] });
    renderMine(); toast(!ok ? '이 브라우저에는 저장되지 않아요. 창을 닫으면 사라져요' : on ? '후보에서 뺐어요' : `${shortName(state.car)}, 후보에 담았어요`);
  };
  $('mineList').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.className === 'drop') { keepMine({ cars: mine.cars.filter(n => n !== b.dataset.car) }); renderMine(); return; }
    pick({ q: bestQ(b.dataset.car), car: b.dataset.car }); toTop();
  };
  const jump = (e, id) => { if (e.target.closest(`a[href="#${id}"]`)) { e.preventDefault(); $(id).scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); } }; // 주소에 적힌 상태를 지우지 않고 옮겨 간다
  $('why').onclick = e => { if (e.target.closest('a[href="#paste"]')) { e.preventDefault(); openPaste(); } else jump(e, 'mine'); }; $('country').onclick = e => jump(e, 'nation');
  $('stage').onclick = e => { if (e.target.closest('#loupe') && $('stage').classList.contains('hit')) openReal(); else run(); };
  $('stage').onkeydown = e => { if (e.target.closest('#loupe') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openReal(); } };
  $('sub').onclick = e => { if (e.target.closest('.said')) openEasy(); };
  $('fitOpen').onclick = () => { $('fitBox').hidden = false; $('fitOpen').hidden = true; };
  $('fitRange').oninput = e => { keepMine({ pxmm: Number(e.target.value) }); drawReal(); };
  for (const d of [$('easy'), $('real'), $('finder'), $('paste')]) d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  const sound = () => $('sound').setAttribute('aria-pressed', soundOn);
  $('sound').onclick = () => { soundOn = !soundOn; sound(); wakeAudio(); try { localStorage.setItem('sound', soundOn ? 'on' : 'off'); } catch {} };
  sound();

  /* 밀기: 손가락 위치가 곧 차의 위치. 막히는 곳에서 손잡이도 멈춘다 */
  const sl = $('slide'); let d = null, moved = false;
  sl.onpointerdown = e => { if (cast !== 'ai') { turn++; toAI(); } d = { x: e.clientX, p: pos, id: e.pointerId }; moved = false; };
  sl.onpointermove = e => {
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!moved) {
      if (Math.abs(dx) < 5) return;
      moved = true; turn++; cancelAnimationFrame(raf); try { sl.setPointerCapture(d.id); } catch {}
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
  new ResizeObserver(() => { if (J) { drawWall(); drawYears(); } }).observe($('plot'));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { drawWall(); drawYears(); });
  addEventListener('hashchange', () => { if (/^#(nation|mine|app|ask|paste)$/.test(location.hash)) return; here = null; pick(readHash()); findHere(); });
}

/* ───────── 시작 ───────── */
function start(b) {
  B = b;
  const M = B.meta, pct = n => (n / M.total_ok_responses * 100).toFixed(1), mech = M.kw_hits['기계식'], known = M.matched_mentions_4w, old = M.fail_4w.m[M.fail_4w.m.length - 2];
  phase('ready');
  freshWeek = !!mine.week && mine.week < M.latest_week; keepMine({ week: M.latest_week });
  $('evTitle').textContent = `AI 답변 ${M.total_ok_responses}편 중 기계식 주차를 말한 건 ${mech}편`;
  $('evBody').textContent = `자동차 추천 질문 ${M.total_questions}개를 ${M.weeks.length}주 동안 모은 답변이에요. ‘기계식’은 ${pct(mech)}%, ‘중량’은 ${M.kw_hits['중량']}편(${pct(M.kw_hits['중량'])}%)에만 나왔어요. 주차하기 편하다는 말은 추천에 ${M.easy_4w}번 붙었는데, 그중 ${M.easy_fail_4w}번(${Math.round(M.easy_fail_4w / M.easy_4w * 100)}%)은 2016~2026년 중형에도 못 들어가는 차였어요.`;
  $('evQ').innerHTML = B.questions.filter(q => q.mech_4w).sort((a, b) => b.mech_4w - a.mech_4w).map(q => `<li><span><a href="${genrank(q.slug)}" target="_blank" rel="noopener">${q.text}</a><small>GenRank.com 원문</small></span><b>${q.ok_4w}편 중 ${q.mech_4w}편</b></li>`).join('');
  $('evNote').innerHTML = `출처: GenRank.com ${genrankCats(B)}, ${weekName(M.weeks[0])}부터 ${weekName(M.latest_week)}까지 측정, ${M.collected_at} 수집. 제원을 확인한 ${M.total_models}개 차종의 추천 ${fmt(known)}번으로 셌고, 이 차종들이 전체 언급 ${fmt(M.total_mentions_4w)}번의 ${M.coverage_4w}%예요. 1위 차는 마지막 주 기준이에요.`;
  $('srcLand').textContent = `${B.nation.asof.replace('-', '년 ')}월 전국 자료의 ${fmt(B.nation.registered)}동에서 기계식 주차 대수가 적힌 번지 ${fmt(B.nation.places)}곳을 골랐어요. 허가 날짜가 비었거나 사용승인과 12년 넘게 어긋난 곳은 착공일이나 사용승인일로 봐요.`;
  bind();
  const first = readHash(); pick(first, 'still'); findHere();
  setTimeout(() => { if (!done && pos === 0 && turn < 2) intro(); }, 250);
}
$('retry').onclick = () => { demo = null; load(); };
load();
if (VER && window.isSecureContext && navigator.serviceWorker) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {})); // 신호가 없을 때도 열리게
})();
