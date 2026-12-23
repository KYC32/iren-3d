// 캠퍼스 화면의 Horizon 외형을 이루는 조각. 단위는 캠퍼스 칸(한 칸 4 × 6), 바닥은 y = 0.
// 실제 건물의 치수는 공개되지 않았으므로 비율은 그림 표현입니다.
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { Kit } from './mesh.js'
import { steel, pale, zinc, ink, fan } from './industrial.js'

export const wall = 0xe3e7e2, facade = 0x1d5f80, roofing = 0xf8f9f5, glass = 0x8fc4d6
const plinth = 0xb4b9b2, frame = 0x4b5d66
export const sides = [-1,1]
// 캠퍼스 외형과 내부 3D 보기가 같이 쓰는 수: 건물 1동의 홀, 홀마다 랙 줄, 줄마다 랙, 홀마다 발전기·전기실 조
export const HALL_COUNT = 3, ROWS = 2, PER_ROW = 58, SETS = 8
export const span = (n,from,to) => Array.from({length:n},(_,i)=>n===1 ? (from+to)/2 : from+(to-from)*i/(n-1))

// 박공벽: 밑변 1, 높이 1, 두께 1 인 삼각기둥의 앞뒤 면
const gableEnd = new BufferGeometry()
gableEnd.setAttribute('position',new Float32BufferAttribute([-.5,0,.5, .5,0,.5, 0,1,.5, .5,0,-.5, -.5,0,-.5, 0,1,-.5],3))
gableEnd.setAttribute('normal',new Float32BufferAttribute([0,0,1, 0,0,1, 0,0,1, 0,0,-1, 0,0,-1, 0,0,-1],3))

export const place = (k,piece,at,rotation,scale) => k.add(piece,0xffffff,at,scale,rotation)
export function piece(build) { const k = new Kit(); build(k); return k.finish() }

// 박공지붕 홀. 용마루는 z 방향, 가운데가 원점. ridge: 용마루 채광창 색 (없으면 공사 중인 홀)
export function gableHall({w,d,h,rise,tone=facade,roof=roofing,ridge}) {
  return piece(k=>{
    const tilt = Math.atan2(rise,w/2), slope = Math.hypot(w/2,rise)+.07
    k.box(tone,[0,h/2,0],[w,h,d])
    k.add(gableEnd,tone,[0,h,0],[w,rise,d])
    for (const s of sides) {
      const on = (t,lift) => [s*(t*w/2+Math.sin(tilt)*lift),h+rise*(1-t)+Math.cos(tilt)*lift]
      k.box(roof,[...on(.54,.022),0],[slope,.05,d+.12],[0,0,-s*tilt])
      for (const z of span(9,-d/2+.02,d/2-.02)) k.box(0xd3d9d6,[...on(.54,.052),z],[slope,.016,.018],[0,0,-s*tilt])
      k.box(pale,[s*(w/2+.035),h-.03,0],[.05,.06,d+.12])
      k.box(zinc,[s*(w/2+.006),.07,0],[.02,.14,d+.01])
      for (const z of span(15,-d/2+.01,d/2-.01)) k.box(ridge ? 0x2f7596 : zinc,[s*(w/2+.006),h*.5,z],[.022,h-.06,.022])
    }
    if (!ridge) return
    k.box(pale,[0,h+rise+.045,0],[.2,.07,d+.02])
    for (const z of span(8,-d/2+d/16,d/2-d/16)) k.box(ridge,[0,h+rise+.085,z],[.15,.03,d/8*.8])
  })
}

