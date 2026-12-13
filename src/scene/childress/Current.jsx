import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Vector2 } from 'three'
import { POWER_FLOW_SPEED } from '../powerFlow.js'
import { powerRoutes } from './powerRoutes.js'

// A single ribbon mesh for all conductors, joints and feeders. Only two
// uniforms change during playback, including when the camera is moving.
function ribbon(runs) {
  const positions=[], previous=[], next=[], samples=[], indices=[]
  for (const {points,distances,strength} of runs) {
    points.forEach((p,i)=>{
      const k=positions.length/3
      for (const side of [-1,1]) {
        positions.push(...p)
        previous.push(...(points[i-1] ?? p))
        next.push(...(points[i+1] ?? p))
        samples.push(side,distances[i],strength)
      }
      if (i) indices.push(k-2,k-1,k,k,k-1,k+1)
    })
  }
  const geometry=new BufferGeometry()
  const attributes={position:positions, previous, nextPoint:next, sampleData:samples}
  for (const [key,array] of Object.entries(attributes)) {
    geometry.setAttribute(key,new Float32BufferAttribute(array,3))
  }
  geometry.setIndex(indices)
  return geometry
}

// Extrude in CSS pixels. Using homogeneous coordinates for the projected
// direction also works as the camera passes a tower or looks down a wire.
const vertexShader = /* glsl */ `
  attribute vec3 previous, nextPoint, sampleData;
  uniform vec2 viewportSize;
  varying vec3 vSample;

  vec2 direction(vec4 a, vec4 b) {
    vec2 d = (b.xy*a.w - a.xy*b.w)*viewportSize;
    return d / max(length(d), .00001);
  }

  void main() {
    mat4 mvp = projectionMatrix * modelViewMatrix;
    vec4 p = mvp * vec4(position,1.);
    // An endpoint has only one tangent. Avoid normalising round-off from
    // the projection of two identical points on mobile GPUs.
    vec2 a = previous == position ? vec2(0.) : direction(mvp*vec4(previous,1.),p);
    vec2 b = nextPoint == position ? vec2(0.) : direction(p,mvp*vec4(nextPoint,1.));
    vec2 tangent = (a+b)/max(length(a+b),.001);
    vec2 normal = vec2(-tangent.y,tangent.x);
    float miter = 1./max(.55,max(dot(a,tangent),dot(b,tangent)));
    float radius = 7. + clamp(70./max(p.w,1.)-1.,0.,5.);
    p.xy += 2.*normal*miter*sampleData.x*radius*p.w/viewportSize;
    // Keep the outer edges of road bends clear of the gravel at grazing angles.
    if (position.y < .2) p.z -= .0024;
    vSample = sampleData;
    gl_Position = p;
  }
`

// One moving highlight with a long fade behind it. The darker filament
// remains visible over pale gravel, even with motion disabled.
const fragmentShader = /* glsl */ `
  uniform float travel;
  varying vec3 vSample;
  void main() {
    float edge = abs(vSample.x);
    float strength = vSample.z;
    float lag = mod(travel-vSample.y+1.,8.)-1.;
    float wave = smoothstep(-.15,.05,lag)*(1.-smoothstep(0.,3.45,lag));
    float tip = exp(-3.7*lag*lag)*wave;
    float width = (.135+.135*wave+.03*tip)*strength;
    float aa = max(.055,.55*fwidth(edge));
    float line = 1.-smoothstep(width-aa,width+aa,edge);
    float glow = exp(-5.5*edge*edge)*wave*strength;
    vec3 jade = mix(vec3(.006,.20,.147),vec3(.015,.96,.56),wave);
    vec3 color = mix(jade,vec3(.91,1.,.89),tip*(1.-smoothstep(.03,.22,edge)));
    float alpha = max(line*(.82+.18*wave),glow*.48);
    gl_FragColor = vec4(color,alpha);
    #include <colorspace_fragment>
  }
`

const ignore=()=>null
export default function Current({wires,sub,targets,reduced}) {
  const geometry=useMemo(()=>ribbon(powerRoutes(wires,sub,targets)),[wires,sub,targets])
  useEffect(()=>()=>geometry.dispose(),[geometry])
  const uniforms=useMemo(()=>({viewportSize:{value:new Vector2()},travel:{value:0}}),[])
  const material=useRef()
  useFrame(({clock,size})=>{
    const live=material.current.uniforms
    live.viewportSize.value.set(size.width,size.height)
    live.travel.value = reduced ? 5 : (clock.elapsedTime*POWER_FLOW_SPEED)%8
  })
  return <mesh name="childress-current" geometry={geometry} renderOrder={4} raycast={ignore}>
    <shaderMaterial ref={material} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader}
      side={DoubleSide} forceSinglePass toneMapped={false} transparent depthWrite={false}/>
  </mesh>
}
