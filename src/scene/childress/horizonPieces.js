// 캠퍼스 화면의 Horizon 외형을 이루는 조각. 단위는 캠퍼스 칸(한 칸 4 × 6), 바닥은 y = 0.
// 실제 건물의 치수는 공개되지 않았으므로 비율은 그림 표현입니다.
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { Kit } from './mesh.js'
import { works } from './construction.js'
import { steel, pale, zinc, ink, fan, crate } from './industrial.js'

export const wall = 0xe3e7e2, roofing = 0xeceee8, facade = 0x2f7089, glass = 0x9cc3cf, plinth = 0xb4b9b2, frame = 0x4b5d66
const sides = [-1,1]
export const span = (n,from,to) => Array.from({length:n},(_,i)=>n===1 ? (from+to)/2 : from+(to-from)*i/(n-1))

// 박공벽: 밑변 1, 높이 1, 두께 1 인 삼각기둥의 앞뒤 면
const gableEnd = new BufferGeometry()
gableEnd.setAttribute('position',new Float32BufferAttribute([-.5,0,.5, .5,0,.5, 0,1,.5, .5,0,-.5, -.5,0,-.5, 0,1,-.5],3))
gableEnd.setAttribute('normal',new Float32BufferAttribute([0,0,1, 0,0,1, 0,0,1, 0,0,-1, 0,0,-1, 0,0,-1],3))

export const place = (k,piece,at,rotation,scale) => k.add(piece,0xffffff,at,scale,rotation)
export function piece(build) { const k = new Kit(); build(k); return k.finish() }

// 박공지붕 홀. 용마루는 z 방향, 가운데가 원점.
//   vents: 용마루 환기창 수, lights: 지붕 채광창 줄 수, rib: 벽 골 간격, tone: 벽색
export function gableHall({w,d,h,rise,tone=wall,band=facade,vents=8,lights=0,rib=.24}) {
  return piece(k=>{
    const tilt = Math.atan2(rise,w/2), slope = Math.hypot(w/2,rise)+.05
    k.box(tone,[0,h/2,0],[w,h,d])
    k.add(gableEnd,tone,[0,h,0],[w,rise,d])
    for (const s of sides) {
      const on = (t,lift) => [s*(t*w/2+Math.sin(tilt)*lift),h+rise*(1-t)+Math.cos(tilt)*lift]
      const [mx,my] = on(.52,.018)
      k.box(roofing,[mx,my,0],[slope,.042,d+.1],[0,0,-s*tilt])
      for (const z of span(Math.round(d/.26)+1,-d/2+.02,d/2-.02)) k.box(0xc6cdc8,[...on(.52,.046),z],[slope,.018,.016],[0,0,-s*tilt])
      if (lights) for (const z of span(lights,-d/2+d/lights/2,d/2-d/lights/2)) k.box(glass,[...on(.36,.052),z],[w*.17,.02,d/lights*.52],[0,0,-s*tilt])
      k.box(band,[s*(w/2+.008),h*.86,0],[.022,h*.2,d+.012])
      k.box(pale,[s*(w/2+.028),h-.02,0],[.05,.05,d+.1])
      for (const z of span(Math.round(d/rib)+1,-d/2+.01,d/2-.01)) k.box(zinc,[s*(w/2+.008),h*.38,z],[.024,h*.74,.022])
      k.box(band,[0,h*.86,s*(d/2+.008)],[w+.012,h*.2,.022])
      for (const x of span(Math.round(w/rib)+1,-w/2+.01,w/2-.01)) k.box(zinc,[x,h*.38,s*(d/2+.008)],[.022,h*.74,.024])
    }
    if (vents) {
      k.box(pale,[0,h+rise+.03,0],[.12,.05,d+.08])
      for (const z of span(vents,-d/2+d/vents/2,d/2-d/vents/2)) {
        k.box(zinc,[0,h+rise+.07,z],[.19,.07,d/vents*.72])
        k.box(pale,[0,h+rise+.115,z],[.25,.024,d/vents*.78])
      }
    }
  })
}

// 철골 다리 위에 올린 냉각팬 묶음. 팬 nx × nz 대가 한 덩어리로 보이게 테두리와 코일 면을 둔다.
export function fanDeck({w,d,h,nx,nz,legs=true,detail=true}) {
  return piece(k=>{
    const lift = legs ? h*.42 : 0, body = h-lift, r = Math.min(w/nx,d/nz)*.43
    if (legs) {
      for (const x of span(nx+1,-w/2+.05,w/2-.05)) for (const s of sides) k.box(frame,[x,lift/2,s*(d/2-.06)],[.055,lift,.055])
      for (const s of sides) for (const z of span(Math.max(2,nz),-d/2+.06,d/2-.06)) k.box(frame,[s*(w/2-.05),lift/2,z],[.055,lift,.055])
      k.box(frame,[0,lift-.02,0],[w,.05,d])
    }
    k.box(0x50666e,[0,lift+body*.45,0],[w-.07,body*.9,d-.07])
    for (const s of sides) {
      for (const x of span(nx+1,-w/2+.02,w/2-.02)) k.box(pale,[x,lift+body/2,s*(d/2-.02)],[.05,body,.04])
      for (const z of span(nz+1,-d/2+.02,d/2-.02)) k.box(pale,[s*(w/2-.02),lift+body/2,z],[.04,body,.05])
      for (const t of [.3,.55]) {
        k.box(0x7d949b,[0,lift+body*t,s*(d/2-.03)],[w-.05,.018,.03])
        k.box(0x7d949b,[s*(w/2-.03),lift+body*t,0],[.03,.018,d-.05])
      }
    }
    k.box(wall,[0,h,0],[w+.03,.05,d+.03])
    for (const x of span(nx+1,-w/2,w/2)) k.box(0xbfc8c5,[x,h+.03,0],[.022,.02,d])
    for (const x of span(nx,-w/2+w/nx/2,w/2-w/nx/2)) for (const z of span(nz,-d/2+d/nz/2,d/2-d/nz/2)) fan(k,x,h+.02,z,r,detail)
  })
}

