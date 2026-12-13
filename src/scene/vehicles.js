// Dimensions in metres, longitudinal axis +Z. Build once per type, draw the whole
// vehicle (including glass, wheels and trim) in one pass without external textures.
import { BufferGeometry, Color, Float32BufferAttribute, MeshStandardMaterial, Vector3 } from 'three'
import { PENDING_COLOR } from '../data/statusStyle.js'

const SCALE = 0.31
const models = {
  // The two pairs of Z positions locate the bottom and top corners of the cabin.
  sedan: { paint:'#acb9c6', length:4.76, width:1.87, belt:1.01, height:1.46, radius:.336,
    axles:[-1.42,1.43], sill:[-1.79,1.3], roof:[-.9,.4], pillars:[-.14] },
  suv: { paint:'#315573', length:4.89, width:1.96, belt:1.13, height:1.75, radius:.39,
    axles:[-1.48,1.46], sill:[-2.25,1.28], roof:[-2.02,.54], pillars:[-1.25,-.07] },
  hatchback: { paint:'#bf5140', length:4.21, width:1.81, belt:1.02, height:1.48, radius:.325,
    axles:[-1.27,1.32], sill:[-1.96,1.28], roof:[-1.49,.39], pillars:[-.42] },
  pickup: { paint:'#677e76', length:5.52, width:2.04, belt:1.24, height:1.87, radius:.405,
    axles:[-1.67,1.72], sill:[-.91,1.35], roof:[-.81,.77], pillars:[.02] },
  van: { paint:'#ecebe4', length:5.18, width:1.97, belt:1.2, height:2.04, radius:.36,
    axles:[-1.6,1.66], sill:[-2.52,1.98], roof:[-2.46,1.34], pillars:[.53] },
}
export const isPassengerVehicle = kind => Object.hasOwn(models,kind)
const trim = '#242e34', rubber = '#1a1e23', alloy = '#bbc6cd', glass = '#172837', sky = '#608295'
const red = '#b52425', lamp = '#edf8fc', amber = '#ffab38'
const up = [0,1,0], down = [0,-1,0], sides = [-1,1]
const mix = (a,b,t) => a + (b-a)*t
const tint = (paint,k) => new Color(paint).multiplyScalar(k)

// Each panel has hard edges. Use the outward direction to wind mirrored faces
// correctly, and allow glass to fade from a dark base into a sky reflection.
class Body {
  positions = []
  colors = []
  indices = []
  face(out, color, points, topColor) {
    const i = this.positions.length / 3
    const [a,b,c] = points.slice(0,3).map(p => new Vector3(...p))
    const reverse = b.sub(a).cross(c.sub(a)).dot(new Vector3(...out)) < 0
    const base = new Color(color), top = topColor ? new Color(topColor) : base
    points.forEach((p,j) => {
      this.positions.push(...p)
      const shade = j < 2 ? base : top
      shade.toArray(this.colors, (i+j)*3)
      if (j >= 2) this.indices.push(i, i+j-(reverse ? 0 : 1), i+j-(reverse ? 1 : 0))
    })
  }
  box(color, x,y,z, w,h,d) {
    const x0=x-w/2, x1=x+w/2, y0=y-h/2, y1=y+h/2, z0=z-d/2, z1=z+d/2
    for (const s of sides) {
      const X=x+s*w/2, Y=y+s*h/2, Z=z+s*d/2
      this.face([s,0,0], color, [[X,y0,z0],[X,y0,z1],[X,y1,z1],[X,y1,z0]])
      this.face([0,s,0], color, [[x0,Y,z0],[x0,Y,z1],[x1,Y,z1],[x1,Y,z0]])
      this.face([0,0,s], color, [[x0,y0,Z],[x1,y0,Z],[x1,y1,Z],[x0,y1,Z]])
    }
  }
  finish(kind) {
    const geometry = new BufferGeometry()
    geometry.name = kind
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geometry.setIndex(this.indices)
    geometry.scale(SCALE, SCALE, SCALE)
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    return geometry
  }
}

