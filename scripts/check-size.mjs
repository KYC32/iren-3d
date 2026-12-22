// =============================================================
// check-size.mjs — 첫 화면 번들 크기 검사 (용량 예산)
// -------------------------------------------------------------
// `npm run build` 가 끝나면 자동으로 실행됩니다 (package.json 의 postbuild).
// 예산(budget)마다 첫 화면에 필요한 JS·CSS 파일과 언어 사전·지형 JSON 을 모아 gzip 압축 크기를 재고,
// 한도를 넘으면 종료 코드 1 로 빌드를 실패시킵니다 → 모르는 사이에 첫 로딩이 느려지는 걸 막음.
// HTML UI와 초기 3D 지도를 별도 계산. 지연 로딩된 Scene도 첫 지도 예산에 포함합니다.
// =============================================================
import { readdirSync, readFileSync } from 'node:fs'
import { checkCampusBuild } from './lib/campus-assets.mjs'
import { gzipSync } from 'node:zlib'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BUDGETS, measureBudgets } from './lib/bundle-size.mjs'
import { SINGLE_COMPANY } from '../src/config.js'

// 빌드 결과 폴더(dist)와, Vite 가 남긴 "파일 ↔ import 관계" 목록(manifest)
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(ROOT, 'dist')
const manifest = JSON.parse(readFileSync(join(DIST, '.vite/manifest.json'), 'utf8'))
const read = (path) => readFileSync(join(DIST, path))
// 파일마다 gzip 으로 압축한 크기(바이트 ÷ 1024 = KiB) — 실제 네트워크 전송량에 가까움
const size = (path) => gzipSync(read(path)).length / 1024
// 저장소에 있는 사전·지형 목록. 하나라도 빌드 결과에서 빠지면 검사가 실패함
const jsonIn = (dir) => readdirSync(join(ROOT, dir)).filter((name) => name.endsWith('.json')).map((name) => dir + '/' + name)
const sources = ['src/i18n', 'src/scene/terrain'].flatMap(jsonIn)
// 단일 회사 모드가 아니면 지구본(GlobeView)도 첫 3D 화면에 들어가므로 함께 셈
const budgets = BUDGETS.map((budget) => (budget.terrain && !SINGLE_COMPANY ? { ...budget, roots: [...budget.roots, 'src/scene/GlobeView.jsx'] } : budget))
// 예산과 한도는 lib/bundle-size.mjs 의 BUDGETS
for (const { label, total, limit, ok } of measureBudgets(manifest, sources, size, budgets)) {
  console.log(`${ok ? '✅' : '❌'} ${label}: ${total.toFixed(2)} KiB (gzip) / 한도 ${limit} KiB`)
  // 바로 끝내지 않고 종료 코드만 1 로 표시 → 나머지 예산도 모두 출력한 뒤 실패로 끝남
  if (!ok) process.exitCode = 1
}

// 번들 한도와 별도로, 배포 파일 및 전용 모델 경계를 검사합니다.
const terrain = join(ROOT, 'src/scene/terrain')
const grids = Object.fromEntries(readdirSync(terrain).filter(name => name.endsWith('.json'))
  .map(name => [name.slice(0, -5), readFileSync(join(terrain, name))]))
checkCampusBuild(manifest, read, grids)
