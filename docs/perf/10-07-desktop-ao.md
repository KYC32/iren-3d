# PART 10 · 10-07(잠정) 데스크톱 AO 품질

2026-12-20, [#32](https://github.com/KYC32/iren-3d/pull/32) 위의 `6c3a153` 기준이다. 단위 순서는 [10-01](10-01-shadow-cost-baseline.md)에 있다. 10-06(연출)은 총괄 결정으로 앱 변경과 PR 없이 10-10 정리 문서의 한 절로 넣는다.

**데스크톱 AO 품질 단계를 상수 `AO_QUALITY`로 뺐다. 기본값 `Medium`은 지금과 같다.** 후보 `Low`·`Performance`는 화면이 거의 같지만, 줄어드는 GPU 시간도 작았다(본사에서 최대 1.9 ms, AO 패스의 약 14%). AO는 이미 절반 해상도이고 n8ao에 더 낮은 해상도 단계가 없어 해상도 후보는 두지 않았다. 대표 판단 자료로 비교 그림을 남겼다.

## 바꾼 것

- [AoLayer.jsx](../../src/scene/AoLayer.jsx): `AO_QUALITY = 'Medium'`을 두고 `setQualityMode(AO_QUALITY)`로 쓴다. 후보 `Low`는 표본 16·노이즈 제거 4, `Performance`는 표본 8·노이즈 제거 4다.
- 단위 검사 [interactionAo.test.jsx](../../src/scene/interactionAo.test.jsx)에 1건을 더했다. 기본값이 `Medium`이고 실제 AO 패스 설정이 표본 16·노이즈 제거 8·절반 해상도인지 확인한다.
- 진단 도구: 진단 빌드에서만 AO 패스를 probe에 노출하고, `set({ aoQuality })`로 실행 중에 품질 단계를 바꾼다. 정적 점검은 20개 연결이 됐다.

## 결과

### 정지 화면 (데스크톱 차일드레스, 같은 페이지에서 품질만 바꿈)

| 단계 | Medium 대비 약한 차이 픽셀 | 뚜렷한 차이 픽셀 | 눈으로 본 차이 |
|---|---:|---:|---|
| Low | 22% | 0.71% | 거의 같음 |
| Performance | 29% | 0.90% | 그늘 경계가 조금 거침 |
| Medium으로 복원(참고) | 10% | 0.85% | 움직이는 연출만 다름 |

뚜렷한 차이는 세 경우가 같은 수준이다. 이 차이는 크레인·전력 흐름 같은 움직이는 연출에서 온다.

### GPU 시간 짝 측정 (한 페이지에서 Medium·Low·Medium·Performance·Medium을 5초씩, 1회)

| 문서 | 기준(Medium) 구간 GPU ms | Low 차이 | Performance 차이 |
|---|---|---:|---:|
| 데스크톱 본사 | 16.7 / 15.5 / 16.8 | -0.3 ms | -1.9 ms(AO 14.1 → 12.2) |
| 데스크톱 차일드레스 | 26.4 / 20.1 / 18.2 | 판정 불가 | 판정 불가 |

- 차일드레스는 기준 구간 값이 측정 중 계속 내려가 짝 비교가 흐름에 묻혔다. 값으로는 Low -4.7 ms, Performance +1.5 ms이지만 판정에 쓰지 않는다.
- 단독 차례에 측정했다. 측정 중 CPU 유휴 최저 62%, GPU 장치 최대 55%, 메모리 압력 최대 1이었다.
- GPU 값은 10-01과 같은 타이머 값이라 절대값이 아니라 차이로만 읽는다.
- 대표 판단 자료: 검수 폴더 `owner-10-07/`(그림 4장과 README).

## 판단

품질 단계를 낮춰도 데스크톱 AO 비용은 크게 줄지 않는다(최대 약 14%). AO를 끄면 데스크톱 GPU가 약 16 ms 줄었다(10-01). 데스크톱 AO를 줄이는 큰 선택지는 "끄기"뿐이고, 이는 화면이 바뀌므로 대표 결정 사항이다.

## 검증

- `6c3a153`에서 단위 검사 2파일 11건(`interactionAo.test.jsx` 4건, `scripts/cost/stats.test.js` 7건)이 통과했다.
- 같은 커밋에서 `npm run validate`, 전체 Vitest 115파일 1,232건, `npm run build`가 통과했다.
- `check-size`는 기본 3D와 UI 417.0 KiB(한도 450 KiB)로 통과했다. `check-asof.mjs --dry`는 기준일 뒤 공시 0건으로 통과했다. `public/data` 지문이 같았다.
- 진단 빌드 `cost-c12`는 정적 점검 20/20을 통과했다. 브라우저 3문서는 모두 서버 종료 0, 포트 0, 잔류 0, 콘솔 오류 0으로 끝났다.

## 근거 지문

원자료는 저장소에 넣지 않았다. 검수 폴더 `/Users/kk/.cache/iren-part10.OvOLkVJd`에 보존한다.

| 파일 | SHA-256 |
|---|---|
| 진단 빌드 `cost-c12/.vite/manifest.json` | `7b965e43ca19f1fee098d05f00c4d0045891f236ac6af39b0f39726cc8342ce2` |
| Medium 화면 `c9-aoq-still-desktop-childress/medium.png` | `b4074736e639a6301ec39405e72393a980c7cd9a733e5cc4723deb75d251a88c` |
| Performance 화면 `c9-aoq-still-desktop-childress/performance.png` | `0304ba59ea69d7b37596115d95ba4bcb51d86f47a2ff259fa1a8220e04f3872f` |
| 짝 측정 차일드레스 `c9-aoq-desktop-childress/record.json` | `fe4472e2b7ea1d993d0da05f1ec7f7d5edd63f3b1141850d0efd1758943b0dd7` |
| 짝 측정 본사 `c9-aoq-desktop-hq/record.json` | `473ee4cf5c27ce21f31b6e13f7b2b3f47a2877ba6ad00c91020f139308c8a679` |

## 복구

기본값에서는 앱이 바뀌지 않는다. 후보를 켠 뒤 되돌리려면 `AO_QUALITY`를 `'Medium'`으로 돌린다.
