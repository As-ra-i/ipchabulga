// 헤드리스 크롬으로 실제 화면을 조작해 확인한다: node scripts/check.mjs <캡처 폴더> [touch|find|ask|data|shots|states|pages]
// 묶음끼리 동시에 돌려도 된다(scripts/check.sh). 판정과 전국 수는 앱 코드를 쓰지 않고 원본 자료에서 따로 계산해 견준다.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { pathToFileURL, fileURLToPath } from 'node:url';
import { openChrome, wait } from './chrome.mjs'; import '../web/core.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.resolve(process.argv[2]), part = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const PARTS = ['touch', 'find', 'data', 'shots', 'states', 'pages', 'ask'], on = p => !part || part === p;
const c = await openChrome(9377 + PARTS.indexOf(part)), { send, ev, errs, size } = c;
const media = (d, ...more) => c.media(['prefers-color-scheme', d], ...more), shot = (n, full) => c.shot(path.join(out, n + '.png'), full), CALM = ['prefers-reduced-motion', 'reduce'];
const url = pathToFileURL(path.join(root, 'web/index.html')).href;
const READY = `app.dataset.load==='ready'&&!app.dataset.cast&&app.dataset.v!=='wait'`;
const until = async (e, ms = 8000) => { for (let i = 0; i < ms / 40; i++) { if (await ev(e)) return true; await wait(40); } return false; };
const settle = async () => { await wait(60); await until(READY); await wait(480); };
const go = async (h = '') => { await c.goto(url + h); await settle(); };
const T = `({led:ledText.textContent,who:who.textContent,big:big.textContent,call:callout.textContent,sub:sub.textContent,place:place.textContent,alt:alt.hidden?null:alt.innerText,hash:decodeURIComponent(location.hash)})`;
const W = `[innerWidth,document.documentElement.clientWidth,document.documentElement.scrollWidth,[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest('.cars,svg')).map(e=>e.id||e.className||e.tagName).slice(0,5)].join()`;
const H = (q, car, o) => '#' + new URLSearchParams({ q, car, ...o });
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
const say = n => n.toLocaleString('ko-KR');

/* ───────── 원본에서 따로 계산 ───────── */
const b = JSON.parse(fs.readFileSync(path.join(root, 'data/bundle.json'), 'utf8')), K = ['height', 'width', 'length', 'weight'], EV = 'vehicles-ev-best-general-4', q0 = b.questions.find(q => q.slug === EV);
const no = (m, L) => K.some(k => m[k] > L[k]), eraOf = t => { const d = t.length === 4 ? t + '0701' : t.padEnd(8, '01'); let k = 0; b.eras.forEach((e, i) => { if (d >= e.from) k = i; }); return k; };
const raw = (() => { const w = {}; new Function('window', fs.readFileSync(path.join(root, 'web/data/buildings.js'), 'utf8'))(w); return w.PARKING_BUILDINGS; })();
const dates = raw.split('\n').filter(l => l[0] !== '#').map(l => l.split('|')[3]), PLACES = b.eras.map((_, i) => dates.filter(t => eraOf(t) === i).length), ALL = PLACES.reduce((a, x) => a + x, 0);
const fitsIn = (m, z) => b.eras.reduce((n, e, i) => n + (no(m, e[z]) ? 0 : PLACES[i]), 0), NAT = (m, z) => { const n = fitsIn(m, z); return n === ALL ? `전국 ${say(ALL)}곳에 모두 들어가요` : n ? `전국 ${say(ALL)}곳 중 ${say(n)}곳에 들어가요` : `전국 ${say(ALL)}곳 중 한 곳도 못 들어가요`; }, NATZ = (m, z) => `${{ m: '중형', l: '대형' }[z]} 기준 ${NAT(m, z)}`;
ok('번들의 전국 수가 건물 목록과 같음', ALL === b.nation.places && PLACES.join() === b.nation.eras.join() && b.nation.years.reduce((n, x) => n + x[2], 0) === ALL, PLACES.join());