// 철골 다리 위에 올린 냉각팬 묶음. 팬 nx × nz 대가 한 덩어리로 보이게 테두리와 코일 면을 둔다.
//   built: 공사 중에 팬까지 올라간 칸 수. 나머지 칸은 다리와 받침 틀만 선다
export function fanDeck({w,d,h,nx,nz,built=nx}) {
  return piece(k=>{
    const lift = h*.4, body = h-lift, r = Math.min(w/nx,d/nz)*.44, bw = w*built/nx, bx = (bw-w)/2
    for (const x of span(nx+1,-w/2+.05,w/2-.05)) for (const s of sides) k.box(frame,[x,lift/2,s*(d/2-.06)],[.06,lift,.06])
    for (const s of sides) k.box(frame,[s*(w/2-.05),lift/2,0],[.06,lift,.06])
    k.box(frame,[0,lift-.03,0],[w,.07,d])
    k.box(0x2b4552,[bx,lift+body*.45,0],[bw-.07,body*.9,d-.07])
    for (const s of sides) {
      for (const x of span(built+1,-w/2+.02,-w/2+bw-.02)) k.box(roofing,[x,lift+body/2,s*(d/2-.02)],[.055,body,.045])
      for (const z of span(nz+1,-d/2+.02,d/2-.02)) k.box(roofing,[bx+s*(bw/2-.02),lift+body/2,z],[.045,body,.055])
      for (const t of [.3,.55]) {
        k.box(0x6d8690,[bx,lift+body*t,s*(d/2-.03)],[bw-.05,.022,.03])
        k.box(0x6d8690,[bx+s*(bw/2-.03),lift+body*t,0],[.03,.022,d-.05])
      }
    }
    k.box(roofing,[bx,h,0],[bw+.05,.07,d+.05])
    for (const x of span(nx,-w/2+w/nx/2,w/2-w/nx/2).slice(0,built)) for (const z of span(nz,-d/2+d/nz/2,d/2-d/nz/2)) fan(k,x,h+.03,z,r)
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
  k.tube(plinth,[x,0,z],[x,.05,z],r*1.12,r*1.12,20)
  k.tube(0xfbfbf8,[x,.05,z],[x,h,z],r,r,20)
  k.tube(0xf1f3ef,[x,h,z],[x,h+r*.34,z],r*1.02,r*.2,20)
  for (const t of [.34,.68]) k.tube(0xccd4d2,[x,h*t,z],[x,h*t+.022,z],r*1.02,r*1.02,20)
  k.box(zinc,[x+r*.75,h*.5,z+r*.75],[.05,h,.03],[0,-Math.PI/4,0])
}

// 은색 단열 배관. 색 띠로 찬물·데운 물을 구분한다.
export function pipe(k,points,r,mark) {
  for (let i=1;i<points.length;i++) {
    const a = points[i-1], b = points[i], len = Math.hypot(...a.map((v,j)=>v-b[j]))
    k.tube(0xc3ccce,a,b,r)
    const at = t => a.map((v,j)=>v+(b[j]-v)*t)
    if (len>.5) for (const t of [.25,.75]) k.tube(mark,at(t),at(t+.09/len),r*1.12)
  }
}

// 속을 열었을 때의 벽: 카메라 반대쪽 두 벽만 높게, 가까운 두 벽은 낮게.
export function cutShell(k,{x0,x1,z0,z1,h,low}) {
  const w = x1-x0, d = z1-z0, x = (x0+x1)/2, z = (z0+z1)/2, t = .05
  k.box(0xe6eae5,[x,.045,z],[w-.04,.02,d-.04])
  for (const [at,size] of [
    [[x0+t/2,h/2,z],[t,h,d]], [[x,h/2,z0+t/2],[w,h,t]],
    [[x1-t/2,low/2,z],[t,low,d]], [[x,low/2,z1-t/2],[w,low,t]],
  ]) k.box(facade,at,size)
  k.box(roofing,[x0+t/2,h+.015,z],[t+.02,.03,d+.02])
  k.box(roofing,[x,h+.015,z0+t/2],[w+.02,.03,t+.02])
  k.box(wall,[x0+t+.004,h/2+.03,z],[.008,h-.08,d-.1])
  k.box(wall,[x,h/2+.03,z0+t+.004],[w-.1,h-.08,.008])
}
