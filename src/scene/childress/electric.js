import { Kit, randomSource } from './mesh.js'
import { steel, pale, ink, zinc, hazard } from './industrial.js'

const brace = 0x83918f, iron = 0x566463, bush = 0x709389
const signs = [-1,1]

function porcelain(k,x,y,z,n,step) {
  k.tube(iron,[x,y,z],[x,y+(n+.63)*step,z],step*.373)
  for (let i=0;i<n;i++) k.tube(i%2===0 ? bush : 0x9bb6a9,[x,y+i*step,z],[x,y+(i+.669)*step,z],step*1.132,step*.63)
}

export function tower() {
  const k = new Kit()
  const nodes = [[.124,.51],[.78,.401],[1.698,.254],[2.345,.198],[2.91,.14],[3.46,.111],[3.85,.087]]
  for (const s of signs) for (const t of signs) {
    k.box(0x999e94,[s*.51,.046,t*.51],[.24,.204,.235])
    for (let i=1;i<nodes.length;i++) {
      const [y0,w0]=nodes[i-1], [y1,w1]=nodes[i]
      const foot=[s*w0,y0,t*w0]
      k.beam(iron,foot,[s*w1,y1,t*w1],.048)
      k.beam(brace,foot,[s*w1,y1,-t*w1],.024)
      k.beam(brace,foot,[-s*w1,y1,t*w1],.024)
      if (t===1) k.box(steel,[s*w1,y1,0],[.033,.033,2*w1])
      else k.box(steel,[0,y1,s*w1],[2*w1,.033,.033])
    }
  }
  for (const t of signs) {
    k.box(iron,[0,3.746,t*.574],[.162,.063,1.163])
    k.beam(steel,[0,3.415,0],[0,3.745,t*1.059],.056)
    k.beam(steel,[0,3.745,t*.949],[0,4.078,0],.039)
    porcelain(k,0,3.37,t*.961,4,.082)
  }
  k.tube(iron,[0,3.63,0],[0,4.12,0],.051,.03)
  porcelain(k,0,4.071,0,3,.047)
  k.tube(zinc,[-.095,4.242,0],[.095,4.242,0],.036)
  return k.finish()
}

export function substation() {
  const k = new Kit(), random = randomSource(886)
  k.box(0xbebdb0,[0,.057,0],[4.4,.114,5])
  for (let i=0;i<144;i++) k.box(random()>.5 ? 0xa29f93 : 0xd1cdbd,[random()*4.2-2.1,.117,random()*4.85-2.425],[.066,.014,.052])
  for (const z of [-1.439,0,1.439]) {
    const x=-.729
    k.box(zinc,[x,.183,z],[1.785,.14,1.185])
    k.box(0x80908c,[x,.729,z],[1.28,.957,.729])
    k.box(0xacb8b1,[x,1.218,z],[1.393,.073,.854])
    for (const s of signs) {
      for (let j=-4;j<=4;j++) k.box(iron,[x+j*.129,.72,z+s*.462],[.037,.779,.212])
      for (const y of [.352,1.073]) k.box(zinc,[x,y,z+s*.449],[1.219,.048,.09])
    }
    k.tube(steel,[x-.541,1.424,z-.267],[x+.511,1.424,z-.267],.138,.138,10)
    for (const dx of [-.38,0,.38]) {
      const cx=x+dx
      porcelain(k,cx,1.25,z+.137,4,.094)
      k.tube(iron,[cx,1.664,z+.137],[cx,1.978,z+.137],.021)
    }
    k.tube(iron,[x-.38,1.963,z+.137],[.614,1.963,z+.137],.02)
    k.box(steel,[-1.859,.644,z],[.348,.988,.579])
    k.box(pale,[-1.687,.787,z],[.044,.157,.275])
    k.box(hazard,[-1.653,.507,z],[.031,.077,.122])
    k.box(iron,[.571,.179,z],[.463,.135,.875])
    for (const dz of [-.24,.23]) {
      k.tube(zinc,[.571,.214,z+dz],[.571,.967,z+dz],.071)
      porcelain(k,.571,.947,z+dz,6,.106)
    }
    k.tube(iron,[.571,1.641,z-.24],[.571,1.641,z+.23],.043)
    k.tube(iron,[.571,1.641,z+.137],[.571,1.98,z+.137],.026)
    k.tube(iron,[.571,1.97,z+.137],[1.2,2.361,z*.669],.024)
  }
  for (const s of signs) {
    const z = s*1.971
    k.box(zinc,[1.2,.209,z],[.619,.191,.491])
    for (const t of signs) {
      k.box(iron,[1.2+t*.157,1.537,z],[.074,2.55,.14])
      for (let i=0;i<6;i++) k.beam(brace,[1.2+t*.157,.31+i*.41,z],[1.2-t*.157,.72+i*.41,z],.034)
    }
  }
  for (const y of [2.561,2.843]) k.box(steel,[1.2,y,0],[.148,.098,4.337])
  // Narrow header and a covered run down the outer face of the support.
  k.box(ink,[1.2,2.918,0],[.112,.066,4.02])
  k.box(zinc,[1.2,2.932,0],[.209,.08,.219])
  k.beam(ink,[1.2,2.929,1.971],[1.389,2.78,1.971],.065)
  k.box(ink,[1.387,1.527,1.971],[.062,2.54,.083])
  for (const y of [.52,1.53,2.52]) k.box(zinc,[1.386,y,1.971],[.063,.047,.127])
  k.box(steel,[1.849,.13,1.971],[.702,.037,.143])
  for (let i=0;i<12;i++) k.beam(brace,[1.2,2.561,-2.117+i*.352],[1.2,2.843,-1.765+i*.352],.051)
  for (const z of [-.961,0,.961]) porcelain(k,1.2,2.325,z,4,.114)
  return k.finish()
}
