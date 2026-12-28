// docs/ 에 GitHub Pages 용 정적 사이트를 만든다.
//   node scripts/build_pages.mjs              전부
//   node scripts/build_pages.mjs --no-images  글만 (공유 그림은 그대로 둔다)
// 배포 주소가 바뀌면 SITE_URL=https://... 을 앞에 붙인다.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import '../web/core.js'; import { openChrome } from './chrome.mjs';
const { fmt, shortName, STD, weekName, genrank, genrankCar, said, changes, DIMS, judge, words, shape } = globalThis.PARKING_CORE;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'docs'), WEB = path.join(ROOT, 'web');
const SITE = (process.env.SITE_URL || 'https://as-ra-i.github.io/ipchabulga/').replace(/\/?$/, '/');
const B = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/bundle.json'), 'utf8')), M = B.meta, S = B.standards, BASE = 'legacy_medium';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LABEL = { no: '입차불가', ok: '입차가능', tight: '턱걸이' };
const pctMech = (M.kw_hits['기계식'] / M.total_ok_responses * 100).toFixed(1), rate = M.fail_rates_4w[BASE];

/* 주소에 쓰는 차 이름 */
const ID = {
  '기아 EV3': 'kia-ev3', '테슬라 Model Y': 'tesla-model-y', '현대 캐스퍼 일렉트릭': 'hyundai-casper-electric', '기아 셀토스': 'kia-seltos', '기아 레이 EV': 'kia-ray-ev', '기아 니로 하이브리드': 'kia-niro-hybrid', '현대 아반떼': 'hyundai-avante', '제네시스 G80': 'genesis-g80', 'BYD 돌핀': 'byd-dolphin', '현대 팰리세이드': 'hyundai-palisade', '기아 쏘렌토': 'kia-sorento', '현대 싼타페': 'hyundai-santafe', '볼보 EX30': 'volvo-ex30', '기아 K8': 'kia-k8', '기아 EV9': 'kia-ev9', '현대 아이오닉 5': 'hyundai-ioniq-5', '현대 그랜저': 'hyundai-grandeur', '기아 스포티지': 'kia-sportage', '현대 캐스퍼': 'hyundai-casper', '기아 EV5': 'kia-ev5', '쉐보레 트랙스 크로스오버': 'chevrolet-trax-crossover', '기아 레이': 'kia-ray', '현대 코나': 'hyundai-kona', '현대 코나 일렉트릭': 'hyundai-kona-electric', '기아 모닝': 'kia-morning', '기아 K5': 'kia-k5', '현대 투싼': 'hyundai-tucson', '기아 EV6': 'kia-ev6', '현대 쏘나타': 'hyundai-sonata', '메르세데스-벤츠 E클래스': 'mercedes-benz-e-class', 'BMW 5시리즈': 'bmw-5-series', '현대 아이오닉 9': 'hyundai-ioniq-9', 'BMW iX3': 'bmw-ix3', 'BYD 씨라이언 7': 'byd-sealion-7', '현대 베뉴': 'hyundai-venue', '기아 카니발': 'kia-carnival', 'BMW X3': 'bmw-x3', '볼보 XC90': 'volvo-xc90', '기아 K3': 'kia-k3', '볼보 XC60': 'volvo-xc60', 'KG모빌리티 티볼리': 'kgm-tivoli', 'BMW X5': 'bmw-x5', '제네시스 G90': 'genesis-g90', '테슬라 Model 3': 'tesla-model-3', '현대 아이오닉 6': 'hyundai-ioniq-6', '제네시스 GV80': 'genesis-gv80', '메르세데스-벤츠 GLE': 'mercedes-benz-gle', '메르세데스-벤츠 S-클래스': 'mercedes-benz-s-class', '토요타 RAV4 하이브리드': 'toyota-rav4-hybrid', '르노 그랑 콜레오스': 'renault-grand-koleos', 'KGM 토레스': 'kgm-torres', '쉐보레 스파크': 'chevrolet-spark', '토요타 프리우스': 'toyota-prius', 'BMW 3시리즈': 'bmw-3-series', '렉서스 ES': 'lexus-es', '메르세데스-벤츠 GLC': 'mercedes-benz-glc',
};
const cars = Object.keys(B.models);
for (const n of cars) if (!ID[n]) throw Error('주소 이름이 없는 차: ' + n);
if (new Set(cars.map(n => ID[n])).size !== cars.length) throw Error('주소 이름이 겹친다');
const J = (n, k = BASE) => judge(B.models[n], S[k]);
const appHash = (q, car, std = BASE) => '#' + new URLSearchParams({ q, car, std });
const askedIn = n => B.questions.map(q => ({ q, votes: q.cars_latest.find(c => c.name === n)?.votes || 0 })).filter(x => x.votes).sort((a, b) => b.votes - a.votes);

