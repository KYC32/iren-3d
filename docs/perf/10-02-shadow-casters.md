# PART 10 · 10-02(잠정) 보이지 않는 그림자 끄기

2026-12-20, [#28](https://github.com/KYC32/iren-3d/pull/28) 위의 `2c343a6` 기준이다. 단위 순서는 [10-01](10-01-shadow-cost-baseline.md)에 있다.

**차일드레스의 바닥 부품 세 가지(하역장 판, 주차장, 기초 단계 공사)를 그림자 패스에서 뺐다. 화면은 바뀌지 않았고, 그림자 그리기는 85 → 81회, 그림자 삼각형은 1.7% 줄었다.** 10-01에서 그림자 패스의 GPU 몫이 작았으므로 총괄 지시대로 후보를 최소로 잡았다. 시간 효과는 재지 않았다.

## 바꾼 것

- [Grounds.jsx](../../src/scene/childress/Grounds.jsx): `receiving-apron`과 `childress-parking`에 `castShadow={false}`. 그림자는 계속 받는다.
- [Buildings.jsx](../../src/scene/childress/Buildings.jsx): 공사 모형은 기초 단계(`works-footings`)만 그림자를 끈다. 골조·반입·냉각 단계는 그대로 그림자를 드리운다.
- 단위 검사 [shadowCasters.test.jsx](../../src/scene/childress/shadowCasters.test.jsx) 2건: 세 부품의 `castShadow`가 꺼지고 `receiveShadow`는 켜져 있음, 골조 단계는 그림자를 드리움. 변경 전 코드에서는 2건 모두 실패했다.
- 진단 도구 `scripts/cost/probe.js`에 메시별 그림자 목록과 이름으로 그림자를 끄는 스위치(`noCast`)를 더했다.

## 확인 방법과 결과

앱을 바꾸기 전에 진단 스위치로 후보의 그림자만 껐다. 같은 자리에서 기준 2장, 후보 1장, 복원 1장을 찍고 `pngdiff.py`로 비교했다. 기준 2장끼리의 차이를 움직이는 물체의 차이로 본다.

| 화면 | 기준끼리 차이 구역 | 후보를 끈 화면의 차이 구역 | 판정 |
|---|---:|---:|---|
| 데스크톱 차일드레스 낮(현지 11:00) | 5 | 6 | 차이 0. 모두 전력 흐름·크레인·트럭 |
| m4 차일드레스 낮 | 10 | 15 | 차이 0. 모두 전력 흐름·크레인·트럭·소. 확대해 지나가는 트럭으로 확인 |
| 데스크톱 차일드레스 노을(`sky=dusk`) | 5 | 7 | 차이 0. 나무 그림자 경계 흔들림은 기준끼리도 있음 |

- 노을은 해가 낮아 그림자가 가장 긴 경우라 함께 확인했다. 데스크톱 그림자 지도(2048)가 가장 선명해 이 조합이 가장 엄격하다.
- 앱 변경 뒤 빌드(`cost-c3`)의 개수 집계: 그림자 그리기 85 → 81회, 그림자 삼각형 306,832 → 301,648개(−5,184). 콘솔 오류 0.

## 후보에서 뺀 것

- Horizon 건물 내부 부품: 건물이 정적 병합으로 큰 메시 2개(각 40,536 삼각형)로 합쳐져 있다. 내부만 끄려면 병합 방식을 바꿔야 해서 애매한 후보로 두고 끄지 않았다.
- 블록 기단(높이 0.14): 이름이 없고 해가 낮을 때 가장자리 띠가 보일 수 있어 끄지 않았다.
- 차량·소·크레인·전력 흐름·먼 식생: 그림자가 보인다.

## 검증

- `2c343a6`에서 단위 검사 2파일 9건(`shadowCasters.test.jsx` 2건, `scripts/cost/stats.test.js` 7건)이 통과했다.
- 같은 커밋에서 `npm run validate`, 전체 Vitest 112파일 1,222건, `npm run build`가 통과했다.
- `check-size`는 기본 3D와 UI 416.5 KiB(한도 450 KiB)로 통과했다. `check-asof.mjs --dry`는 기준일 뒤 공시 0건으로 통과했다. `public/data` 지문이 같았다.
- 진단 빌드 `cost-c2`·`cost-c3`는 정적 점검 19/19를 통과했다. 브라우저 4문서는 모두 서버 종료 0, 포트 0, 잔류 0, 콘솔 오류 0으로 끝났다.

## 근거 지문

원자료는 저장소에 넣지 않았다. 검수 폴더 `/Users/kk/.cache/iren-part10.OvOLkVJd`에 보존한다.

| 파일 | SHA-256 |
|---|---|
| 스위치 진단 빌드 `cost-c2/.vite/manifest.json` | `80e92ad04deea24085c223d6a4b897167d6435c4fd0ef263dfebc594884680d4` |
| 앱 변경 진단 빌드 `cost-c3/.vite/manifest.json`(`2c343a6`) | `72c8dac54ff5bad8ba76f499e5f36b7587e98feab47237c77f2de6dfd4e2434d` |
| 데스크톱 낮 후보 화면 `c4-cast-desktop-childress/nocast.png` | `3e64afbc730cbea0592df3cb460230ae0fb9d5f3a82b82690c2c6df3f168bb07` |
| m4 낮 후보 화면 `c4-cast-m4-childress/nocast.png` | `1605efd0723fbaec009cd6932375f8cd1e68ca47814b806c2e2583dc7447e067` |
| 데스크톱 노을 후보 화면 `c4-cast-desktop-childress-dusk/nocast.png` | `ca4d18b9170136ca19f04aab3458ed37cdfb075c34ddeb751f0f5151edb50b86` |
| 앱 변경 개수 집계 `c5-count-desktop-childress-1002/record.json` | `3a062054aae6ff637ed84947fcb09c97b1768e72359c639ed7e3e77059fbef0b` |

## 복구

`2c343a6`을 되돌리면 세 부품이 다시 그림자를 드리운다.
