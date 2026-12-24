// =============================================================
// FilmPlayer — "지구에서 원자까지" 영상을 틀고, 끝나는 장면에서 살아 있는 3D 캠퍼스로 이어 줌
// -------------------------------------------------------------
// 캠퍼스(live): 단추 → 영상 정보(film.json)와 영상 받기 → 재생(뒤의 3D 는 쉼)
//       → 끝나기 8초 전 3D 를 다시 켜고 낮 하늘·영상 카메라·영상 시각에 맞춤 (그때 멈추면 3D 도 다시 쉼)
//       → 영상을 걷어 냄(0.55초) → 화면 단추가 나타나고 카메라는 처음 시점으로 → 1.5초 뒤 하늘이 텍사스의 지금 시각으로
// Study: 같은 영상을 끝까지 틀고 닫음. 3D 로 이어 주지 않음
// 건너뛰기(단추·Esc): 캠퍼스에서는 사이트의 처음 시점으로, Study 에서는 읽던 자리로
// 움직임 줄이기: 저절로 틀지 않고 단계별 정지 장면으로 넘겨 봄(3D 는 쉼). 재생은 단추로 고를 때만
// 영상 파일은 이 화면이 열릴 때만 받음 (첫 화면 용량과 무관). 재생 규칙은 play.js
// =============================================================
import { useEffect, useRef, useState } from 'react'
import { useAppStore, selectSelectedSite } from '../store/useAppStore.js'
import { layoutCampus } from '../scene/layoutCampus.js'
import { link, reset } from './link.js'
import { FADE, cue, filesFor, playsNone, rester, shapeOf, slowLine, smoothAv1 } from './play.js'
import FilmCaptions from './FilmCaptions.jsx'
import './film.css'

const EASE = 1.4
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000))
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }
const pause3d = (on) => window.dispatchEvent(new CustomEvent('iren:viewer3d', { detail: on }))
const TEXT = {
  ko: { title: '지구에서 원자까지', skip: '3D 화면으로', close: '닫기', pause: '멈춤', play: '재생', wait: '영상을 받는 중', slow: ['연결이 느립니다. 기다리거나 3D 화면으로 바로 갈 수 있습니다.', '연결이 느립니다. 기다리거나 닫을 수 있습니다.'],
    error: '영상을 불러오지 못했습니다. 연결을 확인하고 다시 시도해 주세요.', none: '이 브라우저는 영상 형식(AV1, HEVC)을 지원하지 않아 영상을 틀 수 없습니다. 다른 브라우저에서 열어 주세요.', retry: '다시 시도', prev: '이전', next: '다음', about: '지구에서 데이터센터, GPU, 실리콘 원자까지 들어갔다가 데이터센터로 나오는 영상. 소리 없음.' },
  en: { title: 'From Earth to the atom', skip: 'Go to 3D', close: 'Close', pause: 'Pause', play: 'Play', wait: 'Loading the film', slow: ['Slow connection. Wait, or go straight to the 3D view.', 'Slow connection. Wait, or close the film.'],
    error: 'The film could not be loaded. Check your connection and try again.', none: 'This browser does not support the film formats (AV1, HEVC), so the film cannot play. Please open it in another browser.', retry: 'Try again', prev: 'Back', next: 'Next', about: 'A silent film from Earth into the data center, a GPU and silicon atoms, and back out.' },
}

