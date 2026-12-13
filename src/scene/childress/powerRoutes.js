import { GAP } from '../layoutCampus.js'
import { cumulative } from '../horizonHall.js'
import { campusFrameBox } from '../campusCamera.js'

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
  const drop = run([
    [gx,gy,gz], [gx,gy,outZ], [gx+.222,gy-.19,outZ],
    [gx+.222,.29,outZ], [gx+.387,.158,outZ], [sub.x+sub.w/2,.158,outZ],
    [sub.x+sub.w/2+.1,laneY,outZ], [spine,laneY,outZ],
  ],main.end)
  runs.push(drop)

  // Draw the common spine once. Each row shares one cross street. Taps
  // approach from the side so they never pass through a neighbouring hall.
  const taps = targets.map(b=>{
    const aisleX = b.x - (b.w+GAP)/2
    const left = aisleX < spine+GAP/2
    const firstRow = b.z === sub.z
    const z = firstRow ? outZ : b.z-.96
    return {
      b, x:left ? spine : aisleX, z,
      junction:left ? z : b.z+(firstRow ? 1 : -1)*(b.d+GAP)/2,
    }
  })
  const lastZ = Math.max(...taps.map(t=>t.junction))
  if (lastZ>outZ) runs.push(run([[spine,laneY,outZ],[spine,laneY,lastZ]],drop.end))
  const rows = new Map()
  for (const {b,x,z,junction} of taps) {
    const atRow = drop.end + junction-outZ
    const points = [[x,laneY,junction]]
    if (x>spine) {
      rows.set(junction,Math.max(rows.get(junction) ?? spine,x))
      points.push([x,laneY,z])
    }
    const edge = b.x-b.w/2
    points.push([edge-.28,laneY,z],[edge-.175,.18,z])
    // Horizon's yard transformers sit between the hall and the coolers.
    if (b.model==='horizon-hall') points.push([edge+.21,.18,z],[edge+.29,.25,z])
    else points.push([edge+.15,.18,z])
    const tap = run(points,atRow+x-spine)
    tap.buildingId = b.buildingId
    runs.push(tap)
  }
  for (const [z,x] of rows) runs.push(run([[spine,laneY,z],[x,laneY,z]],drop.end+z-outZ))
  return runs
}
