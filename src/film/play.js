// 영상 재생의 규칙 가운데 화면과 무관한 부분 (FilmPlayer 가 씀)
export const FADE = 0.55 // 영상을 걷어 내는 시간(초)
export const WARM = 8    // 끝나기 몇 초 전에 뒤의 3D 를 다시 켤지

// 세워 든 화면은 휴대폰도 태블릿도 세로 영상이 덜 잘림
export const shapeOf = (width, height) => (height > width ? 'tall' : 'wide')

// 받아 볼 순서. 앞의 것을 틀지 못하면 다음 것
//   files = { av1: 크고 선명, h264: AV1 을 못 트는 기기, small: 느린 연결·데이터 절약 }
export function filesFor(files, { av1 = false, slow = false } = {}) {
  if (slow) return [files.small, files.h264]
  return av1 ? [files.av1, files.h264, files.small] : [files.h264, files.small]
}
export const slowLine = (c) => !!c && (!!c.saveData || /2g|3g/.test(c.effectiveType ?? ''))

// AV1 을 끊김 없이 틀 수 있는 기기인지. smooth 는 그 브라우저의 지난 재생 기록으로 정해져서, 전용 회로가 있는 기기(powerEfficient)도
//   바쁠 때 한 번 끊기면 false 가 됨 → 둘 중 하나면 틂. 물어볼 수 없으면 틀 수 있다는 답만 믿음
export async function smoothAv1({ width, height }, nav = navigator, probe = () => document.createElement('video')) {
  const contentType = 'video/mp4; codecs="av01.0.12M.10"'
  try {
    const r = await nav.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType, width, height, bitrate: 4e6, framerate: 30 } })
    return r.supported && (r.smooth || r.powerEfficient)
  } catch { return !!probe().canPlayType(contentType) }
}

// 재생 중 매 장: 'warm' 3D 를 켜고 맞출 때 | 'land' 이어 줄 때 | null
//   live = 끝에서 3D 로 이어 주는지. 아니면(Study) 끝까지 튼 뒤 닫음
export function cue(t, end, { ended = false, live = true } = {}) {
  if (ended || (live && t >= end - FADE)) return 'land'
  return live && t > end - WARM ? 'warm' : null
}
