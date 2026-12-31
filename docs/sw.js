/* 한 번 열면 신호가 약한 주차장 앞에서도 열리게 받은 파일을 이 브라우저에 남긴다. 판 번호는 scripts/build_pages.mjs 가 채운다 */
const V = '0a55b097b5', C = 'ipchabulga-' + V, CORE = ['./', ...['styles.css', 'core.js', 'app.js', 'data/bundle.js'].map(f => `${f}?v=${V}`)];
addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('ipchabulga-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url), fixed = u.searchParams.get('v') === V; // 판 번호가 붙은 파일은 바뀌지 않는다
  if (e.request.method !== 'GET' || u.origin !== location.origin || !(fixed || e.request.mode === 'navigate')) return;
  const key = fixed ? u.href : u.origin + u.pathname, box = caches.open(C);
  const net = async () => { const r = await fetch(e.request); if (r.ok) await (await box).put(key, r.clone()); return r; };
  const work = box.then(c => c.match(key)).then(hit => {
    if (!hit) return net();
    if (fixed) return hit;
    const fresh = net().catch(() => hit); // 새 화면을 먼저 받고, 3초 안에 안 오거나 끊겼으면 남겨 둔 화면을 연다
    e.waitUntil(fresh); return Promise.race([fresh, new Promise(ok => setTimeout(ok, 3000, hit))]);
  });
  e.respondWith(work);
});
