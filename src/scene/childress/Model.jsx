import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { vegetationLod } from './vegetationLod.js'
import { MeshStandardMaterial } from 'three'
import { withYard } from '../yardLight.js'

// Immutable geometry is shared by all copies of a model and owned by the
// asset module. Instance buffers are owned by the mounted instancedMesh.
export const newPaint = () => withYard(new MeshStandardMaterial({ vertexColors:true, roughness:.79 }))
const paint = newPaint()
const ignore = () => null

export function Model({ shape, pick = false, ...props }) {
  return <mesh geometry={shape} material={paint} castShadow receiveShadow {...(!pick && {raycast:ignore})} {...props}/>
}

export function Copies({ shape, coarse, pixels, placements, name, ...props }) {
  const near = useRef(), far = useRef()
  const camera=useThree(s=>s.camera), height=useThree(s=>s.size.height)
  const update=useMemo(()=>vegetationLod(placements,shape.boundingSphere.radius*2,pixels),[placements,shape,pixels])
  useLayoutEffect(()=>update(camera,height,near.current,far.current,true),[camera,height,update])
  useFrame(()=>update(camera,height,near.current,far.current))
  return <>
    <instancedMesh name={name} ref={near} args={[shape,paint,placements.length]} castShadow receiveShadow raycast={ignore} {...props}/>
    <instancedMesh name={name+'-distant'} ref={far} args={[coarse,paint,placements.length]} castShadow receiveShadow raycast={ignore} {...props}/>
  </>
}
