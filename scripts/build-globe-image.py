#!/usr/bin/env python3
# =============================================================
# build-globe-image.py — 소개 영상 지구본의 겉면 그림을 실제 고도로 굽는 도구
#   만드는 것: public/globe/earth.webp (전 지구) · public/globe/north-america.webp (다가갈 때 쓰는 북미)
#             src/record/globeSource.json (원본 파일 이름·지문·받은 날짜, 밝게 칠한 나라)
#   원본: NOAA NCEI ETOPO 2022 v1, 60초 격자, 지표면(CC0 1.0) — https://doi.org/10.25921/fd45-gt74
#     https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif
#     466 MB 라서 저장소 밖의 새 폴더에 받아 두고 그 경로를 줍니다. 저장소에는 올리지 않습니다.
#   육지와 나라: world-atlas(Natural Earth 50m) · 호수: Natural Earth 50m (먼저 npm run geo:fetch)
#   필요: python3 + Pillow + numpy
#   사용: python3 scripts/build-globe-image.py <ETOPO .tif> <받은 날짜 YYYY-MM-DD>
#   사이트가 새 나라에 생기면 다시 굽습니다 (src/record/globe.test.js 가 알려 줌)
# =============================================================
import hashlib, json, re, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parent.parent
SRC, DAY = Path(sys.argv[1]), sys.argv[2]
WORLD, NORTH = (-180, -90, 180, 90), (-142, 8, -54, 63)   # 서, 남, 동, 북 (북미 칸은 RecordGlobe.jsx 와 같아야 함)
QUALITY = int(sys.argv[3]) if len(sys.argv) > 3 else 82

# ---------- 고도 ----------
# 받은 파일을 읽기 전에 지문을 견줌. NOAA 가 새 판을 내면 내용을 확인한 뒤 이 값을 바꿈
SHA256 = '9d27d4b8ea8e76977e2988bca667d7c8fa68b927355feffcddd6b4875a7fd08e'
with SRC.open('rb') as f: sha = hashlib.file_digest(f, 'sha256').hexdigest()
if sha != SHA256: sys.exit(f'원본 파일의 지문이 다름 — 그림을 만들지 않음\n  받은 파일 {sha}\n  맞는 값   {SHA256}')
grid = Image.open(SRC)
assert grid.size == (21600, 10800), f'60초 격자가 아님: {grid.size}'
Z = np.asarray(grid, dtype='float32')
assert -11500 < float(Z.min()) < -10000 and 8000 < float(Z.max()) < 9000, f'고도 범위가 이상함: {Z.min()} {Z.max()}'
def elevation(box, W, H):
    w, s, e, n = box
    cut = ((w + 180) * 60, (90 - n) * 60, (e + 180) * 60, (90 - s) * 60)
    x0, y0, x1, y1 = map(round, cut)
    return np.asarray(Image.fromarray(Z[y0:y1, x0:x1]).resize((W, H), Image.LANCZOS))

# ---------- 육지·나라·호수 ----------
def countries():
    t = json.loads((ROOT / 'node_modules/world-atlas/countries-50m.json').read_text())
    (sx, sy), (tx, ty) = t['transform']['scale'], t['transform']['translate']
    arcs = [np.cumsum(np.array(a), 0) * (sx, sy) + (tx, ty) for a in t['arcs']]
    ring = lambda ids: np.vstack([(arcs[i] if i >= 0 else arcs[~i][::-1])[(1 if k else 0):] for k, i in enumerate(ids)])
    for g in t['objects']['countries']['geometries']:
        polys = [g['arcs']] if g['type'] == 'Polygon' else g['arcs']
        yield str(g.get('id')), [ring(p[0]) for p in polys]
SITES = [s for f in sorted((ROOT / 'data/companies').glob('*.json')) for s in json.loads(f.read_text())['sites']]
HOME = sorted({s['country'] for s in SITES})
NUM = {k: v for k, v in re.findall(r"\b([A-Z]{2}):\s*'(\d{3})'", (ROOT / 'scripts/iso.mjs').read_text())}
LAND = list(countries())
LAKES = [np.array(r) for f in json.loads((ROOT / 'scripts/.cache/ne_50m_lakes.geojson').read_text())['features'] for p in ([f['geometry']['coordinates']] if f['geometry']['type'] == 'Polygon' else f['geometry']['coordinates']) for r in p[:1]]
def paint(rings, box, W, H, ss=2):
    w, s, e, n = box; im = Image.new('L', (W * ss, H * ss)); d = ImageDraw.Draw(im)
    for r in rings:
        r = r.astype('float64').copy(); j = np.diff(r[:, 0]); r[1:, 0] += np.cumsum(np.where(j > 180, -360, np.where(j < -180, 360, 0)))   # 날짜변경선을 건너는 나라를 펼침
        if abs(r[-1, 0] - r[0, 0]) > 180: r = np.vstack([r, [r[-1, 0], -90], [r[0, 0], -90]])   # 남극
        for k in (-360, 0, 360): d.polygon([((x + k - w) / (e - w) * W * ss, (n - y) / (n - s) * H * ss) for x, y in r], fill=255)
    return np.asarray(im.resize((W, H), Image.LANCZOS)).astype('float32') / 255

