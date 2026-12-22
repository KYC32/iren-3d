# PART 14 · 병합 실행 절차서 (#8-#45)

2026-12-22 · 기준 main `fb62248` · 예행 결과: 충돌 0건, 봇 자료 보존, `npm test`·`npm run build` 통과

**이 절차서는 병합 승인을 대신하지 않는다.** 대표님이 병합을 따로 승인한 뒤에 쓴다. 2026-12-22 승인은 권고 반영과 병합 준비까지다.

## 결론

- 병합 대상은 38개 PR이다. #8부터 #42까지 번호 순서, 그다음 #44, #43, #45 순서다. #43은 #44 위에 있으므로 번호 순서가 아니다.
- #4-#7은 범위 밖이다. 병합 순서에 넣지 않는다.
- #10부터 #45까지 36개는 **한 작업 시간 안에 끊지 않고** 병합한다. #10과 #14가 만든 회귀를 #42와 #44가 복원하고, 승인되지 않은 기본값(조작 중 DPR 낮춤 켜짐, #24)을 #45가 끈다. 중간에 멈추면 그동안 main 배포본에 이 상태가 남는다.
- PR마다 "기준을 main으로 바꿈 → 상태 확인 → 로컬 병합 결과 검사 → 병합 → 병합 확인"을 되풀이한다. 저장소는 병합한 가지를 지우지 않는다(`delete_branch_on_merge: false`). 그래서 기준을 직접 바꾼다.
- 병합 중에는 가지를 지우지 않는다. 가지 정리는 모든 병합과 배포 확인이 끝난 뒤 따로 승인받는다.

## 1. 예행 결과 (2026-12-22, 푸시하지 않음)

| 항목 | 결과 |
|---|---|
| 기준 main | `fb62248` (2026-12-22 03:34 UTC 봇 갱신) |
| 방법 | 임시 작업 트리에서 main 위에 아래 표 순서대로 PR 머리 커밋을 `git merge --no-ff` |
| 충돌 | 0건 (38개 모두) |
| 봇 자료 | 원본 `7c75e2b` 뒤 봇이 바꾼 7파일(`data/analysts.json`, `public/data/` 6파일)이 main 값 그대로 남음 |
| 결과 트리 | #45 머리 내용에 봇 7파일을 더한 것과 같음 |
| `npm run validate` | 통과 |
| `npm test` | 110파일, 1,212건 통과, 1건 건너뜀(D3로 꺼진 캔버스 연결 검사). 예행 뒤 #45에 끈 상태의 캔버스 검사 1건을 더했다 |
| `npm run build` | 통과. HTML UI 103.6, 지도 포함 541.1, 기본 3D 417.2 KiB |
| 복원 시험 | 6-2절 방법 B로 "묶음 전 상태"로 되돌림. 트리가 #9 병합 직후와 같고, 중간에 낀 가짜 봇 변경은 보존됨. `npm test` 1,057건 통과, `npm run build` 통과(108.7/547.6/447.3 KiB) |
| 중간 상태 | 독립 검토의 모의 실행에서 38개 병합 상태마다 `npm test`와 `npm run build` 통과 |
| 겹침 | 사슬은 봇이 커밋하는 경로(`refresh.yml` 88행, `satellite.yml` 30행)와 `package.json`·`package-lock.json`·`.github`를 바꾸지 않음 |
| Vercel 미리보기 | 38개 PR 머리 중 37개 성공, #16 1개 실패(Clone 단계 일시 오류, [14-integration.md](14-integration.md) 6절) |

예행 원자료: `/Users/kk/.cache/iren-part14c.FhdgWy/` (`rehearsal-merge.txt`, `rh-*.log`, `vercel-status.txt`).

## 2. 병합 순서

머리 커밋은 2026-12-22 기준 전체 SHA다. 병합할 때 PR의 머리 커밋이 이 값과 다르면 멈춘다(4절). "src 변경"은 앞 가지 대비 `src/` 아래 바뀐 파일 수다.

