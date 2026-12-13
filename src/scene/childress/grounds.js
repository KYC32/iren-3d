import { Kit, randomSource } from './mesh.js'
import { steel, pale, zinc, ink, hazard, concrete, crate } from './industrial.js'

const cream = 0xf1eadd, asphalt = 0x787f7f, edge = 0xcdc9b8
function reflector(k,x,z) {
  k.tube(hazard,[x,.047,z],[x,.511,z],.055)
  k.tube(ink,[x,.347,z],[x,.418,z],.057)
  k.tube(pale,[x,.458,z],[x,.512,z],.056)
}

export function parking(lot) {
  const k = new Kit()
  k.box(asphalt,[0,.02,0],[lot.w,.04,lot.d])
  const width = lot.slots[1].x-lot.slots[0].x
  for (let i=0;i<lot.slots.length;i++) {
    const {x,z}=lot.slots[i], cx=x-lot.x, cz=z-lot.z, s=Math.sign(cz)
    k.box(cream,[cx-width/2,.044,cz],[.044,.008,1.742])
    if (i%4===3) k.box(cream,[cx+width/2,.044,cz],[.044,.008,1.742])
    k.box(concrete,[cx,.089,s*(lot.d/2-.137)],[.688,.099,.122])
    for (const t of [-1,1]) k.box(0xe8bc63,[cx+t*.23,.09,s*(lot.d/2-.137)],[.093,.111,.129])
  }
  for (const s of [-1,1]) {
    k.box(edge,[0,.072,s*(lot.d/2-.029)],[lot.w,.127,.061])
    for (const t of [-1,1]) k.box(edge,[t*(lot.w/2-.029),.069,s*1.605],[.064,.106,1.742])
  }
  k.box(cream,[0,.045,0],[.732,.008,.052])
  for (const s of [-1,1]) k.box(cream,[.296,.045,.089*s],[.278,.009,.058],[0,s*.69,0])
  return k.finish()
}

export function receiving() {
  const k = new Kit()
  k.box(0x919994,[0,.035,0],[4.4,.07,5])
  for (const s of [-1,1]) {
    k.box(cream,[s*.946,.076,0],[.069,.012,4.534])
    for (let i=0;i<7;i++) k.box(0x777f7b,[s*.409,.074,-1.871+i*.63],[.117,.007,.584])
    for (const z of [2.066,-2.239]) reflector(k,s*1.505,z)
    for (let j=0;j<8;j++) k.box(0xf4d28b,[s*1.237,.08,-1.83+j*.502],[.054,.009,.445],[0,s*.811,0])
    k.box(concrete,[s*1.842,.142,-.29],[.716,.149,3.433])
  }
  k.box(0xeac976,[0,.077,-2.191],[2.01,.01,.118])
  for (const z of [-1.381,-.42,.541]) crate(k,1.825,.223,z,.642,.867,.72)
  crate(k,1.825,.937,-1.381,.562,.808,.53)
  for (const z of [-1.671,-.571,.52]) {
    k.box(ink,[-1.835,.263,z],[.677,.086,.77])
    for (let i=0;i<3;i++) k.box(0xbda782,[-1.834,.332+i*.097,z],[.629,.07,.728])
    for (const s of [-1,1]) k.box(steel,[-1.834+s*.178,.412,z],[.053,.286,.746])
  }
  return k.finish()
}

// The entrance stays open over the delivery route. Each long run ends on
// an actual post, including the shorter terminal sections near the road.
export function perimeter({side,road,receiving:bay}) {
  const k = new Kit(), half=side/2-.35, front=road.z-2
  function fence(x,z,u,v) {
    const parts=Math.ceil(Math.hypot(x-u,z-v)/2.02)
    const dx=(u-x)/parts, dz=(v-z)/parts
    for (let i=0;i<=parts;i++) {
      const a=x+i*dx, b=z+i*dz
      k.box(0x657473,[a,.415,b],[.064,.83,.064])
      k.box(concrete,[a,.072,b],[.139,.144,.139])
      k.box(zinc,[a,.851,b],[.094,.057,.092])
      if (i===parts) continue
      for (const y of [.155,.473,.804]) k.beam(0x879491,[a,y,b],[a+dx,y,b+dz],.026)
      if (i%4===0 || i===parts-1) k.beam(zinc,[a,.114,b],[a+dx,.809,b+dz],.028)
    }
  }
  fence(-half,-half,half,-half)
  fence(-half,front,-half,-half)
  fence(half,-half,half,front)
  fence(-half,front,bay.x-bay.w/2-.25,front)
  fence(bay.x+bay.w/2+.27,front,half,front)
  for (const s of [-1,1]) {
    const x=bay.x+s*(bay.w/2+.247)
    k.box(steel,[x,.616,front],[.14,1.232,.144])
    k.box(hazard,[x,.794,front],[.157,.148,.151])
    k.box(pale,[x,1.235,front],[.179,.076,.173])
    k.box(steel,[x+s*.623,.444,front-.124],[1.156,.789,.098])
    for (let i=0;i<4;i++) k.box(zinc,[x+s*(.19+.291*i),.444,front-.055],[.047,.71,.064])
  }
  return k.finish()
}

