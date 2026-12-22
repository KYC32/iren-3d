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
| `npm test` | 110파일, 1,212건 통과, 1건 건너뜀(D3로 꺼진 캔버스 연결 검사) |
| `npm run build` | 통과. HTML UI 103.6, 지도 포함 541.1, 기본 3D 417.2 KiB |
| 복원 시험 | 3-3절 명령으로 "묶음 전 상태"로 되돌림. 트리가 #9 병합 직후와 같고, 중간에 낀 가짜 봇 변경은 보존됨. `npm test` 1,057건 통과, `npm run build` 통과(108.7/547.6/447.3 KiB) |
| 겹침 | 사슬은 봇이 커밋하는 경로(`refresh.yml` 88행, `satellite.yml` 30행)와 `package.json`·`package-lock.json`·`.github`를 바꾸지 않음 |
| Vercel 미리보기 | 38개 PR 머리 중 37개 성공, #16 1개 실패(Clone 단계 일시 오류, [14-integration.md](14-integration.md) 6절) |

예행 원자료: `/Users/kk/.cache/iren-part14c.FhdgWy/` (`rehearsal-merge.txt`, `rh-*.log`, `vercel-status.txt`).

## 2. 병합 순서

머리 커밋은 2026-12-22 기준이다. 병합할 때 PR의 머리 커밋이 이 값과 다르면 멈춘다(4절). "src 변경"은 앞 가지 대비 `src/` 아래 바뀐 파일 수다.

| 순서 | PR | 머리 커밋 | 지금 기준 가지 | src 변경 | 메모 |
|---|---|---|---|---:|---|
| 1 | #8 | `c5d5eb4` | `main` | 7 | main 기준. 기준 바꾸기 없음 |
| 2 | #9 | `329ff4b` | `KYC32/data-history` | 5 |  |
| 3 | #10 | `8f274a8` | `KYC32/data-evidence` | 36 | **묶음 시작**. 휴대폰 지도 오류 안내 회귀가 생김(#42가 복원) |
| 4 | #11 | `52efdcc` | `KYC32/perf-language` | 6 |  |
| 5 | #12 | `009e8cf` | `KYC32/perf-feeds` | 6 |  |
| 6 | #13 | `3bc92af` | `KYC32/perf-terrain` | 23 |  |
| 7 | #14 | `5a793c5` | `KYC32/perf-campus` | 8 | 요약 자료 실패 회귀가 생김(#44가 복원) |
| 8 | #15 | `e3cb84f` | `KYC32/perf-first-load` | 0 |  |
| 9 | #16 | `d158f21` | `KYC32/perf-model-audit` | 1 | PR 미리보기 Vercel Clone 실패(6절). 병합 상태가 UNSTABLE로 보일 수 있음 |
| 10 | #17 | `36e0dcd` | `KYC32/perf-static-geometry` | 0 |  |
| 11 | #18 | `a6250d8` | `KYC32/perf-model-lod` | 0 |  |
| 12 | #19 | `80993d1` | `KYC32/perf-resource-audit` | 3 |  |
| 13 | #20 | `fc65511` | `KYC32/perf-ao-resources` | 9 |  |
| 14 | #21 | `a13551e` | `KYC32/perf-hq-lifetime` | 0 |  |
| 15 | #22 | `a66d398` | `KYC32/perf-quality-probe` | 3 |  |
| 16 | #23 | `7db4550` | `KYC32/perf-interaction-signal` | 5 |  |
| 17 | #24 | `ae6f624` | `KYC32/perf-interaction-shadows` | 4 | 조작 중 DPR 낮춤 켜짐(#45가 끔) |
| 18 | #25 | `425ac8d` | `KYC32/perf-interaction-dpr` | 3 | 유휴 자동 화질 저하 제거(D4 승인, 유지) |
| 19 | #26 | `a4dacb9` | `KYC32/perf-interaction-ao` | 1 |  |
| 20 | #27 | `8918468` | `KYC32/perf-interaction-regress` | 0 |  |
| 21 | #28 | `d6c6dc7` | `KYC32/perf-interaction-summary` | 0 |  |
| 22 | #29 | `80f44a1` | `KYC32/perf-shadow-cost` | 3 |  |
| 23 | #30 | `8e1b699` | `KYC32/perf-shadow-casters` | 4 |  |
| 24 | #31 | `981d447` | `KYC32/perf-idle-shadows` | 3 |  |
| 25 | #32 | `f4a4479` | `KYC32/perf-mobile-shadow-map` | 3 |  |
| 26 | #33 | `504355c` | `KYC32/perf-mobile-vegetation` | 2 |  |
| 27 | #34 | `1fea3b7` | `KYC32/perf-desktop-ao` | 0 |  |
| 28 | #35 | `ef38a40` | `KYC32/perf-shadow-regress` | 3 |  |
| 29 | #36 | `66499b6` | `KYC32/perf-mobile-map-dpr` | 0 |  |
| 30 | #37 | `fdf9bf0` | `KYC32/perf-shadow-summary` | 0 |  |
| 31 | #38 | `e4fe7b4` | `KYC32/perf-precompute-baseline` | 3 |  |
| 32 | #39 | `efb763a` | `KYC32/perf-hq-layout` | 0 |  |
| 33 | #40 | `aac5fba` | `KYC32/perf-wasm-compare` | 3 |  |
| 34 | #41 | `2c691cd` | `KYC32/perf-revenue-quarters` | 0 |  |
| 35 | #42 | `e3d26c1` | `KYC32/perf-scale` | 3 | 휴대폰 지도 오류 안내 복원 |
| 36 | #44 | `fe9c380` | `KYC32/perf-map-error` | 2 | 요약 자료 실패 복원 |
| 37 | #43 | `79c6ad5` | `KYC32/perf-load-error` | 0 | #44 위. 번호 순서가 아님 |
| 38 | #45 | 이 절차서를 더한 커밋(병합 직전 확인) | `KYC32/perf-integration` | 2 | #43 위. D3 반영. **묶음 끝** |