try {
  await size(390, 844); await media('light'); let t;
  if (on('touch')) {
    // 첫 화면: 허가받은 해의 1위 차가 먼저, 이어서 AI 추천 차
    await c.goto(url); ok('그해 1위 차가 먼저 들어감', await until(`app.dataset.cast==='era'&&who.textContent==='2002년에 가장 많이 팔린 쏘나타'&&document.querySelector('#gLength output').textContent.startsWith('4,745')&&getComputedStyle(eraChip).backgroundColor==='rgb(29, 29, 31)'`), await ev('who.textContent'));
    ok('쏘나타는 들어감', await until(`app.dataset.cast==='era'&&ledText.textContent==='입차가능'`)); await settle();
    t = await ev(T); console.log(t); await shot('01-default');
    ok('AI 추천 차는 걸림', t.led === '입차불가' && t.big === '천장에 25mm 걸려요' && await ev(`document.querySelector('#gLength output').textContent.startsWith('3,825')`));
    ok('첫 화면이 844 안', await ev('app.getBoundingClientRect().bottom<=844'), await ev('app.getBoundingClientRect().bottom'));
    ok('가로 넘침 없음', await ev('document.documentElement.scrollWidth===390&&innerWidth===390'), await ev(W)); await shot('02-full', true);
    ok('입구 표지와 점선 윤곽', await ev(`document.querySelector('#sign text').textContent==='2002년 허가'&&document.querySelector('#ghost text').textContent==='2002년 1위 쏘나타'&&!document.querySelector('#ghost path').getAttribute('d').includes('Z')`));
    // 숫자
    const M = b.meta, cs = b.models[q0.cars_latest[0].name], few = Object.values(b.models).filter(m => fitsIn(m, 'm') <= PLACES.at(-1)).length;
    ok('전국 수가 원본과 같음', await ev('country.textContent') === NATZ(cs, 'm') && (await ev('natTitle.textContent')).endsWith(NAT(cs, 'm')) && await ev('facts.querySelector("dt").textContent') === few + '종', await ev('natTitle.textContent'));
    ok('점 벽의 곳 수를 더하면 전체', await ev(`[...wall.querySelectorAll('b')].reduce((n,x)=>n+Number(x.textContent.replace(/\\D/g,'')),0)`) === ALL && await ev(`[...wall.querySelectorAll('canvas')].every(c=>c.width>100&&c.getContext('2d').getImageData(1,1,1,1).data[3]>0)`));
    ok('답변 집계가 번들과 같음', await ev(`evTitle.textContent.includes('${M.total_ok_responses}편')&&evTitle.textContent.includes('${M.kw_hits['기계식']}편')&&evBody.textContent.includes('${(M.kw_hits['기계식'] / M.total_ok_responses * 100).toFixed(1)}%')&&evBody.textContent.includes('${M.easy_4w}번')&&evBody.textContent.includes('${M.easy_fail_4w}번')`), await ev('evBody.textContent'));
    ok('기계식이 나온 질문의 합', await ev(`[...evQ.querySelectorAll('b')].reduce((n,x)=>n+Number(x.textContent.match(/중 (\\d+)편/)[1]),0)`) === M.kw_hits['기계식'] && await ev(`[...evQ.querySelectorAll('a')].every(a=>a.href.startsWith('https://www.genrank.com/ko-kr/q/'))`));
    ok('측정 방법, 법령, 건축물대장 링크', await ev(`['https://www.genrank.com/ko-kr/methodology','https://www.data.go.kr/data/15044720/fileData.do'].every(u=>document.querySelector('.sources a[href="'+u+'"]'))&&srcRule.href==='${b.eras[0].law}'`));
    ok('첫 화면 출처와 측정 주', await ev(`/^출처: GenRank\\.com .*\\d+년 \\d+월 \\d+일 주 측정$/.test(src.textContent)&&src.querySelector('a').href.endsWith('/q/${EV}')&&[...src.querySelectorAll('a')].some(a=>a.href.includes('/c/products-vehicles-ev'))&&src.getBoundingClientRect().bottom<844`), await ev('src.textContent'));
    ok('AI 6곳별 입차불가 비율', await ev(`aiRates.children.length===6&&aiTitle.textContent.includes('2002년 허가 건물')&&aiNote.textContent.includes('240편')`), await ev('aiTitle.textContent+" / "+aiNote.textContent'));
    ok('추천 차와 전국 숫자 옆 GenRank.com 원문', await ev(`who.querySelector('a').href==='https://www.genrank.com/ko-kr/e/'+PARKING_BUNDLE.models['현대 캐스퍼 일렉트릭'].entity&&[...natSrc.querySelectorAll('a')].filter(a=>a.href.startsWith('https://www.genrank.com/ko-kr/c/products-vehicles-')).length===3&&[...evNote.querySelectorAll('a')].length===3`));
    // 들어가는 차 전체 보기 전환 및 선택
    await ev(`tableMode.querySelector('[data-mode=fit]').click()`); await wait(100);
    const fitCount = Object.values(b.models).filter(m => !no(m, b.eras[0].m)).length;
    ok('이 건물에 들어가는 차 보기', await ev(`tableMode.querySelector('[data-mode=fit]').getAttribute('aria-pressed')==='true'&&table.tBodies[0].rows.length===${fitCount + 1}&&tableNote.textContent.includes('${fitCount}종')&&table.querySelectorAll('.pickCar').length===${fitCount}`), await ev('tableNote.textContent'));
    await ev(`tableMode.querySelector('[data-mode=q]').click()`); await wait(100);
    // 대안 한 번 누르기, 후보, 지난번 건물
    await ev('keep.click();alt.click()'); await settle(); t = await ev(T); console.log(t); await shot('03-alt'); ok('대안은 들어감', t.led !== '입차불가'); await ev('keep.click()'); await wait(100);
    ok('후보 두 대와 원문 링크', await ev('mineList.children.length===2&&mineList.querySelectorAll("a.orig").length===2&&why.textContent.includes("내 후보 2대 중 1대")'), await ev('why.textContent')); await shot('21-mine', true);
    await ev('document.getElementById("find").click();fyear.value="20260331";fyear.onchange({target:fyear});fdone.click()'); ok('때를 바꾸고 닫으면 그해 1위 차부터', await until(`app.dataset.cast==='era'`)); await settle();
    await c.goto('about:blank'); await go(); ok('다시 열면 지난번 건물과 후보가 남음', await ev('place.textContent==="2026년 허가 건물"&&mineList.children.length===2&&why.textContent.includes("2대 중 2대")'), await ev('place.textContent+" "+why.textContent')); await shot('22-return');
    ok('후보가 있어도 844 안', await ev('app.getBoundingClientRect().bottom<=844'));
    await c.goto('about:blank'); await go(H('vehicles-cars-best-general', '기아 레이', { t: '2020' })); ok('받은 링크의 건물이 먼저', await ev('place.textContent') === '2020년 허가 건물');
    await ev('localStorage.setItem("mine",JSON.stringify({...JSON.parse(localStorage.mine),week:"2020-01-05"}))'); await c.goto('about:blank'); await go(); ok('새 주 알림', (await ev('why.textContent')).includes('추천이 새로 나왔어요'));
    await ev('mineList.querySelector(".go").click()'); await settle(); ok('후보를 누르면 그 차로', (await ev('who.textContent')).includes('캐스퍼 일렉트릭'));
    await ev('mineList.querySelector(".drop").click();mineList.querySelector(".drop").click()'); ok('빼면 처음 문구로', await ev('mineList.children.length===0&&why.textContent.includes("답변을 붙여 넣어")')); await ev('localStorage.removeItem("mine")'); await c.goto('about:blank');
    // AI가 한 말, 실제 크기
    await go(); ok('AI가 주차하기 편하다고 한 수', (await ev('sub.textContent')).includes(`AI ${q0.cars_latest[0].easy.length}곳`), await ev('sub.textContent'));
    await ev('sub.querySelector(".said").click()'); await wait(150); ok('답변 문장과 원문 링크', await ev(`easy.open&&easyList.children.length===${q0.cars_latest[0].easy.length}&&easySrc.querySelector('a').href.endsWith('/q/${EV}')&&easy.getBoundingClientRect().bottom<=innerHeight+1&&easy.scrollWidth<=easy.clientWidth`)); await shot('23-easy');
    await ev('easy.querySelector("[data-close]").click();document.getElementById("loupe").dispatchEvent(new MouseEvent("click",{bubbles:true}))'); await wait(150);
    ok('실제 크기: 25mm를 어림값으로', await ev('real.open&&!easy.open&&Math.abs(realGap.getBoundingClientRect().height-25*Number(fitRange.value))<1.5'), await ev('[realGap.getBoundingClientRect().height,fitRange.value].join()')); await shot('24-real');
    await ev('fitOpen.click();fitRange.value=5;fitRange.oninput({target:fitRange})'); await wait(100); ok('카드로 맞추면 다시 그리고 기억', await ev('Math.abs(realGap.getBoundingClientRect().height-125)<1.5&&Math.abs(fitCard.getBoundingClientRect().width-269.9)<1.5&&JSON.parse(localStorage.mine).pxmm===5&&real.scrollWidth<=real.clientWidth')); await shot('25-fit');
    await ev('real.querySelector("[data-close]").click();localStorage.removeItem("mine")'); await c.goto('about:blank');
    // 손가락으로 밀기
    await go(H('vehicles-cars-best-general', '기아 레이', { t: '2020' })); await ev('cars.querySelector("[data-car=\'기아 레이\']").click()'); await wait(150);
    const r = await ev('(()=>{const r=slide.getBoundingClientRect();return[r.left,r.top+r.height/2,r.width]})()'); await settle(); await send('Emulation.setTouchEmulationEnabled', { enabled: true });
    const touch = (type, x) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: r[1] }] });
    await touch('touchStart', r[0] + 26); for (let i = 1; i <= 8; i++) { await touch('touchMove', r[0] + 26 + i * 10); await wait(16); }
    t = await ev(T); ok('미는 중에는 판정 전', t.led === '진입 중', t.led); await shot('04-dragging');
    for (let i = 9; i <= 32; i++) { await touch('touchMove', r[0] + 26 + i * 10); await wait(16); }
    t = await ev(T); ok('천장에서 멈춤', t.led === '입차불가', t.call); ok('손잡이도 멈춤', await ev('slide.querySelector(".thumb").getBoundingClientRect().left < innerWidth*.5')); await touch('touchEnd'); await wait(700); await shot('05-ray');
    // 그해 1위 차가 들어가는 동안에도 손가락이 먼저
    await ev('eraChip.click()'); await until(`app.dataset.cast==='era'`); await touch('touchStart', r[0] + 26); for (let i = 1; i <= 30; i++) { await touch('touchMove', r[0] + 26 + i * 10); await wait(16); } await touch('touchEnd'); await settle();
    t = await ev(T); ok('도중에 밀어도 AI 추천 차로 판정', t.led === '입차불가' && t.who.includes('레이') && !await ev('app.dataset.cast'), t.who);
    // 보내기와 복사
    await ev('window.__s=null;navigator.share=o=>{window.__s=o;return Promise.resolve()};navigator.clipboard.writeText=t=>{window.__c=t;return Promise.resolve()}'); await ev('send.click()'); await wait(100);
    ok('휴대폰에서는 공유 창', await ev(`matchMedia('(pointer: coarse)').matches?!!window.__s&&window.__s.text.includes('레이: 입차불가'):window.__c.includes('레이: 입차불가')`), await ev('JSON.stringify(window.__s||window.__c)'));
    await ev('copy.click()'); await wait(100); console.log(await ev('window.__c')); ok('판정표 복사', await ev(`window.__c.includes('기아 레이, 2020년 허가 건물 입차불가')&&window.__c.includes('출처: GenRank.com')`));
    await ev('country.querySelector("a").click()'); await wait(900); ok('전국 그림으로 내려감', await ev('Math.abs(nation.getBoundingClientRect().top)<40'), await ev('nation.getBoundingClientRect().top')); await shot('26-nation');
  }
  if (on('find')) {
    const C = globalThis.PARKING_CORE, L = C.parsePlaces(raw), DS = L.find(p => p.name === '두산타워'), open = `document.getElementById("find").click()`, type = q => ev(`(()=>{fq.value=${JSON.stringify(q)};fq.oninput({});return [finder.dataset.mode,fnote.textContent,[...flist.querySelectorAll('button')].map(b=>b._p.id+' '+b.querySelector('b').textContent),flist.scrollWidth<=flist.clientWidth]})()`);
    await go(); await ev(open); await wait(700); ok('찾기 창', await ev(`finder.open&&document.activeElement===fq&&fnote.textContent.includes('${say(ALL)}곳')&&fex.children.length===4&&finder.dataset.mode==='set'`), await ev('fnote.textContent')); ok('찾기 창 가로 넘침 없음', (await ev(W)).startsWith('390,390,390,'), await ev(W)); await shot('31-finder');
    let miss = 0, slow = 0; for (const q of ['두산타워', '두산 타워', '장충단로 275', '장충단로275', '중구 을지로6가 18-12', '서울 중구 밀리오레', '역삼동 679', '해운대 센텀', '광주 진월동 259', '경남 창원시청', '테헤란로 152', '부산 부전동', '강남', '신라스테이']) {
      const want = C.findPlaces(L, q), r = await type(q), s = await ev(`(()=>{const t=performance.now();fq.oninput({});return performance.now()-t})()`); slow = Math.max(slow, s);
      if (want.total ? r[0] !== 'list' || !r[1].startsWith(say(want.total) + '곳') || r[2].length !== want.list.length || !r[2][0].startsWith(want.list[0].id) || !r[3] : r[0] !== 'set' || r[2].length) { miss++; console.log(q, r[0], r[1], r[2][0]); }
    }
    ok('검색 14가지가 목록과 같음', !miss); ok('검색이 0.1초 안', slow < 100, slow.toFixed(1) + 'ms');
    ok('이름과 주소 어느 쪽으로도 두산타워', ['두산타워', '두산 타워', '장충단로 275', '장충단로275', '중구 을지로6가 18-12'].every(q => C.findPlaces(L, q).list[0] === DS)); await type('두산'); await wait(100); await shot('32-search');
    t = await type('없는건물이름'); ok('못 찾으면 안내와 때 고르기', t[0] === 'set' && t[1].includes('검색 결과가 없어요') && t[1].includes('허가받은 때') && await ev('fyear.getBoundingClientRect().height>0'), t[1]); await shot('33-none'); t = await type('두'); ok('한 글자는 기다림', t[1] === '두 글자부터 찾아요.');
    await type('두산타워'); await ev(`fq.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))`); ok('엔터로 첫 건물', !await ev('finder.open') && await until(`app.dataset.cast==='era'&&who.textContent==='1995년에 가장 많이 팔린 쏘나타'`), await ev('who.textContent')); await settle(); t = await ev(T);
    ok('고른 건물의 이름, 허가받은 해, 주소', t.place === '두산타워1995년 허가' && t.hash.endsWith(`t=199511&b=${DS.id}`) && await ev(`document.querySelector('#sign text').textContent==='1995년 허가'&&natBody.textContent.includes('동그라미 속 점이 두산타워예요')`), t.hash); await shot('34-building'); await ev('nation.scrollIntoView()'); await wait(200); await shot('35-dot');
    await c.goto('about:blank'); await go(); ok('다시 열면 고른 건물이 남음', (await ev(T)).place === '두산타워1995년 허가');
    await ev(open); await wait(300); ok('고른 건물 정보', await ev(`fsetTitle.textContent==='두산타워'&&fsetNote.textContent==='서울 중구 장충단로 275. 1995년 11월 허가, 기계식 405대.'&&fyear.value==='1995'`), await ev('fsetNote.textContent')); await shot('36-info');
    // 허가받은 때마다 그때 규칙
    const opts = await ev(`[...fyear.options].map(o=>o.value)`), lines = []; for (const z of ['m', 'l']) { await ev(`fsize.querySelector('[data-size=${z}]').click()`); for (const v of opts) { const x = b.eras[eraOf(v)][z], h = await ev(`(()=>{fyear.value='${v}';fyear.onchange({target:fyear});return fhelp.textContent+'|'+fyear.value+'|'+place.textContent})()`); if (!h.includes(`높이 ${say(x.height)} 너비 ${say(x.width)} 길이 ${say(x.length)}mm, 무게 ${say(x.weight)}kg`) || h.split('|')[1] !== v || !h.split('|')[2].startsWith(v.slice(0, 4))) lines.push(v + z + ' ' + h); } }
    ok(`허가받은 때 ${opts.length}가지와 크기 2가지의 제한`, !lines.length && opts.length === 42, lines[0]); await media('light', CALM); await ev('fdone.click()'); await wait(300); ok('대형으로 바꾸면 표지도 바뀜', await ev(`document.querySelector('#sign text').textContent`) === '1989년 허가 대형', await ev(`document.querySelector('#sign text').textContent`));
    // 안내판 숫자
    await ev(open); await wait(200); await ev('fsign.click()'); await wait(150); await ev('custom.querySelector("[name=width]").value="19";custom.querySelector("form").requestSubmit()'); await wait(100); ok('잘못된 폭 안내', (await ev('customError.textContent')).includes('너비는 1,400에서 2,600mm')); await shot('13-dialog');
    await ev('custom.querySelector("[name=width]").value="1,700 mm";custom.querySelector("[name=height]").value="1500";custom.querySelector("form").requestSubmit()'); await settle(); t = await ev(T); ok('안내판 숫자로 보기', t.place === '안내판 1,700×1,500' && t.hash.includes('dim=') && !t.hash.includes('t=') && (await ev('natYear.textContent')).startsWith('입구 안내판 숫자로') && await ev(`document.querySelector('#sign text').textContent==='우리 건물 안내판'&&!document.getElementById('ghost')`), t.hash);
    // 전국 그림에서 해 누르기, 크기 바꾸기
    await ev(`(()=>{const r=plot.getBoundingClientRect();plot.onclick({clientX:r.left+r.width*(2013.5-1983)/44})})()`); await wait(200); ok('해를 누르면 그해 건물', await ev('place.textContent') === '2013년 허가 건물' && (await ev('natYear.textContent')).startsWith(`2013년에 허가받은 ${say(dates.filter(x => x.startsWith('2013')).length)}곳`), await ev('natYear.textContent'));
    await ev(`natSize.querySelector('[data-size=l]').click()`); await wait(200); ok('대형으로 보면', (await ev('natTitle.textContent')).endsWith(NAT(b.models[q0.cars_latest[0].name], 'l')) && (await ev('location.hash')).includes('s=l'), await ev('natTitle.textContent'));
    // 받은 링크의 건물
    await ev('localStorage.removeItem("mine")'); const SM = L.find(p => p.name === '심산빌딩');
    await go(H(EV, '현대 캐스퍼 일렉트릭', { t: '199511', b: DS.id })); await until(`place.textContent.startsWith('두산타워')`); ok('받은 링크의 건물 이름', (await ev(T)).place === '두산타워1995년 허가');
    await go(H(EV, '현대 캐스퍼 일렉트릭', { t: '1995', b: SM.id })); await until(`place.textContent.startsWith('심산빌딩')`); await settle(); t = await ev(T); ok('링크의 때가 틀리면 대장의 때로', t.hash.includes('t=202607') && t.led === '입차가능', t.hash);
    await go(H(EV, '현대 캐스퍼 일렉트릭', { t: '1995', b: '9999999999.1-1' })); await until(`!location.hash.includes('b=')`); t = await ev(T); ok('없는 건물은 버리고 그해로', t.place === '1995년 허가 건물' && !t.hash.includes('b='), t.hash);
  }
  if (on('ask')) {
    // 받은 답변에서 차 찾기: 모든 이름이 제 차로 읽히고, 다른 뜻의 낱말은 차로 세지 않는다
    const { readCars, shortName } = globalThis.PARKING_CORE, read = s => { const r = readCars(b, s); return [r.cars.map(shortName).join(), r.others.join()].join('/'); }, miss = [];
    for (const [n, m] of Object.entries(b.models)) for (const s of [n, ...(/^[A-Z]{1,2}$/.test(shortName(n)) ? [] : [shortName(n)]), ...(m.say || [])]) for (const f of [`${s}, `, `1. **${s}**: 좋아요`, `추천은 ${s}입니다.`]) { const g = readCars(b, f).cars; if (g.length !== 1 || g[0] !== n) miss.push(`${f} -> ${g}`); }
    ok('모든 차 이름을 제 차로 읽음', !miss.length, miss.slice(0, 5).join(' | '));
    for (const [s, want] of [['캐스퍼 일렉트릭과 캐스퍼', '캐스퍼 일렉트릭,캐스퍼/'], ['레이더와 디스플레이, 플레이', '/'], ['레이는 좋고 레이 EV도 좋아요', '레이,레이 EV/'], ['코나 일렉트릭보다 코나가', '코나 일렉트릭,코나/'], ['니로 EV와 니로 하이브리드', '니로 하이브리드/기아 니로 EV'], ['셀토스 EV', '/셀토스 EV'], ['아이오닉5, 아이오닉 6', '아이오닉 5,아이오닉 6/'], ['모델 3개를 비교', '/'], ['모델3와 모델Y', 'Model 3,Model Y/'], ['iX3와 X3', 'BMW iX3,BMW X3/'], ['예산 2천만 원, 3가지', '/'], ['EV30, K55, XC600', '/'], ['ES를 눌러요', '/'], ['https://a.kr/ev3 참고', '/'], ['', '/']]) ok(`읽기 '${s}'`, read(s) === want, read(s));
    await media('light', CALM); await go();
    const L0 = b.eras[0].m, has = L => K.map(k => `askText.textContent.includes('${say(L[k])}')`).join('&&');
    ok('우리 건물 제한을 넣은 질문', await ev(`${has(L0)}&&askText.textContent.startsWith('${q0.text}')`), await ev('askText.textContent')); await ev('ask.scrollIntoView();scrollBy(0,-60)'); await shot('61-ask'); await ev('scrollTo(0,0)');
    await ev(`why.querySelector('a').click()`); await wait(100); ok('첫 화면에서 바로 붙여 넣기 창', await ev(`paste.open&&pasteSum.textContent===''&&!pasteDemo.hidden&&pasteKeep.hidden`));
    await ev('pasteDemo.click()'); ok('이번 주 추천으로 해 보기', await ev(`pasteList.children.length===${q0.cars_latest.length}&&pasteDemo.hidden`) && await ev('pasteSum.textContent') === `${q0.cars_latest.length}대 모두 못 들어가요` && await ev('pasteKeep.textContent') === '다시 물을 질문 복사', await ev('pasteSum.textContent'));
    const mix = '도심에서는 기아 모닝과 레이가 무난하고, 전기차라면 EV4나 캐스퍼 일렉트릭, 세단은 아반떼를 추천해요.'; await ev(`pasteText.value='${mix}';pasteText.oninput()`);
    const want = ['기아 모닝', '기아 레이', '현대 캐스퍼 일렉트릭', '현대 아반떼'].map(n => [n, no(b.models[n], L0)]), fits = want.filter(x => !x[1]).length;
    ok('붙여 넣은 차의 판정이 원본과 같음', JSON.stringify(await ev(`[...pasteList.children].map(l=>[l.firstChild.dataset.car,l.querySelector('.dot').className.includes('no')])`)) === JSON.stringify(want) && await ev('pasteSum.textContent') === `${want.length}대 중 ${fits}대가 들어가요` && await ev('pasteMore.textContent').then(x => x.endsWith('기아 EV4')), await ev('pasteSum.textContent+" "+pasteMore.textContent'));
    ok('붙여 넣은 차 옆 GenRank.com 원문', await ev(`[...pasteList.querySelectorAll('a')].length===4&&[...pasteList.querySelectorAll('a')].every(a=>a.href.startsWith('https://www.genrank.com/ko-kr/e/'))`)); await shot('62-paste');
    await ev('pasteKeep.click()'); ok('들어가는 차만 후보에', await ev(`mineList.children.length===${fits}&&pasteKeep.hidden`)); ok('붙여 넣은 글은 남기지 않음', await ev(`!JSON.stringify({...localStorage}).includes('무난하고')&&!location.href.includes('무난')`));
    await ev(`pasteText.value='좋은 차는 많아요';pasteText.oninput()`); ok('차가 없으면 안내', await ev(`pasteSum.textContent==='판정할 수 있는 차를 찾지 못했어요'&&pasteMore.textContent.includes('${Object.keys(b.models).length}종')&&pasteKeep.hidden`));
    await ev(`pasteText.value='<img src=x onerror=alert(1)> 아반떼';pasteText.oninput()`); ok('글 속 태그를 그리지 않음', await ev(`!paste.querySelector('img')&&pasteList.children.length===1`));
    await ev(`pasteList.querySelector('.go').click()`); await settle(); ok('누르면 입구에 넣어 봄', await ev(`!paste.open&&who.textContent.includes('아반떼')`) && (await ev(T)).led === (no(b.models['현대 아반떼'], L0) ? '입차불가' : '입차가능'), await ev('who.textContent'));
    await ev(`question.value='paste';question.onchange({target:question})`); ok('질문 목록에서도 열림', await ev(`paste.open&&question.value!=='paste'`)); await ev('paste.close()');
    await go(H(EV, '현대 캐스퍼 일렉트릭', { dim: '5000x1700x1500x1400' })); ok('안내판 숫자로도 질문을 만듦', await ev(has({ length: 5000, width: 1700, height: 1500, weight: 1400 })));
    await ev('localStorage.removeItem("mine")'); await size(320, 568); await c.goto('about:blank'); await go(); ok('320 첫 화면 안내 한 줄', await ev('why.getClientRects().length===1&&why.scrollWidth<=why.clientWidth&&src.getBoundingClientRect().height<20'), await ev('[why.scrollWidth,why.clientWidth,src.getBoundingClientRect().height].join()'));
    await ev(`why.querySelector('a').click();pasteText.value='${mix}';pasteText.oninput()`); await wait(100); ok('320 에서도 판정 점이 보임', await ev(`[...pasteList.querySelectorAll('.dot')].every(d=>d.getBoundingClientRect().width>6)`)); ok('320 창 가로 넘침 없음', await ev('paste.scrollWidth<=paste.clientWidth&&document.documentElement.scrollWidth===320')); await shot('63-paste-320'); await size(390, 844);
  }
  if (on('data')) {
    // 모든 질문, 차, 허가 시기, 크기의 화면 판정과 전국 수를 원본과 대조
    let n = 0, wrong = 0, cut = 0; await media('light', CALM); await c.goto(url); await settle();
    const DAY = ['2002', '2007', '2013', '2020', '2026']; if (DAY.some((d, i) => eraOf(d) !== i)) throw Error('시기 대표 해');
    for (const z of ['m', 'l']) for (const [i, d] of DAY.entries()) for (const q of b.questions) {
      const rows = await ev(`(async()=>{const w=new Promise(r=>addEventListener('hashchange',r,{once:true}));location.hash='#'+new URLSearchParams({q:'${q.slug}',t:'${d}'${z === 'l' ? `,s:'l'` : ''}});await w;const L=[...cars.querySelectorAll('[data-car]')].map(c=>[c.dataset.car,c.querySelector('small').textContent,c.querySelector('.dot').className]);return L.concat([[ledText.textContent,srcQ.href,alt.hidden||[...alt.querySelectorAll('small')].every(s=>s.scrollWidth<=s.clientWidth),country.textContent,document.querySelector('#table tbody tr td b').textContent]])})()`), last = rows.pop(), S = b.eras[i][z];
      q.cars_latest.forEach((c, k) => { n++; const x = no(b.models[c.name], S); if (rows[k][0] !== c.name || rows[k][1] !== c.votes + '곳' || rows[k][2].includes('no') !== x) { wrong++; console.log(rows[k], c); } if (!k && ((last[0] === '입차불가') !== x || last[3] !== NATZ(b.models[c.name], z))) { wrong++; console.log(z, d, q.slug, last); } });
      if (!last[1].endsWith('/' + q.slug) || last[4] !== say(S.height)) wrong++; if (!last[2]) { cut++; console.log('잘림', z, d, q.text); }
    }
    ok(`판정 ${n}건이 원본과 일치`, !wrong && n === 10 * b.questions.reduce((a, q) => a + q.cars_latest.length, 0), wrong); ok('대안 설명이 안 잘림', !cut, cut);
  }
  if (on('shots')) {
    const SED = 'vehicles-cars-best-general-3', SUV = 'vehicles-suvs-best-general-4', old = { t: '2020' };
    const V = [['06-width', H(SED, '제네시스 G80', old)], ['07-weight', H('vehicles-ev-best-general-2', '기아 EV6', old)], ['08-length', H(SED, 'BMW 5시리즈', old)], ['09-tight', H(SED, '메르세데스-벤츠 E클래스', old)], ['10-multi', H(SUV, '현대 팰리세이드', old)], ['11-rv', H(SUV, '기아 카니발', { t: '2020', s: 'l' })], ['12-custom', H('vehicles-cars-best-general', '기아 모닝', { dim: '5000x1700x1500x1500' })], ['14-new', H(SUV, '현대 팰리세이드', { t: '2026' })]];
    await media('light', CALM); // 움직임은 touch 묶음에서 본다
    for (const [n, h] of V) { await go(h); ok('폭 ' + n, (await ev(W)).startsWith('390,390,390'), await ev(W)); ok('판정 글자와 책갈피가 안 겹침 ' + n, await ev('(()=>{const r=document.createRange();r.selectNodeContents(big);return r.getBoundingClientRect().right<=keep.getBoundingClientRect().left&&r.getClientRects().length===1})()')); console.log(n, await ev(T)); await shot(n); }
    await media('dark', CALM); await go(); ok('폭 dark', (await ev(W)).startsWith('390,390,390')); await shot('14-dark', true); await media('light', CALM);
    for (const [w, h, n] of [[375, 667, '15-se'], [360, 740, '16-galaxy'], [320, 568, '17-tiny']]) { await size(w, h); await go(); await shot(n); ok(`${w}×${h} 가로 넘침 없음`, (await ev(W)).startsWith(`${w},${w},${w}`), await ev(W)); if (h > 600) ok(`${w}×${h} 밀기 단추가 보임`, await ev(`slide.getBoundingClientRect().bottom<=${h}`), await ev('[slide,app].map(e=>e.getBoundingClientRect().bottom).join()')); }
    await size(844, 390); await go(); ok('가로로 눕혀도 넘침 없음', await ev('document.documentElement.scrollWidth<=innerWidth')); await shot('18-landscape');
    await size(1280, 860, false); await go(); await shot('19-desktop', true); ok('데스크톱 판정과 책갈피', await ev('(()=>{const r=document.createRange();r.selectNodeContents(big);return r.getBoundingClientRect().right<=keep.getBoundingClientRect().left})()')); ok('데스크톱 첫 화면 안에 조작부', await ev('send.getBoundingClientRect().bottom<=860&&document.querySelector(".gauges").getBoundingClientRect().bottom<=860')); ok('데스크톱 가로 넘침 없음', await ev('document.documentElement.scrollWidth<=innerWidth'));
  }
  if (on('states') || on('pages')) {
    const dir = path.join(root, 'docs'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
    let broken = /$^/;
    const srv = http.createServer((q, r) => {
      let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
      if (broken.test(f) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
    }).listen(0, '127.0.0.1');
    await new Promise(r => srv.once('listening', r));
    const base = `http://127.0.0.1:${srv.address().port}/`, load = 'app.dataset.load', stop = () => { srv.close(); srv.closeAllConnections(); };
    try {
      if (on('states')) {
        broken = /bundle\.js$/; await c.goto(base); await wait(400);
        ok('자료가 없으면 오류 안내', await ev(load) === 'error' && await ev('loadTitle.textContent') === '자료를 불러오지 못했어요'); await shot('41-error');
        ok('오류 때 빈 조작부를 숨김', await ev('slide.offsetParent===null&&!retry.hidden'));
        await ev('retry.click()'); await wait(400); ok('여전히 끊겼으면 다시 오류', await ev(load) === 'error');
        broken = /$^/; errs.length = 0; // 일부러 낸 404 는 오류로 세지 않는다
        await ev('retry.click()'); await settle(); t = await ev(T); ok('다시 시도하면 복구', await ev(load) === 'ready' && t.led === '입차불가', t.big);
        await c.goto(base + '?state=error'); await wait(300); ok('?state=error', await ev(load) === 'error');
        await ev('retry.click()'); await wait(700); ok('?state=error 에서 복구', await ev(load) === 'ready');
        await c.goto(base + '?state=empty'); await wait(300); ok('?state=empty 안내', await ev(load) === 'empty' && await ev('loadTitle.textContent') === '표시할 추천 자료가 없어요'); await shot('44-empty');
        await ev('retry.click()'); await wait(700); ok('?state=empty 에서 복구', await ev(load) === 'ready');
        await c.goto(base + '?state=slow'); await wait(900); ok('?state=slow 안내', await ev(load) === 'slow'); await shot('42-slow');
        await wait(4000); ok('느려도 끝내 열림', await ev(load) === 'ready');
        await c.goto(base + '?state=slow'); await wait(600); await ev('retry.click()'); await wait(600); ok('지연 중 다시 시도', await ev(load) === 'ready'); await wait(4000); ok('늦게 온 응답이 화면을 되돌리지 않음', await ev(load) === 'ready' && (await ev(T)).led === '입차불가');
        await media('light', CALM); const first = `#q=${EV}&car=현대+캐스퍼+일렉트릭&t=2002`, fast = async h => { await c.goto(base + h); await until(READY); return ev(T); };
        for (const h of ['#q=없는질문&car=없는차&t=nope', '#%E0%A4%A&&&==', '#q=constructor&car=__proto__&std=toString', '#car=constructor&t=constructor', '#dim=1x2x3x4', '#dim=', '#dim=NaNxInfinityx-1x', '#t=9999', '#t=20021350', '#t=2002&s=zzz', '#t=2002&b=<img src=x onerror=alert(1)>', '#' + 'q='.repeat(3000), '#q=<img src=x onerror=alert(1)>']) { t = await fast(h); ok('잘못된 주소 ' + h.slice(0, 44), t.hash === first && t.led === '입차불가', t.hash === first ? '' : t.hash); }
        for (const [h, want] of [['#std=legacy_medium', 't=2020'], ['#std=legacy_medium_strict', 't=2008'], ['#std=legacy_large_rv', 't=2020&s=l'], ['#std=new_2025_medium', 't=2026']]) { t = await fast(h); ok('예전 링크 ' + h, t.hash.endsWith(want), t.hash); }
        t = await fast('#car=' + encodeURIComponent('기아 모닝')); ok('차만 있는 주소', t.who.includes('모닝') && t.led === '입차가능', t.hash);
        await ev('location.hash="#q=zzz&car=zzz"'); await wait(300); t = await ev(T); ok('열린 뒤 주소가 망가져도 복구', t.hash === first, t.hash);
        // 보내기: 해마다 다른 미리보기 주소, 열면 같은 화면
        await fast(H('vehicles-cars-best-general', '기아 레이', { t: '199511', b: '1114014800.18-12' })); await until(`place.textContent.startsWith('두산타워')`); await ev('navigator.share=undefined;navigator.clipboard.writeText=t=>{window.__c=t;return Promise.resolve()};send.click()'); await wait(100); const sent = await ev('window.__c'), link = sent.split('\n').pop(); console.log(sent);
        ok('보낸 글', sent.startsWith('두산타워(1995년 허가) 기계식 주차타워에 AI 추천 차를 넣어 봤어요.\n레이: 입차불가, ') && link.startsWith(base + 'y/1995/#')); await c.goto(link); await until(`location.pathname==='/'&&document.getElementById('place')&&place.textContent.startsWith('두산타워')`); await settle(); t = await ev(T); ok('받은 사람이 열면 같은 화면', t.place === '두산타워1995년 허가' && t.who.includes('레이') && t.led === '입차불가', t.hash);
        // 건물 목록을 못 받을 때
        await ev('localStorage.removeItem("mine")'); await fast(''); broken = /buildings\.js$/; await ev('caches.keys().then(l=>Promise.all(l.map(k=>caches.open(k).then(c=>c.keys().then(r=>Promise.all(r.filter(x=>x.url.includes("buildings")).map(x=>c.delete(x))))))))'); await ev('document.getElementById("find").click()'); await wait(500); ok('건물 목록을 못 받으면 안내', await ev(`fnote.textContent.includes('받지 못했어요')&&!!fnote.querySelector('.again')`), await ev('fnote.textContent')); await shot('43-nolist');
        await ev('fnote.querySelector(".again").click()'); await wait(400); ok('그래도 때는 고를 수 있음', await ev(`fnote.textContent.includes('허가받은 때를 고르면')&&fyear.getBoundingClientRect().height>0`)); broken = /$^/; errs.length = 0;
        await ev('finder.close();document.getElementById("find").click()'); await until(`fnote.textContent.includes('곳에서 찾아요')`); await ev(`fq.value='두산타워';fq.oninput({})`); await until(`flist.children.length>0`); ok('이어지면 다시 찾음', await ev('flist.children.length===1')); await ev('flist.querySelector("button").click()'); await wait(200);
        // 신호가 끊긴 뒤에도 열림
        ok('이 브라우저에 남김', await until(`caches.keys().then(async l=>l.length===1&&(await (await caches.open(l[0])).keys()).filter(r=>/styles|core|app|bundle|buildings/.test(r.url)).length===5)`, 6000)); stop(); await c.goto(base); await settle(); t = await ev(T); ok('신호가 끊겨도 열림', t.place === '두산타워1995년 허가' && t.led === '입차불가', t.place);
        await ev('document.getElementById("find").click()'); await wait(300); await ev(`fq.value='밀리오레';fq.oninput({})`); await wait(200); ok('신호가 끊겨도 건물 찾기', await ev('flist.children.length===1')); errs.length = 0;
      }
      if (on('pages')) {
        const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]), Y = +b.nation.asof.slice(0, 4) - 1982, SUM = 1 + b.cats.length + b.questions.length + Object.keys(b.models).length + Y;
        const files = walk(dir).filter(f => f.endsWith('index.html')), rel = f => path.relative(dir, path.dirname(f)).replace(/\\/g, '/'), list = files.map(f => ({ p: rel(f) ? rel(f) + '/' : '', f, h: fs.readFileSync(f, 'utf8') })), under = d => list.filter(x => x.p.startsWith(d));
        const get = (h, r) => (h.match(r) || [])[1], uniq = (n, r) => { const v = list.map(x => get(x.h, r)); ok(`${n} ${SUM}개가 모두 다름`, v.every(Boolean) && new Set(v).size === SUM); };
        ok('페이지 수', list.length === SUM && under('c/').length === b.cats.length && under('q/').length === b.questions.length && under('car/').length === Object.keys(b.models).length && under('y/').length === Y, list.length);
        uniq('title', /<title>(.*?)<\/title>/); uniq('description', /name="description" content="(.*?)"/); uniq('canonical', /rel="canonical" href="(.*?)"/); uniq('og:image', /property="og:image" content="(.*?)"/);
        const site = get(list.find(x => !x.p).h, /rel="canonical" href="(.*?)"/), wrongs = [];
        for (const { p, f, h } of list) {
          for (const k of ['og:title', 'og:description', 'og:url', 'twitter:card', 'twitter:image']) if (!h.includes(`"${k}"`)) wrongs.push(p + ' ' + k);
          try { if (!JSON.parse(get(h, /ld\+json">(.*?)<\/script>/s))['@graph'].length) throw 0; } catch { wrongs.push(p + ' JSON-LD'); }
          const png = path.join(dir, get(h, /og:image" content="(.*?)"/).slice(site.length)), d = fs.existsSync(png) && fs.readFileSync(png);
          if (!d || d.readUInt32BE(16) !== 1200 || d.readUInt32BE(20) !== 630) wrongs.push(p + ' og 그림');
          for (const [, l] of h.matchAll(/(?:href|src)="([^"#]*?)(?:#[^"]*)?"/g)) if (l && !/^(https?:|data:)/.test(l)) { let t = path.join(path.dirname(f), l.split('?')[0]); if (l.endsWith('/')) t = path.join(t, 'index.html'); if (!fs.existsSync(t)) wrongs.push(p + ' 끊긴 링크 ' + l); }
          if (/undefined|NaN|\[object/.test(h.replace(/<script.*?<\/script>/gs, ''))) wrongs.push(p + ' 빈 값');
        }
        ok('메타, JSON-LD, 공유 그림, 내부 링크', !wrongs.length, wrongs.slice(0, 5).join(' / '));
        const first = list.find(x => !x.p).h.replace(/<script.*?<\/script>/gs, ''), wk = b.meta.latest_week.split('-').map(Number), week = `${wk[0]}년 ${wk[1]}월 ${wk[2]}일 주`;
        ok('첫 HTML 에 출처, 측정 주, 판정, 전국 수', first.includes('출처: <a href="https://www.genrank.com/ko-kr/q/') && first.includes(week + ' 측정') && first.includes('천장에 25mm 걸려요') && first.includes(NATZ(b.models[q0.cars_latest[0].name], 'm')) && first.includes(b.meta.nation_fail_4w.m + '%') && (first.match(/<td/g) || []).length > 20);
        ok(`질문 ${b.questions.length}개 원문 링크`, b.questions.every(q => first.includes(`href="https://www.genrank.com/ko-kr/q/${q.slug}"`)));
        ok('모든 페이지에 출처와 측정 주', list.every(x => /출처: (<a [^>]*>)?GenRank\.com/.test(x.h) && /href="https:\/\/www\.genrank\.com\/ko-kr\/(q|e|c)\//.test(x.h) && x.h.includes(week))); ok('건축물대장 출처', list.every(x => x.h.includes('https://www.data.go.kr/data/15044720/fileData.do')));
        const locs = [...fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(x => x[1]);
        ok('sitemap 이 페이지와 같음', locs.length === SUM && list.every(x => locs.includes(site + x.p))); ok('robots.txt', fs.readFileSync(path.join(dir, 'robots.txt'), 'utf8').includes(site + 'sitemap.xml'));
        const ver = get(first, /data-v="(\w+)"/) || get(list.find(x => !x.p).h, /data-v="(\w+)"/); ok('배포본이 소스와 같음', ['styles.css', 'core.js', 'app.js', 'data/bundle.js', 'data/buildings.js'].every(f => fs.readFileSync(path.join(dir, f), 'utf8') === fs.readFileSync(path.join(root, 'web', f), 'utf8')) && fs.readFileSync(path.join(dir, 'sw.js'), 'utf8') === fs.readFileSync(path.join(root, 'web/sw.js'), 'utf8').replace('__V__', ver));
        ok('모든 페이지가 같은 판을 부름', list.every(x => [...x.h.matchAll(/(?:styles\.css|core\.js|app\.js)\?v=(\w+)/g)].every(m => m[1] === ver) && x.h.includes('styles.css?v=')), ver);
        const icons = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.webmanifest'), 'utf8')).icons.concat({ src: 'icon-180.png', sizes: '180x180' }); ok('홈 화면 아이콘', icons.every(i => { const d = fs.readFileSync(path.join(dir, i.src)); return `${d.readUInt32BE(16)}x${d.readUInt32BE(20)}` === i.sizes; }));
        // 정적 페이지의 판정과 전국 수
        const LIM = b.eras.at(-2).m; let wrong = 0; const dots = s => [...s.matchAll(/class="dot (\w+)"/g)].map(x => x[1] === 'no'), sect = (h, a) => h.split(`<h2>${a}`)[1].split('<h2>')[0];
        const groups = z => { const l = []; b.eras.forEach((e, i) => { const p = l.at(-1); if (p && K.every(k => p.L[k] === e[z][k])) p.n += PLACES[i]; else l.push({ L: e[z], n: PLACES[i] }); }); return l; }, RULES = [...groups('m'), ...groups('l')];
        for (const q of b.questions) { const h = under('q/').find(x => x.p === `q/${q.slug}/`).h, tb = dots(h.match(/<tbody>.*?<\/tbody>/s)[0]), nat = [...sect(h, '전국 기계식 주차 건물').matchAll(/대형으로 보면 ([\d,]+)곳<\/small><\/span><b>([\d,]+)곳/g)]; q.cars_latest.forEach((x, i) => { const m = b.models[x.name]; if (tb[i] !== no(m, LIM) || nat[i][2] !== say(fitsIn(m, 'm')) || nat[i][1] !== say(fitsIn(m, 'l'))) wrong++; }); if (tb.length !== q.cars_latest.length) wrong++; }
        for (const x of under('car/')) { const m = b.models[get(x.h, /<h1>(.*?),<br>/)], v = dots(sect(x.h, '허가받은 때마다 판정')); if (v.length !== RULES.length || RULES.some((r, i) => v[i] !== no(m, r.L)) || !x.h.includes(`<b>${NATZ(m, 'm')}.</b>`) || !x.h.includes(`대형으로 보면 ${say(fitsIn(m, 'l'))}곳`)) { wrong++; console.log(x.p); } }
        for (const x of under('y/')) { const y = x.p.slice(2, 6), e = b.eras[eraOf(y)].m, fit = Object.values(b.models).filter(m => !no(m, e)).length, n = dates.filter(t => y === '1983' ? t.slice(0, 4) <= y : t.slice(0, 4) === y).length, v = dots(sect(x.h, '질문마다')); if (!x.h.includes(`${Object.keys(b.models).length}종 중 ${fit}종`) || !x.h.includes(`전국 ${say(n)}곳이`) || !x.h.includes(`<h2>들어가는 AI 추천 차 ${fit}종`) || b.questions.some((q, i) => v[i] !== no(b.models[q.cars_latest[0].name], e))) { wrong++; console.log(x.p, fit, n); } }
        ok('정적 페이지 판정과 전국 수가 원본과 같음', !wrong, wrong);
        const wide = []; for (const { p } of list) { await c.goto(base + p); if (await ev('document.documentElement.scrollWidth') > 390) wide.push(p); } ok(`${SUM}페이지 가로 넘침 없음`, !wide.length, wide.join());
        await c.goto(base + `q/${EV}/`); await shot('51-question', true); await media('dark'); await c.goto(base + 'car/kia-ev6/'); await shot('52-car-dark', true); await media('light'); await c.goto(base + 'y/1995/'); await shot('53-year', true); await c.goto(base + 'c/products-vehicles-ev/'); await shot('54-category', true);
        await c.goto(base + 'y/1995/'); await ev('document.querySelector(".cta").click()'); await until(`document.getElementById('place')`); await settle(); t = await ev(T); ok('해 페이지에서 앱으로', t.place === '1995년 허가 건물' && t.led === '입차불가', t.hash);
        await c.goto(base + 'car/kia-ev6/'); await ev('document.querySelector(".cta").click()'); await until(`document.getElementById('place')`); await settle(); t = await ev(T); ok('차 페이지에서 앱으로', t.who.includes('EV6') && t.led === '입차불가' && t.place === '2020년 허가 건물', t.call);
        await c.goto(base); await settle(); ok('배포본 첫 화면', (await ev(T)).led === '입차불가' && await ev('document.querySelectorAll(".links a").length') === 2 * b.cats.length + 2 * b.questions.length + Object.keys(b.models).length + Y);
      }
    } finally { stop(); }
  }
  ok('콘솔 오류 없음', !errs.length, errs.join('|'));
} finally { await c.close(); }
console.log(bad ? `실패 ${bad}건` : '모두 통과'); process.exit(bad ? 1 : 0);
