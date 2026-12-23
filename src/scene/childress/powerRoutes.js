import { GAP } from '../layoutCampus.js'
import { cumulative } from '../horizonHall.js'
import { campusFrameBox } from '../campusCamera.js'
import { HALL, HALLS } from './horizonDesign.js'

// Coordinates in the miniature, not a survey of the campus wiring. The upper
// conductor runs over the mast. The lower pair terminates at the insulators.
export function conductors(path) {
  return [0,-1,1].map(side=>path.points.map(([x,y,z],i)=>{
    const atStation = i === path.points.length-1
    const height = side ? (atStation ? 2.361 : y) : (atStation ? 2.973 : y+.842)
    return [x,height,z+side*.961]
  }))
}

// Fit the incoming lines and active service connections. In portrait the
// length of the transmission run uses the long axis of the screen.
export function gridFrame(path,sub,targets,width,height,rect) {
  const portrait=rect.bottom-rect.top > rect.right-rect.left
  const box={
    x0:path.towers[0][0]-.6,
    // Leave room for the bottom tool strip on phones.
    x1:Math.max(sub.x+3,...targets.map(b=>b.x)) + (portrait ? 3.8 : 2),
    y0:0, y1:Math.max(...path.towers.map(t=>t[2]))+4.25,
    z0:sub.z-sub.d/2, z1:Math.max(sub.z+sub.d/2,...targets.map(b=>b.z+(portrait ? .35 : 1.7))),
  }
  return campusFrameBox(box,width,height,rect,30,.96,portrait ? [1,1.6,.08] : [-.18,1.06,1])
}

// Distances are measured from the first tower, including the drop at the
// gantry. Joining any branch at distance d preserves the phase of the wave.
function run(points, offset=0, strength=1) {
  const distances = cumulative(points).map(d=>d+offset)
  return {points, distances, end:distances.at(-1), strength}
}

const laneY = .072

export function powerRoutes(wires, sub, targets) {
  const main = run(wires[0])
  const runs = [main, ...wires.slice(1).map(p=>run(p,0,.48))]
  const [gx,gy,gz] = main.points.at(-1)
  const spine = sub.x + sub.w/2 + 1.135  // left service road in grounds.js
  const outZ = gz+1.971
  runs.push(run([[gx,gy,gz],[gx,gy,gz-1.971]],main.end))
  if (!targets.length) return [...runs,run([[gx,gy,gz],[gx,gy,outZ]],main.end)]
  // 높은 냉각팬이 뒤쪽 길을 가리므로 Horizon 이 있으면 부지 왼쪽 빈 땅과 앞길로 돌아감
  const halls = targets.filter(b=>b.model), others = targets.filter(b=>!b.model)
  const trunk = halls.length ? sub.x+sub.w/2+.25 : spine, last = others.length ? spine : trunk
  const drop = run([
    [gx,gy,gz], [gx,gy,outZ], [gx+.222,gy-.19,outZ],
    [gx+.222,.29,outZ], [gx+.387,.158,outZ], [sub.x+sub.w/2,.158,outZ],
    [sub.x+sub.w/2+.1,laneY,outZ], [last,laneY,outZ],
  ],main.end)
  runs.push(drop)
  const distance = (x,z)=>drop.end-(last-trunk)+z-outZ+x-trunk

  // Draw the common trunk once. Each row shares one cross street. Taps
  // approach from the side so they never pass through a neighbouring hall.
  const rows = new Map()
  let lastZ = outZ
  function tap(b, x, junction, points) {
    lastZ = Math.max(lastZ,junction)
    const branch = run([[x,laneY,junction],...points],distance(x,junction))
    branch.buildingId = b.buildingId
    runs.push(branch)
  }
  const join = (z,x)=>rows.set(z,Math.max(rows.get(z) ?? trunk,x))
  for (const b of others) {
    // 차일드레스의 통로에는 크레인 받침이 서므로 건물 쪽으로 붙임
    const aisleX = b.x - (b.w+GAP)/2 + (halls.length ? .4 : 0)
    const left = aisleX < spine+GAP/2
    const firstRow = b.z === sub.z
    const z = firstRow ? outZ : b.z-.96
    const junction = left ? z : b.z+(firstRow ? 1 : -1)*(b.d+GAP)/2
    const x = !left ? aisleX : firstRow ? spine : trunk
    if (!left) join(junction,x)
    const edge = b.x-b.w/2
    tap(b,x,junction,[...(left ? [] : [[x,laneY,z]]),[edge-.28,laneY,z],[edge-.175,.18,z],[edge+.15,.18,z]])
  }
  // 앞벽을 올라 처마 밑으로 세 홀을 이음. 건물을 골라 앞벽이 걷히면 바닥에서 끝남
  for (const b of halls) {
    const x = b.x+HALLS[0]-HALL.w/2+.12, street = b.z+(b.d+GAP)/2
    const front = b.z+b.d/2, wall = b.z+HALL.z+HALL.d/2+.06, eaves = HALL.h-.14
    join(street,x)
    tap(b,x,street,[[x,laneY,front+.2],[x,.2,front+.1],[x,.2,wall],
      ...(b.open ? [] : [[x,eaves,wall],[b.x+HALLS.at(-1),eaves,wall]])])
  }
  if (lastZ>outZ) runs.push(run([[trunk,laneY,outZ],[trunk,laneY,lastZ]],distance(trunk,outZ)))
  for (const [z,x] of rows) runs.push(run([[trunk,laneY,z],[x,laneY,z]],distance(trunk,z)))
  return runs
}
