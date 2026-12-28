// 헤드리스 크롬으로 실제 화면을 조작해 확인한다: node scripts/check.mjs <캡처 폴더> [touch|data|shots|states|pages]
// 묶음끼리 동시에 돌려도 된다(scripts/check.sh).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { pathToFileURL, fileURLToPath } from 'node:url';
import { openChrome, wait } from './chrome.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.resolve(process.argv[2]), part = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const c = await openChrome(9377 + ['touch', 'data', 'shots', 'states', 'pages'].indexOf(part)), { send, ev, errs, size } = c;
const media = d => c.media(['prefers-color-scheme', d]), shot = (n, full) => c.shot(path.join(out, n + '.png'), full);
const url = pathToFileURL(path.join(root, 'web/index.html')).href;
const go = async (h = '') => { await c.goto(url + h); await wait(2150); };
const T = `({led:ledText.textContent,who:who.textContent,big:big.textContent,call:callout.textContent,sub:sub.textContent,alt:alt.hidden?null:alt.innerText,hash:decodeURIComponent(location.hash)})`;
const W = `[innerWidth,document.documentElement.clientWidth,document.documentElement.scrollWidth,[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.cars,svg')).map(e=>e.className||e.tagName).slice(0,5)].join()`;
const H = (q, car, std, x = '') => '#' + new URLSearchParams({ q, car, std }) + x;
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
try {
  await size(390, 844); await media('light'); let t; if (!part || ['touch', 'data', 'shots'].includes(part)) await go();
  if (!part || part === 'touch') {
  t = await ev(T); console.log(t); await shot('01-default');
  ok('첫 화면이 844 안', await ev('document.querySelector(".app").getBoundingClientRect().bottom<=844'), await ev('document.querySelector(".app").getBoundingClientRect().bottom'));
  ok('가로 넘침 없음', await ev('document.documentElement.scrollWidth===390&&innerWidth===390'), await ev(W));
  await shot('02-full', true);
  // 대안 한 번 누르기
  await ev('alt.click()'); await wait(2200); t = await ev(T); console.log(t); await shot('03-alt');
  ok('대안은 들어감', t.led !== '입차불가');
  await go(); ok('취지 숫자가 번들과 같음', await ev(`(()=>{const m=PARKING_BUNDLE.meta,w=why.textContent;return w.includes('추천 '+m.easy_4w+'번 중 '+m.easy_fail_4w+'번')&&evTitle.textContent.includes(m.total_ok_responses+'편')&&evBody.textContent.includes((m.kw_hits['기계식']/m.total_ok_responses*100).toFixed(1)+'%')&&evBody.textContent.includes(m.fail_rates_4w.legacy_medium+'%')&&evNote.textContent.includes(m.fail_counts_4w.legacy_medium.split('/').reverse().map(n=>(+n).toLocaleString('ko-KR')).join('번 중 ')+'번')})()`), await ev('why.textContent'));
  ok('방법론 링크', await ev(`!!document.querySelector('a[href="https://www.genrank.com/ko-kr/methodology"]')`));
  // 출처, 후보, 내 주차타워
  ok('첫 화면 출처와 측정 주', await ev(`/^출처: GenRank\\.com .*\\d+년 \\d+월 \\d+일 주 측정$/.test(src.textContent)&&src.querySelector('a').href.endsWith('/q/vehicles-ev-best-general-4')&&src.getBoundingClientRect().bottom<844`), await ev('src.textContent'));
  await ev('keep.click()'); await ev('alt.click()'); await wait(1800); await ev('keep.click()'); await wait(100);
  ok('후보 두 대', await ev('mineList.children.length===2&&why.textContent.includes("내 후보 2대 중 1대")'), await ev('why.textContent')); await shot('21-mine', true);
  await ev('standard.value="legacy_large_rv";standard.onchange()'); await wait(200);
  await c.goto('about:blank'); await go(); ok('다시 열면 내 주차타워와 후보가 남음', await ev('standard.value==="legacy_large_rv"&&mineList.children.length===2&&why.textContent.includes("2대 중 2대")'), await ev('why.textContent')); await shot('22-return');
  ok('후보가 있어도 844 안', await ev('document.querySelector(".app").getBoundingClientRect().bottom<=844'));
  await c.goto('about:blank'); await go(H('vehicles-cars-best-general', '기아 레이', 'legacy_medium')); ok('받은 링크의 주차타워가 먼저', await ev('standard.value') === 'legacy_medium');
  await ev('localStorage.setItem("mine",JSON.stringify({...JSON.parse(localStorage.mine),week:"2020-01-05"}))'); await c.goto('about:blank'); await go(); ok('새 주 알림', (await ev('why.textContent')).includes('추천이 새로 나왔어요'));
  await ev('mineList.querySelector(".go").click()'); await wait(1500); ok('후보를 누르면 그 차로', (await ev('who.textContent')).includes('캐스퍼 일렉트릭'));
  await ev('mineList.querySelector(".drop").click();mineList.querySelector(".drop").click()'); ok('빼면 처음 문구로', await ev('mineList.children.length===0&&why.textContent.includes("기계식")')); await ev('localStorage.removeItem("mine")'); await c.goto('about:blank');
  // AI가 한 말, 실제 크기
  await go(); ok('AI가 주차하기 편하다고 한 수', await ev(`(()=>{const e=PARKING_BUNDLE.questions.find(q=>q.slug==='vehicles-ev-best-general-4').cars_latest[0].easy;return sub.textContent.includes('AI '+e.length+'곳')})()`), await ev('sub.textContent'));
  await ev('sub.querySelector(".said").click()'); await wait(150); ok('답변 문장과 원문 링크', await ev(`easy.open&&easyList.children.length===PARKING_BUNDLE.questions.find(q=>q.slug==='vehicles-ev-best-general-4').cars_latest[0].easy.length&&easySrc.querySelector('a').href.endsWith('/q/vehicles-ev-best-general-4')&&easy.getBoundingClientRect().bottom<=innerHeight+1&&easy.scrollWidth<=easy.clientWidth`)); await shot('23-easy');
  await ev('easy.querySelector("[data-close]").click();document.getElementById("loupe").dispatchEvent(new MouseEvent("click",{bubbles:true}))'); await wait(150);
  ok('실제 크기: 25mm를 어림값으로', await ev('real.open&&!easy.open&&Math.abs(realGap.getBoundingClientRect().height-25*Number(fitRange.value))<1.5'), await ev('[realGap.getBoundingClientRect().height,fitRange.value].join()')); await shot('24-real');
  await ev('fitOpen.click();fitRange.value=5;fitRange.oninput({target:fitRange})'); await wait(100); ok('카드로 맞추면 다시 그리고 기억', await ev('Math.abs(realGap.getBoundingClientRect().height-125)<1.5&&Math.abs(fitCard.getBoundingClientRect().width-269.9)<1.5&&JSON.parse(localStorage.mine).pxmm===5&&real.scrollWidth<=real.clientWidth')); await shot('25-fit');
  await ev('real.querySelector("[data-close]").click();localStorage.removeItem("mine")'); await c.goto('about:blank');
  // 손가락으로 밀기
  await go(H('vehicles-cars-best-general', '기아 레이', 'legacy_medium'));
  await ev('cars.querySelector("[data-car=\'기아 레이\']").click()'); await wait(150);
  const r = await ev('(()=>{const r=slide.getBoundingClientRect();return[r.left,r.top+r.height/2,r.width]})()');
  await wait(1500); await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const touch = (type, x) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: r[1] }] });
  await touch('touchStart', r[0] + 26); for (let i = 1; i <= 8; i++) { await touch('touchMove', r[0] + 26 + i * 10); await wait(16); }
  t = await ev(T); ok('미는 중에는 판정 전', t.led === '진입 중', t.led); await shot('04-dragging');
  for (let i = 9; i <= 32; i++) { await touch('touchMove', r[0] + 26 + i * 10); await wait(16); }
  t = await ev(T); ok('천장에서 멈춤', t.led === '입차불가', t.call);
  ok('손잡이도 멈춤', await ev('slide.querySelector(".thumb").getBoundingClientRect().left < innerWidth*.5')); await touch('touchEnd'); await wait(700); await shot('05-ray');
  // 판정표
  await ev('navigator.clipboard.writeText=t=>{window.__c=t;return Promise.resolve()}'); await ev('copy.click()'); await wait(100); console.log(await ev('window.__c'));
  }
  if (!part || part === 'data') {
  // 모든 질문·차·규격의 화면 판정을 원본과 대조
  const b = JSON.parse(fs.readFileSync(path.join(root, 'data/bundle.json'), 'utf8')); let n = 0, wrong = 0, cut = 0;
  await c.media(['prefers-reduced-motion', 'reduce']);
  for (const std of Object.keys(b.standards)) for (const q of b.questions) {
    const rows = await ev(`(()=>{standard.value='${std}';standard.onchange();question.value='${q.slug}';question.onchange({target:question});return [...cars.children].map(c=>[c.dataset.car,c.querySelector('small').textContent,c.querySelector('.dot').className]).concat([[ledText.textContent,callout.textContent,srcQ.href,alt.hidden||[...alt.querySelectorAll('small')].every(s=>s.scrollWidth<=s.clientWidth)]])})()`);
    const last = rows.pop();
    q.cars_latest.forEach((c, i) => { n++; const m = b.models[c.name], s = b.standards[std], no = ['height', 'width', 'length', 'weight'].some(k => m[k] > s[k]);
      if (rows[i][0] !== c.name || rows[i][1] !== c.votes + '곳' || rows[i][2].includes('no') !== no) { wrong++; console.log(rows[i], c); }
      if (!i && (last[0] === '입차불가') !== no) { wrong++; console.log(last); } });
    if (!last[2].endsWith('/' + q.slug)) wrong++;
    if (!last[3]) { cut++; console.log('잘림', std, q.text); }
  }
  ok(`판정 ${n}건 원본과 일치`, wrong === 0, wrong);
  ok('대안 설명이 안 잘림', !cut, cut);
  }
  if (!part || part === 'shots') {
  await media('light');
  const V = [['06-width', H('vehicles-cars-best-general-3', '제네시스 G80', 'legacy_medium')], ['07-weight', H('vehicles-ev-best-general-2', '기아 EV6', 'legacy_medium')], ['08-length', H('vehicles-cars-best-general-3', 'BMW 5시리즈', 'legacy_medium')], ['09-tight', H('vehicles-cars-best-general-3', '메르세데스-벤츠 E클래스', 'legacy_medium')], ['10-multi', H('vehicles-suvs-best-general-4', '현대 팰리세이드', 'legacy_medium')], ['11-rv', H('vehicles-suvs-best-general-4', '기아 카니발', 'legacy_large_rv')], ['12-custom', H('vehicles-cars-best-general', '기아 모닝', 'custom', '&dim=5000x1700x1500x1500')]];
  for (const [n, h] of V) { await go(h); ok('폭 ' + n, (await ev(W)).startsWith('390,390,390'), await ev(W)); ok('판정 글자와 책갈피가 안 겹침 ' + n, await ev('(()=>{const r=document.createRange();r.selectNodeContents(big);return r.getBoundingClientRect().right<=keep.getBoundingClientRect().left&&r.getClientRects().length===1})()')); console.log(n, await ev(T)); await shot(n); }
  await ev('standard.value="edit";standard.onchange()'); await wait(200); await ev('custom.querySelector("[name=width]").value="19";custom.querySelector("form").requestSubmit()'); await wait(150); ok('잘못된 폭 안내', (await ev('customError.textContent')).includes('너비')); await shot('13-dialog');
  await media('dark'); await go(); ok('규격 이름이 안 잘림', await ev(`(()=>{const c=document.createElement('canvas').getContext('2d'),s=getComputedStyle(standard);c.font='500 16px '+s.fontFamily;c.letterSpacing=s.letterSpacing;const room=standard.clientWidth-parseFloat(s.paddingRight);return [...standard.options].every(o=>c.measureText(o.text).width<=room)})()`)); ok('폭 dark', (await ev(W)).startsWith('390,390,390')); await shot('14-dark', true);
  await media('light'); await size(375, 667); await go(); await shot('15-se'); ok('작은 화면에서 밀기 버튼이 보임', await ev('slide.getBoundingClientRect().bottom<=667'), await ev('[slide,document.querySelector(".app")].map(e=>e.getBoundingClientRect().bottom).join()'));
  await size(1280, 860, false); await go(); await shot('16-desktop', true); ok('데스크톱 판정과 책갈피', await ev('(()=>{const r=document.createRange();r.selectNodeContents(big);return r.getBoundingClientRect().right<=keep.getBoundingClientRect().left})()')); ok('데스크톱 가로 넘침 없음', await ev('document.documentElement.scrollWidth<=innerWidth'));
  }
  if (!part || part === 'states' || part === 'pages') {
    const dir = path.join(root, 'docs'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain' };
    let broken = false;
    const srv = http.createServer((q, r) => {
      let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
      if ((broken && f.endsWith('bundle.js')) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
    }).listen(0, '127.0.0.1');
    await new Promise(r => srv.once('listening', r));
    const base = `http://127.0.0.1:${srv.address().port}/`, load = 'document.querySelector(".app").dataset.load';
    try {
      if (!part || part === 'states') {
        broken = true; await c.goto(base); await wait(400);
        ok('자료가 없으면 오류 안내', await ev(load) === 'error' && await ev('loadTitle.textContent') === '자료를 불러오지 못했어요'); await shot('17-error');
        ok('오류 때 빈 조작부를 숨김', await ev('slide.offsetParent===null&&!retry.hidden'));
        await ev('retry.click()'); await wait(400); ok('여전히 끊겼으면 다시 오류', await ev(load) === 'error');
        broken = false; errs.length = 0; // 일부러 낸 404 는 오류로 세지 않는다
        await ev('retry.click()'); await wait(2300); t = await ev(T); ok('다시 시도하면 복구', await ev(load) === 'ready' && t.led === '입차불가', t.big);
        await c.goto(base + '?state=error'); await wait(300); ok('?state=error', await ev(load) === 'error');
        await ev('retry.click()'); await wait(700); ok('?state=error 에서 복구', await ev(load) === 'ready');
        await c.goto(base + '?state=slow'); await wait(900); ok('?state=slow 안내', await ev(load) === 'slow'); await shot('18-slow');
        await wait(4000); ok('느려도 끝내 열림', await ev(load) === 'ready');
        await c.goto(base + '?state=slow'); await wait(600); await ev('retry.click()'); await wait(600); ok('지연 중 다시 시도', await ev(load) === 'ready'); await wait(4000); ok('늦게 온 응답이 화면을 되돌리지 않음', await ev(load) === 'ready' && (await ev(T)).led === '입차불가');
        const def = '#q=vehicles-ev-best-general-4&car=현대+캐스퍼+일렉트릭&std=legacy_medium';
        await c.media(['prefers-reduced-motion', 'reduce']);
        for (const h of ['#q=없는질문&car=없는차&std=nope', '#%E0%A4%A&&&==', '#q=constructor&car=__proto__&std=toString', '#car=constructor&std=constructor', '#std=custom&dim=1x2x3x4', '#std=custom', '#std=custom&dim=NaNxInfinityx-1x', '#' + 'q='.repeat(3000), '#q=<img src=x onerror=alert(1)>']) {
          await c.goto(base + h); await wait(650); t = await ev(T); ok('잘못된 주소 ' + h.slice(0, 44), t.hash === def && t.led === '입차불가', t.hash === def ? '' : t.hash);
        }
        await c.goto(base + '#car=' + encodeURIComponent('기아 모닝')); await wait(650); t = await ev(T); ok('차만 있는 주소', t.who.includes('모닝') && t.led === '입차가능', t.hash);
        await ev('location.hash="#q=zzz&car=zzz"'); await wait(650); t = await ev(T); ok('열린 뒤 주소가 망가져도 복구', t.hash === def, t.hash);
      }
      if (!part || part === 'pages') {
        const b = JSON.parse(fs.readFileSync(path.join(root, 'data/bundle.json'), 'utf8')), walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
        const files = walk(dir).filter(f => f.endsWith('index.html')), rel = f => path.relative(dir, path.dirname(f)).replace(/\\/g, '/'), list = files.map(f => ({ p: rel(f) ? rel(f) + '/' : '', f, h: fs.readFileSync(f, 'utf8') }));
        const get = (h, r) => (h.match(r) || [])[1], uniq = (n, r) => { const v = list.map(x => get(x.h, r)); ok(`${n} 77개가 모두 다름`, v.every(Boolean) && new Set(v).size === 77); };
        ok('페이지 수', list.length === 77 && list.filter(x => x.p.startsWith('q/')).length === 20 && list.filter(x => x.p.startsWith('car/')).length === 56);
        uniq('title', /<title>(.*?)<\/title>/); uniq('description', /name="description" content="(.*?)"/); uniq('canonical', /rel="canonical" href="(.*?)"/); uniq('og:image', /property="og:image" content="(.*?)"/);
        const site = get(list.find(x => !x.p).h, /rel="canonical" href="(.*?)"/), bad = [];
        for (const { p, f, h } of list) {
          for (const k of ['og:title', 'og:description', 'og:url', 'twitter:card', 'twitter:image']) if (!h.includes(`"${k}"`)) bad.push(p + ' ' + k);
          try { if (!JSON.parse(get(h, /ld\+json">(.*?)<\/script>/s))['@graph'].length) throw 0; } catch { bad.push(p + ' JSON-LD'); }
          const png = path.join(dir, get(h, /og:image" content="(.*?)"/).slice(site.length)), d = fs.existsSync(png) && fs.readFileSync(png);
          if (!d || d.readUInt32BE(16) !== 1200 || d.readUInt32BE(20) !== 630) bad.push(p + ' og 그림');
          for (const [, l] of h.matchAll(/(?:href|src)="([^"#]*?)(?:#[^"]*)?"/g)) if (l && !/^(https?:|data:)/.test(l)) { let t = path.join(path.dirname(f), l); if (l.endsWith('/')) t = path.join(t, 'index.html'); if (!fs.existsSync(t)) bad.push(p + ' 끊긴 링크 ' + l); }
          if (/undefined|NaN|\[object/.test(h.replace(/<script.*?<\/script>/gs, ''))) bad.push(p + ' 빈 값');
        }
        const first = list.find(x => !x.p).h.replace(/<script.*?<\/script>/gs, ''), wk = b.meta.latest_week.split('-').map(Number), week = `${wk[0]}년 ${wk[1]}월 ${wk[2]}일 주`;
        ok('첫 HTML 에 출처, 측정 주, 판정', first.includes('출처: <a href="https://www.genrank.com/ko-kr/q/') && first.includes(week + ' 측정') && first.includes(b.meta.fail_rates_4w.legacy_medium + '%') && (first.match(/<td/g) || []).length > 20);
        ok('질문 20개 원문 링크', b.questions.every(q => first.includes(`href="https://www.genrank.com/ko-kr/q/${q.slug}"`)));
        ok('모든 페이지에 출처와 측정 주', list.every(x => /출처: (<a [^>]*>)?GenRank\.com/.test(x.h) && x.h.includes(week)));
        ok('메타, JSON-LD, 공유 그림, 내부 링크', !bad.length, bad.slice(0, 5).join(' / '));
        const locs = [...fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(x => x[1]);
        ok('sitemap 이 페이지와 같음', locs.length === 77 && list.every(x => locs.includes(site + x.p)));
        ok('robots.txt', fs.readFileSync(path.join(dir, 'robots.txt'), 'utf8').includes(site + 'sitemap.xml'));
        ok('배포본이 소스와 같음', ['styles.css', 'core.js', 'app.js', 'data/bundle.js'].every(f => fs.readFileSync(path.join(dir, f), 'utf8') === fs.readFileSync(path.join(root, 'web', f), 'utf8')));
        const LIM = b.standards.legacy_medium, no = m => ['height', 'width', 'length', 'weight'].some(k => m[k] > LIM[k]); let wrong = 0;
        for (const q of b.questions) { const h = list.find(x => x.p === `q/${q.slug}/`).h, rows = [...h.matchAll(/<th scope="row"><span class="dot (\w+)">/g)].map(x => x[1] === 'no'); q.cars_latest.forEach((x, i) => { if (rows[i] !== no(b.models[x.name])) wrong++; }); if (rows.length !== q.cars_latest.length) wrong++; }
        for (const x of list.filter(x => x.p.startsWith('car/'))) { const m = b.models[get(x.h, /<h1>(.*?),<br>/)], v = [...x.h.split('규격별 판정')[1].split('</ul>')[0].matchAll(/dot (\w+)"/g)].map(y => y[1] === 'no'); Object.values(b.standards).forEach((L, i) => { if (v[i] !== ['height', 'width', 'length', 'weight'].some(k => m[k] > L[k])) wrong++; }); }
        ok('정적 페이지 판정이 원본과 같음', !wrong, wrong);
        let wide = [];
        for (const { p } of list) { await c.goto(base + p); if (await ev('document.documentElement.scrollWidth') > 390) wide.push(p); }
        ok('77페이지 가로 넘침 없음', !wide.length, wide.join());
        await c.goto(base + 'q/vehicles-ev-best-general-4/'); await shot('19-question', true);
        await media('dark'); await c.goto(base + 'car/kia-ev6/'); await shot('20-car-dark', true); await media('light');
        await ev('document.querySelector(".cta").click()'); await wait(2400); t = await ev(T); ok('정적 페이지에서 앱으로 이어짐', t.who.includes('EV6') && t.led === '입차불가', t.call);
        await c.goto(base); await wait(2100); ok('배포본 첫 화면', (await ev(T)).led === '입차불가' && await ev('document.querySelectorAll(".links a").length') === 96);
      }
    } finally { srv.close(); srv.closeAllConnections(); }
  }
  ok('콘솔 오류 없음', !errs.length, errs.join('|'));
} finally { await c.close(); }
console.log(bad ? `실패 ${bad}건` : '모두 통과'); process.exit(bad ? 1 : 0);
