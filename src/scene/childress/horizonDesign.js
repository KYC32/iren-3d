// 캠퍼스 화면의 Horizon 외형: 공개 항공·위성 사진에서 확인되는 짜임을 따른다.
// 나란한 긴 홀 3동, 홀 옆 발전기·전기실 줄, 은색 배관, 흰 탱크, 다리 위 대형 냉각팬.
// 동 수와 순서는 사진에서 확인했고, 높이와 폭의 비율은 잘 보이게 키운 그림 표현이다.
import { cold, hot, cable } from './racks.js'
import { pale, steel, shutter } from './industrial.js'
import { piece, place, gableHall, fanDeck, genset, tank, pipe, yardSlab, cutShell, span, facade, horizonWorks } from './horizonPieces.js'

const HALLS = [-1.56,-.2,1.16]
const HALL = { w:.84, d:3.9, z:1, h:.86, rise:.2 }
const z0 = HALL.z-HALL.d/2, z1 = HALL.z+HALL.d/2
const deck = { w:4, d:1.3, h:1.3, z:-2.33 }

const fans = fanDeck({...deck,nx:6,nz:2})
const set = genset(.34,.2,.32), room = piece(r=>{ r.box(0xdadfd9,[0,.17,0],[.34,.34,.2]); r.box(facade,[0,.33,0],[.35,.05,.21]); r.box(pale,[0,.37,0],[.37,.03,.23]) })
// 홀마다 발전기와 전기실 8조가 번갈아 선다
const sets = (k,n) => { for (const x of HALLS) for (const [i,z] of span(16,z0+.18,z1-.18).slice(0,n).entries()) place(k,i%2 ? room : set,[x+.66,.026,z]) }

const yard = piece(k=>{
  yardSlab(k,4.12,6.12)
  place(k,fans,[0,0,deck.z])
  sets(k,16)
  tank(k,1.62,-1.32,.2,.94)
  // 냉각팬에서 세 홀로 이어지는 주 배관
  pipe(k,[[-1.9,.62,-1.45],[1.3,.62,-1.45]],.055,cold)
  pipe(k,[[-1.9,.8,-1.3],[1.3,.8,-1.3]],.055,hot)
  for (const x of HALLS) {
    pipe(k,[[x-.14,.62,-1.68],[x-.14,.62,z0]],.045,cold)
    pipe(k,[[x+.14,.8,-1.68],[x+.14,.8,z0]],.045,hot)
    for (const s of [-1,1]) k.box(steel,[x+s*.3,.36,-1.37],[.05,.72,.3])
  }
})

const closed = piece(k=>{
  const hall = piece(h=>{
    place(h,gableHall({w:HALL.w,d:HALL.d,h:HALL.h,rise:HALL.rise,tone:0x3b7f97,band:pale,vents:0,lights:9,rib:.2}),[0,.02,0])
    shutter(h,0,.02,HALL.d/2+.02,.42,.52)
  })
  for (const x of HALLS) place(k,hall,[x,0,HALL.z])
})

const row = .2, low = .5
const open = piece(k=>{
  for (const x of HALLS) {
    cutShell(k,{x0:x-HALL.w/2,x1:x+HALL.w/2,z0,z1,h:low,low:.09,tone:0x3b7f97,band:pale})
    for (const s of [-1,1]) {
      k.tube(cold,[x+s*row-.03,.4,z0],[x+s*row-.03,.4,z1-.1],.014,.014,6)
      k.tube(hot,[x+s*row+.03,.43,z0],[x+s*row+.03,.43,z1-.1],.014,.014,6)
      k.box(0x508987,[x+s*row,.18,z0+.14],[.13,.26,.12])
    }
    k.box(cable,[x,.4,HALL.z],[.03,.012,HALL.d-.2])
  }
})
const windows = piece(k=>{ for (const x of HALLS) k.box(0xffffff,[x,.6,HALL.z],[HALL.w+.07,.15,HALL.d+.07]) })
const strip = piece(k=>{ for (const x of HALLS) k.box(0xffffff,[x,HALL.h-.02,z1+.04],[HALL.w,.055,.05]) })
const stripOpen = piece(k=>{ for (const x of HALLS) k.box(0xffffff,[x,.115,z1-.02],[HALL.w,.04,.06]) })

const scale = [.085,.12,.1]
const spots = HALLS.flatMap(x=>[-1,1].flatMap(s=>span(58,z0+.3,z1-.12).map(z=>[(x+s*row)/scale[0],0,z/scale[2],s>0?0:Math.PI])))
const under = { spots:HALLS.map(x=>({ at:[x,0,HALL.z], scale:[HALL.w/4,.42,HALL.d/6] })), fit(k,step) {
  sets(k,step>1 ? 16 : 8)
  if (step>1) place(k,fans,[0,0,deck.z])
} }
// yard 마당, closed·open 닫힌 홀과 속을 연 홀, windows 밤 창 띠, strip 상태색 띠, lamp 시운전 경광등 자리,
// works 공사 단계별 모형, interior 원본 모형(미터)을 칸 좌표로 옮기는 값, flows 속을 열었을 때 마당의 흐름 선
export const design = {
  works:phase=>horizonWorks(phase,under),
  yard, closed, open, windows, strip, stripOpen, top:deck.h,
  lamp:[HALLS[0]+.3,HALL.h+.06,z1-.12], lampOpen:[-1.9,deck.h+.03,deck.z+.55],
  interior:{ position:[0,.055,0], rotation:[0,0,0], scale, spots },
  flows:{
    power:[[[-1.95,.3,-1.02],[-1.95,.46,-1.02],[1.16,.46,-1.02]],...HALLS.map(x=>[[x,.46,-1.02],[x,.46,z1-.15]])],
    supply:HALLS.flatMap(x=>[[[x-.14,.62,-1.68],[x-.14,.62,z0]],...[-1,1].map(s=>[[x+s*row-.03,.42,z0],[x+s*row-.03,.42,z1-.1]])]),
    return:HALLS.flatMap(x=>[[[x+.14,.8,z0],[x+.14,.8,-1.68]],...[-1,1].map(s=>[[x+s*row+.03,.45,z1-.1],[x+s*row+.03,.45,z0]])]),
  },
}
