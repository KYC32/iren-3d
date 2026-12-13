# 공정과 매출을 함께 읽는 법

기본 화면은 차일드레스의 현지 시각을 따른다. 화면의 날짜는 자료 시점이며 공정은 실시간으로 갱신하지 않는다. 건물과 도로의 배치는 사업 구조를 설명하기 위한 그림이다.

## 사용 경로

- 현장에서는 캠퍼스 이름을 눌러 부지를 바꾼다. 건물을 누르면 해당 동의 공정, 금액, 근거가 열린다. 패널을 닫아도 선택과 시점은 유지한다.
- 공정 → 공정표에서 Horizon 1~6의 일곱 항목을 비교한다. 표의 건물 이름을 누르면 카메라가 이동한다. 현장 자료와 사진은 상세 패널에서 확인한다.
- 매출 화면의 건물별 숫자는 정상 가동 시 연간 환산액이다. 상단 Microsoft 행은 Horizon 1~4만 합산한다. 사업 현황에서는 회사 분기 실적, 전사 ARR, 건물에 연결된 계약 추정을 각각 확인할 수 있다.
- 인수 전 건물의 **인수 시점별 매출 비교**에서 시작 월, 지연, 단계적 가동을 바꿀 수 있다. 추정치는 브라우저의 현재 실행 중에만 유지된다. 공유 링크로 전달되는 정보는 날짜, 캠퍼스, 모드, 선택한 건물과 고객 등이다.
- Horizon 1~4를 고르면 건물명 아래에 내부 3D와 전기·냉각 도해가 나타난다. 3D의 랙을 누르면 GPU 분해도까지 이어진다. 공사 중인 홀의 내부는 완공 후의 예시다.
- 상단 Study에는 GPU부터 매출까지 여섯 주제가 있다. 마지막 주제는 정상 가동 개월 수로 매출을 비교하는 예시이며 Horizon 2의 일할 계산 화면으로 이어진다. WebGL 오류가 나면 건물 목록이나 사업 현황으로 이동한다.

| 화면 | 경로 |
| --- | --- |
| 현장 | `/` |
| 지도 | `/#surface=map` |
| Study 목록 | `/#page=study` |
| 데이터홀 내부 | `/#page=study&lesson=horizon` |
| GPU 분해도 | `/#page=study&lesson=gpu` |
| 공정과 매출 | `/#page=study&lesson=revenue` |
| 예전 캠퍼스 지도 링크 | `/#site=childress` |
| Horizon 2 상세 | `/#site=childress&surface=3d&mode=revenue&building=horizon-2` |
| 고객별 공정표 | `/#site=childress&surface=3d&mode=progress&zone=microsoft` |
| 회사 실적 | `/#page=portfolio` |
| GPU 도해 | `/rack.html` |

## 자료와 계산

자료 기준일은 2026-11-06이다. 그 이전으로 이동하면 해당 월까지 공개된 정보만 표시한다. 이후의 3D 가동 모습은 회사 목표 일정에 따른 전망이며 확인된 고객 인수 기록은 유지한다. 공정 수나 경과 시간에 비례해 매출을 인식하지 않는다.

| 항목 | 계산과 근거 |
| --- | --- |
| Microsoft | [계약 발표](https://www.sec.gov/Archives/edgar/data/1878848/000114036125040072/ef20058139_ex99-1.htm)를 토대로 약 97억 달러를 5년과 200 MW IT에 균등 배분한다. 50 MW IT 한 동의 연간 추정은 4억 8,500만 달러다. 선급금을 추가하지 않는다. |
| NVIDIA | [계약 발표](https://www.globenewswire.com/news-release/2026/05/07/3290760/0/en/iren-secures-3-4bn-ai-cloud-contract-with-nvidia.html)의 약 34억 달러를 5년으로 나눈다. 데이터에 연결된 공랭 시설 그룹 한 곳에 반영한다. 용량 60 MW를 IT 전력으로 환산하지 않는다. |
| 실제 매출 | [FY26 4분기](https://www.sec.gov/Archives/edgar/data/1878848/000187884826000051/irenreportsfy26results.htm)와 [FY27 1분기](https://www.sec.gov/Archives/edgar/data/1878848/000187884826000065/irenreportsq1-fy27result.htm) 발표를 백만 달러 단위로 반올림했다. 영업 중인 설비의 ARR과 계약 ARR은 회사 발표 지표다. 별도 금액으로 유지한다. |
| 공정 | 2026-11-05 [회사 발표 12쪽](https://iren.gcs-web.com/static-files/f80da6ea-9d04-489c-ba7f-52f4b38e6680#page=12)의 기호를 [IREN Atlas](https://www.soucebrain.com/)가 옮긴 표를 사용했다. 이 세부 기록은 제3자 전사로 표기한다. 홀을 특정할 수 없는 공랭 그룹은 임의 연결하지 않는다. |

각 동의 평균 분기와 월 환산액은 연간 금액을 4와 12로 각각 나눈 값이다. 달력 분기 합계는 각 서비스 연도에 속한 일수로 일할 계산한다. 윤년과 부분 분기를 반영하므로 두 결과에 차이가 생긴다. 실제 인수일을 알면 그날, 목표 기간만 알면 해당 기간 마지막 달 1일을 가정한다. 인수일이 바뀌면 계약 종료일도 이동한다. 기한이 지나도 인수 확인이 없으면 새 날짜를 자동으로 만들지 않는다.

단계적 가동을 3개월로 두면 첫 달에 1/3, 다음 달에 2/3, 셋째 달부터 정상 수준을 적용한다. 가동률은 사용량 기반 요금이나 사용자가 입력한 단가에만 적용한다. 건물별 계약이 공개되지 않은 경우 IT 용량이 확인된 데이터홀에서만 직접 연간 단가를 입력할 수 있다. 개인 단가 실험은 첫 12개월을 보여 주고 계약 합계에서 제외한다.

## 유지보수와 검증

- 계약 원본과 건물 연결은 기존 인프라 데이터에서 읽는다. `src/data/revenue.js`의 공정표와 회사 실적은 출처와 발표일을 확인한 뒤 갱신한다. 새 공정표가 나오면 과거 관측 기록을 보존해 시점별로 선택한다.
- [SaaSCity](https://discourse.threejs.org/t/saascity-interactive-60fps-isometric-3d-startup-city-2-000-buildings-static-batching-three-mesh-bvh/98170)의 정적 메쉬 묶기와 [Zippy Town](https://discourse.threejs.org/t/title-zippy-town-a-toy-city-with-live-traffic-day-night-lighting-and-a-scroll-driven-camera/94955)의 시간대별 조명을 검토했다. 기존 Three.js 장면의 공사 부재를 묶고 현지 조명, 저해상도 터치 그림자, 텍스처 밉맵을 적용했다.
- `npm test`로 금액, 과거 시점, 인수 기록, 월별 가정, 링크 복원과 기존 기능을 검증한다. `npm run build`는 데이터와 gzip 용량도 검사한다. 3D 용량 검사는 공통 UI와 Scene, SiteView, CampusHud의 정적 의존성을 포함한다. 추가 모형, 후처리, 데이터 파일과 사용자가 여는 패널은 별도다.
- 브라우저에서 열 곳의 캠퍼스 전환, 모바일 화면 폭 320·390·430·768·1100px, 달력 이동, 매출 비교와 뒤로 가기, WebGL 초기화 오류 모의 상황을 확인했다. 모바일은 데스크톱 브라우저의 터치 에뮬레이션으로 확인했다.
