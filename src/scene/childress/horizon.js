// Geometry in local metres. Keep the public GLB's part IDs, counts, slot
// transforms and flow paths so the campus and part inspector describe one hall.
import { Kit } from './mesh.js'
import { steel, zinc, ink, pale, fan, hazard } from './industrial.js'
import { cold, hot, cable } from './racks.js'

const sand = 0xc6c6b9, cladding = 0xe1e6e2, blue = 0x345b68, charcoal = 0x435359
const sides = [-1,1], chillers = [-21,-7,7,21]
const coolerRows = [-9.5,-5,-.5,4,8.5]

function pad(k) {
  k.box(sand,[0,-.03,0],[60,.06,90])
  for (let i=1;i<12;i++) k.box(0xa8b0a8,[-30+i*5,.009,0],[.065,.017,89.98])
  for (let i=1;i<18;i++) k.box(0xa8b0a8,[0,.009,-45+i*5],[59.98,.017,.065])
  k.box(0x939d99,[0,.023,27.4],[59.8,.031,7.36])
  for (const s of sides) {
    k.box(pale,[0,.051,27.4+s*3.54],[59.8,.025,.135])
    k.box(hazard,[s*22.9,.04,-.2],[.15,.024,22.55])
  }
  for (let i=0;i<12;i++) k.box(0xf4de9e,[-27.5+i*5,.051,27.4],[2.43,.026,.13])
}

function shell(k,rows) {
  k.box(0xb8c4c0,[0,.15,-32],[56,.3,24])
  k.box(0xdfe4df,[0,.304,-32],[55.5,.012,23.5])
  k.box(cladding,[0,4.3,-43.85],[56,8,.3])
  k.box(cladding,[-27.85,4.3,-32],[.3,8,24])
  k.box(zinc,[0,1.05,-20.15],[56,1.5,.3])
  k.box(zinc,[27.85,1.05,-32],[.3,1.5,24])
  k.box(pale,[-12,1.8,-32],[.23,3,23.44])
  k.box(hazard,[0,.333,-20.63],[55.36,.028,.111])
  for (let i=0;i<11;i++) {
    const x = -25+i*5
    k.box(zinc,[x,4.29,-43.643],[.196,7.95,.135])
    k.box(blue,[x,5.6,-43.64],[4.74,1.37,.118])
    for (let j=0;j<3;j++) k.box(0x8aa1a5,[x,5.17+j*.405,-43.558],[4.534,.103,.064])
    k.box(pale,[x,6.894,-43.483],[2.79,.223,.523])
  }
  for (const x of [-26.51,-23.5,-20.1,-16.7,-13.64,-10.655,-8.062,-2.67,2.73,8.13,13.53,18.93,24.33]) {
    k.box(0xb2c4c1,[x,.319,-32],[.692,.013,21.173])
    for (const s of sides) k.box(0x879f9d,[x+s*.331,.33,-32],[.059,.01,21.173])
  }
  for (const {x,face} of rows) {
    const line = x-face*.795
    k.box(hazard,[line,.347,-32],[.042,.014,17.6])
    for (let i=0;i<11;i++) k.box(0x8ea09c,[x-face*1.01,.347,-24.06-i*1.563],[.324,.013,.031])
  }
  for (let i=0;i<6;i++) k.box(zinc,[-27.664,4.19,-42+i*4],[.121,7.608,.194])
}

