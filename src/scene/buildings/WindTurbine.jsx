export function WindTurbine({ position, scale = 1 }) {
  // Distant landscape reference only; deliberately not connected to campus power flows.
  return <group position={position} scale={scale}>
    <mesh castShadow position={[0,3.7,0]}><cylinderGeometry args={[.11,.24,7.4,8]}/><meshStandardMaterial color="#e7eae0" roughness={.8}/></mesh>
    <mesh position={[0,7.4,0]}><boxGeometry args={[.5,.4,.85]}/><meshStandardMaterial color="#e7eae0"/></mesh>
    <group position={[0,7.4,.5]} rotation={[0,0,.3]}>
      {[0,1,2].map(i=><group key={i} rotation={[0,0,i*Math.PI*2/3]}><mesh position={[0,1.4,0]} rotation={[0,0,-.07]}><boxGeometry args={[.16,2.8,.07]}/><meshStandardMaterial color="#e7eae0" roughness={.8}/></mesh></group>)}
      <mesh><sphereGeometry args={[.2,8,6]}/><meshStandardMaterial color="#d9e0d7"/></mesh>
    </group>
  </group>
}
