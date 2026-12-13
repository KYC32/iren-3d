import { Object3D, Vector3 } from 'three'

// Swap only the copies crossing a screen-size threshold. Hysteresis prevents
// flicker during camera damping. Perspective scale is in CSS pixels.
export function vegetationLod(placements, diameter, pixels) {
  const temp=new Object3D(), prev=new Vector3(Infinity,0,0)
  const matrices=placements.map(({x,y,z,angle=0,scale=1})=>{
    temp.position.set(x,y,z)
    temp.rotation.set(0,angle,0)
    temp.scale.setScalar(scale)
    temp.updateMatrix()
    return temp.matrix.clone()
  })
  const details=new Uint8Array(placements.length)
  let lastFocal=0
  return (camera,height,near,far,force=false)=>{
    const focal=Math.abs(camera.projectionMatrix.elements[5])*height*.5
    if (!force && lastFocal===focal && prev.distanceToSquared(camera.position)<.0025) return
    lastFocal=focal
    prev.copy(camera.position)
    let dirty=force
    for (let i=0;i<placements.length;i++) {
      const {x,y,z,scale}=placements[i]
      const rangeSq=(prev.x-x)**2+(prev.y-y)**2+(prev.z-z)**2
      const threshold=diameter*scale*focal/(pixels*(details[i] ? .9 : 1.1))
      const detail=Number(rangeSq<threshold**2)
      if (detail!==details[i]) {
        details[i]=detail
        dirty=true
      }
    }
    if (!dirty) return
    near.count=far.count=0
    for (let i=0;i<matrices.length;i++) {
      const batch=details[i]?near:far
      batch.setMatrixAt(batch.count++,matrices[i])
    }
    for (const batch of [near,far]) {
      batch.visible=batch.count>0
      if (!batch.visible) continue
      batch.instanceMatrix.needsUpdate=true
      batch.computeBoundingSphere()
    }
  }
}
