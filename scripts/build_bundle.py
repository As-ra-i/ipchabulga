"""data/answers/(GenRank.com API 응답)와 data/specs.json(제원, 규격)으로 앱 자료 data/bundle.json 을 만든다."""
import collections, json, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
load = lambda p: json.loads((R / p).read_text())
got, spec = load('data/collected.json'), load('data/specs.json')
S, specs, weeks = spec['standards'], spec['models'], got['weeks']
last, before = weeks[-1], weeks[-2]
alias = {a: n for n, m in specs.items() for a in [n, *m.get('aliases', [])]}
over = lambda m, s: any(m[k] > s[k] for k in ('height', 'width', 'length', 'weight'))


def votes(week):
    """AI 한 곳이 같은 차를 여러 번 말해도 한 번. 동률이면 답변에서 더 앞에 나온 차가 먼저다."""
    n, place = collections.Counter(), collections.defaultdict(list)
    for r in week['responses']:
        best = {}
        for name, rank in r['entities']:
            if name in alias: best[alias[name]] = min(rank, best.get(alias[name], 9999))
        for car, rank in best.items(): n[car] += 1; place[car].append(rank)
    return [{'name': c, 'votes': v} for c, v in sorted(n.items(), key=lambda x: (-x[1], sum(place[x[0]]) / x[1], x[0]))]


ok = total = known = 0; hits, fail, unknown = collections.Counter(), collections.Counter(), collections.Counter(); questions = []
for slug in load('data/questions.json'):
    q = load(f'data/answers/{slug}.json'); W = q['weeks']
    for w in weeks:
        for r in W[w]['responses']:
            ok += 1; hits.update(r['hits'])
            for name, _ in r['entities']:
                total += 1
                if name not in alias:
                    if w == last: unknown[name] += 1
                    continue
                known += 1
                for k, s in S.items(): fail[k] += over(specs[alias[name]], s)
    cars = votes(W[last])
    if not cars: print('제원을 확인한 추천 차가 없어 이번 판에서 뺀 질문:', q['text']); continue
    questions.append({'slug': slug, 'text': q['text'],
        'ok_4w': sum(len(W[w]['responses']) for w in weeks), 'mech_4w': sum('기계식' in r['hits'] for w in weeks for r in W[w]['responses']),
        'ok_latest': len(W[last]['responses']), 'cars_latest': cars, 'cars_prev': votes(W[before])})
first = {k: sum(over(specs[q['cars_latest'][0]['name']], s) for q in questions) for k, s in S.items()}
b = {'meta': {'source': 'https://www.genrank.com', 'collected_at': got['collected_at'], 'weeks': weeks, 'latest_week': last, 'prev_week': before,
        'total_questions': len(questions), 'total_models': len(specs), 'total_ok_responses': ok, 'kw_hits': dict(hits),
        'matched_mentions_4w': known, 'total_mentions_4w': total, 'coverage_4w': round(known / total * 100, 1),
        'fail_rates_4w': {k: round(fail[k] / known * 100, 1) for k in S}, 'fail_counts_4w': {k: f'{fail[k]}/{known}' for k in S},
        'rank1_fail_latest': {k: f'{first[k]}/{len(questions)}' for k in S}},
    'standards': S, 'models': {n: {k: v for k, v in m.items() if k != 'aliases'} for n, m in specs.items()}, 'questions': questions}
(R / 'data/bundle.json').write_text(json.dumps(b, ensure_ascii=False, indent=1) + '\n')
(R / 'web/data/bundle.js').write_text('window.PARKING_BUNDLE = ' + json.dumps(b, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(json.dumps(b['meta'], ensure_ascii=False))
print('제원이 없는 추천(많은 순):', ', '.join(f'{n} {c}' for n, c in unknown.most_common(8)))
