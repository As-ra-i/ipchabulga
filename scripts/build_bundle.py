"""data/bundle.json 을 web/data/bundle.js 로 옮기고, 원자료로 핵심 숫자를 다시 센다."""
import json, pathlib, collections
R = pathlib.Path(__file__).resolve().parent.parent
b = json.loads((R/'data/bundle.json').read_text())
specs = json.loads((R/'data/specs.json').read_text())['models']
alias = {a: n for n, m in specs.items() for a in [n, *m.get('aliases', [])]}
S = b['standards']
over = lambda m, s: any(m[k] > s[k] for k in ('height', 'width', 'length', 'weight'))
ok = 0; hits = collections.Counter(); total = known = 0; fail = collections.Counter()
for q in b['questions']:
    raw = json.loads((R/f"data/raw/{q['slug']}.json").read_text())
    for w in raw['weeks'].values():
        for r in w['responses']:
            ok += 1; hits.update(set(r['hits']))
            for e in r['entities']:  # 답변에 나온 표기를 그대로 한 번씩 센다
                n = alias.get(e[0], '?' + e[0])
                total += 1
                if n[0] == '?': continue
                known += 1
                for k, s in S.items(): fail[k] += over(specs[n], s)
print('유효 답변', ok, '/ bundle', b['meta']['total_ok_responses'])
print('언급', dict(hits), '/ bundle', b['meta']['kw_hits'])
print('차종 포함률', round(known/total*100, 1), '/ bundle', b['meta']['coverage_4w'])
for k in S: print(k, f'{fail[k]}/{known}', round(fail[k]/known*100, 1), '/ bundle', b['meta']['fail_rates_4w'][k])
assert ok == b['meta']['total_ok_responses'] and dict(hits) == b['meta']['kw_hits']
assert all(f'{fail[k]}/{known}' == b['meta']['fail_counts_4w'][k] for k in S), '번들의 불가율이 원자료와 다르다'
print('원자료와 번들이 일치')
(R/'web/data/bundle.js').write_text('window.PARKING_BUNDLE = ' + json.dumps(b, ensure_ascii=False, separators=(',', ':')) + ';\n')
