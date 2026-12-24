"""GenRank.com API 에서 질문 20개의 주간 응답을 받아 data/answers/ 에 저장한다.

  python3 scripts/collect.py          최근 4주 가운데 아직 없는 주만 받는다
  python3 scripts/collect.py --check  새 주가 있는지만 본다 (있으면 종료 코드 10)
  python3 scripts/collect.py --all    4주를 모두 다시 받는다

쓰는 경로
  GET https://www.genrank.com/api/v2/runs
  GET https://www.genrank.com/api/v2/questions/{slug}/results

키는 환경 변수 GENRANK_API_KEY, 없으면 macOS 키체인(genrank-api)에서 읽는다. 출력하거나 저장하지 않는다.
"""
import json, os, pathlib, subprocess, sys, time, urllib.error, urllib.parse, urllib.request

API = 'https://www.genrank.com/api/v2'
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'data/answers'
WORDS = ['주차장', 'mm', 'kg', '기계식', '중량', '전폭', '전고']  # 답변에 나왔는지 셀 낱말
WEEKS = 4


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a): return None  # 키가 다른 주소로 따라가지 않게 한다


def api_key():
    k = os.environ.get('GENRANK_API_KEY', '').strip()
    if not k and sys.platform == 'darwin':
        k = subprocess.run(['/usr/bin/security', 'find-generic-password', '-s', 'genrank-api', '-w'], capture_output=True, text=True).stdout.strip()
    if not k: sys.exit('GENRANK_API_KEY 가 없어요.')
    return k


def get(path, key, **query):
    url = f'{API}{path}?{urllib.parse.urlencode(query)}'
    req = urllib.request.Request(url, headers={'Authorization': 'Bearer ' + key, 'Accept': 'application/json', 'User-Agent': 'ipchabulga/1.0'})
    opener = urllib.request.build_opener(NoRedirect)
    for left in (2, 1, 0):
        try:
            with opener.open(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 429: sys.exit('호출 한도에 닿아 멈췄어요. 받은 주는 저장돼 있어 다음에 이어서 받아요.')
            if e.code < 500 or not left: sys.exit(f'{path}: HTTP {e.code}')
        except (urllib.error.URLError, TimeoutError):
            if not left: sys.exit(f'{path}: 연결하지 못했어요.')
        time.sleep(5)


def latest_weeks(key):
    runs = get('/runs', key, language='ko', weeks=8)['runs']
    done = {r['week_start'] for r in runs if r['scope'] == 'national' and r['language'] == 'ko' and r['status'] == 'completed'}
    return sorted(done)[-WEEKS:]


def reduce(body, slug, week):
    """응답에서 판정에 쓰는 것만 남긴다. 답변 원문은 저장하지 않고 GenRank.com 으로 연결한다."""
    if body['question']['slug'] != slug or body['week_start'] != week: sys.exit(f'{slug} {week}: 다른 응답이 왔어요.')
    rows = []
    for r in body['responses']:
        if r['status'] != 'ok': continue
        cars = sorted((e['rank'], e['name']) for e in r['entities'] if e['role'] == 'answer')
        rows.append({'model_id': r['model_id'], 'entities': [[n, k] for k, n in cars], 'hits': [w for w in WORDS if w in r['response_text']]})
    if not rows: sys.exit(f'{slug} {week}: 답변이 비어 있어요. 기존 자료를 그대로 둬요.')
    return {'methodology_version': body['methodology_version'], 'models': [m['name'] for m in body['models']], 'responses': rows}


def main():
    key = api_key(); weeks = latest_weeks(key); again = '--all' in sys.argv
    files = {s: OUT / f'{s}.json' for s in json.loads((ROOT / 'data/questions.json').read_text())}
    have = {s: json.loads(f.read_text()) if f.exists() else {'weeks': {}} for s, f in files.items()}
    todo = [(s, w) for s in files for w in weeks if again or w not in have[s]['weeks']]
    print(f'최근 측정 주 {weeks[-1]}, 받을 응답 {len(todo)}개')
    if '--check' in sys.argv: sys.exit(10 if todo else 0)
    for i, (s, w) in enumerate(todo):
        if i: time.sleep(2.1)  # 1분에 30번까지
        body = get(f'/questions/{s}/results', key, language='ko', week=w)
        d = have[s]; d['slug'], d['text'] = s, body['question']['text']
        d['weeks'][w] = reduce(body, s, w)
        d['weeks'] = {k: d['weeks'][k] for k in sorted(d['weeks'])}
        OUT.mkdir(parents=True, exist_ok=True)
        files[s].write_text(json.dumps({'slug': s, 'text': d['text'], 'weeks': d['weeks']}, ensure_ascii=False, indent=1) + '\n')
    if todo: (ROOT / 'data/collected.json').write_text(json.dumps({'collected_at': time.strftime('%Y-%m-%d', time.gmtime(time.time() + 9 * 3600)), 'weeks': weeks}) + '\n')


if __name__ == '__main__': main()
