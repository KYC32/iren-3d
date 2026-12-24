// 영상 위 자막 계산 (화면과 무관한 부분). 자료는 film.json 의 cut.captions — 영상을 만든 카메라 길에서 뽑은 값
const clamp = (x) => Math.min(1, Math.max(0, x))
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
// 영상이 화면을 꽉 채울 때(cover, 가운데) 화면에서 차지하는 자리
export function coverBox(W, H, aspect) { const w = Math.max(W, H * aspect), h = w / aspect; return { x: (W - w) / 2, y: (H - h) / 2, w, h } }
// t: [보이기 시작, 다 보임, 흐려지기 시작, 사라짐]
export const alphaAt = ([a, b, c, d], t) => (t <= a || t >= d ? 0 : smooth(a, b, t) * (1 - smooth(c, d, t)))
const at = ({ fps, v }, t) => { const x = Math.min(v.length - 1, Math.max(0, t * fps)), i = Math.min(v.length - 2, Math.floor(x)); return v[i] + (v[i + 1] - v[i]) * (x - i) }
// 축척 막대: 10의 거듭제곱 길이 가운데 화면에 알맞은 것. 바뀌는 순간에는 두 막대가 겹치고, 글자는 겹치지 않게 반쯤 지나서 나타남
export function bars(data, t, videoHeight, shortest) {
  const ppm = 10 ** at(data.scale, t) * videoHeight, e = Math.ceil(Math.log10(shortest / ppm) - 0.12) + 0, all = 1 - smooth(...data.off, t)
  return [e, e + 1].map((n) => { const px = 10 ** n * ppm, a = smooth(shortest * 0.8, shortest * 1.12, px) * (1 - smooth(shortest * 8, shortest * 11.2, px)); return { n, px, line: a * all, text: Math.max(0, 2 * a - 1) * all } })
}
export function lengthText(units, n, lang) {
  const m = 10 ** n, u = units.find((k) => m >= k[0] * 0.999) ?? units.at(-1), v = m / u[0]
  return `${(v >= 1 ? Math.round(v) : +v.toPrecision(1)).toLocaleString('en-US')} ${u[1][lang === 'en' ? 1 : 0]}`
}
// 이름표가 가리키는 곳 (영상 안 0..1) 과 진하기
export function tagAt(tag, t) {
  const x = (t - tag.t0) * tag.fps, i = Math.floor(x); if (x < 0 || i >= tag.at.length - 1) return null
  const p = tag.at[i], q = tag.at[i + 1], k = x - i, a = p[2] + (q[2] - p[2]) * k
  if (a < 0.01) return null
  return p[2] && q[2] ? { x: p[0] + (q[0] - p[0]) * k, y: p[1] + (q[1] - p[1]) * k, a } : { x: (p[2] ? p : q)[0], y: (p[2] ? p : q)[1], a }
}
// 이름표 글자를 놓을 쪽: 보이는 동안 글자가 화면 안에 더 오래 들어가는 쪽으로 한 번만 정함 (중간에 옮겨 가지 않게)
const leadOf = (off, box, tall) => Math.max(18, Math.abs(off[0]) * box.h * (tall ? 0.5 : 1))
const room = (s, X, lead, width, W, edge) => (s > 0 ? W - edge.side - (X + lead + 20 + width) : X - lead - 20 - width - edge.side)
export function sideOf(tag, box, W, width, edge, tall) {
  const lead = leadOf(tag.off, box, tall), want = Math.sign(tag.off[0]) || 1
  const score = (s) => tag.at.reduce((n, [x, , a]) => n + (room(s, box.x + x * box.w, lead, width, W, edge) >= 0 ? a : 0), 0)
  return score(want) >= score(-want) * 0.9 ? want : -want
}
// 화면 가장자리에 닿거나 글자가 들어갈 자리가 없어지면 서서히 사라짐
export function placeTag(p, off, box, W, H, width, edge, tall, s) {
  const X = box.x + p.x * box.w, Y = box.y + p.y * box.h, lead = leadOf(off, box, tall), y = Math.max(edge.top, Y + off[1] * box.h), soft = 0.07 * W
  const x = s > 0 ? Math.min(X + lead, W - edge.side - 20 - width) : Math.max(X - lead, edge.side + 20 + width)
  const a = smooth(0.012 * W, soft, X) * (1 - smooth(W - soft, 0.988 * W, X)) * smooth(0.012 * H, 0.08 * H, Y) * (1 - smooth(0.92 * H, 0.988 * H, Y)) * smooth(-soft - lead, -lead * 0.6, room(s, X, lead, width, W, edge))
  return { X, Y, x, y, s, a: p.a * a }
}