| 순서 | PR | 머리 커밋 | 지금 기준 가지 | src 변경 | 메모 |
|---|---|---|---|---:|---|
| 1 | #8 | `c5d5eb44621bd5223b0ef1f18da52f25bc674aec` | `main` | 7 | main 기준. 기준 바꾸기 없음 |
| 2 | #9 | `329ff4b0cb13768c346c8b918e3ebca06666ed8a` | `KYC32/data-history` | 5 |  |
| 3 | #10 | `8f274a8ec8d3f5c69466577f2a2c461a8a35c842` | `KYC32/data-evidence` | 36 | **묶음 시작**. 휴대폰 지도 오류 안내 회귀가 생김(#42가 복원) |
| 4 | #11 | `52efdcc519f21f0c470fc27fb53ecf97633e6cef` | `KYC32/perf-language` | 6 |  |
| 5 | #12 | `009e8cfd19fd982ca2bb70483766a36076d5f879` | `KYC32/perf-feeds` | 6 |  |
| 6 | #13 | `3bc92afca56f5bfed7cdcfba83531c35c915186a` | `KYC32/perf-terrain` | 23 |  |
| 7 | #14 | `5a793c525482cd201b600e911692960cdc57e9ac` | `KYC32/perf-campus` | 8 | 요약 자료 실패 회귀가 생김(#44가 복원) |
| 8 | #15 | `e3cb84fb76e67fd58d77f6f8891c97ec139d9d92` | `KYC32/perf-first-load` | 0 |  |
| 9 | #16 | `d158f214e15e1ec8c03a97d2f3245c3b1ca56f53` | `KYC32/perf-model-audit` | 1 | PR 미리보기 Vercel Clone 실패([14-integration.md](14-integration.md) 6절). 병합 상태가 UNSTABLE로 보일 수 있음 |
| 10 | #17 | `36e0dcdb355cc1a0683d5252067fa45ede155b7e` | `KYC32/perf-static-geometry` | 0 |  |
| 11 | #18 | `a6250d819269389eefbc79462397200db544a8a9` | `KYC32/perf-model-lod` | 0 |  |
| 12 | #19 | `80993d1616117495a3e71dde4a50ffc74a189d2a` | `KYC32/perf-resource-audit` | 3 |  |
| 13 | #20 | `fc65511d094b2e0004a5ad73466e5e7fada633ea` | `KYC32/perf-ao-resources` | 9 |  |
| 14 | #21 | `a13551e5d50d7fe78dfc45e76c4571f27fd3452c` | `KYC32/perf-hq-lifetime` | 0 |  |
| 15 | #22 | `a66d3985c4bcd6656cdc46260bb585921f7ed1d7` | `KYC32/perf-quality-probe` | 3 |  |
| 16 | #23 | `7db455063ddc20591c385d46858d007ac28ba5b0` | `KYC32/perf-interaction-signal` | 5 |  |
| 17 | #24 | `ae6f62443147683bb0ccfc50ccd50ea95aada0ae` | `KYC32/perf-interaction-shadows` | 4 | 조작 중 DPR 낮춤 켜짐(#45가 끔) |
| 18 | #25 | `425ac8d9ff4ce3f97d749278818f8c2652db373f` | `KYC32/perf-interaction-dpr` | 3 | 유휴 자동 화질 저하 제거(D4 승인, 유지) |
| 19 | #26 | `a4dacb93175927e8f2020829003741e9da002127` | `KYC32/perf-interaction-ao` | 1 |  |
| 20 | #27 | `891846887b99ad0d97c02e044276fb6228454f0e` | `KYC32/perf-interaction-regress` | 0 |  |
| 21 | #28 | `d6c6dc7e6079b39f039d11795eb5eeaaaad1ffec` | `KYC32/perf-interaction-summary` | 0 |  |
| 22 | #29 | `80f44a1d3a98a560068c35674bcbea342a283a86` | `KYC32/perf-shadow-cost` | 3 |  |
| 23 | #30 | `8e1b699fde2e45b2918dc35a59daff674708f86a` | `KYC32/perf-shadow-casters` | 4 |  |
| 24 | #31 | `981d447ad793ad1e54dee106a4a95aa9f8606450` | `KYC32/perf-idle-shadows` | 3 |  |
| 25 | #32 | `f4a44796fd0c31a6a814c12f8cea99caecd41875` | `KYC32/perf-mobile-shadow-map` | 3 |  |
| 26 | #33 | `504355cbd00c5d68e4b04b63faac7fa881da1a39` | `KYC32/perf-mobile-vegetation` | 2 |  |
| 27 | #34 | `1fea3b7b83beef4bba6b94b144c112b23da7f91d` | `KYC32/perf-desktop-ao` | 0 |  |
| 28 | #35 | `ef38a40674dedc9265b0c71bcc4449665f0c918c` | `KYC32/perf-shadow-regress` | 3 |  |
| 29 | #36 | `66499b633e047a41faae1261c92a3a3b6d7d9cce` | `KYC32/perf-mobile-map-dpr` | 0 |  |
| 30 | #37 | `fdf9bf0dd876fe8a89a63e741a0c51871bf6e0e4` | `KYC32/perf-shadow-summary` | 0 |  |
| 31 | #38 | `e4fe7b45ffcd46e7fa6d4c16c3aa21e81c39902c` | `KYC32/perf-precompute-baseline` | 3 |  |
| 32 | #39 | `efb763aa484b896ac653bc583bef4c3d12384a68` | `KYC32/perf-hq-layout` | 0 |  |
| 33 | #40 | `aac5fba90ede2d73fca28228e3ac5e9155c5597f` | `KYC32/perf-wasm-compare` | 3 |  |
| 34 | #41 | `2c691cd69191be7fb161186f6142d34d942c1df7` | `KYC32/perf-revenue-quarters` | 0 |  |
| 35 | #42 | `e3d26c1fe7b2278b0c9abbb2cab4939816f35b34` | `KYC32/perf-scale` | 3 | 휴대폰 지도 오류 안내 복원 |
| 36 | #44 | `fe9c380978a7304f791c954384d1de8ad9916a03` | `KYC32/perf-map-error` | 2 | 요약 자료 실패 복원 |
| 37 | #43 | `79c6ad55785617251dd05dad34551c3c3fddf145` | `KYC32/perf-load-error` | 0 | #44 위. 번호 순서가 아님 |
| 38 | #45 | 승인받은 머리 커밋 `S45`(아래 설명) | `KYC32/perf-integration` | 2 | #43 위. D3 반영. **묶음 끝** |

