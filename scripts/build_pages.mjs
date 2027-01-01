// docs/ 에 GitHub Pages 용 정적 사이트를 만든다.
//   node scripts/build_pages.mjs              전부
//   node scripts/build_pages.mjs --no-images  글만 (공유 그림은 그대로 둔다)
// 배포 주소가 바뀌면 SITE_URL=https://... 을 앞에 붙인다.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath, pathToFileURL } from 'node:url';
import '../web/core.js'; import { openChrome, wait } from './chrome.mjs';
const { fmt, josa, shortName, SIZE, day, eraAt, rules, yearCar, passes, nationText, weekName, genrank, genrankCar, genrankCats, said, changes, DIMS, judge, words, shape } = globalThis.PARKING_CORE;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'docs'), WEB = path.join(ROOT, 'web');
const SITE = (process.env.SITE_URL || 'https://as-ra-i.github.io/ipchabulga/').replace(/\/?$/, '/');
const B = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/bundle.json'), 'utf8')), M = B.meta, N = B.nation, LAST = B.eras.length - 1;
/* 질문과 차 페이지의 기준: 새 규칙 전까지 가장 넉넉했던 2016~2026년 허가 중형. 여기에 못 들어가면 더 오래된 중형에도 못 들어간다 */
const BASE = { t: '2020', L: B.eras[LAST - 1].m, name: '2016~2026년 허가 중형', sign: '2016~2026년 허가' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LABEL = { no: '입차불가', ok: '입차가능', tight: '턱걸이' };
/* 파일이 하나라도 바뀌면 판 번호도 바뀌어, 브라우저가 새 화면과 예전 파일을 섞어 쓰지 않는다 */
const ASSETS = ['styles.css', 'core.js', 'app.js', 'data/bundle.js', 'data/buildings.js'];
const V = ASSETS.concat('sw.js', 'index.html').reduce((h, f) => h.update(fs.readFileSync(path.join(WEB, f))), crypto.createHash('sha256')).digest('hex').slice(0, 10);

/* 주소에 쓰는 차 이름 */
const ID = {
  '기아 EV3': 'kia-ev3', '테슬라 Model Y': 'tesla-model-y', '현대 캐스퍼 일렉트릭': 'hyundai-casper-electric', '기아 셀토스': 'kia-seltos', '기아 레이 EV': 'kia-ray-ev', '기아 니로 하이브리드': 'kia-niro-hybrid', '현대 아반떼': 'hyundai-avante', '제네시스 G80': 'genesis-g80', 'BYD 돌핀': 'byd-dolphin', '현대 팰리세이드': 'hyundai-palisade', '기아 쏘렌토': 'kia-sorento', '현대 싼타페': 'hyundai-santafe', '볼보 EX30': 'volvo-ex30', '기아 K8': 'kia-k8', '기아 EV9': 'kia-ev9', '현대 아이오닉 5': 'hyundai-ioniq-5', '현대 그랜저': 'hyundai-grandeur', '기아 스포티지': 'kia-sportage', '현대 캐스퍼': 'hyundai-casper', '기아 EV5': 'kia-ev5', '쉐보레 트랙스 크로스오버': 'chevrolet-trax-crossover', '기아 레이': 'kia-ray', '현대 코나': 'hyundai-kona', '현대 코나 일렉트릭': 'hyundai-kona-electric', '기아 모닝': 'kia-morning', '기아 K5': 'kia-k5', '현대 투싼': 'hyundai-tucson', '기아 EV6': 'kia-ev6', '현대 쏘나타': 'hyundai-sonata', '메르세데스-벤츠 E클래스': 'mercedes-benz-e-class', 'BMW 5시리즈': 'bmw-5-series', '현대 아이오닉 9': 'hyundai-ioniq-9', 'BMW iX3': 'bmw-ix3', 'BYD 씨라이언 7': 'byd-sealion-7', '현대 베뉴': 'hyundai-venue', '기아 카니발': 'kia-carnival', 'BMW X3': 'bmw-x3', '볼보 XC90': 'volvo-xc90', '기아 K3': 'kia-k3', '볼보 XC60': 'volvo-xc60', 'KG모빌리티 티볼리': 'kgm-tivoli', 'BMW X5': 'bmw-x5', '제네시스 G90': 'genesis-g90', '테슬라 Model 3': 'tesla-model-3', '현대 아이오닉 6': 'hyundai-ioniq-6', '제네시스 GV80': 'genesis-gv80', '메르세데스-벤츠 GLE': 'mercedes-benz-gle', '메르세데스-벤츠 S-클래스': 'mercedes-benz-s-class', '토요타 RAV4 하이브리드': 'toyota-rav4-hybrid', '르노 그랑 콜레오스': 'renault-grand-koleos', 'KGM 토레스': 'kgm-torres', '쉐보레 스파크': 'chevrolet-spark', '토요타 프리우스': 'toyota-prius', 'BMW 3시리즈': 'bmw-3-series', '렉서스 ES': 'lexus-es', '메르세데스-벤츠 GLC': 'mercedes-benz-glc',
};
const cars = Object.keys(B.models);
for (const n of cars) if (!ID[n]) throw Error('주소 이름이 없는 차: ' + n);
if (new Set(cars.map(n => ID[n])).size !== cars.length) throw Error('주소 이름이 겹친다');
const J = (n, L = BASE.L) => judge(B.models[n], L), nation = (n, z = 'm') => passes(B, B.models[n], z);
const appHash = (q, car, t = BASE.t) => '#' + new URLSearchParams({ q, car, t });
const askedIn = n => B.questions.map(q => ({ q, votes: q.cars_latest.find(c => c.name === n)?.votes || 0 })).filter(x => x.votes).sort((a, b) => b.votes - a.votes);

/* 입구 정면도. 틀과 차는 같은 비례. sign 은 입구 위 표지, ghost 는 점선으로 겹칠 그해 1위 차 */
function drawing(name, w, h, { L = BASE.L, sign = BASE.sign, ghost = null } = {}) {
  const m = B.models[name], j = judge(m, L), C = shape(m), t = 28, k = Math.min((w - 100) / Math.max(L.width, m.width), (h - 80) / Math.max(L.height + 150, m.height));
  const cx = w / 2 + 12, fy = h - 38, W = L.width * k, H = L.height * k, x0 = cx - W / 2, x1 = cx + W / 2, y0 = fy - H, sw = sign.length * 11.4 + 16;
  const tick = (x, y) => `<path d="M${x - 4} ${y + 4}l8 -8" stroke-width="1.2" style="stroke:var(--ink2)"/>`, n = v => +v.toFixed(2);
  return `<svg class="draw${j.v === 'no' ? ' hit' : ''}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(`${name}, ${sign} 주차타워 입구 비교. ${words(j).call}`)}">
<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" style="fill:var(--frame)"/><path d="M0 0V6" stroke-width="1.6" style="stroke:var(--hatch)"/></pattern><clipPath id="body"><path d="${C.body}"/></clipPath></defs>
<rect x="${n(x0)}" y="${n(y0)}" width="${n(W)}" height="${n(H)}" style="fill:var(--back)"/><path d="M${n(x0 - t)} ${fy + 6}V${n(y0 - t)}H${n(x1 + t)}V${fy + 6}H${n(x1)}V${n(y0)}H${n(x0)}V${fy + 6}Z" fill="url(#hatch)" stroke-width="1.5" style="stroke:var(--ink)"/>
<path d="M${n(x0)} ${fy}H${n(x1)}" stroke-width="1.5" style="stroke:var(--ink)"/>
<g class="board"><rect x="${n(cx - sw / 2)}" y="${n(y0 - 25)}" width="${n(sw)}" height="22" rx="4"/><text x="${n(cx)}" y="${n(y0 - 9)}" text-anchor="middle">${esc(sign)}</text></g>
<g transform="translate(${n(cx)} ${fy}) scale(${k.toFixed(5)})">${C.svg}${j.v === 'no' ? `<g clip-path="url(#body)" style="fill:var(--redF)"><rect x="-3000" y="-5000" width="6000" height="${5000 - L.height}"/><rect x="${L.width / 2}" y="-5000" width="3000" height="5000"/><rect x="${-L.width / 2 - 3000}" y="-5000" width="3000" height="5000"/></g>` : ''}</g>
${ghost ? `<g class="ghost"><path d="${shape(ghost).line}" transform="translate(${n(cx)} ${fy}) scale(${k.toFixed(5)})" vector-effect="non-scaling-stroke"/><text x="${n(cx)}" y="${n(fy - ghost.height * k + 17)}" text-anchor="middle">${ghost.y}년 1위 ${ghost.name}</text></g>` : ''}
<path d="M${n(x0 - 40)} ${n(y0)}V${fy}M${n(x0)} ${fy + 16}H${n(x1)}" style="stroke:var(--ink2)"/>${tick(x0 - 40, y0)}${tick(x0 - 40, fy)}${tick(x0, fy + 16)}${tick(x1, fy + 16)}
<text transform="translate(${n(x0 - 45)} ${n((y0 + fy) / 2)}) rotate(-90)" text-anchor="middle">${fmt(L.height)}</text><text x="${n(cx)}" y="${fy + 31}" text-anchor="middle">${fmt(L.width)}</text></svg>`;
}

/* ───────── 틀 ───────── */
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const crumbs = (...l) => ({ '@type': 'BreadcrumbList', itemListElement: l.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p })) });
const metaTags = (p, title, desc, og) => `<link rel="canonical" href="${SITE}${p}">
<meta property="og:type" content="website"><meta property="og:site_name" content="입차불가"><meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${p}">
<meta property="og:image" content="${SITE}og/${og}.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${SITE}og/${og}.png">`;
const icon = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8').match(/<link rel="icon"[^\n]+/)[0];
const pages = [], ogs = [];
function put(p, html) { const f = path.join(OUT, p, p.endsWith('.html') ? '' : 'index.html'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, html); }
function page({ p, title, desc, og, graph, body, head = '', foot }) {
  pages.push(p);
  put(p, `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">${head}<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="color-scheme" content="light dark">
${metaTags(p, title, desc, og)}
${icon}<link rel="apple-touch-icon" href="../../icon-180.png">
<link rel="stylesheet" href="../../styles.css?v=${V}">
${ld({ '@context': 'https://schema.org', '@graph': graph })}
</head><body><main class="page">
<nav class="home"><a href="../../">입차불가</a><span>AI가 추천한 차, 우리 건물 주차타워에 들어갈까요?</span></nav>
${body}
<p class="note">AI 추천 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>, ${weekName(M.latest_week)} 측정이에요. ${foot || `판정은 ${BASE.name} 규칙 기준이에요.`} 건물마다 장치가 다를 수 있으니 계약 전에 입구 안내판을 확인하세요.</p>
</main></body></html>
`);
}
const srcLine = q => { const [id, name] = B.cats.find(c => c[0] === q.cat); return `<p class="src">출처: <a href="${genrank(q.slug)}" target="_blank" rel="noopener">GenRank.com ‘${esc(q.text)}’</a> · <a href="https://www.genrank.com/ko-kr/c/${id}" target="_blank" rel="noopener">${name}</a>, ${weekName(M.latest_week)} 측정</p>`; };
const quotes = l => `<ul class="quotes">${l.map(x => `<li><b>${x.ai}, ${shortName(x.car)}</b> <b class="v-${x.v}">${LABEL[x.v]}</b><p>“${esc(said(x.text))}”</p></li>`).join('')}</ul>`;
const dot = v => `<span class="dot ${v}"></span>`, size = L => `높이 ${fmt(L.height)} 너비 ${fmt(L.width)} 길이 ${fmt(L.length)}mm, ${fmt(L.weight)}kg`;
const CAT = q => { const [id, name] = B.cats.find(c => c[0] === q.cat); return `<li><a href="https://www.genrank.com/ko-kr/c/${id}">GenRank.com ‘${name}’ 카테고리</a><span>이 질문이 속한 곳이에요. 다른 질문과 순위를 볼 수 있어요.</span></li>`; };
const LAND = `<li><a href="https://www.data.go.kr/data/15044720/fileData.do">국토교통부 건축물대장 표제부</a><span>${N.asof.replace('-', '년 ')}월 전국 자료 ${fmt(N.registered)}동에서 기계식 주차가 적힌 번지 ${fmt(N.places)}곳을 골랐어요.</span></li>`;
const LAW = e => `<li><a href="${e.law}">국토교통부 주차장법 시행규칙 제16조의2</a><span>${e.act}, ${day(e.from)} 시행. 중형은 ${size(e.m)}까지, 대형은 ${size(e.l)}까지예요.</span></li>`;
const src = (q, extra = '', law = LAW(B.eras[LAST - 1])) => `<h2>근거</h2><ul class="sources">${q ? `<li><a href="${genrank(q.slug)}">GenRank.com ‘${esc(q.text)}’ 원문</a><span>4주 답변 ${q.ok_4w}편 중 ‘기계식’을 언급한 답변은 ${q.mech_4w}편이에요.</span></li>${CAT(q)}` : ''}${extra}
<li><a href="https://www.genrank.com/ko-kr/methodology">GenRank.com 측정 방법</a><span>질문을 고르고 AI 답변을 모으는 방법이에요.</span></li>${LAND}${law}</ul>`;
/* 규칙이 같은 시기마다 한 줄. each 는 규칙과 크기를 받아 [표시, 작은 글, 오른쪽 글]을 돌려준다 */
const byRule = (z, each) => `<ul class="lines">${rules(B, z).map(r => { const [v, small, right] = each(r); return `<li><span>${v ? dot(v) : ''}${r.name} ${SIZE[z]}<small>전국 ${fmt(r.n)}곳, ${small}</small></span><b${v ? ` class="v-${v}"` : ''}>${right}</b></li>`; }).join('')}</ul>`;

