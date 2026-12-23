import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Kit } from './mesh.js'
import { steel, zinc, ink, pale } from './industrial.js'

const yellow = 0xe7a02f, lit = 0xf7bf4f, rust = 0xb47221, tyre = 0x1d262b
const glass = 0x446879, highlight = 0x8fafb5, orange = 0xed652a
const rounded = new RoundedBoxGeometry(1,1,1,1,.092)

export function loader() {
  const k = new Kit()
  // Short wheelbase articulated loader. Local +Z faces the scoop.
  k.box(ink,[0,.245,-.163],[.513,.202,1.011])
  k.add(rounded,yellow,[0,.452,-.498],[.603,.319,.407])
  k.box(ink,[0,.446,-.699],[.493,.226,.034])
  for (let i=0;i<5;i++) k.box(steel,[0,.363+i*.044,-.72],[.427,.018,.016])
  k.box(rust,[0,.273,-.67],[.711,.113,.102])
  k.box(lit,[0,.489,-.079],[.642,.14,.518])
  k.add(rounded,ink,[0,.747,-.112],[.544,.451,.397])
  k.box(glass,[0,.753,.095],[.477,.335,.019],[-.075,0,0])
  k.box(glass,[0,.753,-.314],[.462,.338,.015])
  k.add(rounded,lit,[0,.984,-.112],[.627,.074,.501])
  k.tube(ink,[-.174,1.012,-.194],[-.174,1.057,-.194],.055)
  k.tube(orange,[-.174,1.057,-.194],[-.174,1.122,-.194],.047,.035)
  k.tube(ink,[.193,.571,-.494],[.193,.851,-.494],.039)
  k.tube(ink,[.193,.851,-.494],[.193,.882,-.545],.037)
  for (const s of [-1,1]) {
    k.box(glass,[s*.274,.762,-.118],[.012,.343,.336])
    k.box(highlight,[s*.283,.851,-.103],[.007,.042,.291],[-.192,0,0])
    k.box(ink,[s*.288,.761,-.211],[.018,.352,.017])
    k.box(ink,[s*.287,.603,-.173],[.024,.025,.092])
    k.beam(ink,[s*.239,.895,.043],[s*.374,.859,.084],.012)
    k.box(zinc,[s*.371,.84,.102],[.054,.092,.027])
    k.box(0xf7f0d0,[s*.219,.974,.14],[.116,.057,.03])
    k.box(0xb53223,[s*.281,.45,-.696],[.066,.09,.035])
    k.box(yellow,[s*.357,.51,-.422],[.208,.056,.469])
    for (const z of [-.425,.255]) {
      const cx = s*.348
      k.tube(tyre,[s*.251,.226,z],[s*.435,.226,z],.211,.211,16)
      for (let i=0;i<16;i++) {
        const t=i*Math.PI/8
        k.box(0x30373a,[cx,.226+.211*Math.cos(t),z+.211*Math.sin(t)],[.2,.03,.053],[t,s*.19,0])
      }
      k.tube(rust,[s*.431,.226,z],[s*.452,.226,z],.145,.131,12)
      k.tube(lit,[s*.45,.226,z],[s*.466,.226,z],.11,.11,12)
      k.tube(steel,[s*.463,.226,z],[s*.481,.226,z],.061,.057)
      for (let i=0;i<6;i++) {
        const a=i*Math.PI/3
        k.box(ink,[s*.467,.226+.085*Math.sin(a),z+.085*Math.cos(a)],[.008,.016,.016])
      }
    }
    // Parallel linkage and exposed piston rods.
    const x=s*.174
    k.beam(yellow,[x,.459,.073],[x,.541,.302],.089)
    k.beam(lit,[x,.541,.302],[x,.186,.549],.09)
    k.tube(ink,[x,.263,.034],[x,.383,.262],.037)
    k.tube(pale,[x,.383,.262],[x,.461,.398],.022)
    k.tube(steel,[x-.065,.53,.3],[x+.065,.53,.3],.038)
    k.box(rust,[s*.451,.173,.604],[.039,.264,.183],[-.226,0,0])
  }
  k.box(yellow,[0,.192,.542],[.914,.308,.064],[-.238,0,0])
  k.box(steel,[0,.059,.611],[.939,.052,.179])
  k.box(lit,[0,.336,.507],[.952,.043,.074])
  for (let i=-4;i<=4;i++) k.box(0x3d4341,[i*.107,.046,.689],[.062,.047,.071])
  return k.finish()
}

export function cone() {
  const k = new Kit()
  k.add(rounded,tyre,[0,.018,0],[.269,.036,.269])
  k.tube(orange,[0,.036,0],[0,.297,0],.101,.023,12)
  for (const y of [.116,.2]) k.tube(0xfff6dd,[0,y,0],[0,y+.044,0],.114-y*.3,.101-y*.3,12)
  k.tube(ink,[0,.296,0],[0,.302,0],.013)
  return k.finish()
}

export function container() {
  const k = new Kit()
  const enamel = 0x527581, panel = 0x67919a, rail = 0x324e5b
  k.box(enamel,[0,.371,0],[.73,.701,1.702])
  for (let i=0;i<14;i++) {
    const z=-.741+i*.114
    k.box(panel,[0,.733,z],[.672,.032,.054])
    for (const s of [-1,1]) k.box(panel,[s*.368,.377,z],[.036,.582,.066])
  }
  for (const s of [-1,1]) {
    k.box(rail,[s*.36,.707,0],[.06,.075,1.737])
    k.box(rail,[s*.36,.051,0],[.06,.078,1.737])
    k.box(rail,[0,.71,s*.842],[.765,.078,.058])
    k.box(panel,[s*.168,.377,.852],[.313,.573,.025])
    k.box(pale,[s*.173,.473,.871],[.162,.099,.009])
    for (const t of [-1,1]) {
      k.box(rail,[s*.364,.37,t*.837],[.062,.74,.065])
      const x=s*.167+t*.094
      k.tube(zinc,[x,.085,.867],[x,.681,.867],.012)
      k.box(ink,[x,.291,.87],[.085,.017,.019])
    }
  }
  k.box(0xffd47c,[.123,.192,.868],[.078,.074,.012])
  return k.finish()
}

