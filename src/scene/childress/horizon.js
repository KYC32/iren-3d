// 내부 3D 보기의 모형: Horizon 1동을 이루는 홀 3동 가운데 앞쪽 1동 (단위 m, 바닥 y = 0).
// 홀은 x 방향으로 길고 +x 끝에 냉각 설비, +z 쪽에 발전기와 전기실이 있다. 캠퍼스 화면(horizonDesign.js)의
// 앞쪽 홀을 90° 돌린 것과 같은 짜임이다. 뒤의 두 홀은 윤곽만 세워 3동 중 1동임을 보여 준다.
// 부품 이름과 설명 글은 public/models/horizon-hall.glb.gz 의 것을 쓰고, 달라진 대수와 근거는 아래 notes 로 덮어쓴다.
import { steel, zinc, ink, pale, fan, hazard } from './industrial.js'
import { cold, hot, cable } from './racks.js'
import { piece, place, gableHall, genset, tank, span, sides, facade, roofing, glass, HALL_COUNT, ROWS, PER_ROW, SETS } from './horizonPieces.js'

export { PER_ROW }
export const HALL = { x0:-33, x1:13, zc:-5, w:11, h:6.4, rise:1.9 }
const RACKS = PER_ROW*ROWS, TOTAL = RACKS*HALL_COUNT
const z0 = HALL.zc-HALL.w/2, z1 = HALL.zc+HALL.w/2, cx = (HALL.x0+HALL.x1)/2, len = HALL.x1-HALL.x0
const ROW = 1.75, FIRST = 3.9, PITCH = .6, LAST = FIRST-(PER_ROW-1)*PITCH, CDUS = 6
const floor = .3, sand = 0xc6c6b9
const pairs = span(SETS,-29.5,7.5)                  // 발전기와 전기실이 한 조로 서는 자리
const others = [-27,-49]                            // 윤곽만 세우는 뒤쪽 두 홀
const deck = { x:32, w:17, h:7.5, z0:-55, z1:3 }

// 두 줄이 더운 통로를 사이에 두고 등을 맞댄다. 랙의 앞(로컬 +x)은 바깥 통로를 본다
export const slots = [1,-1].flatMap(f=>Array.from({length:PER_ROW},(_,i)=>[FIRST-i*PITCH,floor,HALL.zc+f*ROW,-f*Math.PI/2]))

function pad(k) {
  k.box(sand,[2,-.03,-23.5],[80,.06,76])
  k.box(0x939d99,[2,.02,12.6],[80,.03,3.4])
  for (const x of span(16,-38,42)) k.box(0xa8b0a8,[x,.009,-23.5],[.065,.017,76])
  for (const z of span(15,-61,14)) k.box(0xa8b0a8,[2,.009,z],[80,.017,.065])
  for (const x of span(16,-36,40)) k.box(0xf4de9e,[x,.04,12.6],[2.4,.02,.13])
  // 같은 Horizon 의 나머지 두 홀 (윤곽만)
  const ghost = gableHall({w:HALL.w,d:len,h:HALL.h,rise:HALL.rise,tone:0xc9d3d6,roof:0xe9ece8})
  for (const z of others) place(k,ghost,[cx,0,z],[0,Math.PI/2,0])
  tank(k,18,1.4,2.3,9.5)
}

function shell(k) {
  k.box(0xb8c4c0,[cx,.15,HALL.zc],[len,.3,HALL.w])
  k.box(0xdfe4df,[cx,.304,HALL.zc],[len-.5,.012,HALL.w-.5])
  k.box(roofing,[cx,HALL.h/2,z0],[len,HALL.h,.25])
  k.box(roofing,[HALL.x0,HALL.h/2,HALL.zc],[.25,HALL.h,HALL.w])
  k.box(facade,[cx,.75,z1],[len,1.5,.25])
  k.box(facade,[HALL.x1,.75,HALL.zc],[.25,1.5,HALL.w])
  k.box(facade,[cx,HALL.h/2,z0-.15],[len,HALL.h,.06])
  k.box(facade,[HALL.x0-.15,HALL.h/2,HALL.zc],[.06,HALL.h,HALL.w])
  for (const x of span(12,HALL.x0+1.5,HALL.x1-1.5)) {
    k.box(zinc,[x,HALL.h/2,z0+.2],[.2,HALL.h,.14])
    k.box(0x8aa1a5,[x+2,4.9,z0+.16],[2.6,.9,.08])
  }
  for (const f of sides) {
    const aisle = HALL.zc+f*(ROW+.75)
    k.box(hazard,[(FIRST+LAST)/2,.32,aisle],[FIRST-LAST+1.2,.014,.06])
    for (let i=0;i<20;i++) k.box(0x8ea09c,[FIRST-.9-i*1.72,.32,aisle+f*.5],[.36,.013,.36])
  }
  k.box(0xe6c9b8,[(FIRST+LAST)/2,.315,HALL.zc],[FIRST-LAST+1.2,.01,1.7])
}

