// =============================================================
// RecordGlobe — 소개 영상 첫·마지막 장면의 지형 지구의 (녹화할 때만 불러옴. 사이트의 개요는 실제 지도 GeoMap)
//   겉면: scripts/build-globe-image.py 가 실제 고도(NOAA ETOPO 2022)로 구운 그림. 빛·경위선·가장자리 그늘만 셰이더가 더함
//   핀과 이름표는 overlay.js 가 2D 로 그림. 카메라와 자리 계산은 globeFrame.js
// =============================================================
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { BufferGeometry, Float32BufferAttribute, NoColorSpace, RepeatWrapping, ShaderMaterial, TextureLoader, Vector2, Vector3 } from 'three'
import { GLOBE_RADIUS as R, latLngToVec3 } from '../scene/geo.js'
import { lerp } from './storyboard.js'
import { lightDirection, near01 } from './globeFrame.js'

// 북미 그림의 칸: 서쪽 끝 경도, 남쪽 끝 위도, 너비, 높이 (build-globe-image.py 의 NORTH 와 같아야 함)
const NORTH = 'vec4(-142., 8., 88., 55.)'

const BALL_VERTEX = /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
const BALL_FRAGMENT = /* glsl */ `
  uniform sampler2D earth, north; uniform vec3 uSun; varying vec3 vP;
  const float PI = 3.14159265;
  // 날짜변경선에서 밉맵이 튀어 세로줄이 생기지 않게 기울기를 직접 줌
  vec3 world(vec2 g){
    vec2 u = g / vec2(360., 180.) + .5, w = vec2(fract(u.x + .5) - .5, u.y);
    vec2 a = dFdx(u), b = dFdy(u), c = dFdx(w), d = dFdy(w);
    return textureGrad(earth, u, abs(a.x) < abs(c.x) ? a : c, abs(b.x) < abs(d.x) ? b : d).rgb;
  }
  float line(float x){ float w = min(fwidth(x), 1.); return 1. - smoothstep(w * .5, w * 1.5, abs(fract(x / 15. + .5) - .5) * 15.); }
  void main(){
    vec3 n = normalize(vP), v = normalize(cameraPosition - vP);
    vec2 g = degrees(vec2(atan(n.x, n.z), asin(clamp(n.y, -1., 1.))));
    vec3 k = world(g);
    vec2 q = (g - ${NORTH}.xy) / ${NORTH}.zw, e = min(q, 1. - q);
    k = mix(k, texture2D(north, q).rgb, smoothstep(0., .05, min(e.x, e.y)));
    float land = smoothstep(-.02, .06, k.r - k.b);                                              // 바다는 청록, 육지는 종이색
    k += vec3(.045, .068, .061) * max(line(g.x) * step(abs(g.y), 75.), line(g.y)) * (1. - land); // 바다 위 15도 경위선
    float mu = max(dot(n, v), 0.);
    k *= mix(.50, 1.06, smoothstep(-.35, .80, dot(n, uSun))) * mix(.70, 1., smoothstep(0., .38, mu));
    k += vec3(1., .97, .9) * pow(max(dot(n, normalize(v + uSun)), 0.), 26.) * .10 * (1. - land * .7);
    gl_FragColor = vec4(k, 1.);
  }`
// 배경: 종이색 화면 한 장 + 지구본 아래의 옅은 그림자
const BACK_VERTEX = /* glsl */ `varying vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 1., 1.); }`
const BACK_FRAGMENT = /* glsl */ `
  varying vec2 vN; uniform vec2 uCenter; uniform float uRadius, uAspect;
  void main(){
    vec2 a = vec2(uAspect, 1.), p = (vN - uCenter) * a / uRadius;
    vec3 c = mix(vec3(.955, .945, .915), vec3(.885, .875, .835), smoothstep(.4, 2.6, length(vN * a * vec2(.8, 1.) - vec2(-.5, .6))));
    float s = 1. - smoothstep(.55, 1.55, length(p - vec2(.10, -.16)));
    c *= 1. - .34 * s * s;
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;     // 옅은 색 단계에 띠가 생기지 않게
    gl_FragColor = vec4(c, 1.);
  }`