- **#45의 머리 커밋(`S45`)**: 이 문서는 자기 커밋의 SHA를 담을 수 없다. 그래서 병합 승인을 요청할 때 아래 명령의 값을 대표님께 알리고, 승인 기록에 전체 SHA로 남긴다. 그 값이 `S45`다. #45를 병합하기 직전에 3-2의 2)가 PR의 지금 머리와 `S45`를 대조한다. 다르면 병합하지 않고 다시 승인받는다. 병합 직전에 조회한 값을 `S45`로 쓰지 않는다. 그러면 대조할 기준이 없다.

```sh
gh pr view 45 --repo KYC32/iren-3d --json headRefOid --jq .headRefOid
```

- 1-2번(#8, #9)은 묶음 앞이라 따로 해도 된다. #9 병합 뒤에 멈추면 main은 원본 화면과 같은 상태다(예행 복원 시험의 상태).
- 3-38번(#10-#45)은 한 작업 시간에 끝낸다.

## 3. 명령

명령 블록은 zsh와 bash에서 그대로 붙여 넣어 쓴다. 한 터미널에서 이어서 실행한다. 변수(`W`, `REPO_DIR`, `N`, `S`)가 다음 블록에서 다시 쓰인다. 블록 하나를 실행하고 `통과`를 본 뒤 다음 블록으로 간다.

### 3-1. 시작 전 (한 번)

1. 대표님의 병합 승인을 확인한다. 승인 기록에 #45의 전체 SHA(`S45`)가 있는지 본다(2절).
2. 봇 실행 상태를 본다. 실행 중이면 끝날 때까지 기다린다.

```sh
gh run list --repo KYC32/iren-3d --workflow refresh.yml --limit 3
gh run list --repo KYC32/iren-3d --workflow satellite.yml --limit 1
```

   - `refresh.yml` 예정 시각은 화-토 11:30 UTC(20:30 KST)와 월-금 22:30 UTC(다음 날 07:30 KST)다. 실제 실행은 몇 시간 늦기도 했다(2026-12-22 실행 03:27 UTC). 그래서 시각만 믿지 않는다.
   - `satellite.yml`은 매월 3일과 17일 07:20 UTC다.
3. 검사용 작업 트리를 만든다. `REPO_DIR`에 저장소 경로를 먼저 넣는다. `node_modules` 링크는 `package-lock.json`이 같을 때만 쓴다. 이 작업 트리의 변경은 뒤 명령이 버리므로 다른 작업에 쓰지 않는다. 마지막 줄의 출력을 시작 전 main 커밋으로 기록한다.

```sh
W=$(mktemp -d ~/.cache/iren-merge.XXXXXX)
git -C "$REPO_DIR" fetch origin
git -C "$REPO_DIR" worktree add --detach "$W/check" origin/main
ln -s "$REPO_DIR/node_modules" "$W/check/node_modules"
git -C "$W/check" rev-parse origin/main
```

4. 그날의 main으로 예행을 한 번 더 한다. 2절 순서대로 머리 커밋을 `--no-ff` 병합하고 `npm test`, `npm run build`를 돌린다. #45는 `S45`를 쓴다. 충돌이 1건이라도 있거나 검사가 실패하면 시작하지 않는다.

### 3-2. PR 하나

`N`은 PR 번호, `S`는 2절의 머리 커밋 전체 SHA다. #45의 `S`는 승인 기록의 `S45`다.

```sh
N=8
S=c5d5eb44621bd5223b0ef1f18da52f25bc674aec
```

**1) 기준을 main으로 바꾼다.** 앞 PR의 5)가 통과한 직후에만 한다. #8과 고침 PR은 기준이 이미 main이므로 건너뛴다.

