// Natural Earth 50m 원본(주·도 경계, 호수)을 캐시 폴더로 내려받습니다 (최초 1회).
// 사용법: npm run geo:fetch   → scripts/.cache/ (git 에 올리지 않음)
//   주·도 경계 = build-borders.mjs · 호수 = build-globe-image.py
// 출처: https://github.com/nvkelso/natural-earth-vector (Natural Earth, 퍼블릭 도메인)
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'

const BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/'
const dir = new URL('./.cache/', import.meta.url)
mkdirSync(dir, { recursive: true })
for (const name of ['ne_50m_admin_1_states_provinces.geojson', 'ne_50m_lakes.geojson']) {
  const out = new URL(name, dir)
  if (existsSync(out)) { console.log('이미 받아 둔 파일이 있습니다:', out.pathname); continue }
  const res = await fetch(BASE + name)
  if (!res.ok) throw new Error(`다운로드 실패: ${name} HTTP ${res.status}`)
  writeFileSync(out, Buffer.from(await res.arrayBuffer()))
  console.log('✅ 저장:', out.pathname)
}
