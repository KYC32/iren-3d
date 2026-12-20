# PART 10 · 10-09(잠정) 모바일 지도 캔버스 배율 상한

2026-12-20, [#34](https://github.com/KYC32/iren-3d/pull/34) 위의 `3614cda` 기준이다. 단위 순서는 [10-01](10-01-shadow-cost-baseline.md)에 있다. 3D 화면과 분리된 지도 화면만 다룬다.

**터치 기기의 지도 캔버스 배율 상한을 상수 `MOBILE_MAP_DPR_CAP`으로 고를 수 있게 했다. 기본값 `null`은 상한이 없어 지금과 같다.** 후보 2는 기기 배율 3인 휴대폰에서 지도 캔버스 픽셀을 56% 줄인다(1170×2358 → 780×1572).

## 바꾼 것

- [mapQuality.js](../../src/map/mapQuality.js): `MOBILE_MAP_DPR_CAP = null`, `mapPixelRatioOption({ coarse, device, cap })`. 상한이 없거나, 터치 기기가 아니거나, 기기 배율이 상한 이하이면 빈 객체를 돌려준다.
- [GeoMap.jsx](../../src/map/GeoMap.jsx): maplibre `Map` 생성 옵션에 위 값을 더한다. 기본값에서는 `pixelRatio` 옵션을 넘기지 않으므로 maplibre가 지금처럼 `devicePixelRatio`를 쓴다.
- 단위 검사 [mapQuality.test.js](../../src/map/mapQuality.test.js) 2건: 기본값에서는 옵션 없음, 상한 2는 배율 3 터치 기기에만 적용된다.

## 결과 (m4, 기기 배율 3, 1회)

| 빌드 | 지도 캔버스 | CSS 크기 | 픽셀 수 |
|---|---|---|---:|
| 기본값(`cost-c13`) | 1170×2358 | 390×786 | 100% |
| 후보 상한 2(`cost-c14`) | 780×1572 | 390×786 | 44% |

- 상한 2에서는 지도 글자와 해안선 경계가 조금 부드러워진다. 글자는 그대로 읽힌다. 지도 위 버튼·카드는 HTML이라 두 화면이 같다.
- 시간은 재지 않았다. 지도를 움직일 때의 부드러움과 발열은 실기기 확인 대상이다.
- 첫 촬영에서는 측정 서버의 보안 정책(`connect-src 'self'`)이 외부 지도 타일을 막아 지도가 "지도를 불러오지 못했습니다"로 표시됐다. 총괄 승인으로 다시 찍은 2문서에 한해 `https://tiles.openfreemap.org` 한 도메인만 허용했다. 배포 앱도 같은 요청을 한다.
  - 막힌 요청은 0건이었다. 글꼴·스프라이트도 같은 도메인에서 받았다.
  - 촬영 뒤 두 폴더의 서버 스크립트를 원래 정책으로 되돌렸다. 실제로 쓴 스크립트는 `loopback.tiles-csp.mjs`로 보존했다. 서버 템플릿은 바꾸지 않았다.
  - 시간 측정이 아니므로 외부 네트워크의 영향은 그림의 타일 표시에만 있다.
- 대표 판단 자료: 검수 폴더 `owner-10-09/`(그림 4장과 README).

## 검증

- `3614cda`에서 단위 검사 2파일 4건(`mapQuality.test.js` 2건, `vegetationQuality.test.js` 2건)이 통과했다.
- 같은 커밋에서 `npm run validate`, 전체 Vitest 116파일 1,234건, `npm run build`가 통과했다.
- `check-size`는 실제 지도 포함 전체 541.1 KiB(한도 550 KiB, +0.1 KiB), 기본 3D와 UI 417.0 KiB로 통과했다. `check-asof.mjs --dry`는 기준일 뒤 공시 0건으로 통과했다. `public/data` 지문이 같았다.
- 진단 빌드 `cost-c13`·`cost-c14`는 정적 점검 20/20을 통과했다. 브라우저 4문서는 모두 서버 종료 0, 포트 0, 잔류 0, 콘솔 오류 0으로 끝났다.

## 근거 지문

원자료는 저장소에 넣지 않았다. 검수 폴더 `/Users/kk/.cache/iren-part10.OvOLkVJd`에 보존한다.

| 파일 | SHA-256 |
|---|---|
| 기본값 진단 빌드 `cost-c13/.vite/manifest.json` | `62d7fba05f7734d98450103a349cdbc90f547e9816556d696daafe27b406c5e2` |
| 상한 2 진단 빌드 `cost-c14/.vite/manifest.json` | `3875d79c676832d16772a2e1481a700e0c9b5cf2b19b9b7a5fa618c05dcaaa80` |
| 기본값 캔버스 `c10-map-m4-nocap/record.json` | `2a49a0d7d611bc460a29c0570678c0e6aad09ce98bd89007d1af55a15cb3d3a8` |
| 상한 2 캔버스 `c10-map-m4-cap2/record.json` | `799722f5c6a1ac75523e5a98c911d7402c5ffc2d740bfc632ac89a2f9841ac9d` |
| 기본값 지도 화면 `c11-map-m4-nocap-tiles/map.png` | `2b56a4cce9ba20723a4c5fa404040b60f17de4452acd7f8a48994bf6fec21daf` |
| 상한 2 지도 화면 `c11-map-m4-cap2-tiles/map.png` | `9a15c454ba4cd0a880e21700e3054bbb1efe0fe06ed0f196c099f336787bdbe5` |
| 타일 허용 서버 스크립트 `c11-map-m4-nocap-tiles/loopback.tiles-csp.mjs` | `f3c9d55783e08fabd449b0c2170a27b886c02606df21ce4eb509bde0820b06a3` |

## 복구

기본값에서는 앱이 바뀌지 않는다. 후보를 켠 뒤 되돌리려면 `MOBILE_MAP_DPR_CAP`을 `null`로 돌린다.