```sh
gh pr edit "$N" --repo KYC32/iren-3d --base main
```

**2) 기준, 머리 커밋, 병합 가능 여부를 확인한다.** `UNKNOWN`이면 10초 간격으로 약 2분까지 다시 본다.

```sh
for i in 1 2 3 4 5 6 7 8 9 10 11 12 13; do
  ST=$(gh pr view "$N" --repo KYC32/iren-3d --json baseRefName,headRefOid,mergeable,mergeStateStatus \
    --jq '[.baseRefName,.headRefOid,.mergeable,.mergeStateStatus]|join(" ")')
  case "$ST" in *" UNKNOWN "*) sleep 10 ;; *) break ;; esac
done
echo "$ST"
case "$ST" in "main $S MERGEABLE "*) echo "2) 통과" ;; *) echo "2) 중단: 4절을 본다" ;; esac
```

마지막 값은 보통 `CLEAN`이다. #16은 미리보기 배포 실패 때문에 `UNSTABLE`일 수 있다.

**3) 병합 결과를 로컬에서 검사한다(검수 M8).** Vercel은 테스트를 돌리지 않는다.

```sh
CHECKED=no
cd "$W/check" && git fetch -q origin && git checkout -q -f --detach origin/main \
  && git merge --no-ff -q -m "check #$N" "$S" && npm test && npm run build && CHECKED=$S
[ "$CHECKED" = "$S" ] && echo "3) 통과" || echo "3) 중단: 4절을 본다"
```

**4) 봇이 실행 중이 아닐 때 병합한다.** 병합 커밋 방식만 쓴다. 가지는 지우지 않는다(`--delete-branch`를 쓰지 않는다). 3)이 통과하지 않았으면 이 명령은 병합하지 않는다.

```sh
BUSY=$(gh run list --repo KYC32/iren-3d --limit 20 --json status --jq '[.[]|select(.status!="completed")]|length')
echo "끝나지 않은 봇 실행: $BUSY"
[ "$BUSY" = 0 ] && [ "$CHECKED" = "$S" ] \
  && gh pr merge "$N" --repo KYC32/iren-3d --merge --match-head-commit "$S" \
  && echo "4) 통과" || echo "4) 확인 필요: 아래 설명을 본다"
```

- `BUSY`가 0이 아니면 봇 실행이 끝날 때까지 기다린 뒤 2)부터 다시 한다. 값이 비어 있으면 조회가 실패한 것이다. 다시 조회한다.
- `gh pr merge`가 실패하면 먼저 PR 상태를 본다: `gh pr view "$N" --repo KYC32/iren-3d --json state --jq .state`. `MERGED`이면 5)로 간다. `OPEN`이면 2)부터 한 번만 다시 한다. 두 번째도 실패하면 멈춘다(4절).

**5) 병합을 확인한다.** 이 PR의 병합 커밋(`M`)을 보고, 둘째 부모가 `S`인지와 `M`이 `origin/main`에 들어 있는지 확인한다. main 머리는 보지 않는다. 병합 직후 봇이 푸시하면 머리는 봇 커밋이기 때문이다.

```sh
M=$(gh pr view "$N" --repo KYC32/iren-3d --json mergeCommit --jq '.mergeCommit.oid // empty')
git -C "$W/check" fetch -q origin \
  && [ "$(git -C "$W/check" rev-parse --verify -q "$M^2")" = "$S" ] \
  && git -C "$W/check" merge-base --is-ancestor "$M" origin/main \
  && echo "5) 통과 #$N 병합 커밋 $M" || echo "5) 중단: 4절을 본다"
```