// Recess the alloy wheel inside the shoulder of the tyre. The wheel face is
// radial so the hub and brake disc stay legible from the campus camera.
function wheel(body, side, width, z, r, utility = false) {
  const x = width/2, n = 16
  const at = (i, radius, offset=0) => {
    const a = i*Math.PI*2/n
    return [side*(x+offset*r), r+Math.cos(a)*radius*r, z+Math.sin(a)*radius*r]
  }
  const outward = [side,0,0]
  for (let i=0; i<n; i++) {
    const j = i+1, normal = [0,Math.cos((i+.5)*Math.PI*2/n), Math.sin((i+.5)*Math.PI*2/n)]
    const onRim = utility ? .54 : .64
    body.face(normal, rubber, [at(i,1,-.65),at(j,1,-.65),at(j,1,-.06),at(i,1,-.06)])
    body.face(outward, '#2b3034', [at(i,1,-.06),at(j,1,-.06),at(j,.91,.025),at(i,.91,.025)])
    body.face(outward, rubber, [at(i,.91,.025),at(j,.91,.025),at(j,onRim,.01),at(i,onRim,.01)])
    body.face(outward, alloy, [at(i,onRim,.01),at(j,onRim,.01),at(j,onRim-.085,.01),at(i,onRim-.085,.01)])
    body.face(outward, i%2 ? alloy : '#3e4850', [at(i,onRim-.085,.01),at(j,onRim-.085,.01),at(j,.2,.035),at(i,.2,.035)])
    body.face(outward, '#dce1e4', [at(i,.2,.035),at(j,.2,.035),at(i,0,.035)])
    body.face([-side,0,0], rubber, [at(i,1,-.65),at(j,1,-.65),at(i,0,-.65)])
  }
}

