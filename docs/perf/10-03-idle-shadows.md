# PART 10 · 10-03(잠정) 평소 그림자 갱신 방식

2026-12-20, [#29](https://github.com/KYC32/iren-3d/pull/29) 위의 `1ff476d` 기준이다. 단위 순서는 [10-01](10-01-shadow-cost-baseline.md)에 있다.

**조작하지 않는 평소 화면의 그림자 갱신 방식을 상수 `IDLE_SHADOW`로 고를 수 있게 했다. 기본값은 지금과 같은 매 프레임 갱신이라 화면과 실행 경로가 바뀌지 않는다.** 후보 `change`(해 방향이나 그림자 물체 수가 바뀔 때만 갱신)는 그림자 패스를 거의 없애지만, 달리는 트럭의 그림자가 마지막으로 그린 자리에 남는다. 대표 판단 자료로 비교 그림을 남겼다.

## 바꾼 것

- [idleShadows.js](../../src/scene/idleShadows.js): `IDLE_SHADOW` 상수와 `createIdleShadowGate`.
  - `{ mode: 'every' }`: 매 프레임 갱신. 기본값이며 Scene이 아래 부품을 붙이지 않는다.
  - `{ mode: 'interval', every: N }`: N프레임마다 한 번 갱신.
  - `{ mode: 'change' }`: 해 방향이 약 0.5°보다 많이 바뀌거나, 30프레임마다 센 그림자 물체 수가 바뀔 때만 갱신.
- [IdleShadows.jsx](../../src/scene/IdleShadows.jsx): 조작하지 않을 때만 위 방식을 적용한다. 조작 중에는 PART 09의 `POLICY`(`interactionShadows.js`)가 그대로 맡는다. 녹화 모드에는 붙지 않는다.
- [Scene.jsx](../../src/scene/Scene.jsx): `IDLE_SHADOW.mode !== 'every'`일 때만 `IdleShadows`를 붙인다.
- 단위 검사 [idleShadows.test.js](../../src/scene/idleShadows.test.js) 5건을 더했다.
  - 기본값이 `every`이고 아무것도 건드리지 않는다.
  - `interval`은 N프레임마다, `change`는 해 방향 문턱과 물체 수 변화 때만 갱신한다.
  - 조작 중에는 손대지 않고, 해제할 때 자동 갱신을 되돌린다.
- 진단 도구 `scripts/cost/build.mjs`: 환경변수 `COST_PATCH`로 상수 하나를 바꾼 후보 빌드를 만든다. 바꿀 문자열이 정확히 한 번 있어야 빌드된다.

## 결과 (데스크톱 차일드레스, 1회)

| 빌드 | 8초 동안 그림자 패스가 그려진 프레임 | 달리는 트럭의 그림자 |
|---|---:|---|
| 기본값 `every`(`cost-c5`) | 매 프레임(10-01과 같음) | 트럭을 따라 움직임 |
| 후보 `change`(`cost-c6`) | 480프레임 중 0 | 트럭에 그림자가 없고, 처음 그린 자리에 어두운 덩어리가 남음 |

- 10-01의 그림자 고정 실험에서 그림자 패스를 없애면 GPU 0.3-0.9 ms, CPU 0.6-1.4 ms가 줄었다(이 Mac 기준 추정). 후보 `change`는 해가 움직이지 않는 동안 같은 효과를 낸다.
- 서 있는 건물·나무 그림자는 두 빌드가 같았다. 4초 간격 두 장의 차이 구역은 두 빌드 모두 8곳(전력 흐름·크레인·트럭)이었다.
- `interval` 중간안은 그림으로 확인하지 않았다.
- 대표 판단 자료: 검수 폴더 `owner-10-03/`(그림 5장과 README).

## 검증

- `1ff476d`에서 단위 검사 2파일 10건(`idleShadows.test.js` 5건, PART 09 `interactionShadows.test.jsx` 5건)이 통과했다.
- 같은 커밋에서 `npm run validate`, 전체 Vitest 113파일 1,227건, `npm run build`가 통과했다.
- `check-size`는 기본 3D와 UI 416.9 KiB(한도 450 KiB)로 통과했다. 10-02보다 0.4 KiB 늘었다. 기본값에서 쓰지 않는 `IdleShadows` 코드도 번들에 들어가기 때문이다.
- `check-asof.mjs --dry`는 기준일 뒤 공시 0건으로 통과했다. `public/data` 지문이 같았다.
- 진단 빌드 `cost-c5`·`cost-c6`는 정적 점검 19/19를 통과했다. 브라우저 3문서는 모두 서버 종료 0, 포트 0, 잔류 0, 콘솔 오류 0으로 끝났다.

## 근거 지문

원자료는 저장소에 넣지 않았다. 검수 폴더 `/Users/kk/.cache/iren-part10.OvOLkVJd`에 보존한다.

| 파일 | SHA-256 |
|---|---|
| 기본값 진단 빌드 `cost-c5/.vite/manifest.json` | `50d72e193ef40baffc7381cfe621a6d7e0bcf82b2ca7a30e01cb6f8d6c58fbb2` |
| 후보 진단 빌드 `cost-c6/.vite/manifest.json` | `145de295b140b1033b9fec580af129c14d462ea6f7be6c3f7e5b6ec8cef22823` |
| 기본값 4초 뒤 `c6-still-desktop-childress-every/restored.png` | `8de4c2bcb8d764f5b1c0811550da55fce7e6b3802e71dc2dc0646e279ae43ef4` |
| 후보 4초 뒤 `c6-still-desktop-childress-change/restored.png` | `1fe2d3e7b968fcd3a0c74f52205ec5dd0b6b0115b1f234f2d9b1ba9ed026c51b` |
| 후보 개수 집계 `c6-count-desktop-childress-change/record.json` | `0838d01103d1152ab1497ee025a6c1b6fe378230471571ce228786e639402807` |

## 복구

기본값에서는 앱이 바뀌지 않는다. 후보를 켠 뒤 되돌리려면 `IDLE_SHADOW`를 `{ mode: 'every' }`로 돌린다.