- **기준을 main으로 바꾸는 시점**: 앞 PR이 main에 병합된 것을 5)에서 확인한 직후, 이 PR을 병합하기 직전이다. 더 일찍 바꾸면 PR 화면에 앞 PR의 변경까지 섞여 보인다. 바꾸지 않으면 이 PR은 앞 PR의 가지로 들어가고 main에는 반영되지 않는다(검수 B1).
- #16은 병합 기록(병합 커밋 메시지나 PR 댓글)에 "Vercel 미리보기 Clone 단계 일시 오류. 같은 커밋을 포함한 #17 배포 성공으로 대신 확인"이라고 남긴다. PR 미리보기는 재배포하지 않는다.

### 3-3. 배포 확인

병합할 때마다 Vercel이 main을 배포한다. PR마다 기다리지 않는다. 아래 지점에서는 다음 병합을 하지 않고, main 머리 커밋의 배포가 끝날 때까지 기다려 `success`를 확인한다. 머리가 봇 커밋이어도 그 안에 방금 병합한 PR이 들어 있으므로 머리의 배포를 본다.

```sh
git -C "$W/check" fetch -q origin
gh api "repos/KYC32/iren-3d/commits/$(git -C "$W/check" rev-parse origin/main)/statuses" \
  --jq '[.[]|select(.context=="Vercel")][0]|[.state,.target_url]|@tsv'
```

- 확인 지점: #9(묶음 앞), #14, #16, #25, #42, #44, #45(끝). #16은 PR 미리보기가 실패했으므로 main 배포로 대신 확인한다.
- 값이 비어 있거나 `pending`이면 아직 끝나지 않은 것이다. 기다린 뒤 다시 본다.

**배포가 실패하면(`failure`, `error`)** 다음 병합을 멈추고 Vercel 화면의 Build Logs에서 원문 오류를 읽는다.

> **대표 승인 대기.** 아래 재배포 기준은 제안이다. 승인받기 전에는 어느 경우든 재배포하지 않고, 멈춘 뒤 대표님께 보고한다.

| 빌드 로그 | 할 일 |
|---|---|
| 저장소 내려받기(Clone) 같은 Vercel 쪽 오류이고, 앱 오류가 없다 | 같은 커밋을 한 번만 다시 배포한다. 성공하면 이어서 병합한다. 다시 실패하면 중단하고 보고한다 |
| 앱 빌드 오류가 있다 | 재배포하지 않는다. 바로 중단하고 보고한다. 복구는 6-2절을 따른다 |
| 어느 쪽인지 분명하지 않다 | 앱 빌드 오류와 같게 다룬다 |

- 재배포하기 전에 실패한 커밋이 아직 main 머리인지 본다. 봇 커밋이 그 위에 올라왔으면 재배포하지 않는다. 옛 커밋을 다시 배포하면 운영 화면의 봇 자료가 옛 값으로 돌아갈 수 있다(추정). 새 머리의 배포 결과를 확인해 함께 보고한다.

### 3-4. 끝난 뒤

`S45`에 승인 기록의 값을 먼저 넣는다. 차이에는 봇이 커밋하는 경로만 나와야 한다. 고침 PR(6-2절 방법 A-2)을 넣었으면 그 파일도 나온다.

```sh
cd "$W/check" && git fetch -q origin && git checkout -q -f --detach origin/main \
  && git diff --stat "$S45" origin/main && npm test && npm run build
```

작업 트리를 지울 때는 `node_modules` 링크를 먼저 지운다.

```sh
cd "$REPO_DIR" && rm "$W/check/node_modules" && git worktree remove "$W/check"
```

- 배포된 main에서 2절의 회귀 두 곳(휴대폰 지도 오류 안내, 요약 자료 실패 때 페이지)과 기본 화면을 정지 화면으로 확인한다. 브라우저는 ego-browser를 먼저 쓴다.
- 병합한 가지의 정리(삭제)는 따로 승인받아 한다.

## 4. 중단 조건

다음 중 하나라도 생기면 다음 병합을 하지 않고 멈춘다. 멈춘 시각, PR 번호, main 머리 커밋, 원문 오류를 기록하고 대표님께 알린다. 복구는 6절을 따른다.

**이 PR을 병합하기 전**