/* ───────── 카테고리 3개 ───────── */
for (const [cid, cname] of B.cats) {
  const qs = B.questions.filter(q => q.cat === cid), votes = new Map();
  for (const q of qs) for (const c of q.cars_latest) votes.set(c.name, (votes.get(c.name) || 0) + c.votes);
  const list = [...votes.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko')).map(([name, v]) => ({ name, votes: v, j: J(name) }));
  const n = list.length, pass = list.filter(c => c.j.v !== 'no'), tight = pass.filter(c => c.j.v === 'tight').length, top = list[0], topQ = qs.find(q => q.cars_latest.some(c => c.name === top.name)) || qs[0], w = words(top.j);
  const count = !pass.length ? `${n}종 모두 못 들어가요` : pass.length === n ? `${n}종 모두 들어가요` : `${n}종 중 ${pass.length}종만 들어가요`;
  const p = `c/${cid}/`, og = `c-${cid}`, title = `${cname} 기계식주차장 입차 확인: AI 추천 ${count} | 입차불가`;
  const desc = `GenRank.com ‘${cname}’ 카테고리 질문 ${qs.length}개에서 AI가 추천한 차 ${n}종을 전국 기계식 주차 건물 ${fmt(N.places)}곳과 대조했어요. 2016~2026년 중형 기준 ${count}.`;
  ogs.push({ og, v: top.j.v, small: `‘${cname}’ 카테고리`, big: `AI 추천 ${count}`, sub: `최다 추천 ${josa(shortName(top.name), '은', '는')} ${nationText(B, nation(top.name), 'm')}`, car: top.name });
  page({ p, title, desc, og,
    graph: [{ '@type': 'WebPage', name: title, description: desc, url: SITE + p, inLanguage: 'ko', dateModified: M.collected_at, isBasedOn: `https://www.genrank.com/ko-kr/c/${cid}` },
      { '@type': 'ItemList', name: `${cname} AI 추천 차`, numberOfItems: n, itemListElement: list.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, url: `${SITE}car/${ID[c.name]}/` })) }, crumbs(['입차불가', ''], [cname, p])],
    body: `<h1>‘${esc(cname)}’ 카테고리,<br>AI가 추천한 차 주차타워에 들어갈까요?</h1>
<p class="lead">질문 ${qs.length}개에서 AI가 추천한 ${n}종 가운데, 2016년부터 2026년 3월까지 허가받은 중형 주차타워에는 <b class="${pass.length ? '' : 'red'}">${count}.</b>${tight ? ` 그중 ${tight}종은 턱걸이예요.` : ''} 가장 많이 추천된 ${josa(shortName(top.name), '은', '는')} ${nationText(B, nation(top.name), 'm')}.</p>
<figure>${drawing(top.name, 420, 336)}<figcaption class="v-${top.j.v}">${shortName(top.name)}, ${w.call}</figcaption></figure>
<a class="cta" href="../../${esc(appHash(topQ.slug, top.name))}">${shortName(top.name)} 직접 밀어 넣어 보기</a>
<h2>이 카테고리의 AI 추천 ${n}종</h2><p class="src">출처: <a href="https://www.genrank.com/ko-kr/c/${cid}" target="_blank" rel="noopener">GenRank.com ‘${esc(cname)}’ 카테고리</a>, ${weekName(M.latest_week)} 측정</p>
<table><thead><tr><th scope="col">차</th>${DIMS.map(d => `<th scope="col">${d.ko}</th>`).join('')}</tr></thead><tbody><tr><th scope="row"><b>제한</b></th>${DIMS.map(d => `<td><b>${fmt(BASE.L[d.k])}</b></td>`).join('')}</tr>
${list.map(c => `<tr><th scope="row">${dot(c.j.v)}<a href="../../car/${ID[c.name]}/">${shortName(c.name)}</a><small>합계 ${c.votes}회, ${LABEL[c.j.v]}${genrankCar(c.j.m) ? `, <a href="${genrankCar(c.j.m)}" target="_blank" rel="noopener">원문</a>` : ''}</small></th>${c.j.rows.map(r => `<td class="${r.v}">${fmt(r.val)}${r.v === 'no' ? `<small>+${fmt(r.over)}</small>` : r.heavy ? `<small>최대 ${fmt(c.j.m.weight_max)}</small>` : ''}</td>`).join('')}</tr>`).join('\n')}</tbody></table>
<h2>‘${esc(cname)}’ 질문 ${qs.length}개</h2><ul class="lines">${qs.map(q => { const first = q.cars_latest[0], fj = J(first.name); return `<li><span>${dot(fj.v)}<a href="../../q/${q.slug}/">${esc(q.text)}</a><small>1위 ${shortName(first.name)}, ${words(fj).big} · <a href="${genrank(q.slug)}" target="_blank" rel="noopener">GenRank.com 원문</a></small></span><b>${q.cars_latest.filter(c => J(c.name).v !== 'no').length}/${q.cars_latest.length}대</b></li>`; }).join('')}</ul>
${src(null, `<li><a href="https://www.genrank.com/ko-kr/c/${cid}" target="_blank" rel="noopener">GenRank.com ‘${esc(cname)}’ 카테고리 원문</a><span>이 카테고리의 질문과 브랜드 순위를 볼 수 있어요.</span></li>`)}
<h2>다른 카테고리</h2><ul class="tags">${B.cats.filter(x => x[0] !== cid).map(([id, name]) => `<li><a href="../${id}/">${esc(name)}</a></li>`).join('')}</ul>` });
}