/* 입구 정면도. 틀과 차는 같은 비례 */
function drawing(name, w, h) {
  const m = B.models[name], L = S[BASE], j = J(name), C = shape(m), t = 22, k = Math.min((w - 100) / Math.max(L.width, m.width), (h - 74) / Math.max(L.height + 150, m.height));
  const cx = w / 2 + 12, fy = h - 38, W = L.width * k, H = L.height * k, x0 = cx - W / 2, x1 = cx + W / 2, y0 = fy - H;
  const tick = (x, y) => `<path d="M${x - 4} ${y + 4}l8 -8" stroke-width="1.2" style="stroke:var(--ink2)"/>`, n = v => +v.toFixed(2);
  return `<svg class="draw${j.v === 'no' ? ' hit' : ''}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(`${name}, 구축 중형 주차타워 입구 비교. ${words(j).call}`)}">
<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" style="fill:var(--frame)"/><path d="M0 0V6" stroke-width="1.6" style="stroke:var(--hatch)"/></pattern><clipPath id="body"><path d="${C.body}"/></clipPath></defs>
<rect x="${n(x0)}" y="${n(y0)}" width="${n(W)}" height="${n(H)}" style="fill:var(--back)"/><path d="M${n(x0 - t)} ${fy + 6}V${n(y0 - t)}H${n(x1 + t)}V${fy + 6}H${n(x1)}V${n(y0)}H${n(x0)}V${fy + 6}Z" fill="url(#hatch)" stroke-width="1.5" style="stroke:var(--ink)"/>
<path d="M${n(x0)} ${fy}H${n(x1)}" stroke-width="1.5" style="stroke:var(--ink)"/>
<g transform="translate(${n(cx)} ${fy}) scale(${k.toFixed(5)})">${C.svg}${j.v === 'no' ? `<g clip-path="url(#body)" style="fill:var(--redF)"><rect x="-3000" y="-5000" width="6000" height="${5000 - L.height}"/><rect x="${L.width / 2}" y="-5000" width="3000" height="5000"/><rect x="${-L.width / 2 - 3000}" y="-5000" width="3000" height="5000"/></g>` : ''}</g>
<path d="M${n(x0 - 34)} ${n(y0)}V${fy}M${n(x0)} ${fy + 16}H${n(x1)}" style="stroke:var(--ink2)"/>${tick(x0 - 34, y0)}${tick(x0 - 34, fy)}${tick(x0, fy + 16)}${tick(x1, fy + 16)}
<text transform="translate(${n(x0 - 39)} ${n((y0 + fy) / 2)}) rotate(-90)" text-anchor="middle">${fmt(L.height)}</text><text x="${n(cx)}" y="${fy + 31}" text-anchor="middle">${fmt(L.width)}</text></svg>`;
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
function page({ p, title, desc, og, graph, body }) {
  pages.push(p);
  put(p, `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="color-scheme" content="light dark">
${metaTags(p, title, desc, og)}
${icon}
<link rel="stylesheet" href="../../styles.css">
${ld({ '@context': 'https://schema.org', '@graph': graph })}
</head><body><main class="page">
<nav class="home"><a href="../../">입차불가</a><span>AI가 추천한 차, 계약 전에 주차타워에 넣어 보세요</span></nav>
${body}
<p class="note">AI 추천 출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>, ${weekName(M.latest_week)} 측정이에요. 제한은 구축 중형 시행규칙 기준이고 건물마다 다를 수 있으니 계약 전에 입구 안내판을 확인하세요.</p>
</main></body></html>
`);
}
const srcLine = q => `<p class="src">출처: <a href="${genrank(q.slug)}">GenRank.com ‘${esc(q.text)}’</a>, ${weekName(M.latest_week)} 측정</p>`;
const quotes = l => `<ul class="quotes">${l.map(x => `<li><b>${x.ai}, ${shortName(x.car)}</b> <b class="v-${x.v}">${LABEL[x.v]}</b><p>“${esc(said(x.text))}”</p></li>`).join('')}</ul>`;
const dot = v => `<span class="dot ${v}"></span>`;
const src = (q, extra = '') => `<h2>근거</h2><ul class="sources">${q ? `<li><a href="${genrank(q.slug)}">GenRank.com ‘${esc(q.text)}’ 원문</a><span>4주 답변 ${q.ok_4w}편 중 ‘기계식’을 언급한 답변은 ${q.mech_4w}편이에요.</span></li>` : ''}${extra}
<li><a href="https://www.genrank.com/ko-kr/methodology">GenRank.com 측정 방법</a></li><li><a href="https://www.law.go.kr/법령/주차장법시행규칙">국토교통부 주차장법 시행규칙 제16조의2</a><span>${STD[BASE].name}: ${STD[BASE].law}</span></li></ul>`;

/* ───────── 질문 20개 ───────── */
for (const q of B.questions) {
  const list = q.cars_latest.map(c => ({ ...c, j: J(c.name) })), n = list.length, pass = list.filter(c => c.j.v !== 'no'), tight = pass.filter(c => c.j.v === 'tight').length, top = list[0], w = words(top.j);
  const count = !pass.length ? `${n}대 모두 못 들어가요` : pass.length === n ? `${n}대 모두 들어가요` : `${n}대 중 ${pass.length}대만 들어가요`;
  const p = `q/${q.slug}/`, og = `q-${q.slug}`, title = `${q.text}: AI 추천 ${count} | 입차불가`;
  const desc = `‘${q.text}’에 AI ${q.ok_latest}곳이 추천한 차를 구축 중형 기계식주차장(높이 1,550mm, 너비 1,900mm, 1,850kg)과 대조했어요. 1위 ${shortName(top.name)}: ${w.call}.`;
  const kind = list.filter(c => c.easy), nope = kind.filter(c => c.j.v === 'no');
  ogs.push({ og, v: top.j.v, small: `‘${q.text}’`, big: `AI 추천 ${count}`, sub: `1위 ${shortName(top.name)}, ${w.big}`, car: top.name });
  page({ p, title, desc, og,
    graph: [{ '@type': 'WebPage', name: title, description: desc, url: SITE + p, inLanguage: 'ko', dateModified: M.collected_at, isBasedOn: genrank(q.slug) },
      { '@type': 'ItemList', name: `${q.text} AI 추천 차`, numberOfItems: n, itemListElement: list.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, url: `${SITE}car/${ID[c.name]}/` })) }, crumbs(['입차불가', ''], [q.text, p])],
    body: `<h1>‘${esc(q.text)}’<br>AI가 추천한 차, 주차타워에 들어갈까요?</h1>
<p class="lead">구축 중형 주차타워에는 <b class="${pass.length ? '' : 'red'}">${count}.</b>${tight ? ` 그중 ${tight}대는 턱걸이예요.` : ''} 가장 많이 추천된 ${shortName(top.name)}의 판정은 ‘${w.big}’예요.${top.easy ? ` 그런데 AI ${top.easy.length}곳은 이 차가 주차하기 편하다고 했어요.` : ''}</p>
<figure>${drawing(top.name, 420, 330)}<figcaption class="v-${top.j.v}">${shortName(top.name)}, ${w.call}</figcaption></figure>
<a class="cta" href="../../${esc(appHash(q.slug, top.name))}">${shortName(top.name)} 직접 밀어 넣어 보기</a>
<h2>AI ${q.ok_latest}곳이 추천한 ${n}대</h2>${srcLine(q)}
<table><thead><tr><th scope="col">차</th>${DIMS.map(d => `<th scope="col">${d.ko}</th>`).join('')}</tr></thead><tbody><tr><th scope="row"><b>제한</b></th>${DIMS.map(d => `<td><b>${fmt(S[BASE][d.k])}</b></td>`).join('')}</tr>
${list.map(c => `<tr><th scope="row">${dot(c.j.v)}<a href="../../car/${ID[c.name]}/">${shortName(c.name)}</a><small>${c.votes}곳, ${LABEL[c.j.v]}</small></th>${c.j.rows.map(r => `<td class="${r.v}">${fmt(r.val)}${r.v === 'no' ? `<small>+${fmt(r.over)}</small>` : r.heavy ? `<small>최대 ${fmt(c.j.m.weight_max)}</small>` : ''}</td>`).join('')}</tr>`).join('\n')}</tbody></table>
${kind.length ? `<h2>주차하기 편하다고 한 답변</h2><p class="note">${kind.length}대가 이런 말을 들었고, 그중 ${nope.length}대는 구축 중형에 못 들어가요.</p>${quotes(kind.flatMap(c => c.easy.map(x => ({ ...x, car: c.name, v: c.j.v }))))}${srcLine(q)}` : ''}
<h2>지난주와 달라진 추천</h2>${(() => { const ch = changes(q), row = (c, t) => { const x = J(c.name); return `<li><span>${dot(x.v)}<a href="../../car/${ID[c.name]}/">${shortName(c.name)}</a><small>${words(x).big}</small></span><b>${t}</b></li>`; };
      return `<p class="note">${weekName(M.prev_week)}와 ${weekName(M.latest_week)}의 답변을 견줬어요.${ch.added.length + ch.gone.length ? '' : ' 추천된 차가 같아요.'}</p><ul class="lines">${ch.added.map(c => row(c, '새로 추천')).join('')}${ch.gone.map(c => row(c, '빠짐')).join('')}</ul>`; })()}
<h2>주차타워별로 들어가는 차</h2><ul class="lines">${Object.keys(S).map(k => { const c = list.filter(x => J(x.name, k).v !== 'no').length; return `<li><span>${STD[k].name}<small>높이 ${fmt(S[k].height)} 너비 ${fmt(S[k].width)}mm, ${fmt(S[k].weight)}kg</small></span><b>${n}대 중 ${c}대</b></li>`; }).join('')}</ul>
${src(q)}
<h2>다른 질문</h2><ul class="tags">${B.questions.filter(x => x !== q).map(x => `<li><a href="../${x.slug}/">${esc(x.text)}</a></li>`).join('')}</ul>` });
}

