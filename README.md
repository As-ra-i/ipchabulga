# 입차불가

**AI가 추천한 차, 우리 건물 주차타워에 들어갈까요?**

AI에게 차를 추천받고 계약하기 전, 우리 집이나 회사 기계식 주차타워에 들어가는지 확인하는 웹앱이에요. 열자마자 2002년 허가 건물에 AI 추천 1위 차(캐스퍼 일렉트릭)를 바로 밀어 넣어 보고, **우리 건물 찾기**에 이름이나 주소를 치면 전국 건축물대장 806만 동에서 허가받은 해를 찾아 그때 주차장 규칙으로 판정해요. 그해 1위 차를 점선으로 겹치고, 넘친 25mm는 화면에 실제 크기로 보여 주며, 내 건물 기준 **AI 6곳별 입차불가 추천 비율**과 전국 32,537곳 점 지도를 함께 그려요. 내 건물과 후보 차를 담아 두면 매주 새 측정이 나올 때마다 바뀐 추천을 이어서 비교할 수 있어요.

**[지금 써 보기](https://as-ra-i.github.io/ipchabulga/)** · [1995년 허가 두산타워에 캐스퍼 일렉트릭 넣어 보기](https://as-ra-i.github.io/ipchabulga/#q=vehicles-ev-best-general-4&car=%ED%98%84%EB%8C%80+%EC%BA%90%EC%8A%A4%ED%8D%BC+%EC%9D%BC%EB%A0%89%ED%8A%B8%EB%A6%AD&t=199511&b=1114014800.18-12)

| 건물 이름 검색 | 허가받은 해 입구에 밀어 넣기 | 전국 32,537곳 점 지도 |
| --- | --- | --- |
| <img src="assets/search.png" width="230" alt="건물 검색"> | <img src="assets/building.png" width="230" alt="두산타워 입구 25mm 걸림"> | <img src="assets/nation.png" width="230" alt="전국 32,537곳 점 지도"> |

## 실행과 검사

설치할 패키지는 없어요. `web/index.html`을 브라우저로 열거나 로컬 서버로 띄우면 바로 움직여요. 수집·빌드·검사에는 Node.js 22, Python 3, Chrome이 필요해요.

```sh
python3 -m http.server 8000 -d docs        # 정적 사이트 로컬 실행 (http://localhost:8000)
GENRANK_API_KEY=... node src/collect.mjs   # GenRank.com API에서 없는 주만 수집 (--check로 새 주 확인)
python3 scripts/build_bundle.py            # data/answers/ 응답 -> data/bundle.json, web/data/bundle.js
node scripts/build_pages.mjs               # docs/ 정적 사이트 124쪽과 공유 그림(1200×630) 생성
bash scripts/refresh.sh                    # 새 주 확인 -> 수집 -> 빌드 -> 검사 일괄 실행
bash scripts/check.sh                      # 1,850건 판정·화면·오류·페이지 124쪽 여섯 묶음 검사
```

## GenRank.com API, 새 주 갱신, 원문 링크

화면의 추천 차, 횟수, 비율, AI 인용 문장, AI 6곳별 입차불가율은 모두 API 응답(`data/answers/*.json` -> `scripts/build_bundle.py` -> `data/bundle.json`)에서 나와요.

- **호출 경로** ([`src/genrank-api.mjs`](src/genrank-api.mjs)): `GET https://www.genrank.com/api/v2/runs?language=ko&weeks=8`(완료된 측정 주), `GET https://www.genrank.com/api/v2/questions/{slug}/results?language=ko&week=YYYY-MM-DD`(질문 20개 주간 답변).
- **새 주 자동 갱신** ([`src/collect.mjs`](src/collect.mjs), [`scripts/refresh.sh`](scripts/refresh.sh)): `/runs`의 완료된 `week_start`와 `data/answers/*.json`의 저장 주를 비교해 없는 주만 받고(`--check` 새 주 있으면 종료 코드 10), `refresh.sh`가 수집·빌드·검사를 이어서 해요. 빈 응답이나 다른 주의 응답이면 멈추고 저장본을 보존해요.
- **키 보호**: API 키는 `GENRANK_API_KEY` 환경 변수나 macOS 키체인(`genrank-api`)에서만 읽고 저장소와 웹앱에는 두지 않아요.
- **데이터 옆 원문 링크와 측정 주**:
  - 추천 차 이름(`#who`), 판정표(`#table`), 주간 변동(`#diff`) -> `https://www.genrank.com/ko-kr/e/{entity}`
  - 추천 목록 아래(`#src`), 판정표 설명(`#tableNote`), AI 인용(`#easySrc`), 기계식 언급 질문(`#evQ`) -> `https://www.genrank.com/ko-kr/q/{slug}` + 측정 주
  - 첫 화면 출처(`#src`), 전국 집계(`#natSrc`), AI 6곳별·4주 분석(`#aiNote`, `#evNote`) -> `https://www.genrank.com/ko-kr/c/{category}` 3곳 + 측정 기간

## 빈 결과, 느린 응답, API 오류 처리

[`web/app.js`](web/app.js) 맨 위의 `LOAD`, `phase()`, `load()`가 네 가지 상태를 화면에서 안내해요.

- **느린 응답** ([`?state=slow`](https://as-ra-i.github.io/ipchabulga/?state=slow), 2.5초 초과): "연결이 느려요"와 다시 시도 단추(응답이 오면 자동 열림)
- **빈 결과** ([`?state=empty`](https://as-ra-i.github.io/ipchabulga/?state=empty), 추천 0건): "표시할 추천 자료가 없어요"와 다시 시도 단추
- **API·자료 오류** ([`?state=error`](https://as-ra-i.github.io/ipchabulga/?state=error), 실패·형식 오류·15초 초과): "자료를 불러오지 못했어요"와 다시 시도 단추
- 건물 검색 0건·목록 실패 시 안내와 허가 연도 선택, 한 번 열면 오프라인 지하 주차장에서도 동작([`web/sw.js`](web/sw.js))

| 느린 응답 | 빈 결과 | 자료 오류 |
| --- | --- | --- |
| <img src="assets/slow.png" width="180" alt="연결이 느려요"> | <img src="assets/empty.png" width="180" alt="표시할 추천 자료가 없어요"> | <img src="assets/error.png" width="180" alt="자료를 불러오지 못했어요"> |

## 휴대폰 화면과 반응형

[`web/styles.css`](web/styles.css)가 `max-height:740px`, `max-width:350px`, `min-width:900px`, 다크 모드(`prefers-color-scheme:dark`), 모션 줄이기(`prefers-reduced-motion`)마다 배치를 따로 잡아요.

| 320×568 | 375×667 | 390×844 다크 모드 |
| --- | --- | --- |
| <img src="assets/phone-320.png" width="210" alt="320px 화면"> | <img src="assets/phone-375.png" width="210" alt="375px 화면"> | <img src="assets/phone-390-dark.png" width="210" alt="다크 모드"> |

| 가로 화면 (844×390) | PC (1280×860) |
| --- | --- |
| <img src="assets/landscape.png" width="380" alt="가로 화면"> | <img src="assets/desktop.png" width="380" alt="PC 화면"> |

## 페이지별 주소와 메타 정보 (124쪽)

[`scripts/build_pages.mjs`](scripts/build_pages.mjs)가 `docs/`에 총 **124쪽**을 정적 생성해요. 모든 페이지의 첫 HTML에 판정·출처가 들어 있고, `<title>`, `<meta name="description">`, `<meta property="og:image">`(1200×630), `canonical`, JSON-LD가 124쪽 모두 달라요(`sitemap.xml`, `robots.txt` 포함).

| 경로 | 수 | 예시 제목과 공유 그림 |
| --- | ---: | --- |
| [`/`](https://as-ra-i.github.io/ipchabulga/) | 1 | 입차불가: AI가 추천한 차, 우리 건물 기계식 주차타워에 들어갈까요? (`og/index.png`) |
| [`/c/{id}/`](https://as-ra-i.github.io/ipchabulga/c/products-vehicles-ev/) | 3 | 전기차 기계식주차장 입차 확인: AI 추천 16종 중 2종만 들어가요 (`og/c-products-vehicles-ev.png`) |
| [`/q/{slug}/`](https://as-ra-i.github.io/ipchabulga/q/vehicles-ev-best-general-4/) | 20 | 도심용 소형 전기차 추천해 줘: AI 추천 6대 모두 못 들어가요 (`og/q-vehicles-ev-best-general-4.png`) |
| [`/car/{id}/`](https://as-ra-i.github.io/ipchabulga/car/hyundai-casper-electric/) | 56 | 현대 캐스퍼 일렉트릭 기계식주차장 입차 확인: 중형 기준 전국 32,537곳 중 2곳 (`og/car-hyundai-casper-electric.png`) |
| [`/y/{year}/`](https://as-ra-i.github.io/ipchabulga/y/1995/) | 44 | 1995년에 허가받은 건물의 기계식 주차: AI 추천 차 56종 중 7종만 들어가요 (`og/y-1995.png`) |

## 핵심 발견, 자료, 한계

GenRank.com 자동차 질문 20개·4주(2026-12-06~12-27) 답변 480편을 전국 기계식 주차 건물 32,537곳과 대조했어요.

- **56종 중 41종**은 전국 2곳 이하에만 들어가요(중형 기준, 1996~2026.03 중형 높이 1,550mm 고정).
- **"주차하기 편하다" 64번 중 50번(78%)**은 2016~2026년 중형에도 못 들어가요(캐스퍼 일렉트릭 천장 +25mm).
- **GPT·Claude·네이버 AI 브리핑**은 4주 답변 240편 동안 '기계식'을 0번 언급했고, 2004년 전 중형 기준 추천의 89~91%가 입차불가예요.
- **2010년 10월 전 허가 20,028곳(61.6%)**은 대형도 높이 1,550mm라 SUV·RV 33종 중 2종만 들어가요.
- **자료와 한계**: 국토교통부 건축물대장(2026-11, 806만 동, 공공데이터포털), 주차장법 시행규칙 제16조의2, 제조사 공개 제원 56종, 연도별 1위 차(`data/years.json`), GenRank.com. 건축물대장에는 중형·대형 구분이 없어 둘 다 보게 했으며, 계약 전 입구 안내판 확인을 안내해요.
- **폴더**: `src/`(API 수집), `web/`(앱·`core.js`), `data/`(응답·제원·건물·번들), `scripts/`(빌드·갱신·검사), `docs/`(GitHub Pages).
