"""국토교통부 건축물대장(표제부, 총괄표제부) 전국 파일에서 기계식 주차가 있는 건물만 골라 앱 자료를 만든다.

받는 곳: https://www.hub.go.kr/portal/opn/lps/idx-lgcpt-pvsn-srvc-list.do 의 '건축물대장 표제부'와 '총괄표제부' 전체 zip (로그인 없음, 매월 20일 갱신)
이용 조건: 공공데이터포털 https://www.data.go.kr/data/15044720/fileData.do 이용허락범위 제한 없음
실행: HUB_DIR=<두 zip 을 둔 폴더> python3 scripts/build_buildings.py 2026-11
만드는 것: web/data/buildings.js (건물 찾기), data/buildings.json (허가 연도와 규칙별 집계)
"""
import collections, io, json, os, pathlib, re, sys, zipfile
R = pathlib.Path(__file__).resolve().parent.parent
HUB, ASOF = pathlib.Path(os.environ['HUB_DIR']), sys.argv[1]
ERAS = [e['from'] for e in json.loads((R / 'data/specs.json').read_text())['eras']]
EXAMPLES = ['1114014800.18-12', '1153010200.3-25', '1213010200.621', '1168010800.216-10']  # 찾기 창에서 바로 눌러 볼 건물(법정동코드.번지). 규칙이 다른 때에 허가받은 곳으로 고른다

# 칸 번호(0부터): 대지위치 도로명 건물명 시군구 법정동 대지구분 번 지 옥내기계식 옥외기계식 허가일 착공일 사용승인일
TITLE = dict(file='mart_djy_03.txt', n=77, addr=5, road=6, name=7, sgg=8, dong=9, plat=10, bun=11, ji=12, inn=50, out=52, permit=58, start=59, use=60)
TOTAL = dict(file='mart_djy_02.txt', n=64, addr=7, road=8, name=9, sgg=10, dong=11, plat=12, bun=13, ji=14, inn=39, out=41, permit=47, start=48, use=49)

def lines(c):
    for z in sorted(HUB.glob('*.zip')):
        with zipfile.ZipFile(z) as f:
            if c['file'] in f.namelist():
                with f.open(c['file']) as s: yield from io.BufferedReader(s, 1 << 20)
                return
    raise SystemExit(f"{c['file']} 이 든 zip 이 {HUB} 에 없어요.")

def count(x):
    try: return int(float(x or 0))
    except ValueError: return 0

def ymd(x):
    x = re.sub(r'\D', '', x)
    return (x + '01')[:8] if len(x) >= 6 and 1950 <= int(x[:4]) <= int(ASOF[:4]) else ''

def born(permit, start, use):
    """규칙을 가르는 날짜. 허가일을 쓰고, 비었거나 사용승인과 12년 넘게 어긋나면(증축, 잘못 적힌 값) 착공일이나 사용승인일을 쓴다."""
    if permit and use and not -1 <= int(use[:4]) - int(permit[:4]) <= 12: permit = ''
    return permit or start or use