/* ───────── 차 56종 ───────── */
for (const n of cars) {
  const m = B.models[n], j = J(n), w = words(j), s = shortName(n), p = `car/${ID[n]}/`, og = `car-${ID[n]}`, asked = askedIn(n);
  const fits = Object.keys(S).filter(k => J(n, k).v !== 'no');
  const title = `${n} 기계식주차장 입차 확인: ${j.v === 'no' ? '구축 중형에 못 들어가요' : w.big} | 입차불가`;
  const desc = `${n}(높이 ${fmt(m.height)}, 너비 ${fmt(m.width)}, 길이 ${fmt(m.length)}mm, ${fmt(m.weight)}kg)와 기계식주차장 규격 5가지 대조. 구축 중형: ${w.call}.`;
  const near = cars.filter(x => x !== n && J(x).v === 'ok').sort((a, b) => Math.abs(B.models[a].length - m.length) - Math.abs(B.models[b].length - m.length)).slice(0, 3);
  ogs.push({ og, v: j.v, small: `${n}, 기계식 주차타워에`, big: w.big, sub: w.call, car: n });
  const mm = (v, u) => ({ '@type': 'QuantitativeValue', value: v, unitCode: u });
  page({ p, title, desc, og,
    graph: [{ '@type': 'WebPage', name: title, description: desc, url: SITE + p, inLanguage: 'ko', dateModified: M.collected_at, about: { '@type': 'Car', name: n, brand: { '@type': 'Brand', name: m.brand }, bodyType: m.type, height: mm(m.height, 'MMT'), width: mm(m.width, 'MMT'), depth: mm(m.length, 'MMT'), weight: mm(m.weight, 'KGM') } }, crumbs(['입차불가', ''], [n, p])],
    body: `<h1>${esc(n)},<br>기계식 주차타워에 들어갈까요?</h1>
<p class="lead">구축 중형 기준으로 <b class="v-${j.v}">${w.big}.</b> ${j.v === 'tight' || (j.v === 'no' && j.bad.length > 1) ? w.sub : ''} ${fits.length === 5 ? '비교한 규격 5가지에 모두 들어가요.' : fits.length ? `들어가는 규격은 ${fits.map(k => STD[k].name).join(', ')}예요.`.replace(/중형예요/, '중형이에요').replace(/세단예요/, '세단이에요').replace(/RV예요/, 'RV예요') : '비교한 규격 5가지에 모두 못 들어가요.'}</p>
<figure>${drawing(n, 420, 330)}<figcaption class="v-${j.v}">${w.call}</figcaption></figure>
<a class="cta" href="../../${esc(asked.length ? appHash(asked[0].q.slug, n) : '#' + new URLSearchParams({ car: n }))}">${s} 직접 밀어 넣어 보기</a>
<h2>규격별 판정</h2><ul class="lines">${Object.keys(S).map(k => { const x = J(n, k); return `<li><span>${dot(x.v)}${STD[k].name}<small>${words(x).call}</small></span><b class="v-${x.v}">${LABEL[x.v]}</b></li>`; }).join('')}</ul>
<h2>${s}의 크기와 무게</h2><ul class="lines">${DIMS.map(d => `<li><span>${d.ko}</span><b>${fmt(m[d.k])}${d.k === 'weight' && m.weight_max > m.weight ? `~${fmt(m.weight_max)}` : ''}${d.u}</b></li>`).join('')}</ul>
<h2>이 차를 추천한 질문</h2><p class="src">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>, ${weekName(M.latest_week)} 측정</p><ul class="lines">${asked.map(x => `<li><span><a href="../../q/${x.q.slug}/">${esc(x.q.text)}</a><small><a href="${genrank(x.q.slug)}">GenRank.com 원문</a></small></span><b>AI ${x.q.ok_latest}곳 중 ${x.votes}곳</b></li>`).join('')}</ul>
${(() => { const l = asked.flatMap(x => (x.q.cars_latest.find(c => c.name === n).easy || []).map(e => ({ ...e, car: n, v: j.v }))); return l.length ? `<h2>AI는 이 차의 주차를 이렇게 말했어요</h2>${quotes(l)}<p class="src">출처: 위 질문들의 GenRank.com 답변, ${weekName(M.latest_week)} 측정</p>` : ''; })()}
<h2>길이가 비슷하고 구축 중형에 들어가는 차</h2><ul class="tags">${near.map(x => `<li><a href="../${ID[x]}/">${esc(x)}</a></li>`).join('')}</ul>
${src(asked[0]?.q, m.entity ? `<li><a href="${genrankCar(m)}">GenRank.com의 ${esc(n)} 자료</a><span>이 차가 AI 답변에 얼마나 나오는지 볼 수 있어요.</span></li>` : '')}` });
}

