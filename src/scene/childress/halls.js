import { Kit } from './mesh.js'
import { steel, pale, zinc, ink, hazard, concrete, fan, shutter } from './industrial.js'

// Local reference gallery: long runs of blue gables, white corner folds,
// repeating rooftop exhaust stacks and a full-length bank of intake louvers.
export function miningSheds(retiring) {
  const k = new Kit()
  // 폐쇄 중인 채굴동은 벽과 지붕을 가라앉혀 새 데이터홀보다 먼저 보이지 않게 한다
  const blue = retiring ? 0x668b98 : 0x247f98, roof = retiring ? 0xc2c8c2 : 0xe0e6df
  k.box(concrete,[0,.064,0],[4.16,.128,6.11])
  for (const x of [-4/3,0,4/3]) {
    k.box(blue,[x,.53,0],[1.025,.826,5.71])
    for (const s of [-1,1]) {
      k.box(roof,[x+s*.269,.995,0],[.575,.056,5.88],[0,0,-s*.22])
      k.box(pale,[x+s*.522,.884,0],[.036,.085,5.78])
      k.box(0x304b52,[x+s*.518,.537,0],[.04,.536,5.54])
      for (let i=0;i<5;i++) k.box(steel,[x+s*.54,.338+i*.094,0],[.032,.032,5.56],[s*.12,0,0])
      for (let i=0;i<=8;i++) {
        const z = -2.8 + i*.7
        k.box(i%8===0 ? pale : zinc,[x+s*.538,.526,z],[.045,.787,.054])
        k.box(0xb5c2c1,[x+s*.27,1.024,z],[.54,.018,.017],[0,0,-s*.22])
      }
      k.box(blue,[x,.945,s*2.85],[.66,.077,.022])
      k.box(blue,[x,.997,s*2.85],[.381,.066,.022])
      k.box(pale,[x,.36,s*2.86],[.3,.465,.047])
      k.box(0x315264,[x,.403,s*2.89],[.16,.11,.02])
      k.box(0xf4f1dc,[x,.69,s*2.87],[.277,.097,.031])
      k.box(steel,[x,.612,s*2.919],[.4,.037,.172])
    }
    k.box(pale,[x,1.069,0],[.1,.044,5.89])
    for (let i=0;i<6;i++) {
      const z = -2.35 + i*.94
      k.box(steel,[x,1.057,z],[.413,.102,.433])
      k.box(pale,[x,1.17,z],[.35,.202,.376])
      fan(k,x,1.27,z,.18,false)
    }
  }
  return k.finish()
}

export function hallShell({h,liquid,open}) {
  const k = new Kit()
  const trim = liquid ? 0x257869 : 0x406883
  k.box(concrete,[0,.066,0],[4.23,.132,6.23])
  k.box(0xd5d6cd,[0,.136,0],[4.02,.028,6.015])
  for (const s of [-1,1]) {
    const height = open && s>0 ? .28 : h-.13
    const y = .14+height/2
    k.box(pale,[s*1.947,y,0],[.106,height,6])
    k.box(pale,[0,y,s*2.946],[3.8,height,.11])
    k.box(trim,[s*1.95,.15+height,0],[.118,.076,6])
    k.box(trim,[0,.15+height,s*2.95],[3.8,.076,.12])
    if (open && s>0) continue
    for (let i=0;i<10;i++) {
      const z = -2.7+i*.6
      k.box(steel,[s*2.008,h*.58,z],[.038,h*.535,.497])
      for (let j=0;j<6;j++) k.box(zinc,[s*2.034,h*(.353+j*.085),z],[.042,.043,.497])
    }
    for (let i=0;i<18;i++) k.box(zinc,[-1.87+i*.22,h*.52,s*3],[.024,h*.845,.025])
    k.box(trim,[0,h-.118,s*3.019],[4.018,.123,.06])
  }
  if (open) {
    for (const s of [-1,1]) {
      k.box(hazard,[s*1.786,.153,0],[.038,.005,5.64])
      k.box(hazard,[0,.153,s*2.82],[3.61,.005,.034])
      k.box(steel,[s*1.867,.34,-.38],[.091,.103,4.48])
    }
    return k.finish()
  }
  shutter(k,-.95,.14,3.034,1.13,h*.676)
  k.box(steel,[.93,.635,3.035],[.467,.99,.064])
  k.box(0x8fadba,[.93,.846,3.077],[.31,.314,.032])
  k.box(trim,[.93,1.2,3.123],[.72,.079,.32])
  k.box(0xe4e5dc,[0,h+.052,0],[4.025,.109,6.03])
  for (let i=0;i<=16;i++) k.box(0xb7c2bc,[-2+i*.25,h+.115,0],[.018,.024,5.97])
  for (const s of [-1,1]) {
    k.box(zinc,[s*1.965,h+.162,0],[.087,.139,6.05])
    k.box(zinc,[0,h+.162,s*2.97],[3.96,.139,.073])
    for (let i=0;i<4;i++) {
      const z = -2.1+i*1.4, x=s*1.121
      k.box(steel,[x,h+.186,z],[1.005,.142,1.17])
      k.box(zinc,[x,h+.371,z],[.899,.264,1.095])
      k.box(ink,[x,h+.469,z],[.955,.085,1.148])
      if (liquid) {
        for (const t of [-1,1]) k.tube(0x6e9398,[x*.48,h+.272,z+t*.11],[x*.71,h+.272,z+t*.11],.046)
      }
    }
    k.tube(pale,[s*.372,h+.228,-2.56],[s*.372,h+.228,2.56],.072)
  }
  return k.finish()
}

export function roofRotors() {
  const k = new Kit()
  fan(k,0,0,0,.401)
  return k.finish()
}