# ---------- 음영 ----------
def blur(a, r):
    for ax in (0, 1):
        p = np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in (0, 1)], 'edge').cumsum(ax, dtype='float64')
        k, n = 2 * r + 1, a.shape[ax]
        a = ((np.take(p, range(k, n + k), ax) - np.take(p, range(n), ax)) / k).astype('float32')
    return a
def shade(z, box, exag):   # 지도에서 쓰는 북서쪽 빛. 평지 = 1, 넓은 산줄기와 잔 골짜기를 반씩 섞음
    w, s, e, n = box; H, W = z.shape
    dy = (n - s) / H * 111320; dx = np.maximum((e - w) / W * 111320 * np.cos(np.radians(np.linspace(n, s, H)))[:, None], dy * .12)
    out = 0
    for r, k in ((0, 1), (3, 2.2)):
        q = blur(z, r) if r else z
        gx, gy = np.gradient(q, axis=1) / dx * exag * k, np.gradient(q, axis=0) / dy * exag * k
        out = out + .5 * (.50 * gx + .50 * gy + .707) / np.sqrt(gx ** 2 + gy ** 2 + 1)
    return (out / .707)[..., None]
mix = lambda a, b, k: a + (b - a) * k
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return (t * t * (3 - 2 * t))[..., None]

def bake(box, W, H, name):
    z = elevation(box, W, H); m = 64 if box == WORLD else 0
    if m: z = np.hstack([z[:, -m:], z, z[:, :m]])   # 날짜변경선에서 음영이 끊기지 않게 양 끝을 이어 붙여 계산
    cut = lambda a: a[:, m:m + W]
    span = (box[0] - m * 360 / W, box[1], box[2] + m * 360 / W, box[3])
    land = paint([r for _, rs in LAND for r in rs], box, W, H) * (1 - paint(LAKES, box, W, H))
    home = paint([r for i, rs in LAND if i in {NUM[c] for c in HOME} for r in rs], box, W, H)[..., None]   # 사이트가 있는 나라는 밝은 종이색
    ground = mix(np.array([.800, .775, .705]), np.array([.915, .890, .822]), home)
    ground = mix(ground, ground * np.array([.93, .885, .80]), step(300, 3000, cut(blur(z, max(2, W // 700)))))   # 높은 땅은 조금 짙게. 넓게 흐려 고른 색 경계가 선처럼 보이지 않게
    ground = ground * np.clip(1 + (cut(shade(z, span, 7)) - 1) * 1.15, .45, 1.22)
    sea = mix(np.array([.225, .415, .385]), np.array([.075, .205, .190]), step(.05, .85, (np.clip(-cut(z), 0, 7000) / 7000) ** .6))   # 깊을수록 짙게 (호수는 얕은 바다색)
    sea = sea * np.clip(1 + (cut(shade(z, span, 2.2)) - 1) * 1.1, .6, 1.35)
    out = mix(sea, ground, step(.35, .65, land))
    coast = step(.02, .5, land) * (1 - step(.5, .98, land)); out = mix(out, np.array([.09, .16, .14]), coast * .35)
    path = ROOT / 'public/globe' / name; path.parent.mkdir(exist_ok=True)
    im = Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype('uint8')); im.save(path, quality=QUALITY, method=6)
    print(name, im.size, f'{path.stat().st_size / 1e6:.2f} MB'); return im

if __name__ == '__main__':
    earth = bake(WORLD, 4096, 2048, 'earth.webp')
    north = bake(NORTH, 3520, 2200, 'north-america.webp')
    if len(sys.argv) > 4:   # 화질 비교용 무손실 그림
        earth.save(Path(sys.argv[4]) / 'earth.png'); north.save(Path(sys.argv[4]) / 'north-america.png')
    (ROOT / 'src/record/globeSource.json').write_text(json.dumps({'file': SRC.name, 'sha256': sha, 'downloaded': DAY, 'license': 'CC0-1.0', 'doi': '10.25921/fd45-gt74', 'home': HOME}, indent=2) + '\n')
