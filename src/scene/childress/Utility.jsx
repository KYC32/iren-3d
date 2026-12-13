import { Line, useCursor } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useMemo, useState } from 'react'
import { Model } from './Model.jsx'
import { tower, substation } from './electric.js'
import { conductors, gridFrame } from './powerRoutes.js'
import Current from './Current.jsx'
import { PENDING_COLOR } from '../../data/statusStyle.js'
import { Substation } from '../buildings/Infrastructure.jsx'
import { campusViewport } from '../campusCamera.js'

const mast = tower(), station = substation()

function Station({energized}) {
  if (energized) return <Model shape={station} name="transformer-yard"/>
  return <mesh geometry={station}>
    <meshStandardMaterial vertexColors transparent opacity={.35} depthWrite={false}/>
  </mesh>
}

export function Grid({path,line,sub,targets,reduced,t,showLabel}) {
  const wires = useMemo(()=>conductors(path),[path])
  const get = useThree(s=>s.get)
  const [hovered,setHovered] = useState(false)
  useCursor(hovered)
  const inspect = ()=>{
    const {controls,size:{width,height}} = get()
    if (!controls) return
    const frame = gridFrame(path,sub,targets,width,height,campusViewport(width,height))
    controls.setLookAt(...frame.position,...frame.target,!reduced)
  }
  return <group name="grid-connection">
    <group name="childress-transmission">
      {path.towers.map(([x,z,y],i)=>line.flowActive
        ? <Model key={i} position={[x,y,z]} shape={mast}/>
        : <mesh key={i} position={[x,y,z]} geometry={mast}>
          <meshStandardMaterial vertexColors transparent opacity={.32} depthWrite={false}/>
        </mesh>)}
      {line.flowActive ? <Current wires={wires} sub={sub} targets={targets} reduced={reduced}/>
        : <Line points={wires[0]} color={PENDING_COLOR} lineWidth={2} dashed dashSize={.5} gapSize={.35}/>}
    </group>
    <Substation Station={Station} sub={line.flowActive?sub:{...sub,status:"planned",dates:line.dates?.energized?{target:line.dates.energized}:line.dates}} t={t} showLabel={showLabel} onInspect={inspect}/>
    {/* Use the footprint as the tap target instead of individual lattice bars. */}
    <group visible={false} onPointerOver={e=>{e.stopPropagation();setHovered(true)}}
      onPointerOut={()=>setHovered(false)}
      onClick={e=>{e.stopPropagation();if (e.delta<=4) inspect()}}>
      {path.towers.map(([x,z,y],i)=><mesh key={i} position={[x,y+2.13,z]}>
        <boxGeometry args={[2.1,4.26,2.45]}/>
      </mesh>)}
      <mesh position={[sub.x,1.5,sub.z]}>
        <boxGeometry args={[sub.w,3,sub.d]}/>
      </mesh>
    </group>
  </group>
}
