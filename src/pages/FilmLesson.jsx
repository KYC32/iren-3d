// Study의 "지구에서 원자까지": 같은 영상을 틀고, 무엇이 실제 자료이고 무엇이 그림인지 밝힘
// 영상 파일과 재생기는 재생 단추를 누를 때만 받음 (여기서는 첫 장 그림 하나만)
import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Play } from 'lucide-react'
import { useAppStore } from '../store/useAppStore.js'

const FilmPlayer = lazy(() => import('../film/FilmPlayer.jsx'))

// [한국어, 영어]
export const facts = [
  { title: ['실제 자료', 'Real data'], items: [
    ['지구, 텍사스, 차일드레스의 땅은 위성 사진입니다. 실제 좌표에 맞춰 놓았습니다. 흰 경계선은 미국 인구조사국 자료입니다.',
      'The Earth, Texas and the land around Childress are satellite images placed at their real coordinates. The white borders come from the US Census Bureau.'],
    ['공개된 수치를 씁니다. 랙 높이 약 2.24 m, 연산 트레이 한 장에 GPU 4개와 CPU 2개, GPU 하나에 연산 다이 2개와 메모리 8개, 트랜지스터 2,080억 개, 실리콘 결정의 간격 0.5431 nm.',
      'Published figures are used: a rack about 2.24 m tall, 4 GPUs and 2 CPUs per compute tray, 2 compute dies, 8 memory stacks and 208 billion transistors per GPU, and a silicon lattice spacing of 0.5431 nm.'],
  ] },
  { title: ['단순하게 그린 것', 'Simplified'], items: [
    ['캠퍼스는 사업 구성도입니다. 건물의 자리와 모양은 실제 배치와 다릅니다. 가까이 갈수록 땅의 색도 이 사이트의 3D 색으로 바뀝니다.',
      'The campus is a business layout. Building positions and shapes differ from the real site. Close to the ground, the land also takes on the colors of this site’s 3D view.'],
    ['데이터홀 내부는 구조 설명용 그림입니다. 랙을 58대씩 두 줄로 세운 것은 가정입니다. 냉각수관과 전선의 자리도 실제 도면이 아닙니다.',
      'The data hall interior is an illustration. Two rows of 58 racks is an assumption. The pipes and cables do not follow a real floor plan.'],
    ['칩의 회로 무늬와 배선 길은 규칙을 정해 만든 그림입니다. 실제 칩 사진이나 설계도가 아닙니다.',
      'The circuit patterns and wiring paths are generated from simple rules. They are not photographs or designs of a real chip.'],
    ['지붕이 열리고 트레이가 나오고 칩이 뒤집히는 것은 속을 보여 주려는 연출입니다.',
      'The opening roof, the sliding tray and the turning chip are staged to show what is inside.'],
  ] },
  { title: ['크기가 실제와 다르거나 가정한 것', 'Not to scale, or assumed'], items: [
    ['홀의 폭과 높이는 그림 표현입니다. 랙은 공개된 크기로 그렸으므로, 홀과 랙의 비율은 실제와 다를 수 있습니다.',
      'The width and height of the halls are drawn, not measured. Racks use published sizes, so the proportion of hall to rack may differ from reality.'],
    ['랙과 트레이는 GB200 제품의 값이고, GPU는 Blackwell Ultra의 값입니다. IREN이 이 모습 그대로 설치했다는 뜻이 아닙니다.',
      'Rack and tray values are from GB200 products and GPU values are from Blackwell Ultra. This does not show what IREN has installed.'],
    ['이 칩을 만드는 공정(4NP)의 세부 치수는 공개되지 않았습니다. 그래서 트랜지스터와 가장 얇은 배선에는 같은 계열인 TSMC N5의 값을 썼습니다. 금속 기둥의 간격 40 µm와 나머지 배선의 굵기는 가정입니다.',
      'Detailed dimensions of the 4NP process are not public. The transistors and the thinnest wires use values from the related TSMC N5 family. The 40 µm spacing of the metal posts and the other wire sizes are assumptions.'],
    ['빛의 파장보다 훨씬 작은 세계에는 눈으로 볼 수 있는 색이 없습니다. 배선, 트랜지스터, 원자의 색은 구분하려고 넣었습니다.',
      'Things far smaller than a wavelength of light have no visible color. The colors of the wires, transistors and atoms only tell the parts apart.'],
  ] },
]
export const sources = [
  ['NASA Blue Marble · VIIRS', 'https://nasa-gibs.github.io/gibs-api-docs/', ['지구와 구름 사진', 'Images of the Earth and clouds']],
  ['Copernicus Sentinel-2', 'https://dataspace.copernicus.eu/', ['땅 사진. 2026년 Copernicus Sentinel 데이터를 가공함', 'Land images. Contains modified Copernicus Sentinel data (2026)']],
  ['USDA NAIP (2024)', 'https://naip-usdaonline.hub.arcgis.com/', ['부지 주변의 자세한 땅 사진', 'Detailed land images around the site']],
  ['Supermicro GB200 NVL72', 'https://www.supermicro.com/datasheet/datasheet_SuperCluster_GB200_NVL72.pdf', ['랙의 크기', 'Rack size']],
  ['NVIDIA DGX GB200', 'https://docs.nvidia.com/dgx/dgxgb200-user-guide/hardware.html', ['트레이의 구성', 'Tray contents']],
  ['NVIDIA Blackwell Ultra', 'https://developer.nvidia.com/blog/inside-nvidia-blackwell-ultra-the-chip-powering-the-ai-factory-era', ['연산 다이와 트랜지스터 수', 'Compute dies and transistor count']],
  ['The Register', 'https://www.theregister.com/2025/03/18/nvidia_blackwell_ultra/', ['메모리 수', 'Number of memory stacks']],
  ['SemiAnalysis', 'https://newsletter.semianalysis.com/p/tsmcs-3nm-conundrum-does-it-even', ['TSMC N5 계열의 치수', 'Dimensions of the TSMC N5 family']],
  ['NIST CODATA', 'https://physics.nist.gov/cgi-bin/cuu/Value?asil', ['실리콘 결정의 간격', 'Silicon lattice spacing']],
]