USE = r'제?\s?[12]종|근린생활시설|근린생활|근생시설|근생|관광숙박시설|(업무|숙박|의료|판매|위락|교육연구|노유자|문화및집회|종교|운동|창고|자동차관련|방송통신|복합)시설|시설|다가구주택|다세대주택|연립주택|공동주택|단독주택|도시형생활주택|농어가주택|주택|공장|창고|용도변경|신축공사|신축|공사|및|외\s?\\d*필지|외|근린|의료'
SURNAME = '김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국은'
def title(name, area, road):
    """건물 이름으로 쓸 만한 것만 남긴다. 번지나 용도를 옮겨 적은 이름, 동 번호, 소유자로 보이는 사람 이름은 지운다(앱은 주소를 대신 보여 준다)."""
    n = re.sub(r'[|\s]+', ' ', name).strip(); rest = n
    for w in area.split()[1:]:        # '포승읍 도곡리 1117-5 ...' 처럼 지명으로 시작하면 지명을 뗀다
        if rest.startswith(w) and rest != w + '청': rest = rest[len(w):].lstrip()
    num = r'(산\s?)?\d+(-\d+)?(,\s?\d+(-\d+)?)*\s?(번지)?(?=$|[\s(,]|외|빌딩|근|업|제\d)'
    m = re.match(num, rest) if rest != n else re.match(r'[가-힣]{1,5}\d?가?[동리] ' + num, n)
    empty = lambda t, more='': len(re.sub(r'[\W\d_]', '', re.sub(USE + more, '', re.sub(r'\([^()]*\)$', '', t)))) < 2
    if m:                             # '번지 + 용도 (소유자)' 는 버리고, 그 뒤에 진짜 이름이 있으면 그것만 쓴다
        t = (rest if rest != n else n)[m.end():]
        if empty(re.sub(r'\s?\([^()]*(\([^()]*\)[^()]*)*\)?$', '', t), '|오피스텔|오피스|건물|빌딩|사옥') and not re.search(r'(타워|빌딩|프라자|플라자|빌)\d*\)$', t): return ''
        named = re.search(r'\(([^()]*(타워|빌딩|프라자|플라자|빌)\d*)\)$', t)
        n = named.group(1) if named and '주식' not in named.group(1) else re.sub(r'^((' + USE + r')[\s,]*)+(?=\S)', '', re.sub(r'\s?\([^()]*(\([^()]*\)[^()]*)*\)?$', '', t).strip(' ,'))
    elif not re.search(r'\([^()]*[A-Za-z텔]', n) and (empty(rest) if rest != n else re.search(USE, n) and empty(n)): return ''
    if re.search(rf'^[{SURNAME}]([가-힣]{{2,3}})?\s?씨\s?(건물|빌딩|주택|상가|소유|외|댁|근)|[{SURNAME}][가-힣]{{2}}\s?외 ?\d*[인명]', n) or re.match(rf'[{SURNAME}][가-힣]{{2}}\s?(근\.?생|근린생활시설|주택|건물)$', n): return ''
    if re.search(r'\d.*(시설|주택)\s?\([가-힣]{3}\)$', n) or re.fullmatch(r'[\W\d_]*|.|시설|\d*필지.*', n) or re.fullmatch(r'(주건축물|부속건축물)?\s?제?([\dA-Za-z]{0,3}|[가-힣]{1,2})\s?동', n): return ''
    return n if n.endswith(('(유니텔)', '(기숙사)')) else re.sub(rf'\s?\([{SURNAME}][가-힣]{{2}}\)$', '', n)

def read(c):
    total, out = 0, []
    for raw in lines(c):
        total += 1; f = raw.rstrip(b'\r\n').split(b'|')
        if len(f) != c['n']: raise SystemExit(f"{c['file']} {total}번째 줄의 칸 수가 {len(f)}개예요. 항목이 바뀌었는지 확인하세요.")
        k = count(f[c['inn']]) + count(f[c['out']])
        if k > 0:
            g = lambda x: f[c[x]].decode('utf8').strip()
            code, no = g('sgg') + g('dong'), (g('bun') + '-' + g('ji'))
            use = ymd(g('use'))
            out.append(dict(lot=(code, g('plat'), no if no.strip('0-') else g('road') or g('name') or total), addr=g('addr'), road=re.sub(r'\s*\(.*$', '', g('road')).strip(), name=g('name'), k=k, use=use, born=born(ymd(g('permit')), ymd(g('start')), use)))
    return total, out

total, main = read(TITLE); _, whole = read(TOTAL)
lots = collections.defaultdict(list)
for x in main: lots[x['lot']].append(x)
for x in whole:                       # 단지 전체 대장에만 기계식이 적힌 곳
    if x['lot'] not in lots: lots[x['lot']] = [x]
areas = {}                            # 법정동 이름. 대지위치가 빈 줄도 같은 코드의 다른 줄에서 찾는다
for x in main + whole:
    m = re.match(r'(\S+[시도] .+?)\s+(?:산\s*)?(?:[\d-]+번지|블록)', x['addr'])
    if m: areas.setdefault(x['lot'][0], m.group(1))