1. PR의 머리 커밋이 2절의 값(#45는 `S45`)과 다르다(누가 새로 푸시함).
2. `mergeable`이 `CONFLICTING`이거나, 약 2분 동안 다시 봐도 `UNKNOWN`이다.
3. 기준 가지를 main으로 바꾸지 못했다.
4. 3-2의 3) 로컬 검사에서 병합, `npm test`, `npm run build` 중 하나가 실패한다.
5. `gh pr merge`가 두 번 실패하고 PR이 아직 `OPEN`이다.

**이 PR을 병합한 뒤**

6. 3-2의 5)가 통과하지 않는다. 병합 커밋의 둘째 부모가 `S`가 아니거나, 병합 커밋이 `origin/main`에 없다. `M`이 비어 있으면 10초 뒤 한 번 다시 본다. PR이 main이 아닌 가지로 들어갔으면 6-3절을 따른다.
7. 3-3 확인 지점에서 main 배포가 실패한다. 재배포 여부는 3-3절의 표를 따른다.
8. 봇 실행이 같은 시간에 실패하고 원인이 사슬의 변경으로 보인다.

봇 커밋이 main에 들어온 것만으로는 멈추지 않는다(5절).

## 5. 병합 도중 봇의 자동 갱신 커밋이 들어올 때

- 봇은 `git pull --rebase origin main` 뒤 푸시한다(`refresh.yml` 91-92행). 사슬 병합 커밋 위에 봇 커밋이 얹힌다. 봇이 커밋하는 경로와 사슬이 바꾸는 경로는 겹치지 않는다(1절). 그래서 글자 충돌은 생기지 않는다.
- 3-2의 3)은 매번 `origin/main`을 새로 받으므로 봇 커밋이 들어간 main으로 검사한다. 추가 작업은 없다.
- GitHub의 병합 상태가 다시 계산되는 동안 `mergeable`이 잠시 `UNKNOWN`일 수 있다. 3-2의 2)가 10초 간격으로 약 2분까지 다시 본다. 그래도 `UNKNOWN`이면 멈춘다.
- 병합 직후 봇이 푸시하면 main 머리는 병합 커밋이 아니라 봇 커밋이다. 그래서 3-2의 5)는 main 머리가 아니라 PR의 병합 커밋을 본다.
- 봇 실행이 진행 중이면 그 실행이 끝난 뒤 다음 PR을 병합한다. 3-2의 4)가 PR마다 확인한다. 봇은 rebase 뒤 푸시를 한 번만 한다. 그 사이에 병합이 끼면 푸시가 거부되고 그 회차의 새 자료는 main에 들어가지 않는다. 이미 main에 있는 자료는 영향이 없다.
- 봇 실행이 실패하면 사슬 변경 때문인지 본다. 사슬은 `.github`, `scripts/check-asof.mjs`, `scripts/fetch-*.mjs`, `package-lock.json`을 바꾸지 않는다. 원인이 외부(자료 출처, 번역 모델)면 병합을 계속한다.
- 6-2절 방법 B의 복원 명령은 봇 경로를 제외하므로, 되돌려도 봇 커밋은 남는다(예행에서 확인).

## 6. 중단했을 때 복구

### 6-1. #10을 병합하기 전에 멈춤 (묶음 앞)

- #8이나 #9에서 멈춘 경우와, #9까지 병합하고 #10을 아직 병합하지 않은 경우다.
- main에는 되돌릴 묶음 변경이 없다. 방법 B를 쓰지 않는다. 원인을 고친 뒤 아직 병합하지 않은 첫 PR부터 다시 시작한다. 고치는 방법은 6-2절 방법 A-1과 A-2를 따른다.
- #9 병합 뒤 상태는 예행에서 `npm test` 1,057건, `npm run build`가 통과했다.

### 6-2. #10을 병합한 뒤에 멈춤 (묶음 안, #45 배포 확인까지)

main 배포본에 회귀가 남아 있을 수 있다. 대표님께 알리고 하나를 고른다.

| 방법 | 쓰는 때 |
|---|---|
| A-1. PR 가지에서 고침 | 원인이 작고 분명하다. 원인이 있는 PR을 **아직 병합하지 않았다**(4절 1-5번) |
| A-2. main 기준 고침 PR | 원인이 작고 분명하다. 원인이 있는 PR을 **이미 병합했다**(4절 6-8번) |
| B. 묶음 전 상태로 복원 | 원인이 크거나 시간이 없다 |

