// A right-angle route from the east gate into the common unloading bay.
// Round the corner inside the clear opening, slow before it, then brake to a
// stop. Timing is illustrative and doesn't change the recorded destination.
export function dockRoute(path) {
  if (path.length!==3) return null
  const [[gateX,roadZ],[x,z],[dockX,dockZ]]=path
  if (roadZ!==z || dockX!==x || gateX-x<6 || roadZ-dockZ<3.8) return null
  const radius=2.12, speed=4, turnSpeed=1.93
  const start=x+radius, exit=z-radius, slowdown=3.1
  const cruise=(gateX-start-slowdown)/speed
  const slowing=2*slowdown/(speed+turnSpeed)
  const bend=radius*Math.PI/(2*turnSpeed)
  const braking=2*(exit-dockZ)/turnSpeed
  const turning=cruise+slowing, straight=turning+bend
  const arrival=straight+braking, cycle=arrival+2.5
  const pose=(seconds,index,reduced)=>{
    const time=reduced ? cycle*((index+1)/(index+2)) : (seconds+index*cycle*.47)%cycle
    let px=start, pz=roadZ, angle=-Math.PI/2
    if (time<cruise) {
      px=gateX-speed*time
    } else if (time<turning) {
      const t=time-cruise
      px=start+slowdown-speed*t+(speed-turnSpeed)*t*t/(2*slowing)
    } else if (time<straight) {
      const turn=(time-turning)*turnSpeed/radius
      angle-=turn
      px=start-radius*Math.sin(turn)
      pz=exit+radius*Math.cos(turn)
    } else {
      const q=Math.min(1,(time-straight)/braking)
      angle=-Math.PI
      px=dockX
      pz=dockZ+(exit-dockZ)*(1-q)**2
    }
    const ramp=Math.max(0,Math.min(1,(roadZ-pz-.8)/1.37))
    return {x:px,y:.03+.04*ramp*ramp*(3-2*ramp),z:pz,angle}
  }
  return {pose,cycle,arrival}
}
