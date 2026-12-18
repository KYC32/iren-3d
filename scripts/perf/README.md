# 첫 화면 측정

저장소 루트에서 `npm run build`로 용량 검사 세 줄을 기록하고 `node_modules/.bin/vite preview --host 127.0.0.1 --port 49160 --strictPort`를 실행한다. 앱과 분리한 CLI만 사용한다.

`ego-browser skill`을 확인한 뒤 새 작업이면 한 번만 다음 명령을 실행한다. 이미 이 작업에 사용 중인 TaskSpace가 있으면 해당 번호와 페이지를 재사용한다.

```sh
ego-browser nodejs -e 'const task = await taskSpace("IREN 성능 측정"); console.log(task.spaceId, task.page("p1").label)'
```

별도 터미널에서 아래 변수에 출력된 번호를 넣는다. 한 페이지에 한 조건씩 실행하거나, 같은 공간에 `await task.newPage()`로 추가한 페이지를 `--lanes p1:desktop,p2:m4,p3:m6`처럼 지정한다. 동시 측정은 GPU와 네트워크 자원을 공유하므로 같은 동시성끼리 비교한다. 측정용 빈 페이지만 사용한다. 결과는 지정한 JSONL에 추가된다.

```sh
node scripts/perf/run.mjs --space "$SPACE" --lanes p1:m4 --runs 5 --revisit --output "$OUT"
```

- 기본은 11개 경로다. 일부만 재려면 `--keys childress,night,map`처럼 지정한다. `--origin`은 로컬 미리보기 또는 같은 빌드의 HTTPS Vercel 프리뷰 원점이다. 빌드 파일과 응답이 다른 프리뷰의 gzip 환산값은 사용하지 않는다.
- `m4`와 `m6`는 390×844, DPR 3, 터치, CPU 4배·6배 감속이다. `desktop`은 1440×900, DPR 1, 감속 없음이다. 날짜는 2026-12-18 17:00 UTC부터 경과 시간만큼 진행한다. 각 콜드 진입은 빈 문서에서 해당 페이지 캐시를 비활성화한다. 재방문은 캐시를 허용해 같은 URL을 한 번 준비한 뒤 다시 연다. 프로필 캐시를 삭제하지 않는다.
- `rows`는 CDP의 HTTP(S) 요청별 시작·완료(ms), 상태, 캐시, 실패, 전송량과 파일 gzip 크기(B)다. 쿼리는 해시만 기록한다. `own`, `tiles`(OpenFreeMap), `external`을 나눈다. 중복은 같은 URL 추가 요청 수이며 합계에 반복 요청도 포함한다. `ready`는 경로별 DOM·필수 리소스 확인과 관측한 자체 요청 종료 중 늦은 시각이다. 렌더 완료는 별도 측정한다.
- `until`은 10초와 ready 중 늦은 시점이다. 30초 안에 확인되지 않으면 null이다. `ten`은 시작 시각이 10초 이내인 자체 요청, `resources`는 이 중 문서 탐색을 제외한 과거 방식 비교용이다. `.gz`는 원래 크기를 사용한다. `transfer`는 CDP loadingFinished.encodedDataLength 합계다. 로컬·프리뷰를 나눠 비교한다. 누락·실패·미완료는 관련 합계와 함께 확인한다. 빈 표본이나 불완전한 합계의 null을 0으로 바꾸지 않는다.
- MapLibre 워커의 완료 이벤트가 페이지에 도달하지 않으면 같은 URL의 유일한 Resource Timing 성공 응답으로 종료 시각만 보완한다. 이 경우 `endSource`를 표시하고 브라우저의 `resourceTransfer`는 별도로 남긴다. CDP 전송량은 계속 null이다.
- 모든 측정이 끝난 뒤 한 번만 별도 명령으로 정리한다.

```sh
ego-browser nodejs -e "const task = await taskSpace($SPACE); await task.finish({ keep: [] })"
```

## 렌더 진단

진단 코드는 일반 Vite 설정과 앱에서 참조하지 않는다. 아래 명령만 별도 폴더에 계측을 주입한 빌드를 만든다. 계측 위치가 변경되면 빌드를 중단하므로 일치하는 위치를 검토한다. 진단 서버는 로컬에만 연다.

```sh
node scripts/perf/build.mjs
node_modules/.bin/vite preview --host 127.0.0.1 --port 49162 --outDir node_modules/.iren-diagnostic --strictPort
```

