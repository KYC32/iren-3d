// =============================================================
// Block — 캠퍼스의 블록 1칸을 상태에 맞는 모습으로 그립니다.
//   operating        : 완성 건물 + 지붕 상태색 + 회전하는 냉각팬 + 창문 점등
//   commissioning    : 완성 건물 + 노란 점멸 경광등
//   under_construction: 콘크리트 슬래브 + 기둥 골조 + 진행률만큼 올라온 반투명 벽
//   lot              : 점선 = 용도가 발표되지 않은 전력. 점선은 이 뜻으로만 씀
//   planned          : 실선 테두리 + 옅은 유령 박스 (발표된 계획 건물)
//   cleared / none   : 비워진 건물 자리 = 맨땅 자국 / 아직 발표되지 않은 건물 자리 = 그리지 않음
//   decommissioning  : 낮은 회색 채굴동 (반투명) — 밤에는 희미한 주황 불 (아직 채굴 중)
// 같은 건물(buildingId)의 블록들은 함께 하이라이트됩니다.
// 타임라인에서 상태가 바뀌면(계획 → 건설 → 가동) 바닥에서 솟아오르는 짧은 애니메이션을 보여 줍니다.
// 밤·노을(하늘 모드)에는 가동 중인 건물만 창문 불이 켜지고 바닥에 불빛이 번집니다 (nightLights.js).
// 완성된 데이터홀을 선택하면 지붕을 걷어 낸 단면으로 바뀌고 추정 GPU 랙이 줄지어 솟아오릅니다 (HallInterior).
// 실제 모양 3D 모형(GLB)이 있는 건물(block.model — 차일드레스 Horizon)은 상자 대신 그 모형으로 그립니다 (HorizonHall).
// =============================================================
import { Component, Suspense, lazy, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox, Line } from '@react-three/drei'
import { styleOf, PENDING_COLOR } from '../../data/statusStyle.js'
import { useReducedMotion } from '../useReducedMotion.js'
import { SKY, nightMaterials } from '../nightLights.js'
import { lotInk } from './lotInk.js'
import { clearedSoil } from './clearedSoil.js'
import HallInterior from './HallInterior.jsx'
import { BoxGeometry, Color, MeshStandardMaterial } from 'three'
import { partOf } from '../mergeStatic.js'
import MergedParts from '../MergedParts.jsx'

// Horizon 3D 모형 + GLTFLoader·meshopt 해제기: 그 건물을 처음 그릴 때만 받음 (첫 3D 지도 예산에 안 들어감)
const PhotoMiningHall = lazy(() => import('./PhotoReferencedCampus.jsx').then(m => ({ default: m.PhotoMiningHall })))
const HorizonHall = lazy(() => import('./HorizonHall.jsx'))

const BODY = '#eef1f5'      // 건물 외벽 (밝은 흰색)
const CONCRETE = '#d9dde8'  // 슬래브
const STEEL = '#8f99b3'     // 골조
// 골조 기둥 재질: 모든 건설 중 블록이 같이 씀 (기둥끼리 합칠 때 재질이 하나면 그대로 둠)
const STEEL_MAT = new MeshStandardMaterial({ color: "#65737a", metalness: .38, roughness: .55 })

// 마우스 판정에서 빼는 표시 (불빛 웅덩이는 건물보다 넓어서, 판정에 넣으면 옆 빈 땅에서도 호버가 걸림)
export const noHit = () => null

const GROW_SEC = 0.6 // 솟아오르는 애니메이션 길이 (초)
// 살짝 튀어 오르는 이징 (끝에서 5% 넘쳤다 돌아옴)
const easeOutBack = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2)

