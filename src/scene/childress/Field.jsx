import { memo, useEffect, useMemo } from 'react'
import { Model } from './Model.jsx'
import { Kit, randomSource } from './mesh.js'

// Low, broken field edges stay outside the capacity plots.
export const Field=memo(function Field({layout,profile}) {
  const terrain=useMemo(()=>{
    const k=new Kit(),r=randomSource(677)
    const half=layout.side/2
    for (let i=0;i<layout.side*13;i++) {
      const x=(r()-.5)*(layout.side-1),z=(r()-.5)*(layout.side-1)
      if(Math.abs(z-layout.road.z)<layout.road.depth/2+.6)continue
      if(layout.blocks.some(b=>Math.abs(x-b.x)<b.w/2+.2 && Math.abs(z-b.z)<b.d/2+.2))continue
      if(x<layout.substation.x+2.5 && Math.abs(z-layout.substation.z)<3)continue
      const edge=Math.max(Math.abs(x),Math.abs(z))>half-2
      const v=(edge ? .16 : .065)+r()*.088
      if(!edge && Math.cos(x*.39)+Math.sin(z*.52)<.2)continue
      for(let j=-1;j<=1;j++) k.leaf(profile.foliage[j+1],[x+j*v,v*.44,z+r()*.1],[v*.91,v*(.6+r()),v*.8],[0,r()*3,j*.36])
    }
    for(const side of [-1,1]) {
      let last
      for(let z=-half+1;z<layout.road.z-layout.road.depth/2-1;z+=2.3) {
        const x=side*(half-.68)
        k.tube(0x84715b,[x,0,z],[x,.51,z],.044,.037,5)
        if(last!=null)for(const y of [.21,.4])k.beam(0x867d69,[x,y,last],[x,y,z],.018)
        last=z
      }
    }
    return k.finish()
  },[layout,profile])
  useEffect(()=>()=>terrain.dispose(),[terrain])
  return <Model shape={terrain} name="field-margin"/>
})
