export function Ridges({side}) {
  return [-1,0,1].map((v,i)=><mesh key={i} position={[v*side*.52,-1.5,-side*1.2]} scale={[side*.42,side*(.09+i*.025),side*.22]}>
      <icosahedronGeometry args={[1,1]}/><meshStandardMaterial color={['#9bab9d','#a9b9ad','#b6c3b7'][i]} roughness={1} flatShading/>
    </mesh>)
}