// tentative: 빈 칸이 확보 전력이 아니라 계획뿐인 부지(레드뱅크)
// racks: 선택된 데이터홀이면 이 블록에 그릴 추정 랙 수 (아니면 0)
export default function Block({ block, assets, stages, appearance, tentative, hovered, selected, dimmed, racks = 0, onHover, onLeave, onSelect }) {
  const { x, z, w, d, h, kind, status } = block
  const handlers = block.buildingId && !block.asLot
    ? {
        onPointerOver: (e) => { e.stopPropagation(); onHover(block.buildingId); document.body.style.cursor = 'pointer' },
        onPointerOut: () => { onLeave(block.buildingId); document.body.style.cursor = '' },
        // 클릭 → 패널의 그 건물 항목 강조. 카메라를 끌어 돌린 뒤 손을 뗀 경우(이동 4px 초과)는 클릭으로 치지 않음
        onClick: (e) => { e.stopPropagation(); if (e.delta <= 4) onSelect?.(block.buildingId) },
      }
    : {}

  // 필터에서 빠진 상태는 바닥 풋프린트만 남겨 "흐리게" 보이게 합니다
  const mode = block.asLot ? kind : dimmed ? 'dimmed' : kind === 'lot' ? 'lot' : status
  const Works = assets?.Construction ?? ConstructionHall
  const Mining = assets?.MiningHall ?? PhotoMiningHall
  const photoSheds = (assets || appearance) && kind === 'miner_hall' && ['operating','delivered','decommissioning'].includes(mode)
  // 밤 불빛: 가동·고객 인수 = 환하게, 시운전 = 희미하게, 그 밖(건설·계획·필터로 흐림)은 꺼짐
  //   채굴 홀은 주황, AI 데이터홀은 하늘색 → 밤에 보면 "지금 돈을 버는 건물"과 그 종류가 한눈에
  const nm = nightMaterials()
  const live = mode === 'operating' || mode === 'delivered'
  const miner = kind === 'miner_hall'
  const windowMat = live ? (miner ? nm.minerWindow : nm.aiWindow)
    : mode === 'commissioning' ? nm.pendingWindow
    : mode === 'decommissioning' ? nm.fadingWindow : null
  const poolMat = live && !appearance?.night ? (miner ? nm.minerPool : assets ? nm.hallApron : nm.aiPool) : null
  // 속 보기: 선택된 완성 데이터홀(가동·인수·시운전)만 지붕을 열고 랙을 보여 줌
  const open = racks > 0 && !miner && (live || mode === 'commissioning')

  // ---- 솟아오르는 애니메이션 ----
  // "실제 상태"(빈 칸/계획/건설/가동…)가 바뀔 때만 재생. 필터로 흐려지는 건 상태 변화가 아니라서 제외.
  // 시계는 R3F 시계(clock.elapsedTime)를 써서 영상 녹화(프레임을 직접 넘김)에서도 똑같이 재생됨.
  const growRef = useRef()
  const reducedMotion = useReducedMotion()
  const anim = useRef({ first: true, pending: false, start: 0 })
  const shape = block.asLot || kind === 'lot' ? kind : status
  useLayoutEffect(() => {
    if (anim.current.first) { anim.current.first = false; return } // 처음 화면에 나타날 땐 재생 안 함
    if (reducedMotion) return
    anim.current.pending = true // 다음 프레임에서 시작 시각을 기록
  }, [shape])
  useFrame(({ clock }) => {
    const g = growRef.current
    if (!g) return
    const a = anim.current
    if (a.pending) { a.start = clock.elapsedTime; a.pending = false }
    const t = a.start ? (clock.elapsedTime - a.start) / GROW_SEC : 1
    const s = t >= 1 ? 1 : 0.05 + 0.95 * easeOutBack(Math.max(0, t))
    if (g.scale.y !== s) g.scale.y = s
  })

  return (
    <group position={[x, 0, z]} {...handlers}>
      {/* 선택 하이라이트: 진한 파란 바닥 판 (호버보다 크고 진하게, 마우스를 떼도 유지) */}
      {selected && !block.asLot && (
        <mesh position={[0, 0.025, 0]} receiveShadow>
          <boxGeometry args={[w + 1.1, 0.04, d + 1.1]} />
          <meshBasicMaterial color="#118766" transparent opacity={0.7} />
        </mesh>
      )}
      {/* 호버 하이라이트: 바닥의 파란 테두리 판 */}
      {hovered && !selected && !block.asLot && (
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <boxGeometry args={[w + 0.7, 0.04, d + 0.7]} />
          <meshBasicMaterial color="#118766" transparent opacity={0.45} />
        </mesh>
      )}
      {/* 밤에 건물 둘레 바닥으로 번지는 불빛 (낮에는 재질이 꺼져 있어 그려지지 않음) */}
      {poolMat && (
        <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} material={poolMat} renderOrder={1} raycast={noHit}>
          <planeGeometry args={[w + 6, d + 6]} />
        </mesh>
      )}
      <group ref={growRef}>
      {photoSheds && <Mining w={w} d={d} h={h} appearance={appearance} status={status} nightMaterial={windowMat}/>}
      {!photoSheds && live && <Hall assets={assets} model={block.model} w={w} d={d} h={h} kind={kind} status={status} appearance={appearance} spinning nightMaterial={windowMat} racks={open ? racks : 0} />}
      {mode === 'commissioning' && <Hall assets={assets} model={block.model} w={w} d={d} h={h} kind={kind} status={status} appearance={appearance} beacon nightMaterial={windowMat} racks={open ? racks : 0} />}
      {mode === 'under_construction' && <Works w={w} d={d} h={h} stages={stages} model={block.model} />}
      {assets && (mode === 'planned' || mode === 'lot' && !tentative) && <assets.Survey/>}
      {(mode === 'planned' || mode === 'lot') && <GhostFootprint w={w} d={d} h={h} lot={mode === 'lot'} tentative={tentative} quiet={appearance?.quietLots} />}
      {mode === 'cleared' && <ClearedGround w={w} d={d} turn={block.index % 2} />}
      {!photoSheds && mode === 'decommissioning' && <MinerHall w={w} d={d} h={h} nightMaterial={windowMat} />}
      {mode === 'dimmed' && <GhostFootprint w={w} d={d} bare quiet={appearance?.quietLots} />}
      </group>
    </group>
  )
}

