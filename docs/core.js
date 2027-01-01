/* 판정, 문구, 차 모양. 앱과 정적 페이지, 공유 그림, 검사가 모두 이 파일을 함께 쓴다. */
(() => {
'use strict';
const fmt = n => Math.round(n).toLocaleString('ko-KR');
/* 조사: 받침을 보고 고른다. 숫자로 끝나는 차 이름은 영어로 읽는다(EV9은, EV3는) */
const josa = (w, a, b) => { const c = w[w.length - 1], h = c.charCodeAt(0) - 0xAC00; return w + ((h >= 0 && h < 11172 ? h % 28 : /[179lmnrLMNR]/.test(c)) ? a : b); };
const shortName = n => /^BMW /.test(n) ? n : n.replace(/^\S+ /, '');

/* ───────── 허가받은 해의 규칙 ─────────
   기계식 주차의 크기는 건물이 허가받은 날의 주차장법 시행규칙이 정한다. t 는 허가 날짜(YYYY, YYYYMM, YYYYMMDD) */
const SIZE = { m: '중형', l: '대형' };
const full = t => t + (t.length === 4 ? '0701' : t.length === 6 ? '01' : ''); // 해만 알면 그해 한가운데로 본다
const eraAt = (B, t) => B.eras.reduce((k, e, i) => full(t) >= e.from ? i : k, 0);
const same = (a, b) => ['height', 'width', 'length', 'weight'].every(k => a[k] === b[k]);
const day = d => `${+d.slice(0, 4)}년 ${+d.slice(4, 6)}월${d.slice(6) === '01' ? '' : ` ${+d.slice(6)}일`}`;
/* 숫자가 같은 시기는 하나로 묶은 규칙 목록. 1996년에 숫자가 처음 생겨 그 전에 허가받은 건물도 첫 숫자로 본다 */
function rules(B, size) {
  const l = [];
  B.eras.forEach((e, i) => { const p = l[l.length - 1]; if (p && same(p.L, e[size])) { p.eras.push(i); p.n += B.nation.eras[i]; } else l.push({ from: e.from, L: e[size], eras: [i], n: B.nation.eras[i] }); });
  l.forEach((r, i) => {
    const next = l[i + 1] && l[i + 1].from, y = d => +d.slice(0, 4), whole = next && next.slice(4) === '0701';
    r.name = !i ? `${y(next)}년 6월까지` : next ? `${y(r.from)}~${y(next)}년` : `${day(r.from)}부터`;
    r.span = !i ? `${y(next)}년 6월까지 허가` : `${day(r.from)}부터${next ? ` ${whole ? '' : day(String(+next - 1))}까지` : ''} 허가`;
  });
  return l;
}
/* 그해 가장 많이 팔린 승용차. 집계가 없는 해는 가장 가까운 해의 1위로 대신한다 */
function yearCar(B, t) {
  const y = Math.min(B.years[B.years.length - 1][1], Math.max(B.years[0][0], +t.slice(0, 4))), r = B.years.find(([a, b]) => y >= a && y <= b);
  return { y, ...r[2] };
}
/* 전국 기계식 주차 건물 가운데 이 차가 규칙상 들어가는 곳의 수 */
const passes = (B, m, size) => B.eras.reduce((n, e, i) => n + (judge(m, e[size]).v === 'no' ? 0 : B.nation.eras[i]), 0);

/* z 를 주면 어느 크기로 셌는지 앞에 적는다 */
const nationText = (B, n, z) => { const all = B.nation.places, s = `${z ? SIZE[z] + ' 기준 ' : ''}전국 ${fmt(all)}곳`; return n === all ? `${s}에 모두 들어가요` : n ? `${s} 중 ${fmt(n)}곳에 들어가요` : `${s} 중 한 곳도 못 들어가요`; };

/* ───────── 건물 찾기 ───────── */
const SIDO = { 서울특별시: '서울', 부산광역시: '부산', 대구광역시: '대구', 인천광역시: '인천', 전남광주통합특별시: '전남광주', 대전광역시: '대전', 울산광역시: '울산', 세종특별자치시: '세종', 경기도: '경기', 강원특별자치도: '강원', 충청북도: '충북', 충청남도: '충남', 전북특별자치도: '전북', 경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주' };
const bare = s => s.toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
const local = area => { const [a, ...r] = area.split(' '); return [SIDO[a] || a, ...r].join(' '); };
function parsePlaces(text) {
  let code = '', area = ''; const out = [];
  for (const l of text.split('\n')) {
    if (l[0] === '#') { [code, area] = l.slice(1).split('|'); area = local(area); continue; }
    const [num, name, road, t, k] = l.split('|'), [, street = '', no = ''] = road.match(/^(.*?)\s?((?:지하\s?)?\d+(?:-\d+)?)?$/) || [];
    out.push({ id: `${code}.${num || road || name}`, area, num, name, road, t, k: +k, key: bare(name), where: bare(area + street), no: no.replace(/\D*(?=\d)/, '') });
  }
  return out;
}
const placeAddr = p => { const gu = p.area.split(' ').slice(0, -1).join(' '); return p.road ? `${gu} ${p.road}` : `${p.area} ${p.num}`.trim(); };
const placeName = p => p.name || (p.num ? `${p.area.split(' ').pop()} ${p.num}` : placeAddr(p));
/* 띄어쓰기와 순서에 매이지 않는다: '두산타워', '장충단로 275', '강남구 역삼동 737', '서울시 중구 을지로6가 18-12' */
function findPlaces(list, query, max = 40) {
  const q = query.replace(/[ㄱ-ㅎㅏ-ㅣ]+/g, '').replace(/([로길])(\d+(?:-\d+)?)(?![\d길번가-])/g, '$1 $2').replace(/번지/g, ' ').trim(), whole = bare(q);
  const words = q.split(/[\s,]+/).filter(Boolean).map(w => /^산?\d+(-\d+)?$/.test(w) ? { n: w } : { w: bare(w), s: Object.values(SIDO).concat('광주', '전남').find(x => new RegExp(`^${x}(특별시|광역시|특별자치시|특별자치도|시|도)?$`).test(w)) }).filter(x => x.n || x.w);
  if (whole.length < 2) return { total: 0, list: [] };
  const hit = [];
  for (const p of list) {
    let s = p.key && whole.length > 1 ? p.key === whole ? 90 : p.key.startsWith(whole) ? 60 : p.key.includes(whole) ? 40 : 0 : 0;
    if (!s) for (const x of words) {
      if (x.n) { if (p.num === x.n || p.no === x.n) s += 10; else if (p.num.startsWith(x.n + '-') || p.no.startsWith(x.n + '-') || p.key.includes(x.n.replace('-', ''))) s += 2; else { s = -1; break; } }
      else if (x.s && p.where.includes(x.s)) s += 1;
      else if (p.key.includes(x.w)) s += 6;
      else if (p.where.includes(x.w)) s += 3;
      else { s = -1; break; }
    }
    if (s > 0) hit.push([s, p]);
  }
  hit.sort((a, b) => b[0] - a[0] || b[1].k - a[1].k);
  return { total: hit.length, list: hit.slice(0, max).map(x => x[1]) };
}

const weekName = w => { const [y, m, d] = w.split('-').map(Number); return `${y}년 ${m}월 ${d}일 주`; };
/* 표에서 옮긴 줄은 칸 구분을 쉼표로 읽기 좋게 */
const said = t => t.replace(/^\|\s*|\s*\|$/g, '').replace(/\s*\|\s*/g, ', ').replace(/\\~/g, '~').replace(/\$\\rightarrow\$/g, '→');
const genrankCar = m => m.entity ? `https://www.genrank.com/ko-kr/e/${m.entity}` : '';
const genrank = slug => `https://www.genrank.com/ko-kr/q/${slug}`;
const genrankCats = (B, link = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`) => B.cats.map(([id, name]) => link(`https://www.genrank.com/ko-kr/c/${id}`, name)).join(', ');
/* 지난주 추천과 견줘 새로 나온 차와 빠진 차 */
const changes = q => { const has = (l, n) => l.some(c => c.name === n); return { added: q.cars_latest.filter(c => !has(q.cars_prev, c.name)), gone: q.cars_prev.filter(c => !has(q.cars_latest, c.name)) }; };
const DIMS = [
  { k: 'height', ko: '높이', spot: '천장', u: 'mm' },
  { k: 'width',  ko: '너비', spot: '옆', u: 'mm' },
  { k: 'length', ko: '길이', spot: '길이', u: 'mm' },
  { k: 'weight', ko: '무게', spot: '무게', u: 'kg' },
];
const TIGHT = 10; // mm 또는 kg

/* m: 차 제원, L: 규격 */
function judge(m, L) {
  const rows = DIMS.map(d => {
    const over = m[d.k] - L[d.k];
    const heavy = d.k === 'weight' && over <= 0 && m.weight_max > L.weight;
    return { ...d, val: m[d.k], lim: L[d.k], over, heavy, v: over > 0 ? 'no' : (heavy || over >= -TIGHT) ? 'tight' : 'ok' };
  });
  const bad = rows.filter(r => r.v === 'no'), tight = rows.filter(r => r.v === 'tight');
  return { m, rows, bad, tight, v: bad.length ? 'no' : tight.length ? 'tight' : 'ok' };
}

function words(j) {
  const c = r => fmt(Math.abs(r.over)) + r.u;
  if (j.v === 'no') {
    const r = j.bad[0], rest = j.bad.slice(1);
    return {
      big: { height: `천장에 ${c(r)} 걸려요`, width: `옆으로 ${c(r)} 넘쳐요`, length: `길이가 ${c(r)} 넘어요`, weight: `${c(r)} 더 무거워요` }[r.k],
      call: `${r.spot} +${c(r)} 초과 · ${fmt(r.val)} > ${fmt(r.lim)}${r.u}`,
      sub: rest.length ? rest.map(x => `${x.ko} ${c(x)}`).join(', ') + '도 넘어요.' : '',
    };
  }
  if (j.v === 'tight') {
    const h = j.tight.find(r => r.heavy);
    if (h) return {
      big: '트림에 따라 못 들어가요',
      call: `무게 ${fmt(j.m.weight)}~${fmt(j.m.weight_max)}kg · 제한 ${fmt(h.lim)}kg`,
      sub: `무거운 트림은 ${fmt(j.m.weight_max - h.lim)}kg 넘어요. 계약할 트림의 무게를 확인하세요.`,
    };
    const r = j.tight[0], z = r.over === 0;
    return {
      big: z ? `${r.ko}가 딱 맞아요` : r.k === 'weight' ? `${c(r)} 남기고 들어가요` : `${r.spot} ${c(r)} 남기고 들어가요`,
      call: `${r.spot} 여유 ${c(r)} · ${fmt(r.val)} ${z ? '=' : '<'} ${fmt(r.lim)}${r.u}`,
      sub: r.k === 'height' ? '루프랙을 달면 걸릴 수 있어요. 안내판을 꼭 확인하세요.' : '여유가 거의 없어요. 안내판을 꼭 확인하세요.',
    };
  }
  const h = j.rows[0], w = j.rows[1];
  return { big: '들어가요', call: `천장 여유 ${c(h)} · 옆 여유 ${c(w)}`, sub: `높이 ${fmt(h.val)}mm, 너비 ${fmt(w.val)}mm로 제한 안쪽이에요.` };
}

/* 뒤에서 본 차. 단위는 mm, 원점은 바닥 가운데 */
function shape(m) {
  const t = m.type, W = m.width, H = m.height;
  const s = /옛 세단/.test(t) ? { sh: .66, roof: .68, lamp: 'side' }
    : /박스|경형 전기차/.test(t) && H > 1650 ? { sh: .55, roof: .88, lamp: 'tall' }
    : /RV/.test(t) ? { sh: .56, roof: .82, lamp: 'bar' }
    : /세단/.test(t) ? { sh: .67, roof: .63, lamp: 'bar' }
    : /경/.test(t) ? { sh: .59, roof: .77, lamp: 'round' }
    : /대형/.test(t) ? { sh: .6, roof: .77, lamp: 'tall' } : { sh: .61, roof: .74, lamp: 'side' };
  const x = W / 2, y = H * s.sh, r = W * s.roof / 2, cl = /세단/.test(t) ? 150 : 180;
  const half = d => `L${d * (x - 130)} ${-cl}Q${d * (x - 25)} ${-cl} ${d * (x - 12)} ${-cl - 130}L${d * x} ${-H * .42}`;
  const right = `M0 ${-cl}${half(1)}C${x} ${-y - 70} ${r + 55} ${-H + 260} ${r - 10} ${-H + 75}Q${r - 50} ${-H} ${r - 190} ${-H}L0 ${-H}Z`;
  const left = `M0 ${-cl}${half(-1)}C${-x} ${-y - 70} ${-r - 55} ${-H + 260} ${-r + 10} ${-H + 75}Q${-r + 50} ${-H} ${-r + 190} ${-H}L0 ${-H}Z`;
  const gT = -H + 120, gB = -y - 25, gt = r - 85, gb = (r + x) / 2 - 95;
  const glass = `M${-gt + 50} ${gT}L${gt - 50} ${gT}Q${gt} ${gT} ${gt + 12} ${gT + 50}L${gb} ${gB - 40}Q${gb + 8} ${gB} ${gb - 40} ${gB}L${-gb + 40} ${gB}Q${-gb - 8} ${gB} ${-gb} ${gB - 40}L${-gt - 12} ${gT + 50}Q${-gt} ${gT} ${-gt + 50} ${gT}Z`;
  const R = (a, b, w, h, q, c) => `<rect class="${c}" x="${a}" y="${b}" width="${w}" height="${h}" rx="${q}"/>`;
  const ly = -y + 55;
  const lamps = { tall: R(-x + 30, ly - 30, 85, 300, 34, 'lamp') + R(x - 115, ly - 30, 85, 300, 34, 'lamp'),
    bar: R(-x + 55, ly + 25, W - 110, 58, 29, 'lamp'),
    round: R(-x + 50, ly + 5, 150, 200, 70, 'lamp') + R(x - 200, ly + 5, 150, 200, 70, 'lamp'),
    side: R(-x + 40, ly + 15, 370, 92, 40, 'lamp') + R(x - 410, ly + 15, 370, 92, 40, 'lamp') }[s.lamp];
  const plateY = Math.max(-H * .4, -y + 210);
  return { body: right + left, line: (right + left).replaceAll('Z', ''), r, svg:
    `<ellipse cx="0" cy="0" rx="${x * 1.02}" ry="55" fill="#000" opacity=".22"/>` +
    [-1, 1].map(d => `<rect x="${d * (x - 150) - 105}" y="-330" width="210" height="330" rx="45" style="fill:var(--tire)"/>`).join('') +
    `<path d="${right}${left}" style="fill:var(--car)"/>` +
    `<path d="M${-x + 12} ${-cl - 130}L${x - 12} ${-cl - 130}Q${x - 25} ${-cl} ${x - 130} ${-cl}L${-x + 130} ${-cl}Q${-x + 25} ${-cl} ${-x + 12} ${-cl - 130}Z" style="fill:var(--car2)"/>` +
    `<path d="${glass}" style="fill:var(--glass)"/>` +
    `<path d="M${-x + 25} ${-cl - 190}H${x - 25}" style="stroke:var(--seam)" stroke-width="9" fill="none"/>` + lamps +
    `<rect x="-260" y="${plateY}" width="520" height="112" rx="16" style="fill:var(--plate)"/>` };
}

/* ───────── 받은 AI 답변 읽기 ─────────
   글에서 차 이름을 나온 순서대로 찾는다. cars 는 제원을 아는 차, others 는 제원을 확인하지 못해 판정하지 않는 차 */
const TAIL = [...'은는이가을를과와도의로나랑만에고며급', '으로', '이나', '이랑', '에서', '보다', '처럼', '까지', '부터', '이며', '이고', '인데', '입니다', '이에요', '예요', '이다', '라면', '이라면', '라는', '말고', '같은', '대비'].join('|');
const EVS = /^\s*(EVX?|일렉트릭|electric)(?![A-Za-z0-9])/i; // 같은 이름의 전기차는 크기가 달라서 따로 본다
const PLAIN = /^(\d|[A-Z]{1,2}|골프|씰|크라운|쿠퍼)$/; // 다른 뜻으로도 쓰는 이름은 브랜드와 함께 적었을 때만 찾는다
const sayKey = s => s.toLowerCase().replace(/[\s.-]/g, '');
let reader = null;
function carReader(B) {
  const to = new Map(), names = [];
  const add = (say, v) => { const k = sayKey(say); if (!PLAIN.test(say) && !to.has(k)) { to.set(k, v); names.push(say); } };
  for (const [n, m] of Object.entries(B.models)) for (const s of [n, shortName(n), ...(m.say || [])]) add(s, { car: n });
  for (const o of B.others || []) for (const s of [o, o.replace(/^\S+ /, '')]) add(s, { other: o });
  const pat = s => {
    const gap = /^X\d$/.test(s) ? '' : '[\\s-]?', body = s.split(/[\s.-]+/).map(w => w.replace(/([A-Za-z가-힣])(?=\d)|([A-Za-z\d])(?=[가-힣])/g, `$&${gap}`)).join('[\\s.-]*');
    return body + '(?![A-Za-z0-9])' + (/[가-힣]$/.test(s) ? `(?=$|[^가-힣]|(?:${TAIL})(?![가-힣]))` : /모델 \d$/.test(s) ? '(?!\\s*(?:개|종|가지|대))' : ''); // '모델 3개'는 차가 아니다
  };
  names.sort((a, b) => b.length - a.length);
  return { B, to, re: new RegExp(`(?<![A-Za-z0-9가-힣])(?:${names.map(pat).join('|')})`, 'gi') };
}
function readCars(B, text) {
  if (!reader || reader.B !== B) reader = carReader(B);
  const cars = new Set(), others = new Set(), s = text.normalize('NFC').replace(/https?:\/\/[^\s)]+/g, ' ');
  for (const m of s.matchAll(reader.re)) {
    const v = reader.to.get(sayKey(m[0])); if (!v) continue;
    const ev = v.car && !/전기/.test(B.models[v.car].type) && s.slice(m.index + m[0].length).match(EVS);
    if (ev) others.add(`${shortName(v.car).replace(/ 하이브리드$/, '')} ${ev[1]}`); else if (v.car) cars.add(v.car); else others.add(v.other);
  }
  return { cars: [...cars], others: [...others] };
}
/* 우리 건물의 제한을 함께 적은 질문 */
const askText = (q, L) => `${q}\n우리 건물 기계식 주차장에 들어가야 해. 높이 ${fmt(L.height)}mm, 너비 ${fmt(L.width)}mm, 길이 ${fmt(L.length)}mm, 무게 ${fmt(L.weight)}kg 가운데 하나라도 넘는 차는 빼 줘. 차마다 네 숫자를 제조사 제원으로 적어 줘.`;

globalThis.PARKING_CORE = { readCars, askText, fmt, josa, shortName, SIZE, SIDO, day, eraAt, rules, yearCar, passes, nationText, parsePlaces, placeAddr, placeName, findPlaces, weekName, genrank, genrankCar, genrankCats, said, changes, DIMS, judge, words, shape };
})();