// Mast is stationary. The upper turntable slews over its own block while
// the trolley and hoist change radius and height independently.
export const mastHeight = 5.38
export const maxDrop = 1.87
// Compact crane: the jib is CRANE_SCALE of the full model and the mast is only as
// tall as the works below need, so finished halls behind it stay visible.
export const CRANE_SCALE = .6
const HOOK = .26                       // hook block below the end of the cable
const compactDrop = { max:1.12, half:.27 }
export const compactMast = top => Math.max(2.25, top+.2+CRANE_SCALE*(compactDrop.max+HOOK))
// World heights of the hook, used by the clearance test.
export const hookBottom = (mast,drop) => mast-CRANE_SCALE*(drop+HOOK)
export const muted = { yellow:0xbd9a58, lit:0xd2ba80, rust:0x8f7145 }
const bright = { yellow, lit, rust }

export function cranePose(time,seed,compact=false) {
  if (compact) {
    const cycle = seed*2.33 + time*.11
    return {
      // Narrow sweep: the counterweight must stay in the gap before the next plot.
      yaw:-2.05 + Math.sin(cycle)*.2,
      reach:3.05 + .5*Math.sin(cycle*1.4),
      drop:compactDrop.max - compactDrop.half*(1-Math.sin(cycle*2.1)),
    }
  }
  const cycle = seed*2.33 + time*.212
  return {
    yaw:-2.348 + Math.sin(cycle)*.423,
    reach:2.699 + .771*Math.sin(cycle*1.4),
    drop:maxDrop - .561*(1-Math.sin(cycle*2.1)),
  }
}
export function craneMast(height=mastHeight,{yellow,lit,rust}=bright) {
  const k = new Kit(), mastHeight = height, panels = Math.max(3,Math.round((height-.3)/.508))
  k.box(steel,[0,.132,0],[.896,.264,.876])
  k.box(zinc,[0,.289,0],[.694,.069,.683])
  const step=(mastHeight-.3)/panels
  for (const s of [-1,1]) for (const t of [-1,1]) {
    k.box(yellow,[s*.186,mastHeight/2,t*.186],[.062,mastHeight,.062])
    for (let i=0;i<panels;i++) {
      const y=.302+i*step
      if (t===1) {
        k.beam(i%3===0 ? rust : yellow,[-.186,y,s*.186],[.186,y+step,s*.186],.037)
        k.box(lit,[0,y,s*.186],[.397,.043,.047])
      } else {
        k.beam(yellow,[s*.186,y,.186],[s*.186,y+step,-.186],.037)
        k.box(lit,[s*.186,y,0],[.047,.043,.397])
      }
    }
  }
  k.box(ink,[0,mastHeight-.222,0],[.704,.071,.704])
  k.tube(yellow,[0,mastHeight-.207,0],[0,mastHeight,0],.331,.331,12)
  return k.finish()
}

export function craneJib({yellow,lit}=bright) {
  const k = new Kit()
  k.box(yellow,[-.865,.044,0],[1.917,.156,.496])
  for (const s of [-1,1]) {
    k.box(lit,[2.111,.034,s*.159],[4.397,.067,.061])
    k.beam(yellow,[.09,.164,s*.174],[-.145,1.204,0],.067)
    k.beam(lit,[-.49,.104,s*.174],[-.145,1.204,0],.072)
    k.tube(steel,[-.147,1.173,0],[s<0 ? -1.592 : 3.965,.307,0],.015)
    for (let i=0;i<12;i++) {
      const x=i*.354
      k.beam(yellow,[x,.052,s*.159],[x+.177,.307,0],.036)
      k.beam(yellow,[x+.177,.307,0],[x+.354,.052,s*.159],.036)
    }
    k.box(yellow,[-1.052,.316,s*.206],[1.43,.033,.035])
    for (let i=0;i<5;i++) k.box(yellow,[-.377-i*.341,.208,s*.206],[.034,.234,.036])
  }
  k.box(lit,[2.12,.303,0],[4.273,.053,.065])
  for (let j=0;j<3;j++) k.box(steel,[-1.653+j*.209,-.167,0],[.19,.575,.566])
  k.add(rounded,ink,[.211,.003,.309],[.508,.489,.342])
  k.box(glass,[.213,.039,.482],[.436,.289,.02])
  k.box(highlight,[.469,.04,.31],[.021,.292,.26])
  k.box(lit,[.21,.255,.31],[.568,.052,.382])
  k.box(yellow,[.218,-.181,.32],[.491,.12,.359])
  k.box(orange,[-.144,1.239,0],[.095,.124,.092])
  return k.finish()
}

export function hook() {
  const k = new Kit()
  k.box(ink,[0,0,0],[.196,.156,.132])
  for (let i=-1;i<=1;i++) k.box(lit,[i*.061,0,0],[.032,.157,.137],[0,0,-.196])
  const arc = [[0,-.06],[0,-.117],[-.059,-.155],[-.05,-.214],[.027,-.226],[.067,-.174]]
  for (let i=1;i<arc.length;i++) k.tube(steel,[...arc[i-1],0],[...arc[i],0],.024)
  return k.finish()
}
