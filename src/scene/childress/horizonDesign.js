// 캠퍼스 화면의 Horizon 1동. 공개 항공·위성 사진에서 확인되는 짜임을 따른다.
//   나란한 긴 홀 3동, 홀마다 발전기와 전기실 8조, 세 홀을 잇는 냉각 설비 건물, 흰 탱크, 다리 위 대형 냉각팬.
// 동 수와 순서는 사진에서 확인했다. 높이와 폭의 비율은 잘 보이게 키운 그림 표현이다.
// 내부 3D 보기(horizon.js)는 이 가운데 앞쪽(+x) 홀 하나를 미터 단위로 보여 준다. 랙 줄과 발전기 수가 같다.
import { cold, hot, cable } from './racks.js'
import { pale, steel, zinc, shutter, crate, fan } from './industrial.js'
import { piece, place, gableHall, fanDeck, genset, tank, pipe, cutShell, span, sides, facade, roofing, glass, PER_ROW, SETS } from './horizonPieces.js'
import { works } from './construction.js'

export const HALLS = [-1.36,-.06,1.24]              // 세 홀의 가운데 x
export const HALL = { w:.96, d:3.9, z:1, h:1.24, rise:.34 }
const z0 = HALL.z-HALL.d/2, z1 = HALL.z+HALL.d/2
const deck = { w:4.02, d:1.24, h:2,  nx:6, nz:2 }, deckZ = -2.4
const plant = { x:-.33, w:3.06, z:-1.42, d:.5, h:1.2 }
const apron = 0x8d999e

const fans = fanDeck(deck)
const set = genset(.28,.19,.34)
const room = piece(r=>{ r.box(0xe9ece7,[0,.18,0],[.28,.36,.19]); r.box(facade,[0,.33,0],[.29,.06,.2]); r.box(roofing,[0,.385,0],[.31,.035,.22]) })
const sets = (k,n=SETS) => { for (const x of HALLS) for (const [i,z] of span(SETS*2,z0+.18,z1-.18).slice(0,n*2).entries()) place(k,i%2 ? room : set,[x+.66,.026,z]) }

function plantRoom(k) {
  const {x,w,z,d,h} = plant
  k.box(facade,[x,h/2,z],[w,h,d])
  k.box(roofing,[x,h+.02,z],[w+.07,.06,d+.07])
  for (const s of sides) for (const v of span(12,x-w/2+.02,x+w/2-.02)) k.box(0x2f7596,[v,h/2,z+s*(d/2+.006)],[.022,h-.06,.02])
  for (const v of span(4,x-w/2+.4,x+w/2-.4)) { k.box(zinc,[v,h+.1,z],[.5,.1,.34]); fan(k,v,h+.15,z,.14,false) }
}
// 설비 건물에서 세 홀로 들어가는 배관과 냉각팬 구역으로 가는 배관
function pipes(k) {
  for (const x of HALLS) {
    pipe(k,[[x-.16,.62,plant.z],[x-.16,.62,z0+.02]],.06,cold)
    pipe(k,[[x+.16,.62,plant.z],[x+.16,.62,z0+.02]],.06,hot)
    for (const s of sides) k.tube(s<0 ? cold : hot,[x+s*.16,.62,z0-.13],[x+s*.16,.62,z0-.06],.068)
  }
  for (const [i,x] of span(4,-1.5,.9).entries()) pipe(k,[[x,.86,plant.z],[x,.86,deckZ+.4]],.06,i%2 ? hot : cold)
  pipe(k,[[1.2,.5,plant.z],[1.62,.5,plant.z]],.05,cold)
}

const yard = piece(k=>{
  // 세 홀과 설비를 한 건물로 묶는 짙은 바닥판과 흰 테두리
  k.box(apron,[0,.013,0],[4.12,.026,6.12])
  for (const s of sides) { k.box(roofing,[s*2.035,.03,0],[.05,.012,6.12]); k.box(roofing,[0,.03,s*3.035],[4.12,.012,.05]) }
  place(k,fans,[0,0,deckZ])
  sets(k)
  plantRoom(k)
  tank(k,1.68,plant.z,.29,1.75)
  pipes(k)
})

const closed = piece(k=>{
  const hall = piece(h=>{
    place(h,gableHall({...HALL,ridge:glass}),[0,.02,0])
    shutter(h,0,.02,HALL.d/2+.02,.46,.6)
  })
  for (const x of HALLS) place(k,hall,[x,0,HALL.z])
})

