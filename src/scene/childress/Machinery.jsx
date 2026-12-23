import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { nightMaterials } from '../nightLights.js'
import { useReducedMotion } from '../useReducedMotion.js'
import { Model } from './Model.jsx'
import { loader, container, cone, craneMast, craneJib, hook, mastHeight, cranePose, compactMast, CRANE_SCALE, muted } from './equipment.js'
import { shape, worksTop } from './Buildings.jsx'

export const equipment = { loader:loader(), cone:cone(), container:container() }
const mast = craneMast(), jib = craneJib(), block = hook()

// under: the works below ({h, stages, model}). Given → compact crane sized to clear them; omitted → full-size crane.
export function Crane({x,z,seed,under}) {
  const upper = useRef(), trolley = useRef(), cable = useRef(), weight = useRef()
  const reduced = useReducedMotion()
  useFrame(({clock})=>{
    const t = reduced ? 0 : clock.elapsedTime
    const {yaw,reach,drop} = cranePose(t,seed,!!under)
    upper.current.rotation.y = yaw
    trolley.current.position.x = reach
    cable.current.scale.y = drop
    weight.current.position.y = -drop
  })
  const scale = under ? CRANE_SCALE : 1
  const tall = under ? compactMast(worksTop(under.h,under.stages,under.model))/scale : mastHeight
  const tower = under ? shape('mast-'+tall.toFixed(2),()=>craneMast(tall,muted)) : mast
  const arm = under ? shape('jib-muted',()=>craneJib(muted)) : jib
  const aviation = nightMaterials().aviation
  return <group name="tower-crane" position={[x,0,z]} scale={scale}>
    <Model shape={tower}/>
    <group ref={upper} position={[0,tall,0]}>
      <Model shape={arm}/>
      <group ref={trolley}>
        <mesh position={[0,-.046,0]}>
          <boxGeometry args={[.305,.092,.389]}/>
          <meshStandardMaterial color="#3a464a"/>
        </mesh>
        <group ref={cable}>
          {[-1,1].map(s=><mesh key={s} position={[0,-.502,s*.047]}>
            <boxGeometry args={[.018,1,.018]}/>
            <meshStandardMaterial color="#465050"/>
          </mesh>)}
        </group>
        <Model ref={weight} shape={block}/>
      </group>
      {[[-.144,1.332,0],[4.226,.349,0]].map((at,i)=>
        <mesh key={i} position={at} material={aviation}><sphereGeometry args={[.09,8,6]}/></mesh>)}
    </group>
  </group>
}