// Cross sections follow both wheel arches, narrowing at the bumpers. The
// recessed inner panels fill the wheel wells without cutting into the wheels.
function bodywork(body, spec, kind) {
  const { paint, axles, width, length, radius:r, belt, sill } = spec
  const w=width/2, l=length/2, arch=r+.045, base=r*.59
  const cladding = kind==='suv' || kind==='pickup'
  const cuts = [[-l,base],[-l+.14,base]]
  for (const z of axles) {
    cuts.push([z-arch-.025,base])
    for (let i=0; i<=10; i++) {
      const a = Math.PI*i/10
      cuts.push([z-arch*Math.cos(a),r+arch*Math.sin(a)])
    }
    cuts.push([z+arch+.025,base])
  }
  cuts.push([l-.14,base],[l,base])
  const sections = cuts.map(([z,y]) => {
    const nose = Math.max(0,(z-sill[1])/(l-sill[1]))
    const corner = Math.max(0,1-(l-Math.abs(z))/.14)
    const x = w-.11*corner, h=belt-nose*(kind==='sedan' ? .164 : .115)-.025*corner
    return { x,y,z,h }
  })
  for (const s of sides) {
    const out = [s,0,0]
    const edge = ({x,y,z,h}) => [
      [s*(x-.035),y,z],[s*x,y+.05,z],[s*x,h-.075,z],[s*(x-.075),h,z],[0,h+.01,z],
    ]
    const band = cladding ? trim : tint(paint,.75)
    for (let i=1; i<sections.length; i++) {
      const a=sections[i-1], b=sections[i], A=edge(a), B=edge(b)
      const wheelWell = a.y>base || b.y>base
      body.face(out,band,[A[0],B[0],B[1],A[1]])
      body.face(out, tint(paint,.78),[A[1],B[1],B[2],A[2]],tint(paint,1.1))
      body.face(out,tint(paint,1.09),[A[2],B[2],B[3],A[3]])
      body.face(up,paint,[A[3],B[3],B[4],A[4]])
      if (wheelWell) {
        const inside = p => [s*(w-.31),p.y,p.z]
        body.face(down,trim,[A[0],B[0],inside(b),inside(a)])
      }
    }
    for (const k of [0,sections.length-1]) {
      const E = edge(sections[k]), mid = p => [0,p[1],p[2]]
      body.face([0,0,k ? 1 : -1],paint,[mid(E[0]),E[0],E[1],E[2],E[3],E[4]])
    }
    const span = axles[1]-axles[0]-2*arch-.09
    body.box(cladding ? trim : tint(paint,.67), s*w,base+.042,(axles[0]+axles[1])/2,cladding ? .077 : .025,.081,span)
    const doorStart = spec.pillars.at(-1)
    body.box(tint(paint,.48),s*(w+.003),(belt+base)/2,doorStart,.008,belt-base-.09,.014)
    const cut = kind==='pickup' ? sill[0]-.035 : axles[0]+arch+.06
    for (const z of [cut,axles[1]-arch-.065])
      body.box(tint(paint,.46),s*w,(belt+base)/2,z,.01,belt-base-.12,.012)
    const handles = kind==='van' ? [doorStart+.2] : [doorStart+.17,Math.max(sill[0]+.21,axles[0]+.24)]
    for (const z of handles) body.box(trim,s*(w+.014),belt-.16,z,.036,.045,.2)
    body.box(trim,s*(w-.01),belt+.09,sill[1]-.22,.22,.054,.068)
    body.box(paint,s*(w+.115),belt+.135,sill[1]-.22,.19,.12,.14)
    body.box(alloy,s*(w+.115),belt+.135,sill[1]-.295,.16,.083,.015)
  }
  body.box(trim,0,base+.165,0,width-.58,.335,length-.22)
  for (const s of sides) {
    const front = s>0, end = s*l, h = (front ? sections.at(-1) : sections[0]).h
    const tall = kind==='pickup' || kind==='van'
    // Lower intake, swept headlamps and grille. Keep the fascia inside the bumper corners.
    const grille = kind==='pickup' ? 1.03 : kind==='suv' ? .96 : .81
    body.box(trim,0,base+.087,end,w*1.69,.13,.051)
    body.box(front ? trim : tint(paint,.8),0,h-.235,end,grille,front && tall ? .374 : .219,.024)
    if (front) {
      for (const j of [-1,0,1]) body.box(alloy,0,h-.221+j*(tall ? .1 : .06),end+.015,grille-.05,.016,.012)
      body.box(trim,0,base+.18,end,.98,.116,.025)
      if (cladding) body.box(alloy,0,base+.034,end+s*.024,1.03,.061,.027)
    } else if (kind==='pickup') {
      body.box(trim,0,h-.089,end-.01,.28,.063,.03)
    }
    body.box('#e5e8e5',0,front ? base+.185 : h-.23,end+s*.025,.36,.1,.019)
    for (const sign of sides) {
      const corner = w-.11, inner = grille/2-.012
      const bar = (bottom,top,color,offset) => {
        const at = (x,y) => [sign*x,h+y,end+s*offset]
        body.face([0,0,s],color, [at(inner,bottom),at(corner,bottom+.039),at(corner,top+.018),at(inner,top)])
        const edge = y => [sign*(w+.002),h+y,end-s*.141]
        body.face([sign,0,0],color,[at(corner,bottom+.039),edge(bottom+.086),edge(top+.051),at(corner,top+.018)])
      }
      bar(tall ? -.267 : -.201,-.095,trim,.009)
      bar(tall ? -.222 : -.163,-.108,front ? lamp : red,.016)
      body.box(front ? amber : '#fe5752',sign*(corner-.045),h-.119,end+s*.023,.053,.073,.013)
      const X=sign*w*.667
      body.box(trim,X,base+.166,end,.234,.148,.032)
      body.box(front ? lamp : red,X,base+.158,end+s*.023,.152,.04,.018)
    }
  }
}