/* ───────── 메인 ───────── */
{
  let h = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
  const title = h.match(/<title>(.*?)<\/title>/)[1], desc = h.match(/name="description" content="(.*?)"/)[1];
  ogs.push({ og: 'index', v: 'no', small: 'AI가 추천한 차,', big: '계약 전에 주차타워에 넣어 보세요', sub: `AI가 주차하기 편하다고 한 추천 ${M.easy_4w}번 중 ${M.easy_fail_4w}번은 구축 중형 입차불가`, car: '기아 레이', plain: true });
  const graph = [{ '@type': 'WebApplication', name: '입차불가', url: SITE, description: desc, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', inLanguage: 'ko', offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' } },
    { '@type': 'Dataset', name: 'AI 추천 차의 기계식주차장 입차 판정', description: `자동차 추천 질문 ${M.total_questions}개의 AI 답변 ${M.total_ok_responses}편과 ${M.total_models}개 차종 제원을 기계식주차장 규격 5가지와 대조한 자료`, url: SITE, dateModified: M.collected_at, temporalCoverage: `${M.weeks[0]}/${M.latest_week}`, isBasedOn: 'https://www.genrank.com/ko-kr/methodology', distribution: { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE + 'data/bundle.json' } }];
  const nav = `<nav class="links" aria-label="모든 판정"><h2>질문별 판정</h2><p class="note">AI 답변 출처: GenRank.com, ${weekName(M.latest_week)} 측정</p><ul class="lines">${B.questions.map(q => `<li><a href="q/${q.slug}/">${esc(q.text)}</a><a class="orig" href="${genrank(q.slug)}">GenRank.com 원문</a></li>`).join('')}</ul><h2>차종별 판정</h2><ul class="tags">${cars.map(n => `<li><a href="car/${ID[n]}/">${esc(n)}</a></li>`).join('')}</ul></nav>`;
  /* 자바스크립트 없이도 첫 HTML 에서 같은 판정과 출처를 읽을 수 있게, 앱이 그린 내용을 그대로 옮겨 적는다 */
  const c = await openChrome(9389);
  try {
    await c.size(390, 844); await c.goto(pathToFileURL(path.join(WEB, 'index.html')).href); await new Promise(r => setTimeout(r, 2300));
    const drawn = await c.ev(`Object.fromEntries(['why','question','standard','who','big','sub','cars','src','callout','mineNote','tableNote','diffNote','diff','evTitle','evBody','rates','evNote','srcQ','srcQNote','srcLaw'].map(id=>[id,document.getElementById(id).outerHTML]).concat([['tbody',table.tBodies[0].outerHTML]]))`);
    if (!drawn.big.includes('걸려요') && !drawn.big.includes('들어가')) console.log('첫 화면 판정:', drawn.big);
    for (const [id, html] of Object.entries(drawn)) {
      const at = id === 'tbody' ? /<tbody><\/tbody>/ : new RegExp(`<(\\w+)[^>]*\\bid="${id}"[^>]*></\\1>`);
      if (!at.test(h)) throw Error('첫 HTML 에 넣을 자리가 없다: ' + id);
      h = h.replace(at, () => html);
    }
  } finally { await c.close(); }
  h = h.replace('<link rel="icon"', metaTags('', title, desc, 'index') + '\n<link rel="icon"').replace('</head>', ld({ '@context': 'https://schema.org', '@graph': graph }) + '\n</head>').replace('<!-- pages -->', nav);
  put('index.html', h); pages.unshift('');
  put('404.html', `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>없는 주소예요 | 입차불가</title><meta name="robots" content="noindex"><meta name="color-scheme" content="light dark"><link rel="stylesheet" href="${new URL(SITE).pathname}styles.css"></head><body><main class="page"><h1>없는 주소예요</h1><p class="lead">주소가 바뀌었거나 잘못 적혔어요.</p><a class="cta" href="${new URL(SITE).pathname}">입차불가 열기</a></main></body></html>\n`);
}
for (const f of ['styles.css', 'core.js', 'app.js', 'data/bundle.js']) { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.copyFileSync(path.join(WEB, f), path.join(OUT, f)); }
fs.copyFileSync(path.join(ROOT, 'data/bundle.json'), path.join(OUT, 'data/bundle.json'));
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p => `<url><loc>${SITE}${p}</loc><lastmod>${M.collected_at}</lastmod></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
console.log('페이지', pages.length);

/* ───────── 공유 그림 1200×630 ───────── */
if (!process.argv.includes('--no-images')) {
  fs.mkdirSync(path.join(OUT, 'og'), { recursive: true });
  const css = fs.readFileSync(path.join(WEB, 'styles.css'), 'utf8'), part = (i, k) => ogs.filter((_, x) => x % k === i), N = 3;
  await Promise.all([...Array(N).keys()].map(async i => {
    const c = await openChrome(9390 + i);
    try {
      await c.size(1200, 630, false, 1); await c.media(['prefers-color-scheme', 'light']); await c.goto('about:blank');
      await c.ev(`document.head.innerHTML='<style>'+${JSON.stringify(css)}+'</style>';0`);
      for (const o of part(i, N)) {
        await c.ev(`document.body.innerHTML=${JSON.stringify(`<div class="og"><div><p class="sign v-${o.v}">${LABEL[o.v]}</p><p class="s1">${esc(o.small)}</p><p class="s2${o.plain ? '' : ' v-' + o.v}">${esc(o.big)}</p><p class="s3">${esc(o.sub)}</p></div>${drawing(o.car, 420, 420)}</div>`)};new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
        await c.shot(path.join(OUT, 'og', o.og + '.png'));
      }
    } finally { await c.close(); }
  }));
  console.log('공유 그림', ogs.length);
}
