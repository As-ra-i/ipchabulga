"""data/answers/(GenRank.com API 응답), specs.json(제원, 규칙), buildings.json(전국 기계식 주차 건물 집계), years.json(연도별 1위 차), names.json(받은 답변에서 차를 찾을 때 쓰는 다른 이름)으로 앱 자료 data/bundle.json 을 만든다."""
import collections, json, pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
load = lambda p: json.loads((R / p).read_text())
got, spec, land, years = load('data/collected.json'), load('data/specs.json'), load('data/buildings.json'), load('data/years.json')
names = load('data/names.json')                                                # 붙여 넣은 답변에서 차를 찾을 이름. 추천 횟수 집계에는 쓰지 않는다
cats = load('data/categories.json')                                            # GenRank.com 에서 질문이 속한 카테고리 페이지
ERAS, specs, weeks = spec['eras'], spec['models'], got['weeks']
RULES = [(size, i) for size in 'ml' for i in range(len(ERAS))]                # 크기와 허가 시기마다의 제한
OLD = ERAS[-2]['m']                                                            # 새 규칙 전까지 가장 넉넉했던 중형 기준(2016-04-12 ~ 2026-03-30)
last, before = weeks[-1], weeks[-2]
alias = {a: n for n, m in specs.items() for a in [n, *m.get('aliases', [])]}
over = lambda m, s: any(m[k] > s[k] for k in ('height', 'width', 'length', 'weight'))


# '주차가 편하다'는 칭찬과 그 말을 들은 차. 같은 문장에 차 이름이 있을 때만 세고, 할인, 타고 내리기, 예로 든 차는 세지 않는다.
PRAISE = re.compile(r'주차[^.|]{0,24}?(편하|편해|편한|편합|편리|편의성|쉽|쉬|수월|유리|(?<!이)용이|부담이 적|부담도 적|부담 없|부담을 (?:줄|덜)|스트레스 적|다루기)')
BRANDS = {n.split()[0] for n in specs}
short = lambda n: n.split(' ', 1)[1] if n.split()[0] in BRANDS and ' ' in n else n
AI = {'anthropic/': 'Claude', 'google/': '제미나이', 'openai/': 'GPT', 'serpapi/google-ai-overview': '구글 AI 개요', 'serpapi/naver-ai-mode': '네이버 AI 탭', 'serpapi/naver-ai-overview': '네이버 AI 브리핑'}
ai = lambda r: next(v for k, v in AI.items() if r['model_id'].startswith(k))
def praised(r, text):
    spots = []
    m = PRAISE.search(text)
    if not m or '타고 내리' in text or '예:' in text: return set()
    names = {s: alias[n] for n, *_ in r['entities'] if n in alias for s in (n, short(n))}
    for n in sorted(names, key=len, reverse=True):  # 긴 이름부터 지워 '캐스퍼 일렉트릭'을 '캐스퍼'로 세지 않는다
        for x in re.finditer(r'(?<![가-힣A-Za-z])' + re.escape(n) + r'(?![A-Za-z0-9])', text):
            if not text[x.end():].startswith('보다'): spots.append((x.start(), x.end(), names[n]))
            text = text[:x.start()] + '□' * len(n) + text[x.end():]
    groups = []  # '셀토스, 코나'처럼 붙여 적은 차는 한 묶음. 칭찬 바로 앞 묶음을, 없으면 바로 뒤 묶음을 센다
    for x in sorted(spots):
        if groups and x[0] - groups[-1][-1][1] <= 6: groups[-1].append(x)
        else: groups.append([x])
    if not groups: return set()
    near = ([g for g in groups if g[0][0] < m.end()] or groups[:1])[-1]
    return {c for _, _, c in near}


def easy(week):
    """차마다 그 주에 '주차가 편하다'고 적은 AI와 문장. AI 한 곳은 한 번만 센다."""
    out = {}
    for r in week['responses']:
        for t in r['parking']:
            for car in sorted(praised(r, t)): out.setdefault(car, {}).setdefault(ai(r), t)
    return {car: [{'ai': a, 'text': t} for a, t in v.items()] for car, v in out.items()}


def votes(week):
    """AI 한 곳이 같은 차를 여러 번 말해도 한 번. 동률이면 답변에서 더 앞에 나온 차가 먼저다."""
    n, place = collections.Counter(), collections.defaultdict(list)
    for r in week['responses']:
        best = {}
        for name, rank, _ in r['entities']:
            if name in alias: best[alias[name]] = min(rank, best.get(alias[name], 9999))
        for car, rank in best.items(): n[car] += 1; place[car].append(rank)
    return [{'name': c, 'votes': v} for c, v in sorted(n.items(), key=lambda x: (-x[1], sum(place[x[0]]) / x[1], x[0]))]