**방법 A-1, PR 가지에서 고침**

1. 멈춘 PR의 가지에 고치는 커밋을 더해 푸시한다. 강제 푸시하지 않는다.
2. 새 머리 커밋을 대표님께 알리고, 그 값을 `S`로 쓴다. 2절의 값도 바꿔 적는다.
3. 남은 PR을 3-1의 4번처럼 로컬에서 예행한다. 뒤 가지에는 이 고침이 없어 충돌할 수 있다.
4. 3-2의 2)부터 이어 간다.

**방법 A-2, main 기준 고침 PR**

이미 병합한 PR의 가지에 커밋을 더해도 main에는 들어가지 않는다. main에서 새 가지를 만든다.

```sh
cd "$W/check" && git fetch -q origin && git checkout -q -f -B "fix-after-$N" origin/main \
  && pwd && git branch --show-current
```

1. 출력이 검사용 작업 트리의 경로와 `fix-after-` 가지인지 확인한다. 다르면 아무것도 고치지 않고 멈춘다. 맞으면 이 가지에서 고치고 커밋한다. `npm test`와 `npm run build`가 통과하면 푸시하고 main 기준 PR을 만든다: `git push origin "fix-after-$N"`, `gh pr create --repo KYC32/iren-3d --base main --head "fix-after-$N"`.
2. 고침 PR의 번호를 `N`, 머리 커밋을 `S`로 놓고 3-2의 2)-5)를 한다. 3-3처럼 main 배포 성공을 확인한다.
3. 남은 PR을 3-1의 4번처럼 로컬에서 예행한다. 고친 곳을 뒤 PR이 다시 바꾸면 충돌할 수 있다.
4. 아직 병합하지 않은 첫 PR부터 이어 간다.

**방법 B, 묶음 전 상태로 복원**

main 트리를 #10 병합 직전으로 되돌리는 새 커밋을 PR로 넣는다. 기록을 지우지 않는다(강제 푸시 없음). 봇 경로는 그대로 둔다. 먼저 묶음이 시작된 뒤 main에 들어온 커밋을 본다. 사슬 PR, 고침 PR, 봇 커밋이 아닌 것이 있으면 복원이 그 커밋도 되돌리므로 멈추고 대표님께 알린다.

```sh
BOT=(public/data/stock.json public/data/news.json public/data/news-ko.json data/shares.json \
     public/data/shares.json data/analysts.json public/data/analysts.json public/data/peers.json \
     public/data/short.json public/data/asof-check.json public/satellite public/data/satellite.json)
EX=(); for p in "${BOT[@]}"; do EX+=(":(exclude)$p"); done
M10=$(gh pr view 10 --repo KYC32/iren-3d --json mergeCommit --jq '.mergeCommit.oid // empty')
git -C "$W/check" fetch -q origin && git -C "$W/check" log --first-parent --format='%h %an %s' "$M10^1..origin/main"
```

다음 명령은 앞 단계가 하나라도 실패하면 푸시하지 않는다. #10을 아직 병합하지 않았거나 이미 복원해서 되돌릴 것이 없으면 커밋 전에 멈춘다.

```sh
BR="restore-before-10-$(date +%Y%m%d-%H%M%S)"
cd "$W/check" && git fetch -q origin && git checkout -q -f -B "$BR" origin/main \
  && PRE10=$(git rev-parse --verify -q "$M10^1") \
  && git merge-base --is-ancestor "$M10" HEAD \
  && git restore --source="$PRE10" --staged --worktree -- . "${EX[@]}" \
  && ! git diff --cached --quiet \
  && git commit -q -m "revert: restore main to the state before #10 (keep bot data)" \
  && git diff --quiet "$PRE10" HEAD -- . "${EX[@]}" \
  && npm test && npm run build \
  && git push -q origin "$BR" \
  && gh pr create --repo KYC32/iren-3d --base main --head "$BR" \
       --title "revert: #10 이후 병합을 되돌림" --body "묶음 병합 중단에 따른 복원. 봇 자료는 유지한다." \
  && echo "복원 PR 생성" || echo "중단: 푸시나 PR 생성이 끝나지 않았다. 위 출력을 본다"
```