- 1-2번(#8, #9)은 묶음 앞이라 따로 해도 된다. #9 병합 뒤에 멈추면 main은 원본 화면과 같은 상태다(예행 복원 시험의 상태).
- 3-38번(#10-#45)은 한 작업 시간에 끝낸다.

## 3. 명령

### 3-1. 시작 전 (한 번)

1. 대표님의 병합 승인을 확인한다.
2. 봇 실행 상태를 본다. 실행 중이면 끝날 때까지 기다린다.

```sh
gh run list --repo KYC32/iren-3d --workflow refresh.yml --limit 3
gh run list --repo KYC32/iren-3d --workflow satellite.yml --limit 1
```

   - `refresh.yml` 예정 시각은 화-토 11:30 UTC(20:30 KST)와 월-금 22:30 UTC(다음 날 07:30 KST)다. 실제 실행은 몇 시간 늦기도 했다(2026-12-22 실행 03:27 UTC). 그래서 시각만 믿지 않는다.
   - `satellite.yml`은 매월 3일과 17일 07:20 UTC다.
3. 검사용 작업 트리를 만든다. 저장소 경로는 `$REPO_DIR`로 둔다.

```sh
W=$(mktemp -d ~/.cache/iren-merge.XXXXXX)
git -C "$REPO_DIR" fetch origin
git -C "$REPO_DIR" worktree add --detach "$W/check" origin/main
ln -s "$REPO_DIR/node_modules" "$W/check/node_modules"   # package-lock.json 이 같을 때만
git -C "$W/check" rev-parse origin/main                     # MAIN0 으로 기록
```

4. 그날의 main으로 예행을 한 번 더 한다. 2절 순서대로 머리 커밋을 `--no-ff` 병합하고 `npm test`, `npm run build`를 돌린다. 충돌이 1건이라도 있거나 검사가 실패하면 시작하지 않는다.

### 3-2. PR 하나 (N: PR 번호, S: 2절의 머리 커밋 전체 SHA)

```sh
# 1) 기준을 main 으로 바꾼다. 앞 PR 의 병합을 5) 에서 확인한 직후에만 한다. #8 은 건너뛴다.
gh pr edit N --repo KYC32/iren-3d --base main

# 2) 상태를 확인한다. mergeable 이 UNKNOWN 이면 몇 초 뒤 다시 본다.
gh pr view N --repo KYC32/iren-3d --json baseRefName,headRefOid,mergeable,mergeStateStatus \
  --jq '[.baseRefName,.headRefOid,.mergeable,.mergeStateStatus]|@tsv'
# 기대: main  S  MERGEABLE  CLEAN   (#16 은 Vercel 실패 때문에 UNSTABLE 일 수 있다)

# 3) 병합 결과를 로컬에서 검사한다(검수 M8). Vercel 은 테스트를 돌리지 않는다.
cd "$W/check" && git fetch -q origin && git checkout -q --detach origin/main \
  && git merge --no-ff -q -m "check #N" S && npm test && npm run build

# 4) 병합한다. 병합 커밋 방식만 쓴다. 가지는 지우지 않는다(--delete-branch 쓰지 않음).
gh pr merge N --repo KYC32/iren-3d --merge --match-head-commit S

# 5) 병합을 확인한다. origin/main 의 두 번째 부모가 S 여야 한다.
git -C "$W/check" fetch -q origin && git -C "$W/check" log -1 --format='%H %P' origin/main
gh pr view N --repo KYC32/iren-3d --json state,mergedAt,baseRefName --jq '[.state,.baseRefName]|@tsv'   # MERGED  main
```

- **기준을 main으로 바꾸는 시점**: 앞 PR이 main에 병합된 것을 5)에서 확인한 직후, 이 PR을 병합하기 직전이다. 더 일찍 바꾸면 PR 화면에 앞 PR의 변경까지 섞여 보인다. 늦게 바꾸지 않으면 이 PR은 앞 PR의 가지로 들어가고 main에는 반영되지 않는다(검수 B1).
- #16은 병합 기록(병합 커밋 메시지나 PR 댓글)에 "Vercel 미리보기 Clone 단계 일시 오류. 같은 커밋을 포함한 #17 배포 성공으로 대신 확인"이라고 남긴다. 재배포하지 않는다.

### 3-3. 배포 확인

병합할 때마다 Vercel이 main을 배포한다. 배포는 차례로 쌓이므로 PR마다 기다리지 않는다. 아래 지점에서는 main 머리 커밋의 배포가 끝날 때까지 기다려 성공을 확인한다.

```sh
gh api repos/KYC32/iren-3d/commits/$(git -C "$W/check" rev-parse origin/main)/statuses \
  --jq '[.[]|select(.context=="Vercel")][0]|[.state,.target_url]|@tsv'
```

- 확인 지점: #9(묶음 앞), #14, #25, #42, #44, #45(끝).
- `failure`이면 4절 중단 조건이다. Vercel 화면의 Build Logs에서 원문 오류를 먼저 읽는다.

### 3-4. 끝난 뒤

```sh
cd "$W/check" && git fetch -q origin && git checkout -q --detach origin/main
git diff --stat <#45 머리 커밋> origin/main     # 봇이 커밋하는 경로만 나와야 한다
npm test && npm run build
git -C "$REPO_DIR" worktree remove "$W/check"    # node_modules 링크를 먼저 지운다: rm "$W/check/node_modules"
```

- 배포된 main에서 2절의 회귀 두 곳(휴대폰 지도 오류 안내, 요약 자료 실패 때 페이지)과 기본 화면을 정지 화면으로 확인한다. 브라우저는 ego-browser를 먼저 쓴다.
- 병합한 가지의 정리(삭제)는 따로 승인받아 한다.

## 4. 중단 조건

다음 중 하나라도 생기면 그 PR을 병합하지 않고 멈춘다. 멈춘 시각, PR 번호, main 머리 커밋, 원문 오류를 기록하고 대표님께 알린다.

1. PR의 머리 커밋이 2절의 값과 다르다(누가 새로 푸시함).
2. `mergeable`이 `MERGEABLE`이 아니다(충돌 `CONFLICTING` 포함).
3. 기준 가지를 main으로 바꾸지 못했거나, 병합 뒤 PR의 기준이 main이 아니다.
4. 3-2의 3) 로컬 검사에서 `npm test` 또는 `npm run build`가 실패한다.
5. 3-3 확인 지점에서 main 배포가 실패한다.
6. 병합 뒤 main의 두 번째 부모가 S가 아니다.
7. 봇 실행이 같은 시간에 실패하고 원인이 사슬의 변경으로 보인다.