function roof(k) {
  k.box(cladding,[0,5.05,-20.15],[56,6.5,.3])
  k.box(cladding,[27.85,5.05,-32],[.3,6.5,24])
  k.box(cladding,[-12,5.8,-32],[.21,5,23.5])
  k.box(0xe4e7df,[0,8.425,-32],[56,.25,24])
  for (const s of sides) {
    k.box(zinc,[0,8.85,-32+s*11.85],[56,.6,.3])
    k.box(zinc,[s*27.85,8.85,-32],[.3,.6,24])
    k.box(blue,[0,7.36,-32+s*12.043],[56,.703,.168])
    k.box(blue,[s*28.061,7.36,-32],[.175,.703,24.1])
    for (let i=0;i<20;i++) k.box(zinc,[s*28,4.372,-43.4+1.2*i],[.09,5.067,.074])
  }
  for (let i=0;i<46;i++) {
    const x=-27+i*1.2
    k.box(zinc,[x,4.392,-19.98],[.081,5.098,.079])
    k.box(0xb6c0ba,[x,8.59,-32],[.079,.095,23.37])
  }
  // Separate service bays, rain hoods, door hardware, low intake grilles.
  for (let i=0;i<7;i++) {
    const x = -24+i*8
    k.box(blue,[x,5.916,-19.926],[6.11,1.394,.155])
    for (let j=0;j<4;j++) k.box(zinc,[x,5.422+j*.303,-19.813],[5.945,.082,.095])
    k.box(pale,[x,6.692,-19.754],[6.396,.131,.488])
    k.box(steel,[x-3.65,3.53,-19.867],[.111,7.06,.236])
  }
  for (const z of [-36.9,-27.4]) {
    k.box(ink,[28.152,2.65,z],[.181,4.703,5.311])
    for (let i=0;i<9;i++) k.box(steel,[28.26,.648+i*.478,z],[.091,.421,4.846])
    k.box(blue,[28.82,5.282,z],[1.864,.186,6.07])
    for (const s of sides) k.tube(hazard,[29.412,0,z+s*2.706],[29.412,1.052,z+s*2.706],.124)
  }
  for (const x of [-18,-6,6,18]) {
    k.box(steel,[x,8.756,-32],[5.665,.377,3.669])
    k.box(zinc,[x,9.468,-32],[5.194,1.257,3.313])
    k.box(pale,[x,10.108,-32],[5.31,.168,3.482])
    for (const s of sides) fan(k,x+s*1.22,10.19,-32,1.074)
    for (let j=0;j<4;j++) k.box(steel,[x,9.136+j*.222,-30.313],[4.618,.112,.136])
    for (const s of sides) k.box(zinc,[x+s*2,8.71,-27.249],[.346,.29,6.4])
  }
  k.box(pale,[0,8.708,-23.89],[41.52,.31,.459])
}

function coolers(k) {
  for (const x of [-14,0,14]) for (const z of coolerRows) {
    for (const s of sides) {
      for (const t of sides) k.box(steel,[x+s*5.641,.5,z+t*.933],[.195,1,.196])
      k.box(0x5d7576,[x,1.904,z+s*.782],[11.92,1.692,.244],[s*.313,0,0])
      for (let j=0;j<7;j++) k.beam(zinc,[x-5.92+j*1.974,1.048,z+s*.534],[x-5.92+j*1.974,2.71,z+s*1.107],.116)
    }
    k.box(steel,[x,1.035,z],[12,.169,2.216])
    k.box(cladding,[x,2.716,z],[12,.229,2.4])
    for (let i=0;i<6;i++) fan(k,x-5+i*2,2.83,z,.904)
    k.box(steel,[x+6.216,1.929,z],[.5,1.36,1.783])
    k.tube(zinc,[x-6.022,2.20,z],[x+6.474,2.20,z],.202)
  }
}

function chill(k) {
  for (const x of chillers) {
    k.box(steel,[x,.15,17],[10.34,.30,3.356])
    k.box(pale,[x,.95,17],[9.98,1.3,3])
    k.box(ink,[x,2.228,17],[9.86,1.26,2.935])
    k.box(cladding,[x,2.93,17],[10.157,.154,3.114])
    for (let i=0;i<4;i++) {
      const cx = x-3.75+i*2.5
      fan(k,cx,3.005,17,1.098)
      k.box(steel,[cx,.967,18.506],[2.06,1.051,.092])
      k.box(zinc,[cx,.967,18.569],[1.848,.898,.051])
      k.box(ink,[cx+.612,1.074,18.619],[.279,.202,.066])
      for (const s of sides) k.beam(zinc,[cx,1.6,18.5],[cx+s*1.198,2.87,18.5],.11)
    }
  }
}

