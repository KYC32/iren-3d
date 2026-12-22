import { Kit } from './mesh.js'

export function survey() {
  const k = new Kit()
  for (const x of [-1.963,1.963]) for (const z of [-2.953,2.953]) {
    k.box(0x896c47,[x,.167,z],[.057,.334,.058])
    k.box(0xec9946,[x,.322,z],[.074,.095,.074])
    k.box(0xe3a960,[x-Math.sign(x)*.104,.28,z],[.212,.08,.024],[0,.09,Math.sign(x)*.19])
  }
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