function roof(k) {
  place(k,gableHall({w:HALL.w,d:len,h:HALL.h,rise:HALL.rise,ridge:glass}),[cx,0,HALL.zc],[0,Math.PI/2,0],[1.02,1.01,1.006])
  for (const x of pairs) k.box(roofing,[x+2.3,3.78,5.4],[2.3,.16,6.2])
}

function coolers(k) {
  const {x,w,h} = deck, d = deck.z1-deck.z0, z = (deck.z0+deck.z1)/2, lift = 3
  for (const v of span(8,deck.z0+.5,deck.z1-.5)) for (const s of sides) k.box(steel,[x+s*(w/2-.5),lift/2,v],[.5,lift,.5])
  k.box(steel,[x,lift,z],[w,.4,d])
  k.box(0x2b4552,[x,(lift+h)/2,z],[w-.8,h-lift-.4,d-.8])
  for (const s of sides) {
    for (const v of span(15,deck.z0+.3,deck.z1-.3)) k.box(roofing,[x+s*(w/2-.25),(lift+h)/2,v],[.3,h-lift,.4])
    for (const t of span(5,lift+.8,h-.8)) k.box(0x6d8690,[x+s*(w/2-.36),t,z],[.12,.16,d-1])
  }
  for (const v of span(5,x-w/2+.3,x+w/2-.3)) for (const s of sides) k.box(roofing,[v,(lift+h)/2,z+s*(d/2-.25)],[.4,h-lift,.3])
  k.box(roofing,[x,h,z],[w+.3,.45,d+.3])
  for (const a of span(4,x-w/2+2.3,x+w/2-2.3)) for (const b of span(14,deck.z0+2.1,deck.z1-2.1)) fan(k,a,h+.2,b,1.75)
}

const chillers = span(4,-49,-9)
function chill(k) {
  k.box(facade,[18,2.4,-29],[5,4.8,46])
  k.box(roofing,[18,4.9,-29],[5.5,.3,46.5])
  for (const s of sides) for (const z of span(24,-51.5,-6.5)) k.box(0x2f7596,[18+s*2.53,2.4,z],[.06,4.6,.12])
  for (const z of chillers) {
    k.box(steel,[18,5.3,z],[4,.6,7])
    k.box(pale,[18,6,z],[3.6,.9,6.6])
    for (const v of span(3,z-2.1,z+2.1)) fan(k,18,6.45,v,.95)
  }
}

const pumpsAt = span(3,-4.2,-.4)
function pumps(k) {
  for (const z of pumpsAt) {
    k.box(steel,[18,.14,z],[3.2,.28,1.4])
    k.tube(0x336982,[17,.8,z],[18.2,.8,z],.42,.42,10)
    k.box(facade,[18.8,.78,z],[1,.8,.7])
    k.tube(zinc,[16.4,.8,z],[17,.8,z],.2)
  }
}

function generators(k) {
  const g = genset(2.1,6.2,2.9)
  for (const x of pairs) place(k,g,[x,0,5.4])
}

function transformers(k) {
  for (const z of [-8,-2]) {
    k.box(sand,[-36.4,.125,z],[3.6,.25,4.4])
    k.box(0x6e8584,[-36.4,1.75,z],[2.6,3,3.2])
    k.box(zinc,[-36.4,3.27,z],[2.8,.1,3.4])
    for (let i=0;i<8;i++) for (const s of sides) k.box(steel,[-36.4-1.05+i*.3,1.83,z+s*1.85],[.12,2.3,.5])
    for (let i=-1;i<=1;i++) {
      k.tube(ink,[-36.9,3.3,z+i*.9],[-36.9,4.3,z+i*.9],.12)
      for (let j=0;j<3;j++) k.tube(0xb8ceba,[-36.9,3.47+j*.23,z+i*.9],[-36.9,3.63+j*.23,z+i*.9],.24,.13)
    }
    k.box(facade,[-34.4,3.5,z],[2.6,.5,.65])
  }
}

