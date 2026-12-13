import { Kit } from './mesh.js'

// Local species share the same axis and metre scale as the pasture kit.
// Conifer tiers overlap and twist. Broadleaf branches terminate in clusters.
function spruce(coarse) {
  const k=new Kit()
  k.tube(0x786555,[0,0,0],[0,2.85,0],.104,.031,6)
  for (let i=0;i<4;i++) {
    const r=.85-i*.142, y=.46+i*.59
    k.tube([0x385d4c,0x406c58,0x507c63,0x689276][i],[0,y,0],[0,y+1.35,0],r,.017,7)
    if(!coarse)for(let j=0;j<7;j++) {
      const a=j*.898+i*.55
      k.leaf(j%2?0x436d5b:0x547d60,[Math.cos(a)*r*.67,y+.18,Math.sin(a)*r*.67],
        [r*.54,.23,r*.29],[0,-a,-.42])
    }
  }
  return k.finish()
}

function crown({palette,bark,height,radius,depth},coarse) {
  const k=new Kit(),fork=height*.44
  k.tube(bark,[0,-.05,0],[.07,fork+.24,0],.158,.094,7)
  const n=coarse?4:8
  for (let j=0;j<n;j++) {
    const a=j*2.39996, r=j===0?0:radius*(.42+.31*(j%3)/2)
    const x=Math.cos(a)*r,z=Math.sin(a)*r,y=height-(j===0?0:.23+(j%3)*.151)
    k.tube(bark,[.05,fork-.19*(j%2),0],[x,y,z],.081,.029,5)
    k.leaf(palette[j%3],[x,y,z],[radius*.72,depth,radius*.6],[.17,a,.25])
    if(!coarse) {
      k.leaf(palette[(j+1)%3],[x*1.3,y+.22,z*1.24],[radius*.44,depth*.73,radius*.49],[.08,a,.07])
      k.leaf(palette[0],[x*1.17,y-depth*.49,z*1.17],[radius*.43,depth*.57,radius*.36],[.3,a,.13])
    }
  }
  return k.finish()
}

const species={
  spruce,
  maple:{palette:[0xb25534,0xcd7237,0xe0a24b],bark:0x725544,height:2.45,radius:1.02,depth:.91},
  aspen:{palette:[0x5f825a,0x819762,0x91ad70],bark:0xccc4aa,height:2.51,radius:.78,depth:1.09},
  eucalyptus:{palette:[0x627d68,0x899876,0x9ba987],bark:0xc6b59c,height:2.67,radius:1.1,depth:.52},
  oak:{palette:[0x546e48,0x718057,0x898f5d],bark:0x614b39,height:1.72,radius:1.36,depth:.71},
  hickory:{palette:[0x598055,0x779556,0x93a865],bark:0x72614f,height:2.14,radius:1.1,depth:.88},
}
const cache = new Map()
export function treeFor(profile,p) {
  if(p.species==='maple')return 'maple'
  if(p.species==='conifer')return 'spruce'
  if(profile.type==='forest')return 'aspen'
  return profile.kangaroos?'eucalyptus':profile.mediterranean?'oak':'hickory'
}
export function regionalTree(name) {
  if (!cache.has(name)) {
    const make = coarse=>name==='spruce'?spruce(coarse):crown(species[name],coarse)
    cache.set(name,{shape:make(false),coarse:make(true)})
  }
  return cache.get(name)
}