rows, unknown = [], 0
# 같은 번지의 여러 동은 한 곳으로. 동마다 단지 전체 대수를 적은 곳이 많아 값이 같으면 한 번만, 다르면 더한다. 날짜는 대수가 가장 많은 동, 같으면 나중에 허가받은 동을 따른다
for (code, plat, no), l in lots.items():
    l.sort(key=lambda x: x['born'], reverse=True); l.sort(key=lambda x: -x['k']); first = next((x for x in l if x['born']), None); area = areas.get(code)
    if not first or not area: unknown += 1; continue
    ks = {x['k'] for x in l}; road = next((x['road'] for x in l if x['road']), '')
    num = '-'.join(p.lstrip('0') for p in str(no).split('-') if p.strip('0')) if re.fullmatch(r'\d{4}-\d{4}', str(no)) and plat != '2' else ''
    names = [t for t in (title(x['name'], area, road) for x in l) if t]
    rows.append(dict(area=area, code=code, num=('산' if plat == '1' else '') + num, name=names[0] if names else '', road=road, born=first['born'], use=first['use'], k=ks.pop() if len(ks) == 1 else sum(x['k'] for x in l)))
rows.sort(key=lambda x: (x['code'], x['road'], x['num'], x['born']))

era = lambda d: max([i for i, e in enumerate(ERAS) if d >= e], default=0)
split = {e[:6] for e in ERAS}
out, last, found = [], None, {}                  # 법정동 줄(#코드|이름) 아래에 그 동의 건물 줄(번지|이름|도로명|허가 연월|대수). 규칙이 바뀐 달만 날짜까지 적는다
for x in rows:
    if x['code'] != last: out.append(f"#{x['code']}|{x['area']}"); last = x['code']
    sgg = x['area'].rsplit(' ', 1)[0]; road = x['road']
    for head in (sgg + ' ', sgg.rsplit(' ', 1)[0] + ' ', x['area'].split()[0] + ' '):
        if road.startswith(head): road = road[len(head):]; break
    out.append('|'.join([x['num'], x['name'], road, x['born'] if x['born'][:6] in split else x['born'][:6], str(x['k'])])); found[f"{x['code']}.{x['num']}"] = f"#{x['code']}|{x['area']}\n{out[-1]}"
years = collections.Counter((int(x['born'][:4]), era(x['born'])) for x in rows)
late = [x for x in rows if x['use'] >= ERAS[-1]]
meta = dict(asof=ASOF, source='https://www.data.go.kr/data/15044720/fileData.do', registered=total, places=len(rows), unknown_date=unknown,
            eras=[sum(n for (y, e), n in years.items() if e == i) for i in range(len(ERAS))], years=[[y, e, n] for (y, e), n in sorted(years.items())],
            finished_after=len(late), finished_after_new=sum(era(x['born']) == len(ERAS) - 1 for x in late), sido=dict(collections.Counter(x['area'].split()[0] for x in rows).most_common()), examples='\n'.join(found[i] for i in EXAMPLES if i in found))
(R / 'data/buildings.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')).replace('],[', '],\n [').replace(',"', ',\n"') + '\n')
(R / 'web/data/buildings.js').write_text('window.PARKING_BUILDINGS = ' + json.dumps('\n'.join(out), ensure_ascii=False) + ';\n')
print(json.dumps({k: v for k, v in meta.items() if k != 'years'}, ensure_ascii=False))
if os.environ.get('NAMES'):           # 이름을 어떻게 고쳤는지 눈으로 확인할 때
    for l in lots.values():
        a = areas.get(l[0]['lot'][0]) or '? ?'
        for x in l:
            if x['name'].strip() and title(x['name'], a, x['road']) != re.sub(r'[|\s]+', ' ', x['name']).strip(): print(repr(x['name']), '->', repr(title(x['name'], a, x['road'])))