봇 커밋이 main에 들어온 것만으로는 멈추지 않는다(5절).

## 5. 병합 도중 봇의 자동 갱신 커밋이 들어올 때

- 봇은 `git pull --rebase origin main` 뒤 푸시한다(`refresh.yml` 91-92행). 사슬 병합 커밋 위에 봇 커밋이 얹힌다. 봇이 커밋하는 경로와 사슬이 바꾸는 경로는 겹치지 않는다(1절). 그래서 글자 충돌은 생기지 않는다.
- 3-2의 3)은 매번 `origin/main`을 새로 받으므로 봇 커밋이 들어간 main으로 검사한다. 추가 작업은 없다.
- GitHub의 병합 상태가 다시 계산되는 동안 `mergeable`이 잠시 `UNKNOWN`일 수 있다. 몇 초 뒤 다시 본다.
- 봇 실행이 진행 중이면 그 실행이 끝난 뒤 다음 PR을 병합한다. 봇의 rebase와 병합이 같은 순간에 겹치는 것을 피한다.
- 봇 실행이 실패하면 사슬 변경 때문인지 본다. 사슬은 `.github`, `scripts/check-asof.mjs`, `scripts/fetch-*.mjs`, `package-lock.json`을 바꾸지 않는다. 원인이 외부(자료 출처, 번역 모델)면 병합을 계속한다.
- 3-3의 복원 명령은 봇 경로를 제외하므로, 되돌려도 봇 커밋은 남는다(예행에서 확인).

