// GenRank.com API v2 호출. 키는 환경 변수 GENRANK_API_KEY, 없으면 macOS 키체인(genrank-api)에서 읽고 출력하거나 저장하지 않는다.
import { execFileSync } from 'node:child_process';

function apiKey() {
  let k = (process.env.GENRANK_API_KEY || '').trim();
  if (!k && process.platform === 'darwin') {
    try { k = execFileSync('/usr/bin/security', ['find-generic-password', '-s', 'genrank-api', '-w'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {}
  }
  if (!k) throw new Error('GENRANK_API_KEY 가 없어요.');
  return k;
}

async function getJSON(url) {
  for (let left = 2; ; left--) {
    let res;
    try {
      // redirect: 'error' 는 키가 다른 주소로 따라가지 않게 한다
      res = await fetch(url, { headers: { Authorization: `Bearer ${apiKey()}`, Accept: 'application/json', 'User-Agent': 'ipchabulga/1.0' }, redirect: 'error', signal: AbortSignal.timeout(30000) });
    } catch (e) {
      if (!left) throw new Error(`GenRank.com API 에 연결하지 못했어요. ${e.message}`);
    }
    if (res?.ok) return res.json();
    if (res?.status === 429) throw new Error('호출 한도에 닿아 멈췄어요. 받은 주는 저장돼 있어 다음에 이어서 받아요.');
    if (res && (res.status < 500 || !left)) throw new Error(`GenRank.com API: HTTP ${res.status}`);
    await new Promise(r => setTimeout(r, 5000));
  }
}

/** 측정이 끝난 주 목록 */
export function fetchRuns() {
  return getJSON('https://www.genrank.com/api/v2/runs?language=ko&weeks=8');
}

/** 질문 하나의 그 주 AI 답변: 추천된 차 이름과 순서, 답변 글 */
export function fetchQuestionResults(slug, week) {
  return getJSON(`https://www.genrank.com/api/v2/questions/${encodeURIComponent(slug)}/results?language=ko&week=${week}`);
}
