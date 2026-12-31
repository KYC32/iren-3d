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