## 6. 중단했을 때 복구

### 6-1. #8 또는 #9에서 멈춤 (묶음 앞)

- main은 일관된 상태다. 원인을 고친 뒤 멈춘 PR부터 다시 시작한다.
- #9 병합 뒤 상태는 예행에서 `npm test` 1,057건, `npm run build`가 통과했다.

### 6-2. #10-#45 사이에서 멈춤 (묶음 안)

main 배포본에 회귀가 남아 있을 수 있다. 대표님께 알리고 둘 중 하나를 고른다.

- **방법 A, 앞으로 고침**: 원인이 작고 분명하면 멈춘 PR 위에 고치는 커밋을 더한다. 3-2의 2)-5)를 다시 하고 남은 PR을 계속 병합한다. PR 가지에 커밋을 더하므로 2절의 머리 커밋을 새 값으로 바꿔 적는다.
- **방법 B, 묶음 전 상태로 복원**: 원인이 크거나 시간이 없으면 main 트리를 #9 병합 직후로 되돌리는 새 커밋을 PR로 넣는다. 기록을 지우지 않는다(강제 푸시 없음). 봇 경로는 그대로 둔다.

```sh
cd "$W/check" && git fetch -q origin && git checkout -q -B restore-before-10 origin/main
P9=<#9 병합 커밋>   # 3-2 의 5) 에서 기록한 값
BOT=(public/data/stock.json public/data/news.json public/data/news-ko.json data/shares.json \
     public/data/shares.json data/analysts.json public/data/analysts.json public/data/peers.json \
     public/data/short.json public/data/asof-check.json public/satellite public/data/satellite.json)
EX=(); for p in $BOT; do EX+=(":(exclude)$p"); done      # zsh 기준. bash 는 "${BOT[@]}" 로 쓴다
git restore --source="$P9" --staged --worktree -- . $EX
git commit -m "revert: restore main to the state after #9 (keep bot data)"
git diff --stat "$P9" HEAD -- . $EX                       # 아무것도 나오지 않아야 한다
npm test && npm run build
git push origin restore-before-10
gh pr create --repo KYC32/iren-3d --base main --head restore-before-10 --title "revert: #10 이후 병합을 되돌림" --body "..."
```

- 복원 PR을 병합한 뒤 3-3처럼 배포를 확인한다.
- 되돌린 뒤 다시 병합하려면, 남은 PR 가지들은 이미 main에 들어간 병합 커밋을 포함하므로 Git이 "이미 병합됨"으로 본다. 다시 넣으려면 복원 커밋을 revert하는 PR을 만든다. 이 경우의 절차는 그때 새로 예행한다.
- `git revert -m 1`로 PR을 하나씩 되돌리는 방법은 12가지 중 6가지가 충돌한다([14-integration.md](14-integration.md) 5-2절). 묶음 전체를 되돌릴 때는 방법 B를 쓴다.

### 6-3. PR이 main이 아닌 가지로 병합됨 (기준 바꾸기를 빠뜨림)

- main에는 반영되지 않았다. 그 PR은 닫힌 상태가 된다.
- 같은 가지로 main 기준 PR을 새로 만든다: `gh pr create --repo KYC32/iren-3d --base main --head <그 PR의 가지>`. 새 PR로 3-2의 2)-5)를 한다.
- 다음 PR의 기준 가지는 그 뒤에도 원래 가지다. 계속 3-2의 1)로 main으로 바꾼다.

## 7. 확인하지 못한 것

- 실제 GitHub 병합은 하지 않았다. 예행은 로컬 `git merge --no-ff`다. GitHub의 "Create a merge commit"과 결과 트리는 같다고 본다(추정).
- 병합 중간 상태의 Vercel 운영 배포는 시험하지 않았다. PR 미리보기 37개가 성공한 것으로 대신 판단한다(추정).
- 병합 하나에 걸리는 시간은 재지 않았다.
