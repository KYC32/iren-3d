# IREN 3D 경량화 기준선 · PART 01

2026-12-19 KST에 원격 `main`의 [7c75e2bfb8214246b4ada91fae2908f02cfc3124](https://github.com/KYC32/iren-3d/commit/7c75e2bfb8214246b4ada91fae2908f02cfc3124)를 별도 작업공간에서 검증했다. 이 커밋으로 개편 전 수치를 재현한다. **테스트 1,050개와 현재 빌드 예산은 모두 통과했다. 모바일 판정은 실기기 검증까지 유보한다.**

## 1. 보호 범위와 변경 순서

기존 공정·매출 작업의 마지막 커밋 `b7d77006100d1bf77b53b9df5502ce43413d7b6f`는 기준 커밋의 조상이다. [사이의 8개 커밋](https://github.com/KYC32/iren-3d/compare/b7d7700...7c75e2b)은 자동 갱신이며 최종 차이는 `public/data/`의 asof-check, news, news-ko, peers, satellite, stock JSON 6개다. 앱 코드와 의존성은 동일하다. 기존 작업공간의 미커밋 파일과 계획 초안은 비교 입력에서 제외했다.

12월 18일의 경량화 목표를 유지하고 12월 19일 승인한 순서와 조건을 적용한다. 기존 UI, React, Three.js, MapLibre, Vercel 정적 배포와 두 자동 갱신을 유지한다. [캠퍼스와 건물](../childress-assets.md), [공정·매출](../construction-revenue.md), 지도, 타임라인, 현황, 주가·뉴스, Study, 본사, 언어 전환, 딥링크, 투어·녹화 기능을 보존한다.

| 단계 | 순서 |
| --- | --- |
| 01–04 | 보호와 기준 확정 → 측정 → 데이터 → JS·CSS·언어 |
| 05–08 | 캠퍼스 독립화 → 초기 요청 → 모델 → 텍스처·메모리 |
| 09–11 | 모바일 조작 → 그림자·연출 → 고정 형상 사전 생성 비교 |
| 12–14 | Rust/WASM 비교 → 확장성 → 통합 검증 |

- 모바일은 조작 중 성능이 부족할 때만 화질을 낮추고 조작 종료 후 **0.5초 이내**에 복원한다. 기기 등급만으로 상시 낮추지 않는다.
- 3D 조작 가능 시간을 기준 대비 **20% 이상 단축**한다. 보급형 실기기에서 조작 중 평균 **30 FPS 이상**, 프레임 시간 **p95 50 ms 이하**, 5분 뒤 FPS 하락률 **15% 이내**가 목표다. PART 02에서 입력에 화면이 반응하는 시점과 비교 구간을 정의한다. 캔버스 생성 시각이나 에뮬레이션만으로 완료를 판정하지 않는다.
- 매출 계산부터 이전한다는 초안은 보류한다. 실측한 병목 하나에 같은 입력을 넣어 최적화한 JS, JS Worker, Rust/WASM의 결과 일치 여부와 초기화·전송을 포함한 비용을 비교한 뒤 채택을 결정한다. PostHog는 개편 후 별도로 검토한다.

## 2. 빌드 기준과 잠정 목표

macOS 15.7.9 arm64, Node.js 24.18.0, npm 11.16.0, Vite 8.3.2, Vitest 5.0.3에서 측정했다. 앱은 0.1.0이며 React 19.3.0, Three.js 0.186.1, MapLibre GL JS 6.13.0을 사용했다.

| 검사 | 결과 | 기존 기록과의 차이 |
| --- | --- | --- |
| `npm run validate` | 통과, 회사 1곳·사이트 10곳·최종 확보 전력 5,610 MW, 경고 없음 | 데이터 기준일 2026-12-13 |
| `npm test` | 80개 파일, 1,050/1,050 통과 | 12월 18일 대비 0개 |
| `npm run build` | 데이터 생성·검증, Vite 빌드, 용량 검사 통과 | 아래 세 값 모두 12월 13일·18일 기록과 표시 정밀도에서 동일 |

| 지표 (gzip KiB) | PART 01 실측 | 현행 한도 | 잠정 상한 | 잠정 상한 초과분 |
| --- | ---: | ---: | ---: | ---: |
| HTML UI | 108.5 | 120 | 105 | 3.5 |
| 실제 지도 포함 전체 | 547.4 | 550 | 545 | 2.4 |
| 기본 3D 현장과 UI | 447.1 | 450 | 430 | 17.1 |
| `/` 첫 화면 자체 요청 파일 | 미측정 | 없음 | 560 | PART 02에서 산출 |

[용량 검사](../../scripts/check-size.mjs)는 지정한 진입점부터 Vite manifest의 정적 의존성을 따라 JS·CSS를 파일당 한 번씩 gzip으로 압축해 합산한다(1 KiB = 1,024 B). 지도는 워커도 포함한다. 세 행에 공통 UI가 겹치므로 서로 더하지 않는다. 6개 자동 갱신 JSON은 이 계산에 들어가지 않는다. 현행 한도는 변경하지 않았다.

Vite가 최소화 후 500 kB 초과 경고를 냈다. 빌드 목록에서 GeoMap은 1,063.80 kB, MapLibre 워커는 507.96 kB였다. 이 크기는 gzip 적용 전이다. Vitest는 변환 캐시 사용을 안내했다.

12월 18일의 **609.4 KiB**는 로컬 모바일 에뮬레이션에서 차일드레스 `/` 진입 후 10초간 요청한 자체 파일을 `dist` 기준으로 gzip 환산한 참고값이다. 지연 로딩 JS·CSS, 데이터와 모델까지 들어간다. PART 02에서 요청 목록과 압축 파일 처리 방법을 고정해 재측정한다. 브라우저가 보고하는 **실제 전송 바이트**는 캐시·응답 압축·헤더의 영향을 받으므로 별도 열에 기록하고 외부 지도 타일도 분리한다.

## 3. 비교 데이터와 복원

[SHA-256 목록](01-baseline.sha256)은 원본 JSON 14개, 공개 JSON 18개, 압축 모델 2개, 지형 격자 4개, 패키지 정의·잠금 파일과 생성기까지 41개 파일을 고정한다. 기준 커밋은 나머지 코드와 자산도 포함한다. 위성 사진 190개는 `public/satellite` Git 트리 ID를 아래에서 검사한다.

| 입력 또는 생성본 | 기준 |
| --- | --- |
| `npm run data`가 쓰는 `public/data/` 6개 | infra(스키마 2, as_of 2026-12-13), shares·moves·analysts·statements(확인일 12월 13일), observations(11월 6일) |
| 주가·뉴스·시장 | stock(스키마 1, 마지막 거래일 12월 16일, 1,275행), news·news-ko(스키마 1)와 peers 수집 12월 18일 UTC, short 수집 12월 10일 UTC |
| 위성·검토 | satellite 확인 12월 17일, asof-check 기준일 12월 13일 |

갱신되는 피드와 위성 자료도 해당 커밋에서 그대로 복원된다. 이번 비교에 커밋 밖에서만 얻을 수 있는 동적 입력은 없었다. 재수집·원격 갱신·지형 재생성을 실행하지 않는다. 향후 화면 비교 시 실시간 하늘·현재 날짜·외부 지도 응답은 파일 해시로 고정되지 않으므로 시각과 하늘 설정을 기록하고 외부 응답을 구분한다.

### 재현 명령

이 문서가 있는 저장소 루트에서 실행한다. 새 임시 폴더에 기준 커밋을 풀고 **그 복사본에서만** 생성본 6개를 옮겨 재생성을 검사한다. 아래는 npm 캐시가 준비된 환경이다. 캐시가 없는 환경은 `npm ci`에서 `--offline`만 빼면 잠금 파일의 의존성을 내려받는다.

```bash
(
  set -eo pipefail
  base=7c75e2bfb8214246b4ada91fae2908f02cfc3124
  sums="$PWD/docs/perf/01-baseline.sha256"
  test "$(git rev-parse "$base:public/satellite")" = a082919a11d233ccfdca48433986446f842e3276
  work=$(mktemp -d)
  echo "$work"
  git archive "$base" | tar -xf - -C "$work"
  cd "$work"
  unset DATA_DIR
  shasum -a 256 -c "$sums"
  npm ci --offline --ignore-scripts --no-audit --no-fund
  mkdir originals
  for name in infra shares moves analysts observations statements
  do
    mv "public/data/$name.json" originals/
  done
  npm run data
  shasum -a 256 -c "$sums"
  npm run validate
  npm test
  npm run build
  shasum -a 256 -c "$sums"
  for dir in data models satellite
  do
    diff -qr "public/$dir" "dist/$dir"
  done
)
```

복원 직후, 직접 재생성 후, 테스트·빌드 후 세 번 모두 **41/41 일치**했다. `pretest`와 `prebuild`도 데이터를 생성한다. 세 디렉터리의 배포 사본과 원본에 차이가 없었고, 구현 작업공간과 복원본의 `dist` 전체 371개 파일도 동일했다. 해시나 파일 목록이 다르면 해당 실행은 비교에서 제외하고 기준 커밋과 입력부터 확인한다.

### 자동 갱신 상태

12월 19일 00:33 KST에 `main`의 최근 예약 실행을 읽기 전용으로 조회했다. 시간은 각 작업의 마지막 갱신 시각(UTC)이다. 두 작업 모두 모든 단계가 성공했다.

| 워크플로 | 실행 | 결과 |
| --- | --- | --- |
| refresh-data | [50202968192](https://github.com/KYC32/iren-3d/actions/runs/50202968192) | 2026-12-18 01:46:17 성공 |
| refresh-satellite | [50075908798](https://github.com/KYC32/iren-3d/actions/runs/50075908798) | 2026-12-17 14:29:15 성공 |

## 4. 변경 하나를 되돌리는 방법

1. 병합 전에는 해당 PR을 보류한다. 병합 후라면 최신 `main`에서 깨끗한 별도 복구 브랜치를 만든다. 대상 변경과 이후 의존 변경을 `git show --stat <SHA>`와 `git log <SHA>..HEAD -- <대상 파일>`로 확인한다. 후속 변경이 의존하면 역순으로 각각 검토한다.
2. 단일 커밋이나 스쿼시 커밋은 `git revert <SHA>`로 되돌린다. 병합 커밋은 첫 부모가 병합 전 `main`인지 확인한 경우에만 `git revert -m 1 <SHA>`를 쓴다. 충돌 시 `git revert --abort`로 중단해 의존 관계를 다시 확인한다. 기준 커밋 전체로 되감거나 최신 자동 갱신을 덮어쓰지 않는다.
3. `git diff --check HEAD^ HEAD`와 `git diff HEAD^ HEAD`로 해당 변경만 역적용됐는지 확인한다. PART 01만 취소할 때는 이 문서와 체크섬 목록 두 파일만 대상이다. 후속 변경이 없는 파일은 복구 결과를 대상 커밋의 첫 부모와 비교한다.
4. 복구 브랜치의 **현재 데이터**로 `npm run validate`, `npm test`, `npm run build`를 다시 실행하고 생성 파일에 예상 밖의 차이가 없는지 확인한다. 성능 비교는 별도 복원본의 **고정 입력**으로 반복한다. 영향받은 화면·기능, 두 자동 갱신 상태, PR 검사를 확인한 뒤 복구 PR로 검토한다.