위에서 만든 같은 공간 번호와 비어 있는 결과 파일 경로를 사용한다. 아래는 4배 감속 예시다. 일반 프리뷰는 별도의 49160 포트를 사용한다.

```sh
node scripts/perf/run.mjs --space "$SPACE" --origin http://127.0.0.1:49162 --task render --keys childress,night,sweetwater-1,prince-george,kiowa,hq --runs 5 --output "$OUT"
node scripts/perf/run.mjs --space "$SPACE" --origin http://127.0.0.1:49162 --task cycles --keys childress --runs 1 --output "$OUT"
node scripts/perf/run.mjs --space "$SPACE" --origin http://127.0.0.1:49162 --task soak --keys childress --runs 1 --output "$OUT"
node scripts/perf/run.mjs --space "$SPACE" --origin http://127.0.0.1:49160 --task plain --keys childress --runs 1 --output "$OUT"
```

- `render`는 콜드 진입 후 지형과 건물 또는 계획 구획이 함께 그려진 주 화면 제출(`main`), 카메라 컨트롤 준비(`interactive`), 첫 드래그 시작(`down`), 컨트롤 이벤트(`input`), 실제 카메라 위치·방향 변화가 반영된 렌더(`response`)와 세부 모형(`detail`)을 탐색 시작 기준 ms로 남긴다. 준비된 화면을 확인하고 입력하므로 폴링 지연도 포함된다. 본사는 도시와 타워, 카이오와는 밭 가장자리, 개발 부지는 소품 그룹, 차일드레스는 현재 자료의 Horizon 1·2 GLB가 모두 그려져야 한다. 표시 순서는 미리 가정하지 않는다.
- `cpu`는 동기 함수 호출 수와 경과 시간(ms)이다. `total`은 하위 함수 포함, `self`는 계측한 하위 함수를 빼고 남은 시간이다. 합산 시 중첩을 주의한다. `kitFinish`는 완성된 형상을 버퍼로 변환하는 부분만 잰다. 미호출 함수는 표본에 없다.
- `gesture`는 화면 폭의 12% 진폭으로 30초 동안 좌우 6주기, 100ms 간격 300개 지점을 페이지 안에서 합성 PointerEvent(터치 또는 마우스)로 입력한다. 첫 입력 확인에는 브라우저 CDP 입력을 사용한다. `soak`는 같은 장면의 애니메이션을 유지하고 첫 조작 시작 300초 후 같은 조작을 반복한다. `plain`은 동일한 외부 WebGL 계수기를 일반 프리뷰에서 실행한다. `maxLag`는 예정 시각 대비 최대 입력 발송 지연이다.
- 여러 페이지에서 동시에 실행할 때 한 페이지의 대기 때문에 다른 페이지의 입력이 늦어지지 않도록 0.5초마다 완료 여부를 확인한다. `soak`의 두 `start` 값 차이가 300~301초 범위를 벗어나면 해당 결과를 거부한다. 중단된 실행은 별도 파일에 보관하고 다시 시작할 때 새 파일을 쓴다.
- `display`는 해당 캔버스의 기본 프레임버퍼에 실제 WebGL 그리기 호출이 있는 타임라인 틱만 세며 같은 틱의 다중 패스를 한 번으로 묶는다. `renderer`는 진단 빌드에서 주 렌더 완료 후 같은 틱의 후처리·그림자까지 포함한 호출 수, 삼각형, CPU 제출 시간을 수집한다. `shadow`는 합계에 이미 포함된다. 이는 브라우저 렌더 제출 기록이며 GPU 실행 완료나 패널 표시 시각은 미확인이다. 평균 FPS는 30초 전체, 최저 FPS는 시작부터 1초씩 나눈 30개 구간 중 최솟값, p95는 프레임 간격을 오름차순 정렬한 뒤 95% 순위를 올림한 값이다.
- `cycles`는 문서를 다시 열지 않고 차일드레스 → 스위트워터 1 → 프린스조지 → 본사 → 차일드레스를 10회 반복한다. 세부 모형 확인 후 450ms, 복귀 시 1.5초, 마지막에는 추가로 15초 대기 후 Three.js 자원 수와 CDP 힙 사용량을 기록한다. GC를 강제하지 않는다. 자원 개수는 GPU 메모리 바이트나 누수 확정치로 환산하지 않는다.