/* ───────── 질문 20개 ───────── */
for (const q of B.questions) {
  const list = q.cars_latest.map(c => ({ ...c, j: J(c.name) })), n = list.length, pass = list.filter(c => c.j.v !== 'no'), tight = pass.filter(c => c.j.v === 'tight').length, top = list[0], w = words(top.j);
  const count = !pass.length ? `${n}대 모두 못 들어가요` : pass.length === n ? `${n}대 모두 들어가요` : `${n}대 중 ${pass.length}대만 들어가요`;
  const p = `q/${q.slug}/`, og = `q-${q.slug}`, title = `${q.text}: AI 추천 ${count} | 입차불가`;
  const desc = `‘${q.text}’에 AI ${q.ok_latest}곳이 추천한 차를 전국 기계식 주차 건물 ${fmt(N.places)}곳의 규칙과 대조했어요. 1위 ${shortName(top.name)}: ${nationText(B, nation(top.name), 'm')}.`;
  const kind = list.filter(c => c.easy), nope = kind.filter(c => c.j.v === 'no');
  ogs.push({ og, v: top.j.v, small: `‘${q.text}’`, big: `AI 추천 ${count}`, sub: `1위 ${josa(shortName(top.name), '은', '는')} ${nationText(B, nation(top.name), 'm')}`, car: top.name });
  page({ p, title, desc, og,
    graph: [{ '@type': 'WebPage', name: title, description: desc, url: SITE + p, inLanguage: 'ko', dateModified: M.collected_at, isBasedOn: genrank(q.slug) },
      { '@type': 'ItemList', name: `${q.text} AI 추천 차`, numberOfItems: n, itemListElement: list.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, url: `${SITE}car/${ID[c.name]}/` })) }, crumbs(['입차불가', ''], [B.cats.find(c => c[0] === q.cat)[1], `c/${q.cat}/`], [q.text, p])],
    body: `<h1>‘${esc(q.text)}’<br>AI가 추천한 차, 주차타워에 들어갈까요?</h1>
<p class="lead">2016년부터 2026년 3월까지 허가받은 중형 주차타워에는 <b class="${pass.length ? '' : 'red'}">${count}.</b>${tight ? ` 그중 ${tight}대는 턱걸이예요.` : ''} 가장 많이 추천된 ${josa(shortName(top.name), '은', '는')} ${nationText(B, nation(top.name), 'm')}.${top.easy ? ` 그런데 AI ${top.easy.length}곳은 이 차가 주차하기 편하다고 했어요.` : ''}</p>
<figure>${drawing(top.name, 420, 336)}<figcaption class="v-${top.j.v}">${shortName(top.name)}, ${w.call}</figcaption></figure>
<a class="cta" href="../../${esc(appHash(q.slug, top.name))}">${shortName(top.name)} 직접 밀어 넣어 보기</a>
<h2>AI ${q.ok_latest}곳이 추천한 ${n}대</h2>${srcLine(q)}
<table><thead><tr><th scope="col">차</th>${DIMS.map(d => `<th scope="col">${d.ko}</th>`).join('')}</tr></thead><tbody><tr><th scope="row"><b>제한</b></th>${DIMS.map(d => `<td><b>${fmt(BASE.L[d.k])}</b></td>`).join('')}</tr>
${list.map(c => `<tr><th scope="row">${dot(c.j.v)}<a href="../../car/${ID[c.name]}/">${shortName(c.name)}</a><small>${c.votes}곳, ${LABEL[c.j.v]}${genrankCar(c.j.m) ? `, <a href="${genrankCar(c.j.m)}" target="_blank" rel="noopener">원문</a>` : ''}</small></th>${c.j.rows.map(r => `<td class="${r.v}">${fmt(r.val)}${r.v === 'no' ? `<small>+${fmt(r.over)}</small>` : r.heavy ? `<small>최대 ${fmt(c.j.m.weight_max)}</small>` : ''}</td>`).join('')}</tr>`).join('\n')}</tbody></table>
<h2>전국 기계식 주차 건물 ${fmt(N.places)}곳에 넣어 보면</h2><p class="note">건물마다 허가받은 해의 중형 규칙으로 셌어요. 대형으로 보면 작은 글씨만큼 들어가요.</p><ul class="lines nat">${list.map(c => `<li><span><a href="../../car/${ID[c.name]}/">${shortName(c.name)}</a><small>대형으로 보면 ${fmt(nation(c.name, 'l'))}곳</small></span><b>${fmt(nation(c.name))}곳</b></li>`).join('')}</ul>
${kind.length ? `<h2>주차하기 편하다고 한 답변</h2><p class="note">${kind.length}대가 이런 말을 들었고, 그중 ${nope.length}대는 ${BASE.name}에 못 들어가요.</p>${quotes(kind.flatMap(c => c.easy.map(x => ({ ...x, car: c.name, v: c.j.v }))))}${srcLine(q)}` : ''}
<h2>지난주와 달라진 추천</h2>${(() => { const ch = changes(q), row = (c, t) => { const x = J(c.name), u = genrankCar(x.m); return `<li><span>${dot(x.v)}<a href="../../car/${ID[c.name]}/">${shortName(c.name)}</a><small>${words(x).big}${u ? `, <a href="${u}" target="_blank" rel="noopener">원문</a>` : ''}</small></span><b>${t}</b></li>`; };
      return `<p class="note">${weekName(M.prev_week)}와 ${weekName(M.latest_week)}의 답변을 견줬어요.${ch.added.length + ch.gone.length ? '' : ' 추천된 차가 같아요.'}</p><ul class="lines">${ch.added.map(c => row(c, '새로 추천')).join('')}${ch.gone.map(c => row(c, '빠짐')).join('')}</ul>`; })()}
<h2>허가받은 때마다 들어가는 차</h2>${['m', 'l'].map(z => byRule(z, r => [null, `높이 ${fmt(r.L.height)} 너비 ${fmt(r.L.width)}mm, ${fmt(r.L.weight)}kg`, `${n}대 중 ${list.filter(x => J(x.name, r.L).v !== 'no').length}대`])).join('')}
${src(q)}
<h2>다른 질문</h2><ul class="tags">${B.questions.filter(x => x !== q).map(x => `<li><a href="../${x.slug}/">${esc(x.text)}</a></li>`).join('')}</ul>` });
}