export default function FilmPlayer({ live = false, onClose }) {
  const lang = useAppStore((s) => s.lang), T = TEXT[lang] ?? TEXT.ko, leave = live ? T.skip : T.close
  const [cut, setCut] = useState(null)      // 이 화면에 쓸 영상 정보
  const [phase, setPhase] = useState('wait') // wait 받는 중 | play | still 단계별 보기 | fade | done | error | none
  const [attempt, setAttempt] = useState(0)
  const [slow, setSlow] = useState(false)
  const [paused, setPaused] = useState(false)
  const [step, setStep] = useState(0)
  const failing = phase === 'error' || phase === 'none' // none: 두 형식 모두 틀지 못하는 브라우저
  const video = useRef(), bar = useRef(), root = useRef(), cap = useRef(), stall = useRef()
  const run = useRef({ landing: false, sky: null, started: false, back: null, rest: rester(pause3d) }).current

  // 화면을 덮고, 닫힐 때 누른 단추로 돌려줌
  useEffect(() => {
    run.back = document.activeElement
    run.reduced = run.still = matchMedia('(prefers-reduced-motion: reduce)').matches
    root.current.showModal()
    root.current.focus()
    return () => { reset(); run.rest({ left: true }); restoreSky(); refocus() }
  }, [])
  useEffect(() => {
    if (phase === 'done') refocus()
    else if (!root.current.contains(document.activeElement)) root.current.focus() // 누른 단추가 사라진 뒤에도 영상 화면 안에 둠
  }, [phase])

  // 막이 덮인 뒤 캠퍼스를 처음 상태로 (날짜·패널이 다르면 영상 끝과 건물이 달라짐)
  useEffect(() => {
    if (!live) return undefined
    document.documentElement.classList.add('film-on')
    const ready = setTimeout(() => {
      const st = useAppStore.getState()
      if (st.month !== st.asOfMonth) st.setMonth(st.asOfMonth)
      useAppStore.setState({ mode: 'site', timelineOpen: false, playing: false, campusPanelCollapsed: true })
      st.requestCampusHome()
    }, 500)
    return () => { clearTimeout(ready); document.documentElement.classList.remove('film-on') }
  }, [])

  // 영상 정보와 이 기기에 맞는 파일
  useEffect(() => {
    let alive = true
    const load = async () => {
      const r = await fetch('/film/film.json')
      if (!r.ok) throw new Error(r.status)
      const film = await r.json(), c = film[shapeOf(innerWidth, innerHeight)]
      const files = filesFor(c.files, { slow: slowLine(navigator.connection), av1: await smoothAv1(c.size) })
      if (alive) setCut({ ...c, stages: film.stages, files, at: 0 })
    }
    load().catch(() => alive && setPhase('error'))
    return () => { alive = false }
  }, [attempt])

  function refocus() {
    const at = document.activeElement
    if (at && at !== document.body && at.isConnected && !root.current) return // 이미 다른 곳을 쓰는 중
    const to = run.back?.isConnected && run.back !== document.body ? run.back : live ? document.querySelector('.film-key') : null
    to?.focus({ preventScroll: true })
  }
  function restoreSky() { if (run.sky) { useAppStore.setState({ skyMode: run.sky }); run.sky = null } }
  // 끝나기 전: 덮인 채로 3D 를 켜서 낮 하늘과 영상 카메라로 맞춰 둠
  function warm() {
    if (link.pose) return
    run.sky = useAppStore.getState().skyMode
    useAppStore.setState({ skyMode: 'day' })
    const site = selectSelectedSite(useAppStore.getState())
    Object.assign(link, { side: layoutCampus(site._raw).side, pose: { ...cut.pose, aspect: cut.aspect }, k: () => 1, clock: () => video.current?.currentTime ?? cut.duration })
    run.rest({ warm: true })
  }
  async function drawn(n = 3) { const from = link.frames, t = performance.now(); while (link.frames < from + n && performance.now() - t < 1500) await sleep(0.03) }

  // matched: 영상이 끝까지 가서 이어 주는 경우. 아니면 건너뛰기
  async function land(matched) {
    if (run.landing) return
    run.landing = true
    if (!live) { video.current?.pause(); if (matched) { setPhase('fade'); await sleep(run.reduced ? 0.02 : FADE) } return onClose() }
    if (matched) warm()
    else { video.current?.pause(); link.pose = null; link.clock = null; restoreSky() }
    run.rest({ left: true })
    if (!matched) await drawn()
    setPhase('fade')
    if (matched) link.clock = null // 여기서부터 3D 와 영상이 같은 빠르기로 나란히 흐름
    await sleep(run.reduced ? 0.02 : FADE)
    setPhase('done')
    const t0 = performance.now(), ease = run.reduced ? 0.01 : EASE
    link.k = () => 1 - smooth((performance.now() - t0) / 1000 / ease)
    document.documentElement.classList.remove('film-on')
    await sleep(matched ? EASE + 0.1 : 0.8)
    restoreSky() // 단추와 카메라가 자리를 잡은 뒤에 하늘을 지금 시각으로 (한꺼번에 바뀌면 '같은 자리'로 느껴지지 않음)
    onClose()
  }

  // 재생 중 매 장: 진행 막대, 3D 켜기, 이어 주기
  useEffect(() => {
    if (phase !== 'play' || !cut) return undefined
    let id
    const tick = () => {
      const v = video.current, t = v.currentTime, end = Math.min(cut.duration, v.duration || Infinity), next = cue(t, end, { ended: v.ended, live })
      bar.current.style.transform = `scaleX(${t / end})`
      cap.current?.update(t)
      if (next === 'land') return land(true)
      if (next === 'warm') warm()
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    const hidden = () => { if (video.current?.ended) land(true) }
    document.addEventListener('visibilitychange', hidden)
    return () => { cancelAnimationFrame(id); document.removeEventListener('visibilitychange', hidden) }
  }, [phase, cut])

  // 느린 연결 안내: 받는 중 6초, 재생 중 끊김 3초
  const wait = (s) => { clearTimeout(stall.current); stall.current = setTimeout(() => setSlow(true), s * 1000) }
  const flowing = () => { clearTimeout(stall.current); setSlow(false) }
  useEffect(() => { wait(6); return () => clearTimeout(stall.current) }, [attempt])
  useEffect(() => { if (failing) flowing() }, [phase])
  // 미리 받기를 하지 않는 휴대폰은 '끝까지 틀 수 있음' 신호가 오지 않으므로 3초 뒤 그냥 틀어 봄
  useEffect(() => { if (!cut || run.still) return undefined; const id = setTimeout(start, 3000); return () => clearTimeout(id) }, [cut])

  async function start() {
    if (run.started || run.landing || !video.current) return
    run.started = true
    if (run.still) { flowing(); setPhase('still'); seek(0) } else {
      try { await video.current.play() } catch (e) { if (e.name === 'AbortError' || e.name === 'NotSupportedError') { run.started = false; return } hold(true) } // 파일을 바꾸는 중 | 저절로 틀지 못하는 기기: 재생 단추를 보여 줌
      flowing()
      setPhase('play')
    }
    await sleep(0.6) // 영상이 다 덮은 뒤에 3D 를 쉼
    run.rest({ show: run.still ? 'still' : 'play' })
  }
  // 처음부터 다시 틀 때: 끝을 맞추려고 바꿔 둔 것이 있으면 되돌림
  function rewind() { run.started = false; reset(); restoreSky(); hold(false); run.rest({ warm: false }) }
  function failed() {
    rewind()
    if (cut.at + 1 < cut.files.length) setCut({ ...cut, at: cut.at + 1 })
    else setPhase(playsNone() ? 'none' : 'error')
  }
  function retry() { rewind(); setCut(null); setPhase('wait'); setAttempt(attempt + 1) }
  function seek(i) { setStep(i); video.current.currentTime = cut.stages[i].t }
  function hold(on) { setPaused(on); run.rest({ paused: on }) }
  function toggle() { const v = video.current; hold(!v.paused); if (v.paused) v.play(); else v.pause() }
  function playAnyway() { run.still = run.started = false; video.current.currentTime = 0; start() } // 움직임 줄이기에서 직접 고른 재생

  if (phase === 'done') return null
  return <dialog className={`film film-${phase}`} aria-label={T.title} tabIndex={-1} ref={root}
    onCancel={(e) => { e.preventDefault(); e.stopPropagation(); land(false) }}
    onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); land(false) } }}>
    {cut && !failing && <video ref={video} src={cut.files[cut.at]} poster={cut.poster} muted playsInline preload="auto" disablePictureInPicture aria-label={T.about}
      onLoadedMetadata={() => run.still && start()} onCanPlayThrough={start} onSeeked={() => cap.current?.update(video.current.currentTime)} onWaiting={() => wait(3)} onPlaying={flowing} onError={failed} />}
    {cut?.captions && phase !== 'wait' && !failing && <FilmCaptions cut={cut} lang={lang} ref={cap} />}
    <div className="film-keys">
      {phase === 'play' && <button onClick={toggle}>{paused ? T.play : T.pause}</button>}
      {phase === 'still' && <button onClick={playAnyway}>{T.play}</button>}
      {phase === 'error' && <button onClick={retry}>{T.retry}</button>}
      <button onClick={() => land(false)}>{leave}</button>
    </div>
    {(phase === 'wait' || slow || failing) && <p className="film-note" role="status">{failing ? T[phase] : slow ? T.slow[live ? 0 : 1] : T.wait}</p>}
    {phase === 'still' && <div className="film-steps">
      <button disabled={!step} onClick={() => seek(step - 1)}>{T.prev}</button>
      <span>{step + 1} / {cut.stages.length}</span>
      <button onClick={() => step + 1 < cut.stages.length ? seek(step + 1) : land(false)}>{step + 1 < cut.stages.length ? T.next : leave}</button>
    </div>}
    <i className="film-bar" ref={bar} aria-hidden="true" />
  </dialog>
}