// A raked windshield, a narrower roof and continuous pillars define each silhouette.
function cabin(body, spec, kind) {
  const { paint, width, height, belt, sill, roof, pillars } = spec
  const van = kind==='van', truck = kind==='delivery', utility = van || truck
  const a=width/2-.07, b=a-(utility ? .045 : .145), y0=belt-.025, y1=height-.055
  const half = v => mix(a,b,v)
  const zAt = (end,v) => mix(sill[end],roof[end],v)
  const yAt = v => mix(y0,y1,v)
  const pane = (out,at,painted) => {
    const strip = (low,high,color,top) => body.face(out,color,
      [at(low,0),at(low,1),at(high,1),at(high,0)],top)
    if (painted) return strip(0,1,paint)
    strip(0,.08,trim)
    strip(.08,.9,glass,sky)
    strip(.9,1,trim)
  }
  for (const s of sides) {
    const side = [s,0,0], end = s===1 ? 1 : 0
    const at = (v,z) => [s*half(v),yAt(v),z]
    const edges = v => {
      const back=zAt(0,v), front=zAt(1,v)
      return [back,back+(utility ? .13 : .18),...pillars.flatMap(z=>[z-.048,z+.048]),front-.09,front]
    }
    const lower = edges(0), upper = edges(1)
    for (let i=1; i<lower.length; i++) {
      const point = (v,k) => at(v,mix(lower[i-1+k],upper[i-1+k],v))
      if (i%2) body.face(side, i===1 || i===lower.length-1 ? paint : trim,
        [point(0,0),point(0,1),point(1,1),point(1,0)])
      else pane(side,point,van && i===2)
    }
    const screen = (v,u) => [u*(half(v)-.068),yAt(v),zAt(end,v)]
    pane([0,0,s],(v,k)=>screen(v,k*2-1),utility && s<0)
    for (const sign of sides) body.face([0,0,s],paint,[screen(0,sign),[sign*a,y0,sill[end]],[sign*b,y1,roof[end]],screen(1,sign)])
    const lip = (sign,end) => [sign*(b-.067),height,roof[end]+(end ? -.057 : .057)]
    body.face(side,paint,[at(1,roof[0]),at(1,roof[1]),lip(s,1),lip(s,0)])
    body.face([0,0,s],paint,[[-b,y1,roof[end]],[b,y1,roof[end]],lip(1,end),lip(-1,end)])
    if (kind==='suv') body.box(trim,s*(b-.1),height+.03,(roof[0]+roof[1])/2,.052,.064,roof[1]-roof[0]-.46)
    if (van) {
      body.box(tint(paint,.73),s*(a+.01),belt-.09,-.78,.034,.033,2.41)
      body.box(trim,s*(a+.012),belt-.205,.34,.038,.067,.17)
      body.box(trim,s*(a-.048),belt+.26,sill[0]-.022,.084,.43,.047)
      body.box(red,s*(a-.048),belt+.26,sill[0]-.049,.068,.39,.022)
    }
  }
  const mid = (roof[0]+roof[1])/2, span = roof[1]-roof[0]-.114
  body.box(paint,0,height-.027,mid,2*(b-.067),.054,span)
  if (kind==='suv' || kind==='sedan') {
    body.box(trim,0,height+.004,mid,2*(b-.19),.01,span*.76)
    body.box('#2d424f',0,height+.011,mid,2*(b-.215),.008,span*.7)
  }
  if (utility) {
    for (let i=-2; i<=2; i++) body.box(paint,i*.24,height+.01,mid,.062,.024,span*.81)
  }
  if (kind==='hatchback' || kind==='suv') {
    body.box(paint,0,height-.028,roof[0]-.049,2*b,.056,.18)
    body.box(red,0,height-.033,roof[0]-.143,.49,.036,.014)
  }
  if (kind==='pickup') {
    const end = -spec.length/2+.12, stop=sill[0]-.07, center=(end+stop)/2
    body.box('#303a40',0,belt+.02,center,width-.19,.025,stop-end)
    for (let i=-4; i<=4; i++) body.box('#49545a',i*.17,belt+.04,center,.058,.026,stop-end-.06)
    for (const s of sides) body.box(trim,s*(width/2-.072),belt+.055,center,.095,.105,stop-end+.18)
    body.box(paint,0,belt+.04,end-.044,width-.24,.092,.091)
    body.box(trim,0,belt+.055,stop,width-.22,.096,.115)
  }
}

const truck = { paint:'#f1f2ed', width:2.38, belt:1.7, height:2.87, radius:.474,
  sill:[2.25,4.5], roof:[2.27,4.12], pillars:[] }

// Both the daytime lenses and the night light overlays use this centre.
const lens = [.941,.676,4.60]
export const deliveryLights = sides.map(s => [s*lens[0]*SCALE,lens[1]*SCALE,(lens[2]+.018)*SCALE])

