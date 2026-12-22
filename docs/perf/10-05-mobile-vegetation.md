# PART 10 · 10-05(잠정) 모바일 식생 수

2026-12-20, [#31](https://github.com/KYC32/iren-3d/pull/31) 위의 `e239d6b` 기준이다. 단위 순서는 [10-01](10-01-shadow-cost-baseline.md)에 있다.

**터치 기기에서 그릴 캠퍼스 주변 식생의 비율을 상수 `MOBILE_VEGETATION`으로 고를 수 있게 했다. 기본값 1은 지금처럼 모두 그린다.** 후보 0.5는 식생 인스턴스와 식생 그림자 삼각형을 절반쯤 줄이지만, 들판이 눈에 띄게 비어 보인다. 이 Mac에서 얻는 시간은 작다. 대표 판단 자료로 비교 그림을 남겼다.

## 바꾼 것

- [vegetationQuality.js](../../src/scene/vegetationQuality.js): `MOBILE_VEGETATION = 1`, `thinPlants(plants, keep)`, `vegetationKeep(coarse)`.
  - 비율이 1이면 원래 배열을 그대로 돌려준다.
  - 1보다 작으면 순서 번호로 고르게 솎아 낸다. 같은 식물이 늘 같은 자리에 남는다.
- [CampusLandscape.jsx](../../src/scene/buildings/CampusLandscape.jsx): 배치를 만든 뒤 위 비율을 적용한다. 데스크톱은 늘 1이다.
- 단위 검사 [vegetationQuality.test.js](../../src/scene/vegetationQuality.test.js) 2건: 기본값에서는 같은 배열, 0.5에서는 약 절반이 목록 전체에 고르게 남고 매번 같다.

## 결과 (m4 차일드레스, 1회)

| 빌드 | 식생 인스턴스 | 식생 그림자 삼각형 | 기본값 대비 뚜렷한 차이 픽셀 |
|---|---:|---:|---:|
| 기본값 1(`cost-c10`) | 130 | 36,600 | - |
| 후보 0.5(`cost-c11`) | 66 | 17,548 | 1.4% |

- 10-01에서 식생을 모두 숨겨도 m4 차일드레스 GPU 합계는 0.28 ms, CPU는 0.56 ms만 줄었다(이 Mac, 추정). 절반이면 그보다 작다.
- 보급형 휴대폰에서 삼각형 절감의 효과는 실기기 확인 대상이다.
- 다른 캠퍼스의 식생(`Vegetation` 경로)도 같은 배치(`landscapePlants`)를 써서 같은 비율이 적용된다. 본사 도시의 유칼립투스(`HqCity`)는 따로 배치하므로 대상이 아니다.
- 대표 판단 자료: 검수 폴더 `owner-10-05/`(그림 3장과 README).

## 검증

- `e239d6b`에서 단위 검사 2파일 4건(`vegetationQuality.test.js` 2건, `shadowQuality.test.js` 2건)이 통과했다.
- 같은 커밋에서 `npm run validate`, 전체 Vitest 115파일 1,231건, `npm run build`가 통과했다.
- `check-size`는 기본 3D와 UI 417.0 KiB(한도 450 KiB)로 통과했다(10-04보다 +0.1 KiB). `check-asof.mjs --dry`는 기준일 뒤 공시 0건으로 통과했다. `public/data` 지문이 같았다.
- 진단 빌드 `cost-c10`·`cost-c11`은 정적 점검 19/19를 통과했다. 브라우저 2문서는 모두 서버 종료 0, 포트 0, 잔류 0, 콘솔 오류 0으로 끝났다.

## 근거 지문

원자료는 저장소에 넣지 않았다. 검수 폴더 `/Users/kk/.cache/iren-part10.OvOLkVJd`에 보존한다.

| 파일 | SHA-256 |
|---|---|
| 기본값 진단 빌드 `cost-c10/.vite/manifest.json` | `8458cd7d685ef704628d02a76b406a0990f50c12504130450e3d7c815f4244f7` |
| 0.5 진단 빌드 `cost-c11/.vite/manifest.json` | `5ad893b9e315509ff3363f0384644fbacc5b8cbf137ab8055eb63f7a14503cf8` |
| 기본값 화면 `c8-still-m4-childress-veg1/baseA.png` | `04818d0d92a708f68a4f501b71242da1917889d967fc2c53ae6e07b010b24646` |
| 0.5 화면 `c8-still-m4-childress-veg05/baseA.png` | `c22b8fe40e0460a6f867eef887fd320aa8099852c89db11c4400ad460d48b0e0` |

## 복구

기본값에서는 앱이 바뀌지 않는다. 후보를 켠 뒤 되돌리려면 `MOBILE_VEGETATION`을 1로 돌린다.
