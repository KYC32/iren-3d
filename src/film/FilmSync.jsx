// 영상이 끝나는 장면과 살아 있는 3D 를 같은 자리에 맞춤: 장면 시계(트럭·소·크레인·전기 흐름) + 카메라
import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3, Quaternion } from 'three'
import { landFog } from '../scene/campusTerrain.js'
import { link, coverZoom } from './link.js'

export default function FilmSync() {
  const to = useMemo(() => ({ p: new Vector3(), q: new Quaternion() }), [])
  // 다른 움직임이 시각을 읽기 전에 (SkyRig −1, 카메라 조작 −1 보다 먼저)
  useFrame(({ clock }) => { if (link.clock) clock.elapsedTime = link.clock() }, -3)
  // 카메라 조작이 처음 시점을 써 놓은 뒤에 덮어씀. 조작 쪽 값은 그대로라 k 가 0 이 되면 자연히 처음 시점
  useFrame(({ camera, size, scene, controls }) => {
    link.frames++
    if (!link.pose) return
    const k = link.k()
    camera.position.lerp(to.p.fromArray(link.pose.p), k)
    camera.quaternion.slerp(to.q.fromArray(link.pose.q), k)
    camera.zoom = 1 + (coverZoom(size.width / size.height, link.pose.aspect) - 1) * k
    camera.updateProjectionMatrix()
    // 땅 안개는 사이트가 이 창의 카메라 거리로 정해 둠 → 영상의 거리로 (창이 짧은 휴대폰에서 위쪽이 뿌옇게 다르던 것)
    if (scene.fog && controls) Object.assign(scene.fog, landFog(controls.distance + (link.pose.dist - controls.distance) * k, link.side))
    camera.updateMatrixWorld()
  })
  return null
}