export function roads({blocks,receiving:bay,substation:sub,side,road}) {
  const k = new Kit()
  const xs = [...new Set(blocks.map(b=>b.x))].sort((a,b)=>a-b)
  const zs = [...new Set(blocks.map(b=>b.z))].sort((a,b)=>a-b)
  // Keep tints below the block hover and selection plates.
  const back=zs[0]-3.681, front=road.z-3.795, right=xs.at(-1)+2.773, left=xs[0]-3.065
  const w=right-left, d=front-back, x0=(right+left)/2, z0=(front+back)/2
  const bends = [back,...zs.slice(1).map((z,i)=>(z+zs[i])/2),front]
  for (const x of [left,...xs.slice(1).map((x,i)=>(x+xs[i])/2),right]) {
    k.box(0xc4bca9,[x,.007,z0],[1.246,.014,d+.977])
    for (const s of [-1,1]) k.box(0xbcb4a1,[x+s*.334,.016,z0],[.094,.004,d])
  }
  for (const z of bends) {
    k.box(0xbcb9a9,[x0,.01,z],[w+1.243,.02,1.11])
    for (const s of [-1,1]) k.box(0xb4b1a0,[x0,.022,z+s*.319],[w,.004,.106])
  }
  // Gravel staging area and a service lane down to the receiving yard.
  k.box(0xb3ae9d,[sub.x,.017,sub.z+5.24],[4.47,.034,4.167])
  const rand = randomSource(3039)
  for (let i=0;i<165;i++) {
    const v=.046+rand()*.09
    k.leaf(i%3 ? 0xc9c6b6 : 0x938e7f,[sub.x-2.071+rand()*4.135,.036,sub.z+3.372+rand()*3.749],[v,.045,v*.78])
  }
  for (const x of [sub.x-1.251,sub.x+1.317]) {
    for (let i=0;i<3;i++) k.tube(zinc,[x-.4+i*.375,.217,sub.z+4.399],[x-.4+i*.375,.217,sub.z+6.718],.178,.178,10)
    for (const dz of [4.789,6.266]) k.box(steel,[x,.213,sub.z+dz],[1.203,.372,.044])
  }
  k.box(0xb5b2a5,[left,.012,(bay.z+front)/2],[1.548,.024,1.477])
  k.box(0xb4b2a5,[(left+bay.x)/2,.012,bay.z],[left-bay.x,.025,1.512])
  for (const x of [-side/2+1.313,side/2-1.311]) k.box(0xc4b8a1,[x,.008,z0],[.622,.016,d+2.215])
  return k.finish()
}

// Along the sampled road, interpolate the height of every edge marking
// between its north and south shoulders. Alpha follows the terrain fade.
export function highway(strip,road,bay) {
  const surface = {points:[],colors:[]}, markings = {points:[],colors:[]}
  function lane(out,a,b,lo,hi,color,raise=0) {
    for (const [row,t] of [[a,lo],[b,lo],[b,hi],[a,hi]]) {
      const y = row.north+(row.south-row.north)*t
      out.points.push(row.x,y+raise,road.z+(t-.5)*road.depth)
      out.colors.push(...color,row.alpha)
    }
  }
  for (let i=1;i<strip.rows.length;i++) {
    const a=strip.rows[i-1], b=strip.rows[i]
    const driveway = bay && a.x<bay.x+bay.w/2 && b.x>bay.x-bay.w/2
    const gravel=[.448,.398,.309], asphalt=[.16,.184,.188]
    lane(surface,a,b,-.111,0,driveway?asphalt:gravel)
    lane(surface,a,b,0,1,asphalt)
    lane(surface,a,b,1,1.111,gravel)
    if (!driveway) lane(markings,a,b,.054,.073,[.829,.816,.73],.011)
    lane(markings,a,b,.927,.946,[.829,.816,.73],.011)
    lane(markings,a,b,.473,.488,[.919,.633,.179],.011)
  }
  for (const dash of strip.dashes) {
    const a={x:dash.x0,north:dash.y0,south:dash.y0,alpha:dash.alpha}
    const b={x:dash.x1,north:dash.y1,south:dash.y1,alpha:dash.alpha}
    lane(markings,a,b,.512,.527,[.919,.633,.179])
  }
  return {surface,markings}
}

// Low service lighting at the two driveways and the staff parking aisle.
// The beam is a ground decal. No extra per-pixel light on surrounding halls.
export function areaLamp() {
  const k = new Kit()
  k.box(concrete,[0,.134,0],[.25,.268,.24])
  k.tube(steel,[0,.236,0],[0,2.427,0],.063,.039)
  k.tube(zinc,[0,2.366,0],[.372,2.455,0],.037)
  k.box(steel,[.449,2.469,0],[.374,.087,.222])
  k.box(pale,[.449,2.417,0],[.319,.039,.191])
  k.tube(hazard,[0,.404,0],[0,.504,0],.067)
  return k.finish()
}