// 컨테이너형 비상 발전기. 길이는 z 방향.
export function genset(w,d,h) {
  return piece(k=>{
    k.box(0x435359,[0,h*.09,0],[w*1.08,h*.18,d*1.03])
    k.box(0xd8dace,[0,h*.56,0],[w,h*.78,d])
    k.box(pale,[0,h*.96,0],[w*1.06,h*.05,d*1.03])
    for (const s of sides) {
      k.box(steel,[0,h*.56,s*d*.503],[w*.84,h*.6,.014])
      for (const t of [.38,.52,.66,.8]) k.box(zinc,[0,h*t,s*d*.512],[w*.78,h*.045,.016])
      for (const z of [-.3,.02,.3]) k.box(zinc,[s*w*.502,h*.56,z*d],[.012,h*.56,d*.22])
    }
    k.tube(steel,[0,h*1.08,-d*.28],[0,h*1.08,d*.12],h*.12)
    k.tube(ink,[0,h*1.02,-d*.28],[0,h*1.42,-d*.28],h*.06)
  })
}

// 세워 둔 저장 탱크 (항공·위성 사진에서 확인되는 흰 원통)
export function tank(k,x,z,r,h) {
  k.tube(plinth,[x,0,z],[x,.04,z],r*1.15,r*1.15,16)
  k.tube(0xe9ece7,[x,.04,z],[x,h,z],r,r,16)
  k.tube(pale,[x,h,z],[x,h+r*.32,z],r*1.02,r*.2,16)
  for (const t of [.34,.68]) k.tube(0xc3cbc8,[x,h*t,z],[x,h*t+.022,z],r*1.02,r*1.02,16)
  k.box(zinc,[x+r*.75,h*.5,z+r*.75],[.05,h,.03],[0,-Math.PI/4,0])
}

// 은색 단열 배관과 받침. 색 띠로 찬물·데운 물을 구분한다.
export function pipe(k,points,r,mark) {
  for (let i=1;i<points.length;i++) {
    const a = points[i-1], b = points[i], len = Math.hypot(...a.map((v,j)=>v-b[j]))
    k.tube(0xc3ccce,a,b,r)
    const at = t => a.map((v,j)=>v+(b[j]-v)*t)
    if (len>.5) for (const t of [.25,.75]) k.tube(mark,at(t),at(t+.09/len),r*1.12)
  }
}

// 모든 방향이 같이 쓰는 마당 판. 기단 윗면과 겹치지 않게 두께를 둔다 (겹치면 바닥 무늬가 어긋나 보임).
export function yardSlab(k,w,d) {
  k.box(0xc4c7bf,[0,.013,0],[w,.026,d])
  for (const x of span(5,-w/2+w/6,w/2-w/6)) k.box(0xabb1ab,[x,.029,0],[.014,.008,d])
  for (const z of span(8,-d/2+d/9,d/2-d/9)) k.box(0xabb1ab,[0,.029,z],[w,.008,.014])
}

// 속을 열었을 때의 벽: 카메라 반대쪽 두 벽만 높게, 가까운 두 벽은 낮게.
export function cutShell(k,{x0,x1,z0,z1,h,low=.13,tone=wall,band=facade}) {
  const w = x1-x0, d = z1-z0, x = (x0+x1)/2, z = (z0+z1)/2, t = .05
  k.box(0xdde2dd,[x,.045,z],[w-.04,.02,d-.04])
  for (const [at,size] of [
    [[x0+t/2,h/2,z],[t,h,d]], [[x,h/2,z0+t/2],[w,h,t]],
    [[x1-t/2,low/2,z],[t,low,d]], [[x,low/2,z1-t/2],[w,low,t]],
  ]) k.box(tone,at,size)
  k.box(band,[x0+t/2,h+.015,z],[t+.02,.03,d+.02])
  k.box(band,[x,h+.015,z0+t/2],[w+.02,.03,t+.02])
  for (const at of span(Math.round(d/.4),z0+.2,z1-.2)) k.box(0xb9c5c4,[x0+t+.008,h/2,at],[.016,h*.94,.03])
  for (const at of span(Math.round(w/.4),x0+.2,x1-.2)) k.box(0xb9c5c4,[at,h/2,z0+t+.008],[.03,h*.94,.016])
}

// 공사 중인 Horizon: 공용 공사 모형을 완공 외형의 홀 자리에 맞춰 놓는다. 완공해도 건물의 자리와 높이가 그대로 이어진다.
//   spots: 홀 자리마다 { at, rotation, scale }, shell: 외벽이 선 뒤의 홀 모습, fit(k, step): 마당 설비 (1 전기, 2 냉각, 3 반입)
export function horizonWorks(phase,{spots,shell=()=>'closed',fit}) {
  return piece(k=>{
    const early = phase==='footings', step = ['electrical','cooling','delivery'].indexOf(phase)+1
    k.box(early ? 0xb39669 : 0xb7b8ae,[0,.06,0],[4.2,.12,6.2])
    const hall = works(2.4,early || phase==='frame' ? phase : shell(phase))
    for (const {at,rotation,scale} of spots) place(k,hall,at,rotation,scale)
    if (step) fit(k,step)
    if (phase==='delivery') for (const x of [1.3,1.75]) crate(k,x,.12,2.83,.36,.34,.4)
  })
}
