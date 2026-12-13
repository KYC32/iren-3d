import { Vector3 } from 'three'

// Bounds in the model's local metres. In portrait, look along the long axis
// to fit the selected area without shrinking it to the width of the whole yard.
export const sections = {
  all: { center:[0,4,0], half:[30,6.2,45], portrait:[.19,1,1] },
  hall: { center:[0,4.5,-32], half:[28.3,5.9,12.3], portrait:[1,.99,.198] },
  cooling: { center:[0,1.8,4.5], half:[26.2,2,18], portrait:[1,1.23,.17] },
  power: { center:[-20,2.4,-27.5], half:[8,2.5,15.3], portrait:[.23,1.16,1] },
}

export function horizonCamera(view, aspect, fov=40) {
  const area=sections[view.id]
  // Keep the walk-through viewpoint inside the rack aisle.
  if (!area || aspect<=0) return view
  const target=new Vector3(...area.center)
  const direction=(aspect<.95 ? new Vector3(...area.portrait)
    : new Vector3(...view.pos).sub(new Vector3(...view.target))).normalize()
  const right=new Vector3().crossVectors(new Vector3(0,1,0),direction).normalize()
  const up=new Vector3().crossVectors(direction,right)
  const tangent=Math.tan(fov*Math.PI/360)
  const [x,y,z]=area.half
  // A perspective projection makes the near corner larger. Solve the
  // left/right and top/bottom constraints independently, then pan towards
  // the near corner to balance their margins without tilting the camera.
  const horizontal=tangent*aspect*.917, vertical=tangent*.794
  let left=-Infinity, rightEdge=-Infinity, bottom=-Infinity, top=-Infinity
  for(const a of [-x,x]) for(const b of [-y,y]) for(const c of [-z,z]) {
    const corner=new Vector3(a,b,c)
    const dx=corner.dot(right)/horizontal, dy=corner.dot(up)/vertical
    const depth=corner.dot(direction)
    left=Math.max(left,depth-dx)
    rightEdge=Math.max(rightEdge,depth+dx)
    top=Math.max(top,depth+dy)
    bottom=Math.max(bottom,depth-dy)
  }
  const distance=Math.max(left+rightEdge,top+bottom)/2
  target.addScaledVector(right,horizontal*(rightEdge-left)/2)
  target.addScaledVector(up,vertical*(top-bottom)/2)
  return {pos:target.clone().addScaledVector(direction,distance).toArray(),target:target.toArray()}
}
