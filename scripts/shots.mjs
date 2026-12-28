// 눈으로 볼 캡처를 찍는다: node scripts/shots.mjs <폴더> [first|finder|small|desktop|dark] (검사는 check.mjs). 묶음마다 크롬을 따로 띄워 동시에 돌려도 된다
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
import { openChrome, wait } from './chrome.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.resolve(process.argv[2]), part = process.argv[3], P = ['first', 'finder', 'small', 'desktop', 'dark']; fs.mkdirSync(out, { recursive: true });
const c = await openChrome(9361 + P.indexOf(part)), url = pathToFileURL(path.join(root, 'web/index.html')).href, on = n => !part || part === n, shot = (n, full) => c.shot(path.join(out, n + '.png'), full);
const settle = async () => { for (let i = 0; i < 60; i++) { await wait(100); if (await c.ev(`app.dataset.load==='ready'&&!app.dataset.cast&&app.dataset.v!=='wait'`)) break; } await wait(500); };
const open = async (w, h, mobile = true) => { await c.size(w, h, mobile); await c.goto(url); };
try {
  await c.media(['prefers-color-scheme', 'light']);
  if (on('first')) {
    await open(390, 844); for (const [n, ms] of [['a0', 300], ['a1', 350], ['a2', 450], ['a3', 600]]) { await wait(ms); await shot(n); }
    await settle(); await shot('b-final'); await shot('c-full', true);
    console.log('넘침', await c.ev(`[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>391&&!e.closest('.cars,svg')).map(e=>(e.id||e.className||e.tagName)+' '+Math.round(e.getBoundingClientRect().right)).slice(0,12).join()`), await c.ev(`JSON.stringify([innerWidth,document.documentElement.scrollWidth,app.getBoundingClientRect().bottom,stage.clientHeight])`));
  }
  if (on('finder')) {
    await open(390, 844); await settle(); await c.ev('document.getElementById("find").click()'); await wait(900); await shot('d-finder');
    await c.ev(`fq.value='두산';fq.oninput({})`); await wait(200); await shot('e-search'); await c.ev(`fq.value='없는건물';fq.oninput({})`); await wait(200); await shot('f-none');
    await c.ev(`fq.value='장충단로 275';fq.oninput({});flist.querySelector('button').click()`); await wait(700); await shot('g-pick'); await settle(); await shot('h-building'); await c.ev(`[...cars.querySelectorAll('.chip')].pop().click()`); await settle(); await shot('h-nation', true);
  }
  if (on('small')) { await open(375, 667); await settle(); await shot('i-se'); console.log('SE', await c.ev(`[slide.getBoundingClientRect().bottom,app.getBoundingClientRect().bottom,stage.clientHeight].join()`)); }
  if (on('desktop')) { await open(1280, 860, false); await settle(); await shot('j-desktop', true); }
  if (on('dark')) { await c.media(['prefers-color-scheme', 'dark']); await open(390, 844); await settle(); await shot('k-dark', true); }
  if (c.errs.length) console.log(part, '오류', c.errs.join('\n'));
} finally { await c.close(); }
