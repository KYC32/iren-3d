// =============================================================
// RecordDirector — 녹화 모드에서 영상을 한 프레임씩 만들어 녹화 서버로 보냅니다.
// -------------------------------------------------------------
// 프레임마다:
//   1) 스토리보드에서 지금 장면(shot)을 찾아 지구본/캠퍼스 화면을 맞추고
//   2) 카메라를 장면의 동선 함수로 배치하고
//   3) advance(t): R3F 시계를 정확히 t초로 맞춰 애니메이션(트럭·크레인·링)을 진행시키고 렌더
//   4) 3D 그림을 2D 캔버스에 옮긴 뒤 라벨·자막·페이드를 그려
//   5) PNG 로 /frame 에 POST  → 녹화 서버가 저장 → 끝나면 ffmpeg 가 mp4 로 합침
// Canvas 는 frameloop="never" 라서 화면 속도와 상관없이 정확히 30fps 로 찍힙니다.
// =============================================================
import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import { useAppStore } from '../store/useAppStore.js'
import { energizeLabel, fmtMw, unallocatedText } from '../data/format.js'
import { layoutCampus, campusStateAt } from '../scene/layoutCampus.js'
import { styleOf, PENDING_COLOR } from '../data/statusStyle.js'
import { RECORD } from './recordMode.js'
import { DURATION, SHOTS, buildCards, OG_CARD, OG_VIEW, shotAt, fadeAt, clamp01, easeInOut, lerp } from './storyboard.js'
import { drawPill, drawPins, drawPinLabels, drawCards, drawFade, drawRanking, drawStamp } from './overlay.js'
import { placeGlobeCamera, planPins, projectPin } from './globeFrame.js'
import { viewInfra } from '../data/view.js'
import { toMonth, monthKey, monthLabel, companyRanking } from '../data/timeline.js'
import { statusNames } from '../ui/campusStatus.js'

// 숨겨진 브라우저 탭에서는 setTimeout 이 크게 늦춰지므로(탭 절전),
// MessageChannel 로 "한 차례 양보"하며 조건을 기다립니다. (탭 상태와 무관하게 동작)
const yieldTask = () => new Promise((r) => { const ch = new MessageChannel(); ch.port1.onmessage = () => r(); ch.port2.postMessage(0) })
async function waitFor(cond, timeoutMs = 15000) {
  const end = performance.now() + timeoutMs
  while (!cond() && performance.now() < end) await yieldTask()
  return cond()
}
// 저장 요청이 끊기면 같은 프레임을 다시 보냄 (긴 녹화 중에 한 번 끊겨 전체가 멈춘 일이 있음). 다시 보낸 횟수는 녹화 서버가 적음
let resent = 0
async function save(url, body) {
  for (let left = 3; ; left--) {
    try { return await fetch(url, { method: 'POST', body }) } catch (e) {
      if (!left) throw new Error(`저장하지 못함: ${url}`, { cause: e })
      resent++
      await new Promise((r) => setTimeout(r, 300))
    }
  }
}
async function settleFrames(n = 5) { for (let i = 0; i < n; i++) await yieldTask() }

