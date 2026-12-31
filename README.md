# 입차불가

**AI가 추천한 차, 우리 건물 주차타워에 들어갈까요?**

AI에게 차를 추천받고 계약하기 전, 우리 집·회사 기계식 주차타워에 들어가는지 확인하는 웹앱이에요. 열자마자 2002년 허가 건물에 AI 추천 1위 차(캐스퍼 일렉트릭)를 설명 없이 바로 밀어 넣어 보고, **우리 건물 찾기**로 전국 건축물대장 806만 동에서 허가받은 해를 찾아 그때 규칙으로 판정해요. 그해 1위 차(예: 1995년 쏘나타)를 점선으로 겹치고, 넘친 25mm는 신용카드 보정 자로 **1:1 실제 크기**를 그리며, 내 건물 기준 **AI 6곳별 입차불가 추천 비율**, **이 건물에 들어가는 AI 추천 차 전체 보기**, 전국 32,537곳 점 지도를 함께 보여 줘요. 내 건물과 후보 차를 담아 두면 매주 새 측정이 나올 때마다 바뀐 추천을 이어서 비교해요.

**[지금 써 보기](https://as-ra-i.github.io/ipchabulga/)** · [1995년 허가 두산타워 체험](https://as-ra-i.github.io/ipchabulga/#q=vehicles-ev-best-general-4&car=%ED%98%84%EB%8C%80+%EC%BA%90%EC%8A%A4%ED%8D%BC+%EC%9D%BC%EB%A0%89%ED%8A%B8%EB%A6%AD&t=199511&b=1114014800.18-12)

| 건물 검색 | 허가 연도 입구·1위 차 겹침 | AI 칭찬 원문 | 넘친 25mm 실제 크기 | 전국 32,537곳 점 지도 |
| --- | --- | --- | --- | --- |
| <img src="assets/search.png" width="145" alt="두산 검색 결과 69곳"> | <img src="assets/building.png" width="145" alt="두산타워 1995년 입구 25mm 걸림과 쏘나타 점선"> | <img src="assets/easy.png" width="145" alt="AI 3곳의 주차 편함 문장과 원문 링크"> | <img src="assets/real.png" width="145" alt="걸린 25mm 신용카드 보정 1:1 자"> | <img src="assets/nation.png" width="145" alt="전국 32,537곳 점 지도와 두산타워 표시"> |

## 실행과 검사

설치할 패키지는 없어요. `web/index.html`을 열거나 로컬 서버로 띄우면 바로 움직여요(빌드·검사는 Node 22, Python 3, Chrome).

```sh
python3 -m http.server 8000 -d docs        # 정적 사이트 로컬 실행
GENRANK_API_KEY=... node src/collect.mjs   # 없는 주만 수집 (--check 새 주 확인)
python3 scripts/build_bundle.py            # data/answers/ -> data/bundle.json, web/data/bundle.js
node scripts/build_pages.mjs               # docs/ 정적 124쪽과 공유 그림(1200×630)
bash scripts/refresh.sh                    # 새 주 확인 -> 수집 -> 빌드 -> 검사 자동 실행
bash scripts/check.sh                      # 1,850건 판정·화면·오류·124쪽 여섯 묶음 검사
```

## GenRank.com API, 새 주 갱신, 데이터 옆 원문 링크

추천 차, 횟수, 비율, AI 인용 문장, AI 6곳별 입차불가율은 모두 API 응답(`data/answers/*.json` -> `build_bundle.py` -> `data/bundle.json`)에서 나와요. 키는 `GENRANK_API_KEY` 환경 변수나 macOS 키체인(`genrank-api`)에서만 읽고 저장소·웹앱에 두지 않아요.

- **호출 경로** ([`src/genrank-api.mjs`](src/genrank-api.mjs)): `GET /api/v2/runs?language=ko&weeks=8`, `GET /api/v2/questions/{slug}/results?language=ko&week=YYYY-MM-DD` (기준 `https://www.genrank.com`)
- **새 주 자동 갱신** ([`src/collect.mjs`](src/collect.mjs), [`scripts/refresh.sh`](scripts/refresh.sh)): 저장본에 없는 완료 주만 받고, 빈·오류 응답이면 중단해 저장본을 보존해요.

```js
// src/collect.mjs (refresh.sh가 --check 종료코드 10일 때 자동 수집·빌드·검사)
const { runs } = await fetchRuns();
const weeks = [...new Set(runs.filter(r => r.scope === 'national' && r.language === 'ko' && r.status === 'completed').map(r => r.week_start))].sort().slice(-4);
for (const w of weeks) if (has('--all') || !have[slug].weeks[w]) todo.push([slug, w]);
```

- **화면 자료 옆 클릭 링크와 측정 주** ([`web/app.js`](web/app.js)): 차 이름(`#who`)·판정표·후보·변동은 `/ko-kr/e/{entity}`, 추천 목록(`#src`)·인용·기계식 질문은 `/ko-kr/q/{slug}`, 첫 화면·전국·AI 6곳별 분석은 `/ko-kr/c/{category}` 3곳으로 연결돼요.

```js
// web/app.js (각 데이터 바로 옆 개별 원문 링크와 측정 주)
$('who').innerHTML = `AI ${q.ok_latest}곳 중 ${votes}곳이 추천한 <a href="${genrankCar(m)}" target="_blank">${name}</a>`;
$('src').innerHTML = `출처: <a href="${genrank(q.slug)}">GenRank.com 질문</a> · <a href="https://www.genrank.com/ko-kr/c/${cat[0]}">${cat[1]}</a>, ${weekName(M.latest_week)} 측정`;
$('natSrc').innerHTML = `출처: GenRank.com ${genrankCats(B)}, ${weekName(M.weeks[0])}~${weekName(M.latest_week)} 측정`;
```

## 빈 결과, 느린 응답, API 오류 처리

[`web/app.js`](web/app.js) 맨 위의 `LOAD`·`phase()`·`load()`가 느린 응답([`?state=slow`](https://as-ra-i.github.io/ipchabulga/?state=slow), 2.5초), 빈 결과([`?state=empty`](https://as-ra-i.github.io/ipchabulga/?state=empty), 추천 0건), API·자료 오류([`?state=error`](https://as-ra-i.github.io/ipchabulga/?state=error), 실패·15초)를 화면에서 안내하고 다시 시도 단추를 제공해요(건물 검색 0건·목록 실패, 오프라인 `web/sw.js` 포함).

| 느린 응답 | 빈 결과 | API·자료 오류 |
| --- | --- | --- |
| <img src="assets/slow.png" width="160" alt="연결이 느려요 안내와 다시 시도 단추"> | <img src="assets/empty.png" width="160" alt="표시할 추천 자료가 없어요 안내와 다시 시도 단추"> | <img src="assets/error.png" width="160" alt="자료를 불러오지 못했어요 안내와 다시 시도 단추"> |

## 휴대폰 화면과 디자인 완성도

전광판 도트 캔버스, 원근 SVG 주차타워 입구, 드래그 연동 손잡이, 32,537곳 점 캔버스를 직접 설계했고 [`web/styles.css`](web/styles.css)가 글꼴·여백·색 토큰과 5가지 화면마다 배치를 조정해요.

```css
:root{ --bg:#f5f5f7; --card:#fff; --ink:#1d1d1f; --red:#d70015; --green:#1f7a36; --amber:#a84a00; }
body{ font:400 15px/1.45 -apple-system,"Apple SD Gothic Neo",sans-serif; font-variant-numeric:tabular-nums; word-break:keep-all; }
@media (max-height:740px) and (max-width:899px){ .stage{flex-basis:200px;min-height:150px} .big{font-size:25px} }
@media (max-width:350px){ .go span{display:none} .gauge{font-size:12px} }
@media (min-width:900px){ .app{display:grid;grid-template:"bar bar" auto "stage picks" auto "stage verdict" auto "stage actions" auto} }
@media (prefers-color-scheme:dark){ :root{ --bg:#000; --card:#1c1c1e; --ink:#f5f5f7; --red:#ff6961; } }
```

| 320×568 | 375×667 | 390×844 다크 | 가로 (844×390) | PC (1280×860) |
| --- | --- | --- | --- | --- |
| <img src="assets/phone-320.png" width="125" alt="320px 첫 화면"> | <img src="assets/phone-375.png" width="130" alt="375×667 밀기 단추까지 한 화면"> | <img src="assets/phone-390-dark.png" width="135" alt="다크 모드 첫 화면"> | <img src="assets/landscape.png" width="200" alt="가로 화면 배치"> | <img src="assets/desktop.png" width="200" alt="PC 2단 배치"> |

## 페이지별 주소와 메타 정보 (124쪽)

[`scripts/build_pages.mjs`](scripts/build_pages.mjs)가 메인(`/` 1), 카테고리(`/c/` 3), 질문(`/q/` 20), 차종(`/car/` 56), 허가 연도(`/y/` 44) 총 **124쪽**을 정적 생성하며, 124쪽 모두 고유 `<title>`, `meta description`, `og:image`(1200×630), `canonical`, JSON-LD, `sitemap.xml`을 갖춰요.

```html
<!-- docs/c/products-vehicles-ev/index.html -->
<title>전기차 기계식주차장 입차 확인: AI 추천 16종 중 2종만 들어가요 | 입차불가</title>
<meta property="og:image" content="https://as-ra-i.github.io/ipchabulga/og/c-products-vehicles-ev.png">
<!-- docs/car/hyundai-casper-electric/index.html -->
<title>현대 캐스퍼 일렉트릭 기계식주차장 입차 확인: 중형 기준 전국 32,537곳 중 2곳에 들어가요 | 입차불가</title>
<meta name="description" content="현대 캐스퍼 일렉트릭(높이 1,575, 너비 1,610, 길이 3,825mm, 1,300kg)을 전국 32,537곳과 대조했어요.">
<meta property="og:image" content="https://as-ra-i.github.io/ipchabulga/og/car-hyundai-casper-electric.png">
```

## 핵심 발견, 자료, 한계

GenRank.com 자동차 질문 20개·4주(2026-12-06~12-27) 답변 480편 × 전국 기계식 주차 32,537곳 대조 결과: **56종 중 41종**은 전국 2곳 이하에만 들어가고(중형), **"주차하기 편하다" 64번 중 50번(78%)**은 2016~2026 중형에도 못 들어가며, **GPT·Claude·네이버 AI 브리핑**은 240편 동안 '기계식'을 0번 언급했고 2004년 전 중형 기준 89~91%가 입차불가예요. 자료: 국토교통부 건축물대장(2026-11, 806만 동), 주차장법 시행규칙 제16조의2, 제조사 제원 56종, `data/years.json`, GenRank.com. 중형·대형 구분이 없어 둘 다 보게 했으며 계약 전 입구 안내판 확인을 안내해요.