// NASA GIBS 가 써 달라고 한 문장이라 원문 그대로 둠
export const gibs = "We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS)."

export default function FilmLesson({ lang }) {
  const ko = lang === 'ko', l = ko ? 0 : 1
  const [open, setOpen] = useState(false)
  const enterSite3D = useAppStore((s) => s.enterSite3D)
  return <div className="study-example study-film">
    <article>
      <button className="study-film-play" onClick={() => setOpen(true)}>
        <img src="/film/wide.jpg" width="1280" height="720" alt="" />
        <span><Play size={18} aria-hidden="true" />{ko ? '영상 보기' : 'Watch the film'}<small>{ko ? '1분 50초 · 소리 없음' : '1 min 50 s · silent'}</small></span>
      </button>
      <h2>{ko ? '지구에서 실리콘 원자까지 한 번에 들어갑니다' : 'One continuous move from Earth to a silicon atom'}</h2>
      <p>{ko ? '카메라가 텍사스의 차일드레스 캠퍼스로 내려가 데이터홀, 랙, GPU, 트랜지스터를 지나 원자에 닿습니다. 그다음 빠르게 빠져나와 캠퍼스 전경에서 끝납니다. 축척 막대는 카메라 거리로 계산한 값입니다.'
        : 'The camera descends to the Childress campus in Texas, passes through a data hall, a rack, a GPU and a transistor, and reaches the atoms. Then it pulls back quickly and ends on a view of the campus. The scale bar is calculated from the camera distance.'}</p>
      {facts.map((f) => <section key={f.title[1]}>
        <h3>{f.title[l]}</h3>
        <ul>{f.items.map((x) => <li key={x[1]}>{x[l]}</li>)}</ul>
      </section>)}
      <h3>{ko ? '출처' : 'Sources'}</h3>
      <ul>{sources.map(([name, url, what]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{name} ↗</a> {what[l]}</li>)}</ul>
      <p lang="en"><small>{gibs}</small></p>
      <button className="study-visit" onClick={() => enterSite3D('childress')}>{ko ? '차일드레스 3D 화면 열기' : 'Open Childress in 3D'} <ArrowRight size={16} /></button>
    </article>
    {open && createPortal(<Suspense fallback={null}><FilmPlayer onClose={() => setOpen(false)} /></Suspense>, document.body)}
  </div>
}
