import { memo, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { longhornPose } from '../longhornMotion.js'
import { useReducedMotion } from '../useReducedMotion.js'
import { Copies, Model } from './Model.jsx'
import { mesquite, sage, pear, grass } from './plants.js'
import { treeFor, regionalTree } from './regionalPlants.js'
import { longhorn, headPivot, legPivots, tailPivot } from './cattle.js'

const greenery = [mesquite(0),mesquite(1),mesquite(2),sage(),pear(),grass()]
const distant = [mesquite(0,true),mesquite(1,true),mesquite(2,true),sage(true),pear(true),grass(true)]
const herd = [longhorn(0),longhorn(1)]
const names = ['mesquite-green','mesquite-ochre','mesquite-sage','sage','prickly-pear','prairie-grass']

function Cow({index,side,relief,reduced}) {
  const root = useRef(), head = useRef(), tail = useRef(), legs = useRef([])
  const animal = herd[index]
  const rest = longhornPose(0,index,side,relief,true)
  useFrame(({clock}) => {
    const p = longhornPose(clock.elapsedTime,index,side,relief,reduced)
    root.current.position.set(p.x,p.y,p.z)
    root.current.rotation.y = p.heading
    head.current.rotation.x = p.head
    tail.current.rotation.z = p.tail
    legs.current.forEach((leg,i) => {
      const angle = (i===0 || i===3) ? p.stride : -p.stride
      leg.rotation.x = angle
      leg.position.y = legPivots[i][1] - (1-Math.cos(angle))
    })
  })
  return <group name={'longhorn-'+index} ref={root} scale={rest.scale} position={[rest.x,rest.y,rest.z]} rotation={[0,rest.heading,0]}>
    <mesh position={[0,-.043,0]} rotation={[-Math.PI/2,0,0]} scale={[.62,1.28,1]}>
      <circleGeometry args={[1,24]}/><meshBasicMaterial color="#432f18" transparent opacity={.15} depthWrite={false}/>
    </mesh>
    <Model shape={animal.body}/>
    <Model ref={head} shape={animal.head} position={headPivot} rotation={[rest.head,0,0]}/>
    <Model ref={tail} shape={animal.tail} position={tailPivot}/>
    {legPivots.map((pivot,i)=><Model key={i} ref={el=>{legs.current[i]=el}} shape={i%2 ? animal.fore : animal.hind} position={pivot}/>)}
  </group>
}

export const Pasture = memo(function Pasture({plants,side,relief,profile}) {
  const reduced = useReducedMotion()
  const {batches,trees} = useMemo(()=>{
    const groups = greenery.map(()=>[]), trees={}
    for (const p of plants) {
      if (p.type===0 && p.species!=='mesquite') {
        const name=treeFor(profile,p)
        ;(trees[name]??=[]).push(p)
        continue
      }
      const i = p.type===0 ? Math.floor(p.angle*3/(2*Math.PI)) : p.type===2 ? 5 : p.species==='prickly-pear' ? 4 : 3
      groups[i].push(p)
    }
    return {batches:groups,trees}
  },[plants,profile])
  return <>
    {Object.entries(trees).map(([name,group])=><Copies key={name} name={name} {...regionalTree(name)} pixels={58} placements={group}/>)}
    {batches.map((group,i)=>group.length>0&&<Copies key={i} name={names[i]} shape={greenery[i]} coarse={distant[i]} pixels={i<3 ? 54 : i===5 ? 11 : 25} placements={group} castShadow={i!==5}/>)}
    {profile.longhorns&&herd.map((_,i)=><Cow key={i} index={i} side={side} relief={relief} reduced={reduced}/>)}
  </>
})
