// =============================================================
// bundle-size.mjs — 진입점에서 시작해 함께 받아야 하는 번들 파일 목록 모으기
// -------------------------------------------------------------
// Vite 빌드가 만드는 manifest.json 에는 파일마다 "이 파일이 정적으로 import 하는 다른 파일"이 적혀 있습니다.
// 진입점(roots)에서 출발해 그 import 를 줄줄이 따라가며 필요한 .js·.css 파일을 모읍니다.
// 동적 import(지연 로딩)는 따라가지 않으므로, 지연 로딩되는 부분을 세려면 그 파일을 roots 에 직접 넣어야 합니다.
// check-size.mjs 가 이 목록과, 주소로 따로 받는 JSON(아래 "첫 화면에서 주소로 받는 JSON")으로 gzip 크기를 잽니다.
// =============================================================
// manifest의 정적 의존성을 순회합니다. 중복·순환 import는 한 번만 계산합니다.
// manifest: dist/.vite/manifest.json 내용, roots: 출발할 진입점 키 목록 (예: 'index.html')
// 결과: 겹치지 않는 파일 경로 배열
export function collectChunks(manifest, roots) {
  // seen: 이미 방문한 manifest 항목 (순환 import 에서 무한 반복 방지), files: 모은 파일
  const seen = new Set()
  const files = new Set()
  function visit(key) {
    if (seen.has(key)) return
    const entry = manifest[key]
    // 진입점 이름이 틀렸거나 빌드 구성이 바뀐 경우 — 조용히 넘어가지 말고 바로 알림
    if (!entry) throw new Error(`번들 manifest에 없는 진입점: ${key}`)
    seen.add(key)
    // 이 항목의 JS 파일 + 딸린 CSS·자산 중 .js/.css 만 크기 계산 대상 (이미지 등은 제외)
    if (entry.file.endsWith('.js')) files.add(entry.file)
    for (const file of [...(entry.css ?? []), ...(entry.assets ?? [])]) if (/\.(js|css)$/.test(file)) files.add(file)
    // 정적 import 한 파일들도 따라가서 같은 일을 반복 (재귀)
    for (const dependency of entry.imports ?? []) visit(dependency)
  }
  roots.forEach(visit)
  return [...files]
}

// =============================================================
// 첫 화면에서 주소로 받는 JSON (언어 사전·지형 격자)
// -------------------------------------------------------------
// 사전과 지형은 import 가 아니라 fetch 로 받으므로 collectChunks 에 잡히지 않습니다.
// manifest 의 assets 목록도 쓸 수 없습니다: 지형 4곳과 본사 사전이 모두 적혀 있지만 첫 화면은 그중 일부만 받습니다.
// 그래서 첫 화면에서 받는 파일을 여기에 적고, src 에서 주소로 가져온 JSON(?url) 중 적히지 않은 것이 있으면 실패시킵니다.
// 잡지 못하는 것: public/data 에서 fetch 로 받는 새 파일, JSON 이 아닌 파일(.bin 등).
// 모든 첫 화면이 받는 infra-summary.json 과 index.html 도 어느 예산에도 넣지 않습니다.
// =============================================================
const I18N = 'src/i18n/', TERRAIN = 'src/scene/terrain/'
// 화면 언어 하나만 받음 → 더 큰 쪽으로 셈
export const DICTIONARIES = [I18N + 'ko.json', I18N + 'en.json']
// 주소 없이 열면 나오는 캠퍼스(차일드레스)의 지형. 다른 부지는 그 부지를 열 때 하나만 받음
// 값이 고정돼 있음: 기본 부지(src/store/useAppStore.js)를 바꾸면 여기도 고쳐야 하고, 고치지 않아도 검사는 알려 주지 않음
export const FIRST_TERRAIN = TERRAIN + 'childress.json'
// 기본 첫 화면 두 곳(차일드레스 3D, 지도)에서 받지 않는 JSON
// 본사 사전은 본사 화면이나, 캠퍼스 패널의 경영진 약속 칸(SitePromises)을 열 때 받음
export const DEFERRED = [I18N + 'hq-ko.json', I18N + 'hq-en.json']

// 예산 목록 (limit 단위: KiB, gzip 기준). 한도는 대표 결정 D13 (docs/perf/14-integration.md 7-2절)
//   1) HTML UI: 패널·KPI 등 기본 화면 코드(index.html 에서 정적으로 import 되는 것) + 언어 사전
//   2) 실제 지도 포함 전체: HTML UI + 지연 로딩되는 maplibre 실제 지도(GeoMap)
//   3) 기본 3D 현장과 UI: HTML UI + 3D 장면(three.js) + 첫 캠퍼스 지형 — 추가 모형과 선택적 후처리는 제외
export const BUDGETS = [
  { label: 'HTML UI', roots: ['index.html'], limit: 110 },
  { label: '실제 지도 포함 전체', roots: ['index.html', 'src/map/GeoMap.jsx', 'src/ui/MapSidebar.jsx'], limit: 550 },
  { label: '기본 3D 현장과 UI', roots: ['index.html', 'src/scene/Scene.jsx', 'src/scene/SiteView.jsx', 'src/ui/CampusHud.jsx'], terrain: true, limit: 435 },
]

// 세야 할 사전·지형이 빌드 목록에 없거나, 주소로 가져온 JSON 이 분류돼 있지 않으면 바로 실패합니다.
// 차일드레스가 아닌 지형은 세지 않으므로, 폴더 밖으로 옮겨도 여기서 잡지 않습니다.
// sources: src/i18n 과 src/scene/terrain 에 실제로 있는 JSON 경로 목록
export function assertJsonCounted(manifest, sources) {
  // 폴더의 파일이 빌드 결과에 JSON 으로 없음: public/ 으로 옮겼거나 다른 방식으로 불러옴
  for (const key of new Set([...sources, ...DICTIONARIES, FIRST_TERRAIN])) {
    if (!manifest[key]?.file?.endsWith('.json')) throw new Error(`크기 검사에서 빠진 사전·지형: ${key} (빌드 목록에 JSON 파일로 없음)`)
  }
  const outputs = new Map(Object.entries(manifest).filter(([, entry]) => entry.file?.endsWith('.json')).map(([key, entry]) => [entry.file, key]))
  // 어느 묶음에서 받는지 정하지 않은 새 JSON
  for (const key of outputs.values()) {
    if (![...DICTIONARIES, ...DEFERRED].includes(key) && !key.startsWith(TERRAIN)) throw new Error(`크기 검사에서 빠진 JSON: ${key} (bundle-size.mjs 에서 첫 화면 여부를 정하세요)`)
  }
  for (const entry of Object.values(manifest)) for (const file of entry.assets ?? []) {
    if (file.endsWith('.json') && !outputs.has(file)) throw new Error(`크기 검사에서 빠진 JSON: ${file} (원본 경로를 알 수 없음)`)
  }
}

// 예산마다 첫 화면 파일의 크기를 더합니다. size: 결과 파일 경로 → KiB
export function measureBudgets(manifest, sources, size, budgets = BUDGETS) {
  assertJsonCounted(manifest, sources)
  const dictionary = DICTIONARIES.map(key => manifest[key].file).reduce((a, b) => (size(b) > size(a) ? b : a))
  return budgets.map(({ label, roots, terrain, limit }) => {
    const files = [...collectChunks(manifest, roots), dictionary, ...(terrain ? [manifest[FIRST_TERRAIN].file] : [])]
    const total = files.reduce((sum, file) => sum + size(file), 0)
    return { label, limit, files, total, ok: total <= limit }
  })
}
