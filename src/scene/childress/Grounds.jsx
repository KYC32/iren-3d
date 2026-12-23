import { memo, useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Model, newPaint } from './Model.jsx'
import { dimAtNight, nightMaterials } from '../nightLights.js'
import { areaLamp, parking, perimeter, receiving, roads } from './grounds.js'

const dock = receiving(), lamp = areaLamp()
const ignore = ()=>null

function Lamp({x,z,angle=0,y=.073}) {
  const light=nightMaterials()
  return <group name="yard-lamp" position={[x,0,z]} rotation={[0,angle,0]}>
    <Model shape={lamp}/>
    <mesh position={[.449,2.418,0]} material={light.headlight} raycast={ignore}>
      <boxGeometry args={[.337,.056,.205]}/>
    </mesh>
    <mesh position={[.884,y,0]} rotation={[-Math.PI/2,0,0]} material={light.yardPool} renderOrder={3} raycast={ignore}>
      <planeGeometry args={[5.6,4.2]}/>
    </mesh>
  </group>
}

export function ReceivingBay({bay}) {
  return <group position={[bay.x,0,bay.z]}>
    {/* 낮은 판이라 그림자가 보이지 않음(10-02 정지 화면 비교) → 그림자 패스에서 뺌 */}
    <Model name="receiving-apron" shape={dock} castShadow={false}/>
    <Lamp x={-2.27} z={1.74} angle={.18} y={.095}/>
    <Lamp x={2.27} z={-2.02} angle={Math.PI+.37} y={.095}/>
  </group>
}

export function ParkingLot({lot}) {
  const shape = useMemo(()=>parking(lot),[lot])
  useEffect(()=>()=>shape.dispose(),[shape])
  return <group position={[lot.x,0,lot.z]}>
    {/* 바닥에 붙은 주차 칸이라 그림자가 보이지 않음(10-02) */}
    <Model name="childress-parking" shape={shape} castShadow={false}/>
    <Lamp x={-lot.w/2-.09} z={0}/>
  </group>
}

// 구내도로를 부지 판과 같은 비율로 어둡게: 판만 어두워지면 밝은 도로가 빈 땅을 네모로 둘러 빈 칸처럼 읽힘
function DimLanes({shape,dim}) {
  const material=useMemo(newPaint,[])
  useEffect(()=>()=>material.dispose(),[material])
  useFrame(()=>dimAtNight(material,dim))
  return <Model name="service-roads" shape={shape} material={material} castShadow={false}/>
}

export const Grounds = memo(function Grounds({layout,dim}) {
  const fence=useMemo(()=>perimeter(layout),[layout])
  const lanes=useMemo(()=>roads(layout),[layout])
  useEffect(()=>()=>{fence.dispose();lanes.dispose()},[fence,lanes])
  return <>
    <Model name="childress-perimeter" shape={fence}/>
    {dim ? <DimLanes shape={lanes} dim={dim}/> : <Model name="service-roads" shape={lanes} castShadow={false}/>}
  </>
})
