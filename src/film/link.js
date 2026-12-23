// 영상 화면(FilmPlayer)과 3D 장면(FilmSync)이 함께 보는 값. 매 프레임 바뀌므로 React 상태로 두지 않음
//   clock : 장면 시계를 맞출 시각(초)을 주는 함수. null 이면 장면 시계가 스스로 흐름
//   pose  : 영상 마지막 장면의 카메라 { p, q, aspect }. null 이면 카메라를 건드리지 않음
//   k     : 1 = 영상 카메라, 0 = 사이트의 처음 시점
//   frames: 3D 가 그린 장 수 (다시 켠 뒤 실제로 그렸는지 확인)
export const link = { clock: null, pose: null, k: () => 1, frames: 0 }
export const reset = () => Object.assign(link, { clock: null, pose: null, k: () => 1 })
// 화면을 가득 채우려고 영상을 키운 만큼 3D 도 확대 (화면이 영상보다 넓적할 때만 위아래가 잘림)
export const coverZoom = (screenAspect, filmAspect) => Math.max(1, screenAspect / filmAspect)
