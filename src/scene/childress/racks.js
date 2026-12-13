import { Kit } from './mesh.js'
import { ink, zinc, steel } from './industrial.js'

export const cold = 0x289ed7, hot = 0xcd533d, cable = 0xf1b94a
const graphite = 0x202a31, rails = 0x54616a, led = 0x70ffd2

// Normalized to the existing rackGrid orientation and rise animation.
export function cabinet(s, liquid) {
  const k = new Kit()
  k.box(graphite,[0,.485,0],[2*s,.97,.928*s])
  k.box(steel,[0,.982,0],[1.94*s,.036,.93*s])
  k.box(ink,[0,.997,0],[1.28*s,.006,.64*s])
  for (let i=0;i<4;i++) k.box(liquid ? 0x447787 : rails,[0,.192+i*.197,0],[2.034*s,.045,.9*s])
  return k.finish()
}

// Exact metres in the shared Horizon model. The local front is +X. The
// inspector changes from a single low-poly mesh to this close-up assembly.
export function horizonRack(close = false) {
  const k = new Kit()
  k.box(graphite,[0,1.15,0],[1.197,2.3,.576])
  k.box(rails,[0,2.28,0],[1.204,.049,.579])
  if (!close) {
    k.box(led,[.601,1.18,-.226],[.015,1.705,.037])
    k.box(steel,[.603,1.089,0],[.019,.442,.372])
    for (const s of [-1,1]) k.box(s===1 ? cold : hot,[-.613,1.174,s*.235],[.043,2.05,.049])
    return k.finish()
  }
  for (const s of [-1,1]) {
    k.box(rails,[.617,1.15,s*.275],[.042,2.28,.031])
    k.box(ink,[0,2.307,s*.129],[.887,.019,.192])
    k.box(0xa5aeb1,[s*.2,2.59,0],[.13,.161,.151])
    k.tube(ink,[s*.2,2.556,0],[s*.2,2.309,0],.019)
    const z = s*.251
    k.tube(s===1 ? cold : hot,[-.65,.145,z],[-.65,2.215,z],.03)
    k.tube(ink,[-.65,2.215,z],[s===1 ? -.35 : -.75,s===1 ? 2.92 : 3.22,z],.024)
    k.tube(cable,[.682,.852,s*.182],[.682,2.416,s*.182],.025)
    k.tube(cable,[.682,2.416,s*.182],[.457,2.491,s*.182],.025)
    k.box(0xba7541,[-.615,1.13,s*.022],[.027,2.025,.024])
  }
  // 18 compute trays, 9 switches and 6 power shelves.
  for (let i=0;i<33;i++) {
    const y = .145+i*.062, power = i<3 || i>=30, fabric = i>=11 && i<20
    const paint = power ? 0x9aa6a7 : fabric ? 0x436475 : 0x394950
    k.box(paint,[.61,y,0],[.021,.052,.5])
    k.box(ink,[.627,y,.022],[.016,.027,.325])
    k.box(paint,[-.603,y,0],[.014,.045,.397])
    if (!power) {
      k.box(fabric ? cable : led,[.637,y,-.209],[.01,.017,.036])
      k.box(zinc,[.633,y,.204],[.013,.016,.031])
    }
    if (!power && !fabric) for (const s of [-1,1]) {
      k.box(zinc,[-.647,y,s*.223],[.052,.032,.066])
      k.beam(ink,[-.642,y,s*.21],[-.632,y-.032,s*.065],.023)
    }
  }
  return k.finish()
}