const row = .235, cut = .62
const open = piece(k=>{
  for (const x of HALLS) {
    cutShell(k,{x0:x-HALL.w/2,x1:x+HALL.w/2,z0,z1,h:cut,low:.09})
    for (const s of sides) {
      k.tube(cold,[x+s*(row-.05),.47,z0],[x+s*(row-.05),.47,z1-.1],.016,.016,6)
      k.tube(hot,[x+s*(row-.1),.51,z0],[x+s*(row-.1),.51,z1-.1],.016,.016,6)
      k.box(cable,[x+s*(row+.06),.45,HALL.z],[.035,.012,HALL.d-.4])
      k.box(0x508987,[x+s*row,.21,z0+.16],[.15,.32,.17])
    }
  }
})
// 밤에는 벽의 띠와 용마루 채광창이 빛난다
const windows = piece(k=>{ for (const x of HALLS) {
  k.box(0xffffff,[x,.8,HALL.z],[HALL.w+.06,.13,HALL.d+.06])
  k.box(0xffffff,[x,HALL.h+HALL.rise+.128,HALL.z],[.17,.03,HALL.d*.97])
} })
const strip = piece(k=>{ for (const x of HALLS) k.box(0xffffff,[x,HALL.h-.03,z1+.06],[HALL.w+.06,.08,.05]) })
const stripOpen = piece(k=>{ for (const x of HALLS) k.box(0xffffff,[x,.12,z1-.02],[HALL.w,.05,.06]) })

// 랙 자리: [x, y, z, 회전] 을 rackScale 로 나눈 미터 좌표. 등(더운 통로)이 홀 가운데를 본다
const rackScale = [.095,.15,.1]
const spots = HALLS.flatMap(x=>sides.flatMap(s=>span(PER_ROW,z0+.33,z1-.12).map(z=>[(x+s*row)/rackScale[0],0,z/rackScale[2],s>0?0:Math.PI])))

// 공사 단계. 완공 외형과 같은 자리에 기초 → 골조 → 외벽 → 발전기 → 설비 건물과 냉각팬 순서로 선다.
// 실제 설치 순서가 아니라 확인된 공정 기록(전기, 냉각, 반입)을 나타내는 그림이다
const raw = gableHall({...HALL,tone:0xbfc6c4,roof:0xdde1dd})
export function horizonWorks(phase) {
  return piece(k=>{
    const early = phase==='footings', step = ['electrical','cooling','delivery'].indexOf(phase)+1
    k.box(early ? 0xb39669 : 0xb7b8ae,[0,.06,0],[4.2,.12,6.2])
    const bare = early || phase==='frame' ? works(2.4,phase) : null
    for (const x of HALLS) {
      if (bare) place(k,bare,[x,0,HALL.z],undefined,[HALL.w/4,.58,HALL.d/6])
      else { place(k,raw,[x,.1,HALL.z]); shutter(k,x,.1,z1+.02,.46,.6) }
    }
    if (early) return
    if (phase==='frame') { k.box(steel,[plant.x,.2,plant.z],[plant.w,.16,plant.d]); return }
    if (step) sets(k,step>1 ? SETS : SETS/2)
    if (step>1) { plantRoom(k); place(k,step>2 ? fans : fanDeck({...deck,built:3}),[0,0,deckZ]) }
    if (step>2) { pipes(k); tank(k,1.68,plant.z,.29,1.75) }
    if (phase==='delivery') for (const x of [-.7,.6]) crate(k,x,.12,2.93,.28,.26,.32)
  })
}

// yard 마당, closed·open 닫힌 홀과 속을 연 홀, windows 밤 불빛, strip 상태색 띠, lamp 시운전 경광등 자리,
// flows 속을 열었을 때의 흐름 선
export const design = {
  works:horizonWorks,
  yard, closed, open, windows, strip, stripOpen, top:deck.h,
  lamp:[HALLS[0],HALL.h+HALL.rise+.1,z1-.1], lampOpen:[-1.9,deck.h+.03,deckZ+.5],
  racks:{ position:[0,.055,0], scale:rackScale, spots },
  flows:{
    power:[[[-1.98,.3,-1.06],[-1.98,.4,-1.06],[HALLS[2],.4,-1.06]],...HALLS.map(x=>[[x,.4,-1.06],[x,.48,z0],[x,.48,z1-.15]])],
    supply:HALLS.flatMap(x=>[[[x-.16,.62,plant.z],[x-.16,.62,z0]],...sides.map(s=>[[x+s*(row-.05),.49,z0],[x+s*(row-.05),.49,z1-.1]])]),
    return:HALLS.flatMap(x=>[[[x+.16,.62,z0],[x+.16,.62,plant.z]],...sides.map(s=>[[x+s*(row-.1),.53,z1-.1],[x+s*(row-.1),.53,z0]])]),
  },
}
