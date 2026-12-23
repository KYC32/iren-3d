import { Vector3 } from 'three'

// Bounds in the model's local metres. In portrait, look along the long axis
// to fit the selected area without shrinking it to the width of the whole yard.
export const sections = {
  all: { center:[2,3.5,-22], half:[41,5,35], portrait:[-1,1.5,.12] },
  hall: { center:[-10,2.6,-1.6], half:[25,3.9,10.2], portrait:[-1,1.5,.18] },
  cooling: { center:[27,3.5,-26], half:[15,5,30], portrait:[-.35,1.1,1] },
  power: { center:[-14,2,1], half:[25,2.6,9], portrait:[-.8,1,.8] },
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