ok = total = known = said = said_no = 0; ids = {}; hits, fail, unknown = collections.Counter(), collections.Counter(), collections.Counter(); questions = []
ai_resp, ai_mech = collections.Counter(), collections.Counter(); ai_cars = collections.defaultdict(collections.Counter)
for slug in load('data/questions.json'):
    q = load(f'data/answers/{slug}.json'); W = q['weeks']
    for w in weeks:
        for car, l in easy(W[w]).items():
            said += len(l); said_no += len(l) * over(specs[car], OLD)
        for r in W[w]['responses']:
            ok += 1; hits.update(r['hits'])
            a = ai(r); ai_resp[a] += 1
            if '기계식' in r['hits']: ai_mech[a] += 1
            seen = set()
            for name, _, eid in r['entities']:
                total += 1
                if name not in alias:
                    if w == last: unknown[name] += 1
                    continue
                known += 1; ids.setdefault(alias[name], collections.Counter())[eid] += 1
                if alias[name] not in seen:
                    seen.add(alias[name]); ai_cars[a][alias[name]] += 1
                for size, i in RULES: fail[size, i] += over(specs[alias[name]], ERAS[i][size])
    cars, kind = votes(W[last]), easy(W[last])
    for c in cars:
        if c['name'] in kind: c['easy'] = kind[c['name']]
    if not cars: print('제원을 확인한 추천 차가 없어 이번 판에서 뺀 질문:', q['text']); continue
    questions.append({'slug': slug, 'text': q['text'], 'cat': next(c['id'] for c in cats if slug in c['questions']),
        'ok_4w': sum(len(W[w]['responses']) for w in weeks), 'mech_4w': sum('기계식' in r['hits'] for w in weeks for r in W[w]['responses']),
        'ok_latest': len(W[last]['responses']), 'cars_latest': cars, 'cars_prev': votes(W[before])})
places = land['eras']
first = {z: [sum(over(specs[q['cars_latest'][0]['name']], e[z]) for q in questions) for e in ERAS] for z in 'ml'}
b = {'meta': {'source': 'https://www.genrank.com', 'collected_at': got['collected_at'], 'weeks': weeks, 'latest_week': last, 'prev_week': before,
        'total_questions': len(questions), 'total_models': len(specs), 'total_ok_responses': ok, 'kw_hits': dict(hits),
        'matched_mentions_4w': known, 'total_mentions_4w': total, 'coverage_4w': round(known / total * 100, 1),
        'fail_4w': {z: [fail[z, i] for i in range(len(ERAS))] for z in 'ml'},   # 추천 known 번 가운데 규칙마다 못 들어가는 수
        'nation_fail_4w': {z: round(sum(fail[z, i] * n for i, n in enumerate(places)) / known / sum(places) * 100, 1) for z in 'ml'},  # 모든 추천을 모든 건물에 넣었을 때 못 들어가는 비율
        'easy_4w': said, 'easy_fail_4w': said_no, 'rank1_fail_latest': first},
    'cats': [[c['id'], c['name']] for c in cats], 'ai_models': [{'name': a, 'responses': ai_resp[a], 'mech': ai_mech[a], 'cars': dict(ai_cars[a])} for a in AI.values() if ai_resp[a]], 'eras': ERAS, 'nation': {k: land[k] for k in ('asof', 'registered', 'places', 'eras', 'years', 'finished_after', 'finished_after_new', 'sido', 'examples')},
    'years': [[*c['years'], {k: v for k, v in c.items() if k != 'years'}] for c in years['cars']],
    'models': {n: {**{k: v for k, v in m.items() if k != 'aliases'}, **({'say': names['cars'][n]} if n in names['cars'] else {}), **({'entity': ids[n].most_common(1)[0][0]} if n in ids else {})} for n, m in specs.items()}, 'others': names['others'], 'questions': questions}
(R / 'data/bundle.json').write_text(json.dumps(b, ensure_ascii=False, indent=1) + '\n')
(R / 'web/data/bundle.js').write_text('window.PARKING_BUNDLE = ' + json.dumps(b, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(json.dumps(b['meta'], ensure_ascii=False))
print('제원이 없는 추천(많은 순):', ', '.join(f'{n} {c}' for n, c in unknown.most_common(8)))