// ---------- 완성된 데이터홀: 3D 모형이 있으면 모형, 받는 동안·못 받으면 아래 상자 ----------
function Hall({ assets, model, ...props }) {
  const Shell = assets?.Hall ?? FinishedHall
  const box = <Shell {...props} />
  if (model !== 'horizon-hall') return box
  return (
    <ModelBoundary fallback={box}>
      {/* 이름: 영상 녹화기가 이 임시 상자가 사라질 때까지 기다림 (RecordDirector) */}
      <Suspense fallback={<group name="hall-loading">{box}</group>}>
        <HorizonHall {...props} />
      </Suspense>
    </ModelBoundary>
  )
}

// 모형 파일을 못 받으면(네트워크·gzip 을 못 푸는 오래된 브라우저) 화면을 깨뜨리지 않고 상자로 그림
class ModelBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    console.warn('[3D] Horizon 모형을 불러오지 못해 상자로 그립니다:', error)
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

// ---------- 완성된 데이터홀 (상자) ----------
function FinishedHall({ w, d, h, kind, status, spinning, beacon, appearance, nightMaterial, racks = 0 }) {
  const open = racks > 0 // 지붕을 걷어 낸 단면 + 랙
  const st = styleOf(status)
  const fans = useRef([])
  const beaconRef = useRef()
  const liquid = kind === 'datahall_liquid'
  const reducedMotion = useReducedMotion() // 모션 감소 설정 (설정을 바꾸면 바로 반영)

  useFrame(({ clock }, delta) => {
    // 설비 연출(팬 회전)은 보고된 상태 배지·전력 흐름과 별개인 장식
    if (spinning && !reducedMotion) fans.current.forEach((f) => f && (f.rotation.y += delta * 6))
    // 경광등 점멸 (시운전)
    // 모션 감소 설정이면 깜빡이지 않고 켜진 채로 둠
    if (beaconRef.current) {
      const on = reducedMotion || Math.sin(clock.elapsedTime * 5) > 0
      beaconRef.current.material.emissiveIntensity = on ? 2.2 : 0.1
    }
  })

  // 지붕 위 설비 배치: 액체냉각은 드라이쿨러 2열, 공랭은 큰 팬 1열
  const units = useMemo(() => {
    const arr = []
    const rows = liquid ? 2 : 1
    const cols = 3
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++)
        arr.push([(c - (cols - 1) / 2) * (w / cols), (r - (rows - 1) / 2) * (d / 3)])
    return arr
  }, [w, d, liquid])

  return (
    <group>
      {/* 낮은 기단으로 건물과 지면의 경계를 구분 */}
      <mesh position={[0, 0.07, 0]} receiveShadow castShadow>
        <boxGeometry args={[w + 0.28, 0.14, d + 0.28]} />
        <meshStandardMaterial color="#9daab8" roughness={0.95} />
      </mesh>
      {open ? (
        <>
          {/* 단면: 뒤쪽 두 벽은 그대로, 카메라 쪽 두 벽은 낮게 잘라 속이 보이게 + 벽 위 상태색 띠 */}
          <CutawayShell w={w} d={d} h={h} color={st.color} />
          <HallInterior w={w} d={d} h={h} racks={racks} liquid={liquid} />
        </>
      ) : (
        <>
          {/* 본체 */}
          <RoundedBox args={[w, h, d]} radius={0.12} smoothness={3} position={[0, h / 2, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={BODY} roughness={0.75} />
          </RoundedBox>
          {/* 지붕 상태색 띠 */}
          <mesh position={[0, h + 0.03, 0]} castShadow>
            <boxGeometry args={[w * 0.96, 0.08, d * 0.96]} />
            <meshStandardMaterial color={st.color} roughness={0.6} />
          </mesh>
        </>
      )}
      {/* 앞면 창문 띠 (점등) — 단면일 땐 앞벽이 낮아져 생략 */}
      {!open && <mesh position={[0, h * 0.55, d / 2 + 0.01]}>
        <planeGeometry args={[w * 0.8, h * 0.18]} />
        <meshStandardMaterial color={appearance?.endWall ?? st.color} emissive={st.emissive} emissiveIntensity={status==='operating' ? 0.35 : 0} />
      </mesh>}
      {appearance && <mesh position={[0,.08,d/2+.2]}><boxGeometry args={[w,.06,.16]}/><meshBasicMaterial color={st.color}/></mesh>}
      {/* 공랭 홀은 옆면에 루버(환기창) 줄무늬 */}
      {!liquid && !open &&
        [-1, 0, 1].map((i) => (
          <mesh key={i} position={[w / 2 + 0.01, h * 0.5 + i * 0.35, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[d * 0.8, 0.12]} />
            <meshStandardMaterial color="#c5cbdb" />
          </mesh>
        ))}
      {/* 지붕 설비 + 팬 (단면일 땐 지붕이 없으니 생략) */}
      {!open && units.map(([ux, uz], i) => (
        <group key={i} position={[ux, h + 0.07, uz]}>
          <mesh position={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[w / 3.6, 0.44, liquid ? d / 4 : d / 2.6]} />
            <meshStandardMaterial color="#e3e7f1" roughness={0.6} />
          </mesh>
          <mesh ref={(el) => (fans.current[i] = el)} position={[0, 0.46, 0]}>
            <cylinderGeometry args={[0.32, 0.32, 0.05, 3]} />
            <meshStandardMaterial color="#7b86a3" />
          </mesh>
        </group>
      ))}
      {/* 밤 창문 띠 2줄: 건물보다 살짝 큰 얇은 상자 하나로 네 면을 한 번에 (건물마다 그리기 2번) */}
      {nightMaterial && !open && <NightWindows w={w} d={d} h={h} material={nightMaterial} />}
      {/* 시운전 경광등 */}
      {beacon && (
        <mesh ref={beaconRef} position={open ? [-w / 2 + 0.3, h + 0.45, -d / 2 + 0.3] : [w / 2 - 0.3, h + 0.45, d / 2 - 0.3]}>
          <sphereGeometry args={[0.22, 12, 10]} />
          <meshStandardMaterial color={PENDING_COLOR} emissive={PENDING_COLOR} emissiveIntensity={1} />
        </mesh>
      )}
    </group>
  )
}

// ---------- 단면 벽 (속 보기) ----------
// 기본 카메라는 +x·+z 쪽에서 내려다봄 → 그쪽 두 벽(앞·오른쪽)은 낮게(28%), 반대쪽 두 벽은 원래 높이
const WALL_T = 0.14
function CutawayShell({ w, d, h, color }) {
  const low = h * 0.28
  const walls = [
    { size: [w, h, WALL_T], pos: [0, h / 2, -d / 2 + WALL_T / 2] },   // 뒤
    { size: [WALL_T, h, d], pos: [-w / 2 + WALL_T / 2, h / 2, 0] },   // 왼쪽
    { size: [w, low, WALL_T], pos: [0, low / 2, d / 2 - WALL_T / 2] }, // 앞 (낮게)
    { size: [WALL_T, low, d], pos: [w / 2 - WALL_T / 2, low / 2, 0] }, // 오른쪽 (낮게)
  ]
  return walls.map(({ size, pos }, i) => (
    <group key={i}>
      <mesh position={pos} castShadow receiveShadow>
        <boxGeometry args={size} />
        <meshStandardMaterial color={BODY} roughness={0.75} />
      </mesh>
      {/* 벽 윗면 상태색 띠 — 지붕이 없어도 상태색이 보이게 */}
      <mesh position={[pos[0], pos[1] * 2 + 0.025, pos[2]]}>
        <boxGeometry args={[size[0] + 0.01, 0.05, size[2] + 0.01]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
    </group>
  ))
}

// ---------- 밤 창문 띠 ----------
// 건물 몸체보다 사방으로 0.03 큰 얇은 상자 → 네 옆면에 빛나는 띠가 둘러짐 (위·아래 면은 건물 속에 숨음)
// material 은 모든 건물이 함께 쓰는 재질이라 SkyRig 가 투명도만 바꾸면 한 번에 켜지고 꺼짐
export function NightWindows({ w, d, h, material, rows = [0.34, 0.66] }) {
  return rows.map((y) => (
    <mesh key={y} position={[0, h * y, 0]} material={material} raycast={noHit}>
      <boxGeometry args={[w + 0.1, h * 0.16, d + 0.1]} />
    </mesh>
  ))
}

// ---------- 건설중 데이터홀 ----------
const unitBox = new BoxGeometry()
const concrete = new MeshStandardMaterial({color:'#c9c4b7',roughness:0.94})
const cladding = new MeshStandardMaterial({color:'#deded6',roughness:0.63,metalness:0.12})
const mechanical = new MeshStandardMaterial({color:'#46575b',roughness:0.52,metalness:0.32})
const safety = new MeshStandardMaterial({color:'#c38536',roughness:0.78})

// The frame is schematic. Only show enclosed bays and plant on evidence of
// completed structure and active fit-out. Unknown sites keep the generic frame.
function ConstructionHall({ w, d, h, stages }) {
  const parts = useMemo(() => {
    const items=[]
    const put=(mat,x,y,z,a,b,c)=>items.push(partOf(unitBox,mat,{
      position:[x,y,z], scale:[a,b,c],castShadow:true,receiveShadow:true,
    }))
    const bays=6, pitch=d/bays
    const shell=stages?.[2]==='2'
    put(concrete,0,.085,0,w+.28,.17,d+.28)
    for(let j=0;j<=bays;j++){
      const z=j*pitch-d/2
      for(const sign of [-1,1]){
        const x=sign*(w/2-.08)
        put(STEEL_MAT,x,h/2,z,.105,h,.105)
        if(!shell)put(safety,x,.25,z,.15,.24,.15)
      }
      put(STEEL_MAT,0,h,z,w,.115,.1)
      if(j===bays)continue
      if(shell){
        put(cladding,0,h/2+.08,z+pitch/2,w-.1,h-.16,pitch-.035)
        put(concrete,0,h+.07,z+pitch/2,w+.14,.095,pitch-.025)
        if(stages[3]==='2'||j<2)put(mechanical,-w*.3,h+.26,z+pitch/2,w*.17,.31,pitch*.67)
        if(stages[4]==='1'&&j<4){
          put(STEEL_MAT,w*.25,h+.25,z+pitch/2,w*.27,.28,pitch*.75)
          put(mechanical,w*.25,h+.405,z+pitch/2,w*.19,.04,pitch*.58)
        }
      } else if(j<3) {
        put(cladding,0,h+.07,z+pitch/2,w*.96,.065,pitch-.035)
      }
    }
    for(const x of [-.48,0,.48])put(STEEL_MAT,x*w,h,0,.085,.12,d)
    if(shell)put(mechanical,0,h*.28,d/2,w*.24,h*.53,.09)
    else for(let i=0;i<4;i++)put(safety,-w*.3,.24+i*.1,d*.27,w*.12,.085,d*.29)
    return items
  },[w,d,h,stages])
  return <MergedParts parts={parts}/>
}

const ON_DARK = new Color('#b4baad'), PLANNED = new Color(styleOf('planned').color)
// lot: 점선 테두리(용도 미발표 전력) · 아니면 실선 테두리 + 옅은 상자(발표된 계획 건물) · bare: 바닥 판만(필터로 흐리게 한 칸)
// quiet: 바닥 판을 옅게 하고 어두워질수록 지움 → 밤에는 테두리만 남아 가동 건물보다 밝지 않음
// tentative: 확보 전력이 아닌 계획 칸. 바닥 판 없이 더 성긴 점선만
function GhostFootprint({ w, d, h, lot, bare, quiet, tentative }) {
  const st = styleOf('planned')
  const y = 0.06
  const floor = useRef(), line = useRef()
  useFrame(() => {
    if (line.current) lotInk(line.current.material.color, SKY, tentative ? ON_DARK : PLANNED)
    if (!quiet || !floor.current) return
    floor.current.material.opacity = 0.42 * (1 - SKY.night)
    floor.current.visible = SKY.night < 0.98
  })
  return (
    <group>
      {!tentative && <mesh ref={floor} position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[w, 0.04, d]} />
        <meshStandardMaterial color="#e1e5ef" transparent opacity={0.7} />
      </mesh>}
      {!bare && <Line
        points={[[-w / 2, y, -d / 2], [w / 2, y, -d / 2], [w / 2, y, d / 2], [-w / 2, y, d / 2], [-w / 2, y, -d / 2]]}
        color={st.color}
        ref={line}
        lineWidth={1.4}
        dashed={lot}
        dashSize={tentative ? 0.25 : 0.4}
        gapSize={tentative ? 0.5 : 0.3}
      />}
      {!bare && !lot && (
        <mesh position={[0, h / 2, 0]}>
          <boxGeometry args={[w * 0.96, h, d * 0.96]} />
          <meshStandardMaterial color={st.color} transparent opacity={0.16} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}

// ---------- 비워진 건물 자리 ----------
// 테두리도 말뚝도 바닥 판도 없는 흙 자국 → 전력 칸(점선)·계획 건물(실선)과 헷갈리지 않음. 빛을 받는 재질이라 밤에는 땅과 함께 어두워짐
// turn: 이웃한 자리의 무늬가 똑같아 보이지 않게 번갈아 뒤집음
function ClearedGround({ w, d, turn }) {
  return (
    <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, turn ? Math.PI : 0]} receiveShadow raycast={noHit}>
      <planeGeometry args={[w * 1.2, d * 1.2]} />
      <meshStandardMaterial map={clearedSoil()} transparent depthWrite={false} roughness={1} />
    </mesh>
  )
}

// ---------- 폐쇄중 채굴동 ----------
function MinerHall({ w, d, h, nightMaterial }) {
  const st = styleOf('decommissioning')
  return (
    <group>
      {nightMaterial && <NightWindows w={w} d={d} h={h} material={nightMaterial} rows={[0.5]} />}
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={st.color} transparent opacity={0.8} roughness={0.9} />
      </mesh>
      {/* 지붕 용마루 3줄 */}
      {[-1, 0, 1].map((i) => (
        <mesh key={i} position={[i * (w / 3), h + 0.08, 0]} castShadow>
          <boxGeometry args={[0.2, 0.16, d * 0.95]} />
          <meshStandardMaterial color="#a7aebe" />
        </mesh>
      ))}
    </group>
  )
}