function pumps(k) {
  for (const x of chillers) {
    k.box(steel,[x,.139,21.5],[4.341,.278,2.12])
    for (const s of sides) {
      const cx=x+s*1.052
      k.tube(0x336982,[cx-.529,.73,21.5],[cx+.317,.73,21.5],.407,.407,10)
      k.box(blue,[cx+.559,.714,21.5],[.656,.766,.615])
      k.tube(zinc,[cx+.62,.932,21.5],[cx+.62,1.36,21.5],.163)
      k.tube(steel,[cx-.546,.73,21.5],[cx-.546,.73,18.58],.128)
      k.tube(hazard,[cx-.546,.73,20.116],[cx-.546,.73,20.28],.236)
    }
  }
}

function generators(k) {
  for (let i=0;i<12;i++) {
    const x = -27.5+i*5
    k.box(charcoal,[x,.45,38],[3.346,.9,10.333])
    k.box(0xd3d4c6,[x,2.4,38],[3,3,10])
    k.box(pale,[x,3.954,38],[3.21,.122,10.267])
    for (const s of sides) {
      k.box(steel,[x,2.451,38+s*5.02],[2.638,2.43,.093])
      for (let l=0;l<7;l++) k.box(zinc,[x,1.49+l*.316,38+s*5.099],[2.417,.092,.118])
      for (let j=0;j<4;j++) {
        const z = 34.329+j*2.442
        k.box(zinc,[x+s*1.51,2.36,z],[.087,2.3,2.018])
        k.box(steel,[x+s*1.562,2.211,z+.753],[.046,.414,.102])
      }
      k.box(steel,[x,4.176,38+s],[.766,.393,.248])
    }
    k.tube(steel,[x,4.446,36.5],[x,4.446,40.037],.43)
    k.tube(steel,[x,4.44,36.5],[x,5.622,36.5],.2)
    k.tube(ink,[x,5.5,36.5],[x,5.66,36.5],.236)
  }
}

export const outdoor = { pad, shell, roof, dry_cooler:coolers, chiller:chill, pump:pumps, generator:generators }

function transformers(k) {
  for (const x of [-24,-17]) {
    k.box(sand,[x,.125,-14.4],[5,.25,4.4])
    k.box(0x6e8584,[x,1.75,-14.4],[3.2,3,2.6])
    k.box(zinc,[x,3.265,-14.4],[3.441,.105,2.805])
    for (const s of sides) {
      for (let i=0;i<8;i++) k.box(steel,[x+s*1.831,1.829,-15.45+i*.3],[.547,2.343,.119])
      for (const t of sides) k.tube(hazard,[x+s*2.55,0,-14.4+t*2.285],[x+s*2.55,1.14,-14.4+t*2.285],.11)
    }
    for (let i=-1;i<=1;i++) {
      k.tube(ink,[x+i*.891,3.312,-13.7],[x+i*.891,4.268,-13.7],.116)
      for (let j=0;j<3;j++) k.tube(0xb8ceba,[x+i*.891,3.47+j*.228,-13.7],[x+i*.891,3.626+j*.228,-13.7],.236,.13)
    }
    k.box(steel,[x,3.5,-15.2],[2,.5,.8])
    k.box(0x627788,[x,3.5,-17.8],[.65,.5,4.4])
    k.box(zinc,[x,1.625,-17.8],[.166,3.25,.183])
  }
}

