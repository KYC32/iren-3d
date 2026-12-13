import { Kit } from './mesh.js'

export const headPivot = [0,1.29,.65]
export const tailPivot = [0,1.52,-1.05]
export const legPivots = [[-.31,1,-.74],[-.31,1,.55],[.31,1,-.74],[.31,1,.55]]

export function longhorn(index = 0) {
  const rust = index ? 0x834326 : 0xa04c28, cream = 0xf4e5c9, dark = 0x46261b
  const coat = index ? cream : rust, patch = index ? rust : cream
  const body = new Kit(), head = new Kit(), tail = new Kit()
  // Chest, brisket, rounded flank and rump. Each animal has a separate coat map.
  const spots = index ? [
    '..............','##....##.....#','###...###....#','##...###......',
    '...##.........','...##.......##','..###........#','###....##....#',
    '##....###....#','......###.....','..............',
  ] : [
    '..............','.......##.....','##.....###...#','###....##....#',
    '##..........##','.....###.....#','.....####.....','......##..##..',
    '.........###..','..............','..............',
  ]
  body.skin([
    [-1.135,1.34,.005,.01],[-1.08,1.32,.28,.28],[-.93,1.26,.44,.49],
    [-.71,1.23,.52,.56],[-.52,1.21,.51,.53],[-.29,1.19,.54,.54],
    [-.05,1.18,.56,.56],[.14,1.2,.54,.55],[.35,1.25,.49,.56],
    [.57,1.27,.46,.53],[.77,1.26,.34,.38],[.89,1.3,.01,.025],
  ],(j,i) => spots[j][i]==='#' ? patch : coat,14)
  tail.tube(coat,[0,.02,0],[0,-.42,-.135],.069,.037)
  tail.tube(rust,[0,-.42,-.135],[0,-.78,-.16],.039,.029)
  tail.leaf(dark,[0,-.85,-.16],[.079,.18,.075],[.15,0,0],true)

  // A continuous neck and skull pivot at the withers, with a separate nose.
  head.skin([
    [-.23,.04,.02,.04],[-.02,.025,.35,.405],[.27,.03,.29,.36],
    [.47,.13,.224,.275],[.57,.13,.318,.33],[.73,.11,.324,.345],
    [.86,.025,.253,.301],[.97,-.135,.198,.235],[1.07,-.221,.154,.138],
    [1.11,-.245,.008,.01],
  ],(j,i) => j>3 && i>=2 && i<5 ? cream : j<3 ? coat : rust)
  head.oval(0xd59d83,[0,-.265,1.086],[.23,.151,.174])
  head.oval(0x683e30,[0,-.336,1.088],[.16,.026,.16])
  for (const s of [-1,1]) {
    head.oval(dark,[s*.116,-.22,1.225],[.044,.034,.027],[0,s*.42,0])
    head.oval(0x301d15,[s*.253,.112,.858],[.045,.055,.049])
    head.oval(0xfff6df,[s*.267,.131,.897],[.011,.013,.012])
    head.leaf(rust,[s*.414,.149,.55],[.218,.092,.109],[0,s*.18,-s*.28],true)
    head.leaf(0xcb8b71,[s*.44,.139,.613],[.153,.06,.05],[0,s*.15,-s*.28])
    // Broad horn base, horizontal sweep, turned-up dark tips.
    const profile = [[.203,.331,.62,.125],[.428,.31,.58,.101],[.76,.28,.5,.082],
      [1.086,.319,.47,.062],[1.33,.411,.49,.05],[1.522,.56,.547,.034],[1.652,.76,.644,.003]]
    if (index) for (const point of profile) {
      point[0] *= .922
      point[1] += Math.max(point[0]-.89,0)*.29
    }
    for (let i=1;i<profile.length;i++) {
      const [x,y,z,r] = profile[i-1], [u,v,w,t] = profile[i]
      const point = [s*x,y,z], bone = i===6 ? 0x524132 : i===5 ? 0xa88e60 : 0xe9d6a4
      head.tube(bone,point,[s*u,v,w],r,t)
      if (i>1) head.oval(bone,point,[r,r,r])
    }
  }
  function leg(front) {
    const k = new Kit()
    const knee = front ? [0,-.45,.048] : [0,-.49,-.12]
    const fetlock = [0,-.855,front?-.034:-.01]
    k.oval(coat,[0,.003,0],[.179,.366,front?.17:.247],[-.15,0,0])
    k.tube(coat,[0,.035,.032],knee,.145,.082)
    k.oval(coat,knee,[.089,.119,.093])
    k.tube(cream,knee,fetlock,.079,.061)
    k.tube(cream,fetlock,[0,-.96,.04],.063,.091)
    for (const s of [-1,1]) k.oval(0x382b22,[s*.048,-.968,.063],[.052,.078,.121])
    return k.finish()
  }
  return { body:body.finish(), head:head.finish(), tail:tail.finish(), fore:leg(true), hind:leg(false) }
}
