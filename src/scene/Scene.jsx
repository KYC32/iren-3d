// =============================================================
// Scene — 하나의 Canvas 안에 지구본 뷰와 캠퍼스 뷰를 함께 두고 store.view 로 전환
// 조명은 WareTrack 재현판 레시피(밝은 앰비언트 + 반구광 + 그림자 방향광)를 참고했고,
// 캠퍼스에서는 SkyRig 가 하늘 모드(낮·노을·밤·지금)에 맞춰 색·세기·방향을 바꿉니다.
// =============================================================
import { Suspense, lazy } from 'react'
import { Canvas } from '@react-three/fiber'
import { useState, useMemo, useEffect } from 'react'
import { useAppStore, selectSelectedSite } from '../store/useAppStore.js'
const GlobeView = lazy(() => import('./GlobeView.jsx'))
import { SINGLE_COMPANY } from '../config.js'
// 캠퍼스·녹화 코드는 필요할 때만 불러옵니다 (첫 화면 로딩을 가볍게)
export const loadSite = () => import('./SiteView.jsx')
const SiteView = lazy(loadSite)
const HqView = lazy(() => import('./HqView.jsx')) // 시드니 본사 사무 빌딩 (view 'hq')
import HqCanvas from './HqCanvas.jsx'
import { PLOT as HQ_PLOT } from './hqTower.js'
import { layoutCampus } from './layoutCampus.js'
import { aoAllowed } from './aoPolicy.js'
import CameraRig from './CameraRig.jsx'
import InteractionShadows from './InteractionShadows.jsx'
import IdleShadows from './IdleShadows.jsx'
import { IDLE_SHADOW } from './idleShadows.js'
import InteractionResolution from './InteractionResolution.jsx'
import SkyRig from './SkyRig.jsx'
import { campusAppearance } from './campusAppearance.js'
import { campusLandscape } from './campusLandscape.js'
const RecordDirector = lazy(() => import('../record/RecordDirector.jsx'))
const AoLayer = lazy(() => import('./AoLayer.jsx')) // 틈새 그늘: 켤 때만 불러옴 (첫 화면 번들에 들어가지 않음)
const FilmSync = lazy(() => import('../film/FilmSync.jsx')) // 영상 마지막 장면과 3D 를 맞춤 (영상을 볼 때만)
const AO_FORCED = new URLSearchParams(window.location.search).get('fx') === 'ao' // 확인용 주소 ?fx=ao

const BG = '#eceffa' // 배경 = 안개 색 (지평선이 자연스럽게 사라짐)

export default function Scene({ record = false }) {
  const view = useAppStore((s) => s.view)
  const site = useAppStore(selectSelectedSite)
  const film = useAppStore((s) => s.film)
  const hq = useAppStore((s) => s.data?.companies?.[0]?.hq) // 본사 화면의 하늘(해 위치)은 시드니 좌표로
  // 화질은 사용자가 조작하는 동안만 낮춥니다 (그림자·DPR·AO, PART 09). 유휴 중에는 FPS 를 보고 일괄로 낮추지 않습니다
  const dpr = window.matchMedia?.('(pointer: coarse)').matches ? 1.25 : 1.5
  const isHq = view === 'hq'
  const campusSide = useMemo(() => isHq ? HQ_PLOT : site ? layoutCampus(site._raw).side : 32, [site?._raw, isHq])
  const campus = view === 'site' || isHq // 캠퍼스·본사 화면은 하늘 모드 조명 (지구본은 고정 조명)
  const look = isHq ? null : campusAppearance(site?.id)
  const background = (look?.land && look.background) ?? campusLandscape(site?.id)?.background ?? campusAppearance(site?.id)?.background ?? BG
  const shadowSpan = campus ? campusSide * 1.15 : 110
  const boardMode = Boolean(SINGLE_COMPANY) && !record
  // Horizon 3D 확대 창(그림 대화상자의 3D 탭)이 떠 있는 동안은 뒤 캠퍼스를 그리지 않음 → WebGL 화면 두 개가 동시에 돌지 않게
  //   창(viewer/HorizonViewer.jsx)이 열리고 닫힐 때 보내는 'iren:viewer3d' 이벤트를 들음
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    const onViewer = (e) => setPaused(Boolean(e.detail))
    window.addEventListener('iren:viewer3d', onViewer)
    return () => window.removeEventListener('iren:viewer3d', onViewer)
  }, [])

  const showAo = aoAllowed({ width: window.innerWidth, coarse: window.matchMedia?.('(pointer: coarse)').matches, campus, record, forced: AO_FORCED })

  return (
    <Canvas
      shadows="percentage"
      // 녹화 모드: 자동 렌더를 끄고(never) RecordDirector 가 한 프레임씩 직접 그림
      frameloop={record || paused ? 'never' : 'always'}
      dpr={record ? 1 : [1, dpr]}
      camera={{ fov: 30, near: 0.5, far: 3000, position: [200, 150, 200] }}
      gl={{ antialias: true }}
      onCreated={(state) => {
        state.gl.setClearColor(background)
        // 개발 모드에서만: 브라우저 콘솔에서 window.__r3f 로 카메라·씬을 들여다볼 수 있게
        if (import.meta.env.DEV) window.__r3f = state
      }}
      onPointerMissed={() => useAppStore.getState().setHover(null)}
    >
      <color attach="background" args={[background]} />
      {campus && <fog attach="fog" args={[background, campusSide * 12, campusSide * 22]} />}

      {/* 조명: 캠퍼스는 하늘 모드(낮·노을·밤·지금)를 따르는 SkyRig, 지구본(영상 인트로)은 고정 조명 */}
      {campus ? (
        <SkyRig side={campusSide} background={background} shadowSpan={shadowSpan} record={record} look={look} lat={isHq ? hq?.lat : undefined} lng={isHq ? hq?.lng : undefined} />
      ) : (
        <>
          <ambientLight intensity={1.1} />
          <hemisphereLight args={['#ffffff', '#b8c4dc', 0.9]} />
          <directionalLight
            position={boardMode ? [80, 140, 90] : [300, 260, 200]}
            intensity={1.7}
            castShadow={boardMode}
            shadow-mapSize={[2048, 2048]}
            shadow-camera-left={-shadowSpan}
            shadow-camera-right={shadowSpan}
            shadow-camera-top={shadowSpan}
            shadow-camera-bottom={-shadowSpan}
            shadow-camera-near={1}
            shadow-camera-far={400}
            shadow-bias={-0.0004}
            onUpdate={(light) => light.shadow.camera.updateProjectionMatrix()}
          />
        </>
      )}

      <Suspense fallback={null}>
        {/* 3D 개요(지구본)는 영상 녹화 인트로와 다회사 모드에서만 — 단일 회사 모드의 개요는 실제 지도(GeoMap)가 맡음 */}
        {(!SINGLE_COMPANY || record) && <GlobeView visible={view === 'globe'} />}
        {view === 'site' && site && <SiteView site={site} />}
        <HqCanvas>{isHq && <HqView />}</HqCanvas>
      </Suspense>
      {showAo && <Suspense fallback={null}><AoLayer side={campusSide} /></Suspense>}
      {record ? (
        <Suspense fallback={null}>
          <RecordDirector />
        </Suspense>
      ) : (
        <>
          <CameraRig />
          {film && <Suspense fallback={null}><FilmSync /></Suspense>}
          <InteractionShadows />
          {IDLE_SHADOW.mode !== 'every' && <IdleShadows />}
          <InteractionResolution dpr={[1, dpr]} />
        </>
      )}
    </Canvas>
  )
}