function Ball() {
  const gl = useThree((s) => s.gl)
  const [images, setImages] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    const loader = new TextureLoader()
    Promise.all(['earth', 'north-america'].map((n) => loader.loadAsync(`/globe/${n}.webp`))).then((list) => {
      for (const t of list) { t.colorSpace = NoColorSpace; t.anisotropy = gl.capabilities.getMaxAnisotropy(); gl.initTexture(t) }
      list[0].wrapS = RepeatWrapping
      setImages(list)
    }).catch((e) => setError(new Error('지구본 그림을 읽지 못함 (public/globe)', { cause: e })))
  }, [gl])
  if (error) throw error
  // R3F 는 <shaderMaterial uniforms> 를 복사해서 프레임마다 넣는 값이 끊김 → 재질을 직접 만듦
  const material = useMemo(() => images && new ShaderMaterial({ vertexShader: BALL_VERTEX, fragmentShader: BALL_FRAGMENT, uniforms: { earth: { value: images[0] }, north: { value: images[1] }, uSun: { value: new Vector3() } } }), [images])
  useFrame(({ camera }) => { if (material) lightDirection(camera, material.uniforms.uSun.value) })
  return material && (
    <mesh name="record-globe">
      <sphereGeometry args={[R, 256, 160]} />
      <primitive object={material} attach="material" />
    </mesh>
  )
}

function Backdrop() {
  const material = useMemo(() => new ShaderMaterial({ vertexShader: BACK_VERTEX, fragmentShader: BACK_FRAGMENT, uniforms: { uCenter: { value: new Vector2() }, uRadius: { value: 1 }, uAspect: { value: 1 } }, depthTest: false, depthWrite: false }), [])
  const center = useMemo(() => new Vector3(), [])
  useFrame(({ camera, gl }) => {
    const u = material.uniforms, D = camera.position.length()
    u.uCenter.value.copy(center.set(0, 0, 0).project(camera))
    u.uRadius.value = R / Math.sqrt(D * D - R * R) / Math.tan((camera.fov * Math.PI) / 360)
    u.uAspect.value = gl.domElement.width / gl.domElement.height
  })
  return (
    <mesh renderOrder={-100} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <primitive object={material} attach="material" />
    </mesh>
  )
}

// ---------- 경계선 (public/data/borders.json) ----------
const INK = '#22392f'
// 진하기: [멀리, 가까이]. 멀리서는 사이트가 있는 주도 다른 주와 같게 → 텍사스 외곽선만 잘린 선처럼 뜨지 않음
const ALPHA = { countries: [0.30, 0.42], states: [0.16, 0.26], focus: [0.0, 0.62] }
// [경도, 위도, ...] → 지구본을 따라가는 점들. 1도보다 먼 구간은 나눠서 선이 지구 속으로 파고들지 않게 함
function onSphere(flat) {
  const pts = []
  for (let i = 0; i < flat.length; i += 2) {
    const [lng, lat] = [flat[i], flat[i + 1]], [x, y] = i ? [flat[i - 2], flat[i - 1]] : [lng, lat]
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(lng - x), Math.abs(lat - y))))
    for (let k = i ? 1 : n; k <= n; k++) pts.push(latLngToVec3(lerp(y, lat, k / n), lerp(x, lng, k / n), 0.0012))
  }
  return pts
}
function segments(lines) {
  const at = lines.flatMap((flat) => { const p = onSphere(flat); return p.slice(1).flatMap((b, i) => [...p[i].toArray(), ...b.toArray()]) })
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3))
}
function Borders() {
  const [data, setData] = useState(null)
  const group = useRef()
  useEffect(() => { fetch('/data/borders.json').then((r) => r.json()).then(setData) }, [])
  const geo = useMemo(() => data && { countries: segments(data.countries), states: segments(data.states), focus: data.focus.map(onSphere) }, [data])
  useFrame(({ camera }) => group.current?.traverse((o) => {
    if (!o.material) return
    o.material.opacity = lerp(...ALPHA[o.name], near01(camera))
    o.visible = o.material.opacity > 0.01
  }))
  if (!geo) return null
  return (
    <group name="borders" ref={group}>
      {['countries', 'states'].map((key) => (
        <lineSegments key={key} name={key} geometry={geo[key]}><lineBasicMaterial color={INK} transparent depthWrite={false} toneMapped={false} /></lineSegments>
      ))}
      {geo.focus.map((pts, i) => <Line key={i} name="focus" points={pts} color={INK} lineWidth={2.6} transparent depthWrite={false} toneMapped={false} />)}
    </group>
  )
}

export default function RecordGlobe({ visible }) {
  return <group visible={visible}><Backdrop /><Ball /><Borders /></group>
}
