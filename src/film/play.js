// 영상 재생의 규칙 가운데 화면과 무관한 부분 (FilmPlayer 가 씀)
export const FADE = 0.55 // 영상을 걷어 내는 시간(초)
export const WARM = 8    // 끝나기 몇 초 전에 뒤의 3D 를 다시 켤지

// 세워 든 화면은 휴대폰도 태블릿도 세로 영상이 덜 잘림
export const shapeOf = (width, height) => (height > width ? 'tall' : 'wide')

// 받아 볼 순서. 앞의 것을 틀지 못하면 다음 것
//   files = { av1: 크고 선명, hevc: 절반 크기. AV1 을 끊김 없이 못 트는 사파리·아이폰과 느린 연결 }
export const filesFor = (files, { av1 = false, slow = false } = {}) => (av1 && !slow ? [files.av1, files.hevc] : [files.hevc, files.av1])
export const slowLine = (c) => !!c && (!!c.saveData || /2g|3g/.test(c.effectiveType ?? ''))

const CODECS = ['av01.0.12M.10', 'hvc1.1.6.L120.B0'] // 올린 파일의 형식 (AV1, HEVC)
// AV1 을 끊김 없이 틀 수 있는 기기인지. smooth 는 그 브라우저의 지난 재생 기록으로 정해져서, 전용 회로가 있는 기기(powerEfficient)도
//   바쁠 때 한 번 끊기면 false 가 됨 → 둘 중 하나면 틂. 물어볼 수 없으면 틀 수 있다는 답만 믿음
export async function smoothAv1({ width, height }, nav = navigator, probe = () => document.createElement('video')) {
  const contentType = `video/mp4; codecs="${CODECS[0]}"`
  try {
    const r = await nav.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType, width, height, bitrate: 4e6, framerate: 30 } })
    return r.supported && (r.smooth || r.powerEfficient)
  } catch { return !!probe().canPlayType(contentType) }
}

// 두 형식 모두 틀지 못하는 브라우저인지 (다시 시도해도 소용없으므로 안내를 따로 함)
export const playsNone = (probe = () => document.createElement('video')) => { const v = probe(); return CODECS.every((c) => !v.canPlayType(`video/mp4; codecs="${c}"`)) }

// 영상이 덮은 동안 뒤의 3D 를 쉬게 할지
//   show: null 아직 덮는 중 | 'still' 단계별 보기 | 'play' 재생, warm: 끝을 맞추려고 3D 를 켜 둔 구간, left: 나가는 중이거나 닫힘
export const rests = ({ show = null, warm = false, paused = false, left = false }) => !left && (show === 'still' || (show === 'play' && (!warm || paused)))
// 바뀐 것만 받아 두고, 쉴지가 달라질 때만 send(쉼) 를 부름
export function rester(send) {
  let now = {}, resting = false
  return (change) => { now = { ...now, ...change }; const want = rests(now); if (want !== resting) { resting = want; send(want) } }
}

// 재생 중 매 장: 'warm' 3D 를 켜고 맞출 때 | 'land' 이어 줄 때 | null
//   live = 끝에서 3D 로 이어 주는지. 아니면(Study) 끝까지 튼 뒤 닫음
export function cue(t, end, { ended = false, live = true } = {}) {
  if (ended || (live && t >= end - FADE)) return 'land'
  return live && t > end - WARM ? 'warm' : null
}