// 전기실: 발전기 옆 상자마다 배전반, UPS, 배터리 칸이 선다. 뚜껑은 지붕 부품에 있다
function electrical(k) {
  for (const x of pairs) {
    const c = x+2.3
    k.box(0xd3d8d3,[c,.12,5.4],[2.2,.24,6])
    k.box(roofing,[c+1.05,1.9,5.4],[.1,3.6,6])
    k.box(roofing,[c,1.9,2.45],[2.2,3.6,.1])
    for (let i=0;i<6;i++) {
      const z = 3.1+i*.86, paint = i<2 ? zinc : i%2 ? steel : facade
      k.box(ink,[c+.35,.38,z],[1.1,.28,.8])
      k.box(paint,[c+.35,1.5,z],[1.05,2.1,.78])
      k.box(ink,[c-.2,1.85,z],[.05,.32,.42])
      k.box(i<2 ? 0xa1d1d2 : 0x88edb9,[c-.23,1.86,z],[.02,.17,.24])
    }
    k.box(steel,[c+.35,3.2,1.2],[.35,.3,2.6])
  }
  k.box(facade,[(HALL.x0+FIRST)/2,4.7,HALL.zc],[FIRST-HALL.x0-1,.3,.45])
}

const cdus = Array.from({length:CDUS},(_,i)=>FIRST+1.05+i*.8)
function distribution(k) {
  for (const f of sides) for (const [i,x] of cdus.entries()) {
    const z = HALL.zc+f*ROW
    k.box(0x508987,[x,1.45,z],[.769,2.294,1.2])
    k.box(0x83bcb2,[x,2.588,z],[.764,.056,1.196])
    k.box(ink,[x,1.823,z+f*.611],[.529,.393,.026])
    k.box(i%3===2 ? zinc : 0x8aebc1,[x,1.823,z+f*.634],[.259,.179,.025])
    k.box(facade,[x,.938,z+f*.608],[.601,.493,.026])
    for (const s of sides) k.tube(s>0 ? cold : hot,[x+s*.15,2.6,z-f*(s>0 ? .35 : .75)],[x+s*.15,s>0 ? 3.3 : 3.6,z-f*(s>0 ? .35 : .75)],.07)
  }
}

function overhead(k) {
  const end = cdus.at(-1)+.4
  for (const f of sides) {
    const z = HALL.zc+f*ROW
    for (const s of sides) {
      const at = z-f*(s>0 ? .35 : .75), y = s>0 ? 3.3 : 3.6
      k.tube(s>0 ? cold : hot,[end,y,at],[LAST-.4,y,at],.11)
      k.box(0x788993,[(FIRST+LAST)/2-.5,3,z+s*.2],[FIRST-LAST+2,.13,.14])
      for (const x of span(6,LAST,FIRST)) k.tube(zinc,[x,y,at],[x+.16,y,at],.14)
    }
    k.box(cable,[(FIRST+LAST)/2,2.8,z+f*.45],[FIRST-LAST+.6,.09,.22])
    for (const x of span(4,LAST+2,FIRST-2)) k.box(facade,[x,3.85,(z+HALL.zc)/2+f*.2],[.3,1.5,ROW])
  }
}

function primary(k) {
  for (const s of sides) {
    const z = s>0 ? -3.2 : -6.8, y = s>0 ? 1.2 : 2.2
    k.tube(zinc,[cdus[0],y,z],[16,y,z],.3,.3,12)
    k.tube(zinc,[16,y,z],[16,y,-50],.3,.3,12)
    for (const x of [14,15]) k.tube(s>0 ? cold : hot,[x,y,z],[x+.3,y,z],.34)
    for (const x of cdus) k.tube(zinc,[x,y,z],[x,y,HALL.zc+(s>0 ? ROW : -ROW)],.13)
    for (const v of span(4,-48,-12)) { k.tube(zinc,[16,y,v+s],[24,y,v+s],.2); k.tube(s>0 ? cold : hot,[21.6,y,v+s],[22,y,v+s],.24) }
  }
}

export function horizonParts() {
  const builders = { pad, shell, roof, dry_cooler:coolers, chiller:chill, pump:pumps, generator:generators,
    transformer:transformers, electrical, cdu:distribution, overhead, pipes_primary:primary }
  return Object.fromEntries(Object.entries(builders).map(([id,build])=>[id,piece(build)]))
}
// 상태 띠: 지붕을 덮었을 때 앞 처마, 걷었을 때 뒤쪽 두 벽 위
export const statusBands = {
  closed: piece(k=>k.box(0xffffff,[cx,HALL.h-.1,z1+.4],[len,.35,.12])),
  open: piece(k=>{ k.box(0xffffff,[cx,HALL.h+.05,z0],[len+.3,.12,.3]); k.box(0xffffff,[HALL.x0,HALL.h+.05,HALL.zc],[.3,.12,HALL.w]) }),
}

