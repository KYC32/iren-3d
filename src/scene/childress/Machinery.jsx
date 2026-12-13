import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { nightMaterials } from '../nightLights.js'
import { useReducedMotion } from '../useReducedMotion.js'
import { Model } from './Model.jsx'
import { loader, container, cone, craneMast, craneJib, hook, mastHeight, cranePose } from './equipment.js'

export const equipment = { loader:loader(), cone:cone(), container:container() }
const mast = craneMast(), jib = craneJib(), block = hook()

export function Crane({x,z,seed}) {
  const upper = useRef(), trolley = useRef(), cable = useRef(), weight = useRef()
  const reduced = useReducedMotion()
  useFrame(({clock})=>{
    const t = reduced ? 0 : clock.elapsedTime
    const {yaw,reach,drop} = cranePose(t,seed)
    upper.current.rotation.y = yaw
    trolley.current.position.x = reach
    cable.current.scale.y = drop
    weight.current.position.y = -drop
  })
  const aviation = nightMaterials().aviation
  return <group name="tower-crane" position={[x,0,z]}>
    <Model shape={mast}/>
    <group ref={upper} position={[0,mastHeight,0]}>
      <Model shape={jib}/>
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