/* ───────── 차 56종 ───────── */
for (const n of cars) {
  const m = B.models[n], j = J(n), w = words(j), s = shortName(n), p = `car/${ID[n]}/`, og = `car-${ID[n]}`, asked = askedIn(n), all = nation(n), big = nation(n, 'l');
  const title = `${n} 기계식주차장 입차 확인: ${nationText(B, all, 'm')} | 입차불가`;
  const desc = `${n}(높이 ${fmt(m.height)}, 너비 ${fmt(m.width)}, 길이 ${fmt(m.length)}mm, ${fmt(m.weight)}kg)${josa(n, '을', '를').slice(n.length)} 전국 기계식 주차 건물 ${fmt(N.places)}곳의 허가받은 해 규칙과 대조했어요. 2016~2026년 중형: ${w.call}.`;
  const near = cars.filter(x => x !== n && nation(x) === N.places).sort((a, b) => Math.abs(B.models[a].length - m.length) - Math.abs(B.models[b].length - m.length)).slice(0, 3);
  ogs.push({ og, v: j.v, small: `${n}, 기계식 주차타워에`, big: w.big, sub: nationText(B, all, 'm'), car: n });
  const mm = (v, u) => ({ '@type': 'QuantitativeValue', value: v, unitCode: u });
  page({ p, title, desc, og,
    graph: [{ '@type': 'WebPage', name: title, description: desc, url: SITE + p, inLanguage: 'ko', dateModified: M.collected_at, about: { '@type': 'Car', name: n, brand: { '@type': 'Brand', name: m.brand }, bodyType: m.type, height: mm(m.height, 'MMT'), width: mm(m.width, 'MMT'), depth: mm(m.length, 'MMT'), weight: mm(m.weight, 'KGM') } }, crumbs(['입차불가', ''], [n, p])],
    body: `<h1>${esc(n)},<br>기계식 주차타워에 들어갈까요?</h1>
<p class="lead"><b>${nationText(B, all, 'm')}.</b> 대형으로 보면 ${fmt(big)}곳이에요. 2016년부터 2026년 3월까지 허가받은 중형 주차타워에서는 <b class="v-${j.v}">${w.big}.</b>${j.v === 'tight' || (j.v === 'no' && j.bad.length > 1) ? ' ' + w.sub : ''}</p>
<figure>${drawing(n, 420, 336)}<figcaption class="v-${j.v}">${w.call}</figcaption></figure>
<a class="cta" href="../../${esc(asked.length ? appHash(asked[0].q.slug, n) : '#' + new URLSearchParams({ car: n, t: BASE.t }))}">${s} 직접 밀어 넣어 보기</a>
<h2>허가받은 때마다 판정</h2><p class="note">기계식 주차의 크기는 건물이 허가받은 날의 규칙이 정해요. 건축물대장에는 중형과 대형 구분이 없어서 둘 다 적었어요.</p>${['m', 'l'].map(z => byRule(z, r => { const x = J(n, r.L); return [x.v, `높이 ${fmt(r.L.height)} 너비 ${fmt(r.L.width)}mm, ${fmt(r.L.weight)}kg`, x.v === 'ok' ? '들어가요' : words(x).big]; })).join('')}
<h2>${s}의 크기와 무게</h2><ul class="lines">${DIMS.map(d => `<li><span>${d.ko}</span><b>${fmt(m[d.k])}${d.k === 'weight' && m.weight_max > m.weight ? `~${fmt(m.weight_max)}` : ''}${d.u}</b></li>`).join('')}</ul>
<h2>이 차를 추천한 질문</h2><p class="src">출처: ${m.entity ? `<a href="${genrankCar(m)}">GenRank.com의 ${s} 자료</a>` : '<a href="https://www.genrank.com/ko-kr">GenRank.com</a>'}, ${weekName(M.latest_week)} 측정</p><ul class="lines">${asked.map(x => `<li><span><a href="../../q/${x.q.slug}/">${esc(x.q.text)}</a><small><a href="${genrank(x.q.slug)}">GenRank.com 원문</a></small></span><b>AI ${x.q.ok_latest}곳 중 ${x.votes}곳</b></li>`).join('')}</ul>
${(() => { const from = asked.filter(x => (x.q.cars_latest.find(c => c.name === n).easy || []).length), l = from.flatMap(x => (x.q.cars_latest.find(c => c.name === n).easy || []).map(e => ({ ...e, car: n, v: j.v }))); return l.length ? `<h2>AI는 이 차의 주차를 이렇게 말했어요</h2>${quotes(l)}<p class="src">출처: GenRank.com ${from.map(x => `<a href="${genrank(x.q.slug)}" target="_blank" rel="noopener">‘${esc(x.q.text)}’</a>`).join(', ')}, ${weekName(M.latest_week)} 측정</p>` : ''; })()}
<h2>길이가 비슷하고 전국 모든 곳에 들어가는 차</h2><ul class="tags">${near.map(x => `<li><a href="../${ID[x]}/">${esc(x)}</a></li>`).join('')}</ul>
${src(asked[0]?.q, m.entity ? `<li><a href="${genrankCar(m)}">GenRank.com의 ${esc(n)} 자료</a><span>이 차가 AI 답변에 얼마나 나오는지 볼 수 있어요.</span></li>` : '')}` });
}