function electrical(k,rows) {
  for (const x of [-25.2,-21.8,-18.4,-15]) {
    const swgr = x===-25.2 || x===-15
    for (let i=0;i<22;i++) {
      const z = -23.4-i*.82
      const paint = swgr ? zinc : i%3===2 ? steel : blue
      k.box(ink,[x,.432,z],[1.024,.264,.814])
      k.box(paint,[x,1.561,z],[1,2.087,.785])
      k.box(ink,[x+.517,1.848,z],[.054,.317,.406])
      k.box(swgr ? 0xa1d1d2 : 0x88edb9,[x+.55,1.862,z],[.021,.172,.245])
      k.box(pale,[x,2.618,z],[.916,.051,.704])
      k.box(ink,[x+.511,.883,z],[.042,.342,.528])
    }
    k.box(steel,[x,3.55,-41.8],[.4,1.9,.4])
  }
  const end = rows.at(-1).x+.4
  k.box(blue,[(end-25.4)/2,4.5,-42],[end+25.4,.3,.4])
  for (const {x} of rows) k.box(blue,[x,3.75,-41.72],[.31,1.5,.667])
}

// The water and power lines connect to the GLB rack slots, even if the
// exported order of the rows changes.
function distribution(k,rows) {
  for (const {x,face} of rows) for (let i=0;i<3;i++) {
    const z = -21.4-i*.8
    k.box(0x508987,[x,1.45,z],[1.2,2.294,.769])
    k.box(0x83bcb2,[x,2.588,z],[1.196,.056,.764])
    k.box(ink,[x+face*.611,1.823,z],[.026,.393,.529])
    k.box(i===2 ? zinc : 0x8aebc1,[x+face*.634,1.823,z],[.025,.179,.259])
    k.box(blue,[x+face*.608,.938,z],[.026,.493,.601])
    for (const s of sides) {
      const px=x-face*(s===1 ? .35 : .75), pz=z+s*.15
      k.tube(s===1?cold:hot,[px,2.595,pz],[px,s===1?3.3:3.6,pz],.069)
      k.tube(steel,[px,2.737,pz],[px,2.812,pz],.097)
    }
  }
}

function overhead(k,rows) {
  for (const {x,face} of rows) {
    for (const s of sides) {
      const px=x-face*(s===1 ? .35 : .75), y=s===1?3.3:3.6
      k.tube(s===1 ? cold : hot,[px,y,-21],[px,y,-40.8],.105)
      k.box(0x788993,[x+s*.2,3,-31.3],[.141,.132,20.6])
      for (const z of [-23.2,-31.3,-40.55]) k.tube(zinc,[px,y,z],[px,y,z+.16],.136)
    }
    k.box(cable,[x+face*.45,2.8,-32.1],[.225,.091,17.4])
  }
}

function primary(k,rows) {
  for (const s of sides) {
    const y = s===1 ? 1.2 : 2.2, z = s===1 ? -17.6 : -16.2
    const right = s===1 ? 28.4 : 29.2, left = rows[0].x-1
    k.tube(zinc,[left,y,z],[right,y,z],.297,.297,12)
    k.tube(zinc,[right,y,z-.28],[right,y,s===1 ? 21.5 : 8.5],.297,.297,12)
    for (const {x,face} of rows) {
      const branch=x-face*(s===1 ? .35 : .75)
      k.tube(zinc,[branch,y,z],[branch,y,-21],.132)
      k.tube(s===1 ? cold : hot,[branch,y,-18.69],[branch,y,-18.304],.153)
    }
    for (let x=left+.5;x<28;x+=4) {
      k.box(steel,[x,(y-.25)/2,z],[.161,y-.25,.42])
      k.tube(pale,[x,y,z],[x+.21,y,z],.337)
    }
  }
  for (const z of coolerRows) k.tube(zinc,[29.2,2.2,z],[20.36,2.2,z],.163)
  k.tube(zinc,[-23,1.2,21.5],[28.4,1.2,21.5],.209)
}

export function horizonParts(slots) {
  const rows = [...new Map(slots.map(([x,,,rotation])=>[x,{x,face:Math.cos(rotation)}])).values()].sort((a,b)=>a.x-b.x)
  const builders = { ...outdoor, transformer:transformers, electrical, cdu:distribution, overhead, pipes_primary:primary }
  const geometries = {}
  for (const [id,build] of Object.entries(builders)) {
    const k = new Kit()
    build(k,rows)
    geometries[id] = k.finish()
  }
  return geometries
}