export default function RecordDirector() {
  const { camera, gl, scene, advance } = useThree()
  // 데이터가 준비됐는지만 구독 (날짜가 바뀔 때마다 녹화 루프가 다시 시작되면 안 됨)
  const ready = useAppStore((s) => !!s.data)

  useEffect(() => {
    if (!ready || !RECORD) return
    let cancelled = false
    const { W, H, FPS, only, lang, format } = RECORD
    const t = useAppStore.getState().dictionary
    const aspect = W / H
    // 자막 숫자는 자료에서 한 번 계산 (원본·기준일 기준이라 녹화 중 날짜가 흘러도 같음)
    const cards = buildCards(useAppStore.getState().data, lang, t.status)
    const names = statusNames(t.status, lang === 'ko') // 이름표의 상태도 자막·사이트 상태 줄과 같은 말
    const { raw, sites: finalSites } = useAppStore.getState().data, asOf = useAppStore.getState().asOfMonth
    const plan = planPins(raw.sites, finalSites)
    // 달이 흐르는 장면에서 그 달이 시작되는 시각 · 부지마다 처음 나타나는 달 (핀이 갑자기 튀어나오지 않고 0.3초에 자라게)
    const firstMonth = Object.fromEntries(finalSites.map((s) => [s.id, -Infinity]))
    const timeOf = (shot, month) => { const from = toMonth(shot.date.from); return lerp(shot.t0, shot.t1, (month - 0.5 - from) / (asOf - from)) }
    for (const shot of SHOTS.filter((s) => s.date)) for (let m = asOf; m >= toMonth(shot.date.from); m--) {
      const there = new Set(viewInfra(raw, m).sites.map((s) => s.id))
      for (const s of finalSites) if (!there.has(s.id) && firstMonth[s.id] === -Infinity) firstMonth[s.id] = m + 1
    }
    // 사이트 목록은 날짜에 따라 달라지므로 매 프레임 스토어에서 지금 값을 읽음
    const cur = () => {
      const sites = useAppStore.getState().data.sites
      return { sites, byId: Object.fromEntries(sites.map((s) => [s.id, s])) }
    }
    // 캠퍼스 고정 배치는 사이트마다 한 번만 계산해 보관 (원본 기준이라 날짜와 무관)
    const layoutCache = new Map()
    const layoutOf = (site) => {
      if (!layoutCache.has(site.id)) layoutCache.set(site.id, layoutCampus(site._raw))
      return layoutCache.get(site.id)
    }
    // 캠퍼스에서 카메라가 바라볼 곳: 실제 건물(빈 부지 제외)과 변전소의 중심
    const focusOf = (site) => {
      const L = layoutOf(site)
      const pts = [...L.blocks.filter((b) => b.kind !== 'lot').map((b) => [b.x, b.z]), [L.substation.x, L.substation.z]]
      const cx = pts.reduce((n, p) => n + p[0], 0) / pts.length
      const cz = pts.reduce((n, p) => n + p[1], 0) / pts.length
      return new Vector3(cx, 0, cz)
    }
    const name = (o) => (lang === 'ko' && o.name_ko ? o.name_ko : o.name)
    const v = new Vector3()

    // ---------- 1) 화면(지구본/캠퍼스) 맞추기 ----------
    async function ensureView(shot) {
      const st = useAppStore.getState()
      if (shot.type === 'site') {
        if (st.view === 'site' && st.selectedSiteId === shot.site) return
        useAppStore.setState({ view: 'site', selectedSiteId: shot.site, hoverId: null })
        // React 가 캠퍼스를 실제로 만들 때까지 기다림
        await waitFor(() => scene.getObjectByName(`site-${shot.site}`))
        await settleFrames()
        // 건물 모형을 받는 동안의 임시 상자가 찍히지 않게, 모형으로 바뀐 뒤에 찍음
        await waitFor(() => !scene.getObjectByName('hall-loading'))
        await settleFrames()
      } else {
        if (st.view === 'globe') return
        useAppStore.setState({ view: 'globe', selectedSiteId: null, hoverId: null })
        await waitFor(() => !scene.getObjectByName(`site-${st.selectedSiteId}`))
        await settleFrames()
      }
    }

    // ---------- 2) 카메라 동선 ----------
    function placeCamera(time, shot) {
      const p = clamp01((time - shot.t0) / (shot.t1 - shot.t0))
      const e = easeInOut(p)
      if (shot.type === 'globe') {
        placeGlobeCamera(camera, shot, time, gl.domElement.width, gl.domElement.height, (id) => plan.spot[id])
        return
      } else {
        // 캠퍼스 주위를 천천히 돌며 살짝 다가감
        const site = cur().byId[shot.site]
        const L = layoutOf(site)
        const o = shot.orbit
        const R = L.side * 2.3 * lerp(o.dist0, o.dist1, e) * (aspect < 1 ? 1.45 : format === 'og' ? OG_VIEW.dist : 1)
        // 가로 영상은 부지 중심, 세로 영상은 실제 건물 중심을 바라봄 (좁은 화면에 빈 부지보다 건물을)
        const target = aspect < 1 ? focusOf(site) : new Vector3()
        const az = lerp(o.az0, o.az1, e)
        const polar = lerp(o.polar0, o.polar1, e)
        camera.position.set(
          target.x + R * Math.sin(polar) * Math.sin(az),
          R * Math.cos(polar),
          target.z + R * Math.sin(polar) * Math.cos(az),
        )
        camera.lookAt(target)
      }
      // 세로 영상의 캠퍼스 장면: 자막(화면 62% 높이) 위쪽에 캠퍼스가 오도록 화면 프레임을 아래로 12% 밀기
      const fw = gl.domElement.width, fh = gl.domElement.height
      if (aspect < 1 && shot.type === 'site') camera.setViewOffset(fw, fh, 0, fh * 0.12, fw, fh)
      else if (format === 'og' && shot.type === 'site') camera.setViewOffset(fw, fh, -fw * OG_VIEW.x, -fh * OG_VIEW.y, fw, fh)
      else if (camera.view?.enabled) camera.clearViewOffset()
      camera.updateMatrixWorld()
    }

    // 3D 좌표 → 2D 화면 좌표 (화면 밖이면 null)
    function project(pos) {
      v.copy(pos).project(camera)
      if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null
      return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]
    }

    // ---------- 4) 3D 라벨을 2D 로 ----------
    function drawLabels(o, shot, time) {
      // 세로 영상은 휴대폰에서 보므로 라벨을 더 크게
      const u = (Math.min(W, H) / 1080) * (aspect < 1 ? 1.35 : 1)
      if (shot.type === 'globe') {
        const { sites, byId } = cur()
        const pins = Object.fromEntries(sites.map((s) => {
          const style = styleOf(s.status), speed = style.ringSpeed
          return [s.id, {
            ...projectPin(camera, plan.spot[s.id], s.grid_mw, W, H, u), color: style.color,
            pulse: speed > 0 ? (time * speed * 0.6 + finalSites.findIndex((x) => x.id === s.id) * 0.137) % 1 : 1,
            grow: shot.date ? easeInOut(clamp01((time - timeOf(shot, firstMonth[s.id])) / 0.3)) : 1,
          }]
        }))
        drawPins(o, Object.values(pins), u)
        // 가까이 모인 부지는 대표 하나만 이름표를 두고 나머지는 '+N' (대표가 아직 없던 달에는 그 달에 있던 부지)
        const labels = []
        for (const group of plan.groups) {
          const here = group.filter((id) => byId[id]), s = byId[here[0]]
          if (!s) continue
          const p = pins[s.id], alpha = p.shown * p.grow
          if (alpha <= 0) continue
          labels.push({ x: p.x, y: p.y, left: plan.left[s.id], alpha, color: p.color, text: name(s), sub: fmtMw(s.grid_mw) + (here.length > 1 ? ` +${here.length - 1}` : '') })
        }
        drawPinLabels(o, labels, u * 1.15)
      } else {
        const site = cur().byId[shot.site]
        // 고정 배치 + 지금 날짜의 상태 (블록 상태·변전소 통전 여부)
        const L = { ...layoutOf(site), ...campusStateAt(layoutOf(site), site._raw, useAppStore.getState().month) }
        const bById = Object.fromEntries(site.buildings.map((b) => [b.id, b]))
        const midOf = (b) => { const row = L.blocks.filter((x) => x.buildingId === b.buildingId && !x.asLot); return row[row.length >> 1] }
        for (const b of L.blocks) {
          if (b.asLot || !(b.kind === 'miner_hall' ? b === midOf(b) : b.isAnchor)) continue
          // 채굴동은 여러 칸이 한 줄이라 가운데 칸의 뒤쪽에 이름표를 둠 (첫 칸에 두면 앞줄 Horizon 1 이름표와 겹침)
          const xy = project(new Vector3(b.x, b.h + 1.6, b.kind === 'miner_hall' ? b.z - b.d / 2 : b.z))
          if (!xy) continue
          const bld = b.buildingId ? bById[b.buildingId] : null
          const text = bld ? name(bld) : unallocatedText(L.unallocated, lang === 'ko')
          const sub = bld ? (bld.customer ?? names[b.status]) : L.unallocated.estimated ? null : lang === 'ko' ? '용도 미발표' : 'unallocated'
          drawPill(o, xy[0], xy[1], u * 1.05, { color: styleOf(b.status).color, text, sub })
        }
        // 변전소
        const sxy = project(new Vector3(L.substation.x, 4, L.substation.z))
        if (sxy) {
          const energized = L.substation.status === 'energized'
          drawPill(o, sxy[0], sxy[1], u * 1.05, {
            color: energized ? styleOf('operating').color : PENDING_COLOR,
            text: lang === 'ko' ? '변전소' : 'Substation',
            sub: energized ? fmtMw(L.substation.mw) : energizeLabel(L.substation, t),
          })
        }
      }
    }

    // ---------- 전체 루프 ----------
    async function run() {
      const out = document.createElement('canvas')
      out.width = W
      out.height = H
      const o = out.getContext('2d')
      o.imageSmoothingQuality = 'high'
      await document.fonts.ready
      // 지구본 그림과 경계선(fetch)이 씬에 올라올 때까지 기다림. 안 올라오면 빈 지구본을 찍지 않고 멈춤
      if (!await waitFor(() => scene.getObjectByName('record-globe') && scene.getObjectByName('borders'))) throw new Error('지구본이 15초 안에 준비되지 않음')
      await settleFrames(20)
      const total = Math.round(DURATION * FPS)
      const frames = only != null ? only.map((sec) => Math.round(sec * FPS)) : [...Array(total).keys()]
      for (const f of frames) {
        if (cancelled) return
        const time = f / FPS
        const shot = shotAt(time)
        // 장면에 날짜 구간이 있으면 진행률에 따라 날짜를 흘려보냄 (없으면 기준일)
        const st0 = useAppStore.getState()
        const targetMonth = shot.date
          ? Math.round(lerp(toMonth(shot.date.from), st0.asOfMonth, clamp01((time - shot.t0) / (shot.t1 - shot.t0))))
          : st0.asOfMonth
        if (targetMonth !== st0.month) {
          st0.setMonth(targetMonth)
          await settleFrames(3) // React 가 새 날짜의 핀·건물을 반영할 때까지
        }
        await ensureView(shot)
        placeCamera(time, shot)
        advance(time) // R3F 시계 = time 초, useFrame 실행 + 렌더
        o.clearRect(0, 0, W, H)
        o.drawImage(gl.domElement, 0, 0, W, H) // 2배 크기 3D 그림을 줄여서 옮김
        if (format !== 'og') drawLabels(o, shot, time) // 링크 미리보기는 자료가 바뀌어도 남는 그림 → 건물·상태 라벨을 찍지 않음
        // 마무리 카드에는 기준일이 적혀 있어 달 표시를 뺌
        if (format !== 'og' && !cards.some((c) => c.kind === 'outro' && time >= c.t0)) drawStamp(o, `${monthKey(useAppStore.getState().month)} ${lang === 'ko' ? '기록' : 'Record'}`, W, H, format)
        if (shot.ranking) {
          const st = useAppStore.getState()
          const rows = companyRanking(st.data.observedRaw, st.month)
          const byIdC = Object.fromEntries(st.data.companies.map((c) => [c.id, c]))
          drawRanking(o, rows, byIdC, W, H, { lang, dateLabel: monthLabel(st.month, lang) })
        }
        drawCards(o, time, W, H, format, cards, OG_CARD[lang])
        drawFade(o, W, H, fadeAt(time))
        const blob = await new Promise((r) => out.toBlob(r, 'image/png'))
        await save(`/frame?fmt=${format}&i=${only != null ? `preview-${(f / FPS).toFixed(1)}` : f}`, blob)
        document.title = `녹화 ${f + 1}/${total}`
      }
      await save(`/done?fmt=${format}&lang=${lang}&resent=${resent}${only != null ? '&preview=1' : ''}`)
      document.title = '녹화 완료'
    }
    run().catch((e) => {
      document.title = '녹화 오류'
      console.error(e)
      fetch('/fail', { method: 'POST', body: String(e?.stack ?? e) }) // 녹화 서버가 까닭을 적고 끝남 (알리지 않으면 끝없이 기다림)
    })
    return () => { cancelled = true }
  }, [ready, camera, gl, scene, advance])

  return null
}
