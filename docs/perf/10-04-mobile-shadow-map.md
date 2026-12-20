# PART 10 · 10-04(잠정) 모바일 해 그림자 지도 크기

2026-12-20, [#30](https://github.com/KYC32/iren-3d/pull/30) 위의 `ac0996b` 기준이다. 단위 순서는 [10-01](10-01-shadow-cost-baseline.md)에 있다.

**해 그림자 지도 크기를 상수로 뺐다. 기본값은 지금과 같아 화면이 바뀌지 않는다(데스크톱·녹화 2048, 터치 기기 1024).** 후보 512는 화면이 거의 같지만 이 Mac에서 비용 차이도 거의 없다. 후보 끔(0)은 그림자가 모두 사라지고 GPU·CPU가 각각 약 1.3 ms 준다. 대표 판단 자료로 비교 그림을 남겼다.

## 바꾼 것

- [shadowQuality.js](../../src/scene/shadowQuality.js): `DESKTOP_SHADOW_MAP = 2048`, `MOBILE_SHADOW_MAP = 1024`, `shadowMapSize({ record, coarse })`. `MOBILE_SHADOW_MAP = 0`이면 터치 기기에서 해 그림자를 끈다.
- [SkyRig.jsx](../../src/scene/SkyRig.jsx): 위 함수로 크기를 정한다. 크기가 0이면 마운트할 때부터 `castShadow`를 끄므로, 나중에 셰이더를 다시 만들지 않는다. 녹화는 기기와 관계없이 2048이다(이전과 같음).
- 단위 검사 [shadowQuality.test.js](../../src/scene/shadowQuality.test.js) 2건: 기본값 2048·1024와 녹화 2048.

## 결과 (m4 차일드레스, 1회)

| 빌드 | 해 그림자 지도 | 기본값 대비 뚜렷한 차이 픽셀 | 비용 (10-01 빼기 실험, 이 Mac) |
|---|---|---:|---|
| 기본값(`cost-c7`) | 1024 | - | - |
| 후보 512(`cost-c8`) | 512 | 0.06% | 그림자 GPU -0.06 ms |
| 후보 끔(`cost-c9`) | 없음 | 3.7% | GPU 합계 -1.29 ms, CPU -1.29 ms |

- 512는 그림자 경계가 조금 흐려질 뿐 눈으로 거의 구분되지 않는다.
- 끔은 건물·크레인·나무 그림자가 모두 사라져 화면이 평평해진다.
- 보급형 휴대폰의 GPU는 이 Mac보다 훨씬 느리므로 512의 채움 비용 절감이 더 클 수 있다. 실기기 확인 대상이다.
- 대표 판단 자료: 검수 폴더 `owner-10-04/`(그림 4장과 README).

## 검증

- `ac0996b`에서 단위 검사 2파일 7건(`shadowQuality.test.js` 2건, `idleShadows.test.js` 5건)이 통과했다.
- 같은 커밋에서 `npm run validate`, 전체 Vitest 114파일 1,229건, `npm run build`가 통과했다.
- `check-size`는 기본 3D와 UI 416.9 KiB(한도 450 KiB)로 통과했다. `check-asof.mjs --dry`는 기준일 뒤 공시 0건으로 통과했다. `public/data` 지문이 같았다.
- 진단 빌드 `cost-c7`·`cost-c8`·`cost-c9`는 정적 점검 19/19를 통과했다. 브라우저 3문서는 모두 서버 종료 0, 포트 0, 잔류 0, 콘솔 오류 0으로 끝났다.

## 근거 지문

원자료는 저장소에 넣지 않았다. 검수 폴더 `/Users/kk/.cache/iren-part10.OvOLkVJd`에 보존한다.

| 파일 | SHA-256 |
|---|---|
| 기본값 진단 빌드 `cost-c7/.vite/manifest.json` | `c437bb3a87b5f8c3123c6957e57d9032ff22d0da7f1b46f35aca445c1f23fd34` |
| 512 진단 빌드 `cost-c8/.vite/manifest.json` | `9bbeee6909ac2e919076801eedbdaf8ad65638bf721d64fd1bd5705caa009e97` |
| 끔 진단 빌드 `cost-c9/.vite/manifest.json` | `6c3f90a715744ae5bbdfdbd9097b3550e27b3d273804827547399089373523aa` |
| 기본값 화면 `c7-still-m4-childress-1024/baseA.png` | `142c97d42d2025c1ce1d7ca884ba87974b9196cde4785c07fbcb60c959a275e0` |
| 512 화면 `c7-still-m4-childress-512/baseA.png` | `c7231e676856f17db2b713a1f8fe8e068bef901edd33fb61ee2c67e6d07c21b6` |
| 끔 화면 `c7-still-m4-childress-off/baseA.png` | `a4ea1a042c47d24f279c6e012b8bdd43d055a96b3c1adb85471a9b51f65698b5` |

## 복구

기본값에서는 앱이 바뀌지 않는다. 후보를 켠 뒤 되돌리려면 `MOBILE_SHADOW_MAP`을 1024로 돌린다.
