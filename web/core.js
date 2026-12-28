/* 판정, 문구, 차 모양. 앱과 정적 페이지, 공유 그림, 검사가 모두 이 파일을 함께 쓴다. */
(() => {
'use strict';
const fmt = n => Math.round(n).toLocaleString('ko-KR');
const shortName = n => /^BMW /.test(n) ? n : n.replace(/^\S+ /, '');

/* 규격 설명: 시행규칙 원문과 대조한 결과 (2026-12-24) */
const STD = {
  legacy_medium:        { name: '구축 중형', law: '2026년 3월 31일 전 시행규칙의 중형 기준이에요.' },
  legacy_medium_strict: { name: '구축 중형 협소', law: '너비 1,850mm는 더 오래된 시행규칙의 중형 기준이에요.' },
  legacy_large_sedan:   { name: '구축 대형 세단', law: '시행규칙에 따로 없는 현장 세단 전용 규격이에요. 시행규칙의 옛 대형 기준은 높이 1,850mm예요.' },
  legacy_large_rv:      { name: '구축 대형 RV', law: '2026년 3월 31일 전 시행규칙의 대형 기준이에요. 지금은 무게가 2,650kg까지 늘었어요.' },
  new_2025_medium:      { name: '2026 신축 중형', law: '2025년 9월 30일 공포, 2026년 3월 31일 시행된 현행 중형 기준이에요.' },
};
const weekName = w => { const [y, m, d] = w.split('-').map(Number); return `${y}년 ${m}월 ${d}일 주`; };
/* 표에서 옮긴 줄은 칸 구분을 쉼표로 읽기 좋게 */
const said = t => t.replace(/^\|\s*|\s*\|$/g, '').replace(/\s*\|\s*/g, ', ').replace(/\\~/g, '~').replace(/\$\\rightarrow\$/g, '→');
const genrankCar = m => m.entity ? `https://www.genrank.com/ko-kr/e/${m.entity}` : '';
const genrank = slug => `https://www.genrank.com/ko-kr/q/${slug}`;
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
  const s = /박스|경형 전기차/.test(t) && H > 1650 ? { sh: .55, roof: .88, lamp: 'tall' }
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
  return { body: right + left, r, svg:
    `<ellipse cx="0" cy="0" rx="${x * 1.02}" ry="55" fill="#000" opacity=".22"/>` +
    [-1, 1].map(d => `<rect x="${d * (x - 150) - 105}" y="-330" width="210" height="330" rx="45" style="fill:var(--tire)"/>`).join('') +
    `<path d="${right}${left}" style="fill:var(--car)"/>` +
    `<path d="M${-x + 12} ${-cl - 130}L${x - 12} ${-cl - 130}Q${x - 25} ${-cl} ${x - 130} ${-cl}L${-x + 130} ${-cl}Q${-x + 25} ${-cl} ${-x + 12} ${-cl - 130}Z" style="fill:var(--car2)"/>` +
    `<path d="${glass}" style="fill:var(--glass)"/>` +
    `<path d="M${-x + 25} ${-cl - 190}H${x - 25}" style="stroke:var(--seam)" stroke-width="9" fill="none"/>` + lamps +
    `<rect x="-260" y="${plateY}" width="520" height="112" rx="16" style="fill:var(--plate)"/>` };
}

globalThis.PARKING_CORE = { fmt, shortName, STD, weekName, genrank, genrankCar, said, changes, DIMS, judge, words, shape };
})();