/* ───────── 허가받은 해 ─────────
   앱에서 보낸 결과의 주소이기도 하다. # 뒤에 상태가 있으면 바로 앱으로 넘어가고, 메신저 미리보기에는 그해 그림이 뜬다 */
const Y0 = 1983, Y1 = +N.asof.slice(0, 4), star = B.questions.find(q => q.slug === 'vehicles-ev-best-general-4')?.cars_latest[0].name || B.questions[0].cars_latest[0].name;
const yearList = [...Array(Y1 - Y0 + 1).keys()].map(i => Y0 + i), yearName = y => y === Y0 ? `${y}년까지` : `${y}년에`;
for (const y of yearList) {
  const parts = N.years.filter(([a]) => y === Y0 ? a <= y : a === y).reduce((o, [, e, n]) => (o[e] = (o[e] || 0) + n, o), {}), count = Object.values(parts).reduce((a, b) => a + b, 0);
  const e = eraAt(B, String(y)), L = B.eras[e].m, own = yearCar(B, String(y)), ownIn = judge(own, L).v !== 'no', fit = cars.filter(n => J(n, L).v !== 'no'), j = J(star, L), p = `y/${y}/`, og = `y-${y}`, s = shortName(star);
  const verdict = fit.length === cars.length ? `${cars.length}종이 모두 들어가요` : `${cars.length}종 중 ${fit.length}종${fit.length * 2 < cars.length ? '만' : '이'} 들어가요`, spans = B.eras.map((x, i) => i).filter(i => parts[i]);
  const title = `${yearName(y)} 허가받은 건물의 기계식 주차: AI 추천 차 ${verdict} | 입차불가`;
  const desc = `${yearName(y)} 허가받은 기계식 주차 건물은 전국 ${fmt(count)}곳이에요. 그때 중형 규칙은 ${size(L)}까지예요. ${own.y === y ? '그해' : `${own.y}년`} 1위 ${josa(own.name, '은', '는')} ${ownIn ? '들어가요' : '못 들어가요'}.`;
  ogs.push({ og, v: j.v, sign: `${y === Y0 ? `${y}년까지` : `${y}년`} 허가`, small: `${y === Y0 ? `${y}년까지` : `${y}년`} 허가받은 건물에 AI 추천 차`, big: verdict.replace('중 ', '중\u00a0').replace('종 중', '종\u00a0중'), sub: `${own.y === y ? '그해' : `${own.y}년`} 1위 ${josa(own.name, '은', '는')} ${ownIn ? '들어가요' : '못 들어가요'}. 높이 제한 ${fmt(L.height)}mm`, car: star, plain: true, draw: { L, sign: `${y}년 허가`, ghost: own } });
  page({ p, title, desc, og, foot: `판정은 ${yearName(y)} 허가받은 중형 규칙 기준이에요.`, head: `<script>if(location.hash.length>1)location.replace('../../'+location.hash)</script>`,
    graph: [{ '@type': 'WebPage', name: title, description: desc, url: SITE + p, inLanguage: 'ko', dateModified: M.collected_at, isBasedOn: 'https://www.data.go.kr/data/15044720/fileData.do' }, crumbs(['입차불가', ''], [`${y}년 허가 건물`, p])],
    body: `<h1>${yearName(y)} 허가받은 건물,<br>요즘 차가 주차타워에 들어갈까요?</h1>
<p class="lead">AI가 추천한 차 <b class="${fit.length * 2 < cars.length ? 'red' : ''}">${verdict}.</b> ${yearName(y)} 허가받은 기계식 주차 건물은 전국 ${fmt(count)}곳이고, ${own.y === y ? '그해' : `${own.y}년에`} 가장 많이 팔린 ${josa(own.name, '은', '는')} ${ownIn ? '들어가요' : '못 들어가요'}.</p>
<figure>${drawing(star, 420, 336, { L, sign: `${y}년 허가`, ghost: own })}<figcaption class="v-${j.v}">${s}, ${words(j).call}</figcaption></figure>
<a class="cta" href="../../#t=${y}">${y}년 건물에 직접 밀어 넣어 보기</a>
<h2>${y === Y0 ? `${y}년까지의` : `${y}년`} 주차장 규칙</h2><ul class="lines">${spans.map(i => ['m', 'l'].map(z => `<li><span>${spans.length > 1 ? `${i === spans[0] ? `${day(B.eras[spans[1]].from)} 전` : `${day(B.eras[i].from)}부터`} ` : ''}${SIZE[z]}<small>길이 ${fmt(B.eras[i][z].length)}mm, 무게 ${fmt(B.eras[i][z].weight)}kg${spans.length > 1 && z === 'm' ? `. 허가 ${fmt(parts[i])}곳` : ''}</small></span><b>높이 ${fmt(B.eras[i][z].height)} 너비 ${fmt(B.eras[i][z].width)}mm</b></li>`).join('')).join('')}</ul>${y <= 1996 ? '<p class="note">크기 숫자는 1996년 6월에 처음 생겨서, 그 전에 허가받은 건물은 첫 숫자로 봐요.</p>' : ''}
<h2>질문마다 가장 많이 추천된 차</h2><p class="src">출처: GenRank.com ${genrankCats(B, (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`)}, ${weekName(M.latest_week)} 측정</p><ul class="lines">${B.questions.map(q => { const n = q.cars_latest[0].name, x = J(n, L), u = genrankCar(x.m); return `<li><span>${dot(x.v)}<a href="../../car/${ID[n]}/">${shortName(n)}</a><small><a href="${genrank(q.slug)}" target="_blank" rel="noopener">${esc(q.text)}</a>${u ? ` · <a href="${u}" target="_blank" rel="noopener">차 원문</a>` : ''}</small></span><b class="v-${x.v}">${words(x).big}</b></li>`; }).join('')}</ul>
<h2>들어가는 AI 추천 차 ${fit.length}종</h2><ul class="tags">${fit.map(n => `<li><a href="../../car/${ID[n]}/">${esc(n)}</a></li>`).join('')}</ul>
${src(null, '', spans.map(i => LAW(B.eras[i])).join(''))}
<h2>다른 해</h2><ul class="tags">${yearList.filter(x => x !== y && (Math.abs(x - y) <= 3 || x % 5 === 0)).map(x => `<li><a href="../${x}/">${x}년</a></li>`).join('')}</ul>` });
}

/* ───────── 메인 ───────── */
{
  let h = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
  const title = h.match(/<title>(.*?)<\/title>/)[1], desc = h.match(/name="description" content="(.*?)"/)[1];
  ogs.push({ og: 'index', v: 'no', small: 'AI가 추천한 차,', big: '우리 건물 주차타워에 들어갈까요?', sub: `전국 ${fmt(N.places)}곳에서 우리 건물을 찾아, 허가받은 해의 규칙으로 넣어 봐요`, car: star, plain: true, draw: { L: B.eras[0].m, sign: '2002년 허가', ghost: yearCar(B, '2002') } });
  const graph = [{ '@type': 'WebApplication', name: '입차불가', url: SITE, description: desc, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', inLanguage: 'ko', offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' } },
    { '@type': 'Dataset', name: 'AI 추천 차의 전국 기계식 주차 입차 판정', description: `자동차 추천 질문 ${M.total_questions}개의 AI 답변 ${M.total_ok_responses}편에 나온 ${M.total_models}개 차종을, 건축물대장에서 찾은 전국 기계식 주차 건물 ${fmt(N.places)}곳의 허가받은 해 규칙과 대조한 자료`, url: SITE, dateModified: M.collected_at, temporalCoverage: `${M.weeks[0]}/${M.latest_week}`, isBasedOn: ['https://www.genrank.com/ko-kr/methodology', 'https://www.data.go.kr/data/15044720/fileData.do'], distribution: { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE + 'data/bundle.json' } }];
  const nav = `<nav class="links" aria-label="모든 판정"><h2>카테고리·질문별 판정</h2><p class="note">AI 답변 출처: GenRank.com, ${weekName(M.latest_week)} 측정</p>${B.cats.map(([id, name]) => `<h3><a href="c/${id}/">${name}</a><a class="orig" href="https://www.genrank.com/ko-kr/c/${id}" target="_blank" rel="noopener">GenRank.com 카테고리</a></h3><ul class="lines">${B.questions.filter(q => q.cat === id).map(q => `<li><a href="q/${q.slug}/">${esc(q.text)}</a><a class="orig" href="${genrank(q.slug)}" target="_blank" rel="noopener">GenRank.com 원문</a></li>`).join('')}</ul>`).join('')}<h2>차종별 판정</h2><ul class="tags">${cars.map(n => `<li><a href="car/${ID[n]}/">${esc(n)}</a></li>`).join('')}</ul><h2>허가받은 해별 판정</h2><ul class="tags">${yearList.map(y => `<li><a href="y/${y}/">${y}년</a></li>`).join('')}</ul></nav>`;
  /* 자바스크립트 없이도 첫 HTML 에서 같은 판정과 출처를 읽을 수 있게, 앱이 그린 내용을 그대로 옮겨 적는다 */
  const c = await openChrome(9389);
  try {
    await c.size(390, 844); await c.media(['prefers-reduced-motion', 'reduce']); await c.goto(pathToFileURL(path.join(WEB, 'index.html')).href);
    for (let i = 0; i < 80 && !await c.ev(`app.dataset.load==='ready'&&!app.dataset.cast&&app.dataset.v!=='wait'`); i++) await wait(50);
    const drawn = await c.ev(`Object.fromEntries(['why','place','question','who','big','sub','country','cars','src','callout','natTitle','natBody','natCars','wall','facts','natSrc','natDim','natYear','askBody','askText','askSrc','mineNote','tableMode','tableNote','diffNote','diff','evTitle','evBody','aiTitle','aiNote','aiRates','evQ','rates','evNote','srcQ','srcQNote','srcLand','srcLaw'].map(id=>[id,document.getElementById(id).outerHTML]).concat([['tbody',table.tBodies[0].outerHTML]]))`);
    if (!/걸려요|들어가/.test(drawn.big)) throw Error('첫 화면 판정이 비었다: ' + drawn.big);
    for (let [id, html] of Object.entries(drawn)) {
      const at = id === 'tbody' ? /<tbody><\/tbody>/ : id === 'tableMode' ? /<div[^>]*\bid="tableMode"[^>]*>[\s\S]*?<\/div>/ : new RegExp(`<(\\w+)[^>]*\\bid="${id}"[^>]*></\\1>`);
      if (!at.test(h)) throw Error('첫 HTML 에 넣을 자리가 없다: ' + id);
      h = h.replace(at, () => html.replace(/<canvas[^>]*>/g, '<canvas hidden>'));
    }
  } finally { await c.close(); }
  h = h.replace('<html lang="ko">', `<html lang="ko" data-v="${V}">`).replace('<link rel="icon"', metaTags('', title, desc, 'index') + '\n<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png"><meta name="apple-mobile-web-app-title" content="입차불가">\n<link rel="icon"').replace('</head>', ld({ '@context': 'https://schema.org', '@graph': graph }) + '\n</head>').replace('<!-- pages -->', nav);
  for (const [a, b] of [['href="styles.css"', `href="styles.css?v=${V}"`], ['src="core.js"', `src="core.js?v=${V}"`], ['src="app.js"', `src="app.js?v=${V}"`]]) { if (!h.includes(a)) throw Error('판 번호를 붙일 곳이 없다: ' + a); h = h.replace(a, b); }
  put('index.html', h); pages.unshift('');
  put('404.html', `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>없는 주소예요 | 입차불가</title><meta name="robots" content="noindex"><meta name="color-scheme" content="light dark"><link rel="stylesheet" href="${new URL(SITE).pathname}styles.css?v=${V}"></head><body><main class="page"><h1>없는 주소예요</h1><p class="lead">주소가 바뀌었거나 잘못 적혔어요.</p><a class="cta" href="${new URL(SITE).pathname}">입차불가 열기</a></main></body></html>\n`);
}
for (const f of ASSETS) { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.copyFileSync(path.join(WEB, f), path.join(OUT, f)); }
fs.writeFileSync(path.join(OUT, 'sw.js'), fs.readFileSync(path.join(WEB, 'sw.js'), 'utf8').replace('__V__', V));
fs.writeFileSync(path.join(OUT, 'manifest.webmanifest'), JSON.stringify({ name: '입차불가: AI 추천 차, 우리 건물 주차타워에 들어갈까요?', short_name: '입차불가', lang: 'ko', start_url: './', scope: './', display: 'standalone', background_color: '#f5f5f7', theme_color: '#f5f5f7', icons: [192, 512].flatMap(n => ['any', 'maskable'].map(purpose => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose }))) }, null, 1) + '\n');
fs.copyFileSync(path.join(ROOT, 'data/bundle.json'), path.join(OUT, 'data/bundle.json'));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p => `<url><loc>${SITE}${p}</loc><lastmod>${M.collected_at}</lastmod></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
console.log('페이지', pages.length, '판', V);

/* ───────── 공유 그림 1200×630 과 홈 화면 아이콘 ───────── */
if (!process.argv.includes('--no-images')) {
  fs.mkdirSync(path.join(OUT, 'og'), { recursive: true });
  const css = fs.readFileSync(path.join(WEB, 'styles.css'), 'utf8'), K = 4, part = (i, k) => ogs.filter((_, x) => x % k === i);
  const dots = [...Array(121).keys()].map(i => { const x = i % 11, y = Math.floor(i / 11), on = Math.abs(x - 5) === Math.abs(y - 5) && Math.abs(x - 5) < 4; return `<circle cx="${x * 9 + 5}" cy="${y * 9 + 5}" r="${on ? 4.4 : 2.7}" fill="${on ? '#ff453a' : '#2b2b2e'}"/>`; }).join('');
  await Promise.all([...Array(K).keys()].map(async i => {
    const c = await openChrome(9390 + i);
    try {
      await c.media(['prefers-color-scheme', 'light']); await c.goto('about:blank');
      if (!i) for (const n of [180, 192, 512]) { await c.size(n, n, false, 1); await c.ev(`document.body.style.margin=0;document.body.innerHTML=${JSON.stringify(`<svg viewBox="0 0 100 100" style="display:block;width:100vw;height:100vh;background:#161618">${dots}</svg>`)};0`); await c.shot(path.join(OUT, `icon-${n}.png`)); }
      await c.size(1200, 630, false, 1); await c.ev(`document.head.innerHTML='<style>'+${JSON.stringify(css)}+'</style>';0`);
      for (const o of part(i, K)) {
        await c.ev(`document.body.innerHTML=${JSON.stringify(`<div class="og"><div><p class="sign${o.sign ? ' year' : ` v-${o.v}`}">${o.sign || LABEL[o.v]}</p><p class="s1">${esc(o.small)}</p><p class="s2${o.plain ? '' : ' v-' + o.v}">${esc(o.big)}</p><p class="s3">${esc(o.sub)}</p></div>${drawing(o.car, 420, 420, o.draw)}</div>`)};new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
        await c.shot(path.join(OUT, 'og', o.og + '.png'));
      }
    } finally { await c.close(); }
  }));
  console.log('공유 그림', ogs.length);
}