- 복원 PR을 3-2의 2)-5)로 병합하고 3-3처럼 배포를 확인한다. 복원 PR 번호를 기록한다.
- **복원 뒤에는 남은 PR을 병합하지 않는다.** GitHub가 `MERGEABLE`로 보여도 병합하지 않는다. Git은 되돌린 PR을 "이미 병합됨"으로 보므로 그 내용이 main에 빠진 채 뒤 PR만 들어간다. 독립 검토의 모의 실행에서는 #14 뒤에 복원하고 이어 병합했을 때 #15-#19가 충돌 없이 들어갔고 #20에서야 충돌했다.
- `git revert -m 1`로 PR을 하나씩 되돌리는 방법은 12가지 중 6가지가 충돌한다([14-integration.md](14-integration.md) 5-2절). 묶음 전체를 되돌릴 때는 방법 B를 쓴다.

**복원한 뒤 다시 시작**

복원 커밋을 되돌리는 PR을 가장 먼저 main에 넣는다. `RN`에 복원 PR 번호를 먼저 넣는다(예: `RN=46`). `EX`는 방법 B의 첫 블록에서 만든 값이다. 새 터미널이면 그 블록부터 다시 실행한다.

```sh
R=$(gh pr view "$RN" --repo KYC32/iren-3d --json headRefOid --jq .headRefOid)
RM=$(gh pr view "$RN" --repo KYC32/iren-3d --json mergeCommit --jq '.mergeCommit.oid // empty')
BR="resume-after-restore-$(date +%Y%m%d-%H%M%S)"
cd "$W/check" && git fetch -q origin && git checkout -q -f -B "$BR" origin/main \
  && git merge-base --is-ancestor "$RM" HEAD \
  && git revert --no-edit "$R" \
  && git diff --quiet "$RM^1" HEAD -- . "${EX[@]}" \
  && npm test && npm run build \
  && git push -q origin "$BR" \
  && gh pr create --repo KYC32/iren-3d --base main --head "$BR" \
       --title "revert: 복원을 취소하고 묶음 병합을 다시 시작" --body "복원 커밋을 되돌린다. 이 PR 뒤에 남은 PR을 끊지 않고 병합한다." \
  && echo "재개 PR 생성" || echo "중단: 푸시나 PR 생성이 끝나지 않았다. 위 출력을 본다"
```

1. 이 PR을 병합하면 복원 직전 상태(회귀 포함)로 돌아간다. 그래서 #45까지 한 작업 시간에 끝낼 수 있을 때만 시작한다.
2. 병합하기 전에 로컬에서 예행한다. main 위에 이 PR과 남은 PR을 2절 순서대로 병합하고 `npm test`, `npm run build`를 돌린다.
3. 이 PR을 3-2의 2)-5)로 병합한다.
4. 2절 순서에서 아직 병합하지 않은 첫 PR부터 이어 간다. 이미 병합한 PR은 다시 병합하지 않는다.
5. `git diff --quiet`에서 멈추면 복원 뒤 main에 봇 자료가 아닌 변경이 들어온 것이다. `git diff --stat "$RM^1" HEAD -- . "${EX[@]}"`로 확인하고 대표님께 알린다.

### 6-3. PR이 main이 아닌 가지로 병합됨 (기준 바꾸기를 빠뜨림)

- main에는 반영되지 않았다. 그 PR은 닫힌 상태가 된다.
- 같은 가지로 main 기준 PR을 새로 만든다: `gh pr create --repo KYC32/iren-3d --base main --head <그 PR의 가지>`. 새 PR로 3-2의 2)-5)를 한다.
- 다음 PR의 기준 가지는 그 뒤에도 원래 가지다. 계속 3-2의 1)로 main으로 바꾼다.

## 7. 확인하지 못한 것

- 실제 GitHub 병합은 하지 않았다. 예행은 로컬 `git merge --no-ff`다. GitHub의 "Create a merge commit"과 결과 트리는 같다고 본다(추정).
- `gh pr merge`가 기준 변경이나 봇 푸시 직후에 거부되는지는 실제 저장소에서 확인하지 않았다. 3-2절과 6-2절의 명령은 로컬 모의 원격, 가짜 `gh`, 가짜 `npm`으로 #8-#14 구간에서만 시험했다(zsh와 bash).
- 병합이 이어질 때 Vercel이 main 배포를 차례로 쌓는지, 중간 배포를 취소하는지는 확인하지 않았다.
- 병합 중간 상태의 Vercel 운영 배포는 시험하지 않았다. PR 미리보기 37개가 성공한 것으로 대신 판단한다(추정).
- 병합 하나에 걸리는 시간은 재지 않았다.
