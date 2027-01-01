// 헤드리스 크롬을 CDP 로 다루는 작은 도우미. 설치할 패키지가 없다.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const BIN = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const wait = ms => new Promise(r => setTimeout(r, ms));
export async function openChrome(port) {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'pk-'));
  const ch = spawn(BIN, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--disable-features=BackForwardCache', '--disable-ipc-flooding-protection', 'about:blank'], { stdio: 'ignore' });
  let ws;
  for (let i = 0; i < 60 && !ws; i++) { await wait(150); try { const t = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); ws = new WebSocket(t.find(x => x.type === 'page').webSocketDebuggerUrl); } catch {} }
  await new Promise(r => ws.onopen = r);
  let id = 0; const wq = {}, errs = [], once = {};
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id) { wq[d.id]?.(d.result ?? { error: d.error }); delete wq[d.id]; }
    else if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description);
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type !== 'log') errs.push(d.params.args.map(a => a.value).join(' '));
    else if (d.method === 'Log.entryAdded') errs.push(d.params.entry.text + ' ' + (d.params.entry.url || ''));
    else if (once[d.method]) { once[d.method](); delete once[d.method]; }
  };
  const send = (method, params = {}) => new Promise(r => { wq[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception.description); return r.result.value; };
  for (const d of ['Page', 'Runtime', 'Log']) await send(d + '.enable');
  return {
    send, ev, errs,
    size: (w, h, mobile = true, dpr = 2) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile }),
    media: (...f) => send('Emulation.setEmulatedMedia', { features: f.map(([name, value]) => ({ name, value })) }),
    goto: async url => { // 빈 화면의 load 신호를 다음 페이지 것으로 착각하지 않게 둘 다 기다린다
      for (const u of ['about:blank', url]) { const p = new Promise(r => once['Page.loadEventFired'] = r); await send('Page.navigate', { url: u }); await p; }
    },
    shot: async (file, full) => {
      const o = full ? { captureBeyondViewport: true, clip: { x: 0, y: 0, width: await ev('innerWidth'), height: await ev('document.documentElement.scrollHeight'), scale: 1 } } : {};
      fs.writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', o)).data, 'base64'));
    },
    close: async () => { ws.close(); ch.kill(); await wait(400); try { fs.rmSync(prof, { recursive: true, force: true }); } catch {} },
  };
}
