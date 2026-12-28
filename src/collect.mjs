// GenRank.com API 에서 자동차 추천 질문 20개의 주간 응답을 받아 data/answers/ 에 저장한다. 화면의 추천 차와 비율은 모두 이 응답에서 나온다.
//   node src/collect.mjs          최근 4주 가운데 아직 없는 주만 받는다
//   node src/collect.mjs --check  새 주가 있는지만 본다 (있으면 종료 코드 10)
//   node src/collect.mjs --all    4주를 모두 다시 받는다
import fs from 'node:fs';
import path from 'node:path';
import { fetchRuns, fetchQuestionResults } from './genrank-api.mjs';

const DATA = process.env.DATA_DIR || path.join(import.meta.dirname, '../data'), OUT = path.join(DATA, 'answers');
const WORDS = ['주차장', 'mm', 'kg', '기계식', '중량', '전폭', '전고']; // 답변에 나왔는지 셀 낱말
const WEEKS = 4, has = f => process.argv.includes(f), read = f => JSON.parse(fs.readFileSync(f, 'utf8'));

async function latestWeeks() {
  const { runs } = await fetchRuns();
  return [...new Set(runs.filter(r => r.scope === 'national' && r.language === 'ko' && r.status === 'completed').map(r => r.week_start))].sort().slice(-WEEKS);
}

// '주차'가 들어간 문장(표는 한 줄)만 골라 꾸밈 기호와 주소를 뺀다
const parking = t => t.split(/\n+|(?<=[.!?])\s+/).filter(s => s.includes('주차'))
  .map(s => s.replace(/\[([^\]]*)\]\(\S*?\)+/g, '$1').replace(/\[\d+\]/g, '').replace(/\*\*|`/g, '').replace(/^[\s#>*•-]+/, '').replace(/\s+/g, ' ').trim());

// 판정에 쓰는 것만 남긴다. 답변은 '주차'가 들어간 문장만 남기고, 전문은 GenRank.com 으로 연결한다.
function reduce(body, slug, week) {
  if (body.question.slug !== slug || body.week_start !== week) throw new Error(`${slug} ${week}: 다른 응답이 왔어요.`);
  const responses = body.responses.filter(r => r.status === 'ok').map(r => ({
    model_id: r.model_id,
    entities: r.entities.filter(e => e.role === 'answer').sort((a, b) => a.rank - b.rank || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)).map(e => [e.name, e.rank, e.id]),
    hits: WORDS.filter(w => r.response_text.includes(w)),
    parking: parking(r.response_text),
  }));
  if (!responses.length) throw new Error(`${slug} ${week}: 답변이 비어 있어요. 기존 자료를 그대로 둬요.`);
  return { methodology_version: body.methodology_version, models: body.models.map(m => m.name), responses };
}

async function main() {
  const weeks = await latestWeeks(), have = {}, todo = [];
  if (!weeks.length) throw new Error('측정이 끝난 주를 찾지 못했어요.');
  for (const slug of read(path.join(DATA, 'questions.json'))) {
    const f = path.join(OUT, `${slug}.json`); have[slug] = fs.existsSync(f) ? read(f) : { weeks: {} };
    for (const w of weeks) if (has('--all') || !have[slug].weeks[w]) todo.push([slug, w]);
  }
  console.log(`최근 측정 주 ${weeks.at(-1)}, 받을 응답 ${todo.length}개`);
  if (has('--check')) { process.exitCode = todo.length ? 10 : 0; return; }
  for (const [i, [slug, week]] of todo.entries()) {
    if (i) await new Promise(r => setTimeout(r, 2100)); // 1분에 30번까지
    const body = await fetchQuestionResults(slug, week), all = { ...have[slug].weeks, [week]: reduce(body, slug, week) };
    have[slug] = { slug, text: body.question.text, weeks: Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1))) };
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, `${slug}.json`), JSON.stringify(have[slug], null, 1) + '\n');
  }
  if (todo.length) fs.writeFileSync(path.join(DATA, 'collected.json'), JSON.stringify({ collected_at: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), weeks }) + '\n');
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