function delivery(body) {
  const white = truck.paint
  // Three axles, a cab-over tractor and a ribbed cargo box in the delivery colour.
  body.box(trim,0,.62,0,1.83,.36,8.84)
  body.box(white,0,1.415,3.38,2.38,.57,2.27)
  body.box('#23445a',0,.828,4.218,2.38,.608,.596)
  body.box(trim,0,1.128,4.52,1.59,.81,.06)
  for (let i=0;i<5;i++) body.box('#71848d',0,.85+i*.13,4.576,1.52,.041,.06)
  body.box(white,0,.562,4.47,2.39,.32,.22)
  body.box('#e6e5d9',0,.61,4.594,.54,.145,.035)
  cabin(body,truck,'delivery')
  body.box(PENDING_COLOR,0,2.215,-1.25,2.48,2.42,6.6)
  body.box('#ebece6',0,3.46,-1.25,2.54,.087,6.67)
  body.box(alloy,0,1.06,-1.25,2.55,.15,6.67)
  body.box('#e1e5e4',0,2.227,-4.575,2.32,2.21,.081)
  body.box(trim,0,.61,-4.53,2.31,.13,.13)
  body.box(trim,0,.826,-4.51,2.22,.328,.173)
  body.box(alloy,0,2.225,-4.62,.023,2.16,.026)
  body.box(white,0,.82,-4.606,.454,.143,.023)
  for (const s of sides) {
    for (const z of [-3.45,-2.41,3.33]) wheel(body,s,truck.width,z,truck.radius,true)
    body.box(white,s*1.06,1.12,3.34,.29,.19,1.23)
    body.box(white,s*1.035,.85,2.49,.28,.69,.44)
    body.box('#7b8789',s*.96,.655,.54,.41,.52,2.24)
    body.box('#253d4d',s*1.196,1.495,3.38,.019,.195,2.24)
    body.box(trim,s*1.247,2.03,4.08,.288,.055,.074)
    body.box(trim,s*1.355,2.188,4.08,.118,.392,.153)
    body.box(trim,s*.941,.676,4.577,.415,.235,.03)
    body.box(lamp,s*lens[0],lens[1],lens[2],.333,.154,.025)
    body.box(amber,s*1.088,2.843,4.116,.15,.066,.084)
    body.box(red,s*.925,.856,-4.609,.304,.14,.056)
    body.box(trim,s*.15,2.208,-4.636,.046,2.142,.048)
    for (const y of [1.39,2.19,3.01]) body.box(alloy,s*1.037,y,-4.625,.26,.083,.055)
    body.box(trim,s*.295,1.76,-4.655,.326,.068,.044)
    body.box(trim,s*1.193,1.59,2.598,.032,.089,.214)
    body.box(alloy,s*1.258,2.22,-1.25,.048,2.343,.125)
    for (const z of [-4.505,2]) body.box(alloy,s*1.25,2.218,z,.044,2.42,.08)
    for (let i=0;i<18;i++) {
      const z=-4.276+i*.354
      body.box(tint(PENDING_COLOR,.87),s*1.244,2.275,z,.034,2.13,.045)
    }
    for (let i=0; i<7; i++) body.box('#b14330',s*1.283,1.065,-4.11+i*.957,.027,.071,.369)
  }
}

const geometries = new Map()
export const vehicleMaterial = new MeshStandardMaterial({ vertexColors:true, roughness:.56, metalness:.13 })

export function vehicleGeometry(kind) {
  if (geometries.has(kind)) return geometries.get(kind)
  if (kind !== 'delivery' && !isPassengerVehicle(kind)) throw new Error('Unknown vehicle: '+kind)
  const body = new Body()
  if (kind==='delivery') delivery(body)
  else {
    const spec = models[kind]
    bodywork(body,spec,kind)
    cabin(body,spec,kind)
    for (const s of sides) for (const z of spec.axles) wheel(body,s,spec.width,z,spec.radius,kind==='van')
  }
  const geometry = body.finish(kind)
  geometries.set(kind,geometry)
  return geometry
}
