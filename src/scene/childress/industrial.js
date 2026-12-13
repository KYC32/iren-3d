// Repeated industrial details. Radius is measured to the outside of the rim.
export const steel = 0x566771, pale = 0xd6ddda, zinc = 0x9daead, ink = 0x253942
export const hazard = 0xeaa038, concrete = 0xbab9ad

export function fan(k,x,y,z,r,detail=true) {
  k.tube(zinc,[x,y,z],[x,y+.19*r,z],r,r,12)
  k.tube(ink,[x,y+.18*r,z],[x,y+.21*r,z],r*.84,r*.84,12)
  if (detail) {
    for (let i=0;i<5;i++) {
      const t = i*2*Math.PI/5
      k.box(steel,[x+Math.cos(t)*r*.42,y+.23*r,z-Math.sin(t)*r*.42],[r*.65,r*.04,r*.225],[0,t+.27,0])
    }
  }
  k.tube(pale,[x,y+.2*r,z],[x,y+.31*r,z],r*.18,r*.18,6)
}

export function shutter(k,x,y,z,w,h) {
  k.box(ink,[x,y+h/2,z],[w+.06,h+.04,.04])
  k.box(zinc,[x,y+h*.485,z+.026],[w*.92,h*.97,.04])
  for (let i=1;i<8;i++) k.box(pale,[x,y+i*h/8,z+.046],[w*.92,h*.023,.012])
  for (const s of [-1,1]) {
    const px = x+s*w*.63
    k.tube(hazard,[px,y,z+.11],[px,y+.28*h,z+.11],w*.029)
    k.tube(ink,[px,y+.19*h,z+.11],[px,y+.226*h,z+.11],w*.03)
  }
}

export function crate(k,x,y,z,w,d,h) {
  k.box(0xb78c51,[x,y+h*.52,z],[w,h*.92,d])
  for (const s of [-1,1]) {
    k.box(0x92653f,[x+s*w*.34,y+.055*h,z],[w*.18,h*.11,d*1.04])
    k.box(0x624e38,[x+s*w*.28,y+h*.55,z],[w*.048,h*.9,d*1.014])
    k.box(0xe2bf84,[x,y+h*(.53+s*.39),z],[w*1.018,h*.083,d*1.025])
  }
  k.box(0xece8db,[x,y+h*.62,z+d*.507],[w*.24,h*.22,d*.016])
}