const rowZ = (f,back) => HALL.zc+f*(ROW-back)
export const flows = {
  power:[
    [[-36.4,3.5,-5],[-33.5,4.7,-5],[FIRST,4.7,HALL.zc]],
    ...sides.map(f=>[[LAST-.4,4.7,HALL.zc],[LAST-.4,3.05,rowZ(f,0)],[FIRST+.4,3.05,rowZ(f,0)]]),
    ...pairs.map(x=>[[x+2.65,3.3,3],[x+2.65,3.3,-.2],[x+2.65,4.6,-1.5],[x+2.65,4.7,HALL.zc]]),
  ],
  supply:[
    [[24,1.2,-11],[16,1.2,-11],[16,1.2,-3.2],[cdus[0],1.2,-3.2]],
    ...sides.map(f=>[[cdus.at(-1),3.3,rowZ(f,.35)],[LAST-.4,3.3,rowZ(f,.35)]]),
  ],
  return:[
    ...sides.map(f=>[[LAST-.4,3.6,rowZ(f,.75)],[cdus.at(-1),3.6,rowZ(f,.75)]]),
    [[cdus[0],2.2,-6.8],[16,2.2,-6.8],[16,2.2,-13],[24,2.2,-13]],
  ],
}

const photo = { ko:'공개 위성 사진(2026-06)', en:'Public satellite photos (June 2026)' }
const drawn = (ko,en) => ({ basis_ko:`회사 확인: 설비 종류 (6-K 2025-01) · ${photo.ko}: ${ko}`, basis_en:`Company: equipment type (6-K, Jan 2025) · ${photo.en}: ${en}` })
const building = {
  label_ko:'홀 1동 (3동 중 앞쪽)', label_en:'One hall (front one of three)',
  basis_ko:`${photo.ko}: Horizon 1동은 나란한 긴 홀 3동 · 그림 표현: 크기·내부`,
  basis_en:`${photo.en}: each Horizon is three long parallel halls · Illustrative: size and interior`,
}
export const notes = {
  shell:building, roof:building,
  dry_cooler:{ count:null, ...drawn('다리 위 큰 냉각팬 구역 · 그림 표현: 팬 수. 세 홀이 함께 씀','large raised fan block · Illustrative: fan count. Shared by the three halls') },
  chiller:{ count:chillers.length, basis_ko:'회사 확인: 설비 종류 (6-K 2025-01) · 그림 표현: 대수·배치. 세 홀이 함께 씀', basis_en:'Company: equipment type (6-K, Jan 2025) · Illustrative: count and layout. Shared by the three halls' },
  pump:{ count:pumpsAt.length },
  generator:{ count:SETS, ...drawn('홀마다 8대 · 그림 표현: 크기','eight per hall · Illustrative: size') },
  electrical:{ count:SETS, basis_ko:`회사 확인: UPS (6-K 2025-01)·동시 유지보수 (2025-11 자료) · ${photo.ko}: 홀마다 8실 · 그림 표현: 속`, basis_en:`Company: UPS (6-K, Jan 2025) and concurrent maintainability (Nov 2025) · ${photo.en}: eight per hall · Illustrative: contents` },
  cdu:{ count:CDUS*ROWS, role_ko:'랙을 도는 깨끗한 2차 냉각수와 시설 1차 냉각수 사이에서 열을 넘겨주는 열교환기·펌프. 3대마다 1대는 대기', role_en:'Heat exchangers and pumps between the clean rack loop and the facility water. One in three is on standby',
    basis_ko:`회사 확인: CDU (6-K 2025-01) · 그림 표현: 줄마다 ${CDUS}대`, basis_en:`Company: CDUs (6-K, Jan 2025) · Illustrative: ${CDUS} per row` },
  racks:{ count:RACKS, basis_ko:`회사 확인: GB300 NVL72 (Dell 공급)·랙 130-200 kW · 그림 표현: 줄 배치 · 사이트 가정: Horizon 1동 ${TOTAL}대를 홀 3동에 똑같이 나눔`,
    basis_en:`Company: GB300 NVL72 (supplied by Dell), 130–200 kW racks · Illustrative: row layout · Site assumption: ${TOTAL} racks per Horizon, split evenly across three halls` },
}
export const counts = { racks:RACKS, total:TOTAL }
