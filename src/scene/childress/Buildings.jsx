import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useReducedMotion } from '../useReducedMotion.js'
import { styleOf, PENDING_COLOR } from '../../data/statusStyle.js'
import HallInterior from '../buildings/HallInterior.jsx'
import { cabinet } from './racks.js'
import { Model } from './Model.jsx'
import { hallShell, miningSheds, roofRotors } from './halls.js'
import { worksPhase, works } from './construction.js'
import { design } from './horizonDesign.js'

// One copy per distinct design, shared by repeated power blocks and timeline dates.
const models = new Map()
export function shape(key, make) {
  if (!models.has(key)) models.set(key, make())
  return models.get(key)
}
const vents = roofRotors()

function StatusStrip({status,y,z,width=4}) {
  return <mesh position={[0,y,z]}>
    <boxGeometry args={[width,.055,.097]}/>
    <meshStandardMaterial color={styleOf(status).color}/>
  </mesh>
}

export function MiningHall({status,nightMaterial}) {
  const retiring = status === 'decommissioning'
  return <group name="childress-mining">
    <Model pick shape={shape('mine-'+retiring,()=>miningSheds(retiring))}/>
    {nightMaterial && [-4/3,0,4/3].map(x=>
      <mesh key={x} position={[x,.577,0]} material={nightMaterial}>
        <boxGeometry args={[1.16,.216,5.749]}/>
      </mesh>)}
    <StatusStrip status={status} y={.142} z={3}/>
  </group>
}

// Horizon 은 완공 외형과 같은 자리·높이의 공사 모형을 쓴다
const worksShape = (h,phase,model) => shape([phase,h,model].join('-'),()=>model ? design.works(phase) : works(h,phase))
// Highest point of the works, so the crane above can be just tall enough.
export function worksTop(h,stages,kind) {
  const model = worksShape(h,worksPhase(stages),kind)
  if (!model.boundingBox) model.computeBoundingBox()
  return model.boundingBox.max.y
}

export function Construction({h,stages,model}) {
  const phase = worksPhase(stages)
  // 기초 단계는 낮아서 그림자가 보이지 않음(10-02 정지 화면 비교). 골조·반입·냉각은 그대로 그림자를 드리움
  return <Model pick name={'works-'+phase} shape={worksShape(h,phase,model)} castShadow={phase !== 'footings'}/>
}

export function Hall({w,d,h,kind,racks,status,nightMaterial,spinning,beacon}) {
  const open = racks>0, liquid = kind==='datahall_liquid'
  const reduced = useReducedMotion()
  const fans = useRef([]), light = useRef()
  const shell = useMemo(()=>shape([kind,h,open].join('/'),()=>hallShell({h,liquid,open})),[h,liquid,kind,open])
  useFrame(({clock},dt)=>{
    if (!reduced && spinning && !open) for (const f of fans.current) if (f) f.rotation.y += dt*4.3
    if (light.current) light.current.material.emissiveIntensity = reduced || Math.sin(clock.elapsedTime*5)>0 ? 2 : .15
  })
  return <group name={liquid?'liquid-hall':'air-hall'}>
    <Model pick shape={shell}/>
    <StatusStrip status={status} y={open ? .477 : h+.23} z={2.966}/>
    {open ? <HallInterior w={w} d={d} h={h} racks={racks} liquid={liquid} cabinet={cabinet}/> : <>
      {[-1,1].flatMap((s,i)=>Array.from({length:4},(_,j)=>{
        const id = 4*i+j
        return <Model key={id} ref={el=>{fans.current[id]=el}} shape={vents} position={[s*1.121,h+.512,-2.1+1.4*j]}/>
      }))}
      {nightMaterial && <mesh material={nightMaterial} position={[0,h*.595,0]}>
        <boxGeometry args={[4.126,h*.114,6.099]}/>
      </mesh>}
    </>}
    {beacon && <mesh ref={light} position={[1.84,h+.35,2.73]}>
      <sphereGeometry args={[.113,10,8]}/>
      <meshStandardMaterial color={PENDING_COLOR} emissive={PENDING_COLOR}/>
    </mesh>}
  </group>
}
