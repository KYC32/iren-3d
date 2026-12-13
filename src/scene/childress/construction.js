import { Kit } from './mesh.js'
import { steel, pale, zinc, ink, hazard, concrete, fan, shutter, crate } from './industrial.js'

// No disclosed checkpoint → generic construction frame, never a guessed
// percentage or a populated plant. Only a completed shell can get a fit-out.
export function worksPhase(stages) {
  if (!stages || stages[2]==='?') return 'frame'
  if (stages[2] !== '2') return stages[1] === '2' ? 'frame' : 'footings'
  if (/[12]/.test(stages[5])) return 'delivery'
  if (/[12]/.test(stages[4])) return 'cooling'
  if (/[12]/.test(stages[3])) return 'electrical'
  return 'closed'
}

export function survey() {
  const k = new Kit()
  for (const x of [-1.963,1.963]) for (const z of [-2.953,2.953]) {
    k.box(0x896c47,[x,.167,z],[.057,.334,.058])
    k.box(0xec9946,[x,.322,z],[.074,.095,.074])
    k.box(0xe3a960,[x-Math.sign(x)*.104,.28,z],[.212,.08,.024],[0,.09,Math.sign(x)*.19])
  }
  return k.finish()
}

function stock(k) {
  for (const s of [-1,1]) k.box(0xa87e50,[-1.09,.227,1.55+s*.56],[1.08,.113,.178])
  for (let j=0;j<3;j++) for (let i=0;i<4;i++) {
    k.box(j===2 ? zinc : steel,[-1.465+i*.244,.344+j*.138,1.55],[.215,.112,1.876])
  }
  for (const z of [.929,2.17]) k.box(hazard,[-1.099,.466,z],[.97,.429,.05])
}

function frame(k,h) {
  const width = 1.885
  for (let i=0;i<=6;i++) {
    const z=i-3
    k.box(steel,[0,h,z],[3.9,.094,.095])
    k.box(steel,[0,h-.337,z],[3.77,.068,.065])
    for (let j=0;j<10;j++) {
      const x=-width+j*.377
      k.beam(zinc,[x,h-(j%2)*.337,z],[x+.377,h-((j+1)%2)*.337,z],.038)
    }
    for (const s of [-1,1]) {
      const x=s*width
      k.box(steel,[x,h/2+.065,z],[.076,h-.132,.124])
      for (const t of [-1,1]) k.box(0x839599,[x+t*.054,h/2+.065,z],[.025,h-.132,.137])
      k.box(0xc79148,[x,.292,z],[.17,.26,.178])
      k.beam(steel,[x,h-.72,z],[x-s*.51,h-.33,z],.072)
      if (i===0 || i===4) {
        for (const sign of [-1,1]) k.beam(steel,[x,.22,z+1+sign],[x,h-.18,z+1-sign],.047)
      }
    }
  }
  for (let i=0;i<7;i++) k.box(zinc,[-1.89+i*.63,h+.068,0],[.052,.071,6.034])
  for (let i=0;i<4;i++) {
    const x=-1.575+i*.63
    k.box(pale,[x,h+.125,-2],[.607,.057,2.054])
    k.box(zinc,[x,h+.161,-2],[.022,.025,2.056])
  }
}

function enclosed(k,h,phase) {
  // Place the service opening away from the vehicle route along +Z.
  k.box(0xd9ddd5,[0,h/2+.075,0],[3.935,h-.15,5.915])
  for (const s of [-1,1]) {
    for (let i=0;i<13;i++) k.box(zinc,[s*1.972,h*.53,-2.933+i*.489],[.038,h-.18,.043])
    for (let i=0;i<9;i++) k.box(zinc,[-1.94+i*.485,h*.53,s*2.956],[.037,h-.18,.042])
    k.box(steel,[s*1.976,h-.16,0],[.055,.177,5.997])
    k.box(steel,[0,h-.16,s*2.97],[4,.177,.055])
  }
  k.box(0xe1e2d8,[0,h+.043,0],[4.038,.096,6.066])
  for (let i=0;i<17;i++) k.box(0xb9c3bd,[-1.975+i*.247,h+.097,0],[.024,.023,6.054])
  shutter(k,-.794,.17,2.995,1.187,h*.675)
  k.box(ink,[.96,.655,3],[.631,.98,.069])
  k.box(0x8b9e9c,[.96,.647,3.04],[.525,.874,.036])
  k.box(hazard,[.96,1.18,3.091],[.745,.066,.244])
  if (phase==='closed') return
  for (let i=0;i<5;i++) {
    const z = -2.19+i*1.053
    k.box(steel,[-1.161,h+.161,z],[.887,.132,.881])
    k.box(0x718788,[-1.161,h+.415,z],[.77,.39,.736])
    k.box(pale,[-1.161,h+.619,z],[.815,.049,.768])
    k.box(ink,[-.771,h+.401,z],[.021,.244,.62])
    for(let j=-1;j<=1;j++) k.box(zinc,[-.752,h+.394+j*.075,z],[.023,.019,.61])
  }
  k.box(steel,[-.493,h+.237,0],[.161,.178,5.545])
  if (phase==='electrical') return
  for (const x of [.338,.54]) k.tube(zinc,[x,h+.288,-2.62],[x,h+.288,2.53],.063)
  for (let i=0;i<4;i++) {
    const z=-2.13+i*1.269
    k.box(steel,[1.17,h+.186,z],[.935,.17,1.072])
    k.box(zinc,[1.17,h+.333,z],[.861,.237,.972])
    fan(k,1.17,h+.455,z,.359)
    k.tube(steel,[.366,h+.298,z],[.799,h+.298,z],.048)
  }
  if (phase==='delivery') {
    crate(k,1.64,.172,2.979,.422,.326,.665)
    crate(k,1.133,.172,2.979,.422,.326,.665)
  }
}

export function works(h,phase) {
  const k = new Kit()
  const early = phase==='footings'
  k.box(early ? 0xbc9e73 : concrete,[0,.081,0],[4.207,.161,6.196])
  for (let i=-2;i<=2;i++) k.box(early ? 0xa78a69 : 0xa8a99e,[0,.162,i],[4.08,.006,.02])
  if (early) {
    for (const s of [-1,1]) {
      k.box(0x97704f,[s*1.811,.168,0],[.5,.016,6.1])
      for (let i=0;i<7;i++) {
        const x=s*1.812, z=-2.87+i*.957
        k.box(concrete,[x,.224,z],[.414,.189,.417])
        k.box(pale,[x,.356,z],[.312,.165,.297])
        for (let n=0;n<4;n++) k.box(0x946045,[x+(n%2-.5)*.18,.589,z+(Math.floor(n/2)-.5)*.162],[.028,.323,.029])
      }
    }
    for (let i=0;i<8;i++) k.box(0x886549,[.463+i*.124,.197,-.789],[.025,.025,3.365])
    for (let i=0;i<16;i++) k.box(0x886549,[.894,.22,-2.496+i*.222],[.978,.024,.022])
    for (let i=0;i<3;i++) k.box(0xb8b9af,[1,.23+i*.107,1.899],[.768,.095,1.226])
    stock(k)
  } else if (phase==='frame') {
    frame(k,h)
    stock(k)
    crate(k,.932,.162,-.476,.779,.81,.568)
    crate(k,.833,.162,.479,.579,.804,.576)
  } else enclosed(k,h,phase)
  return k.finish()
}
