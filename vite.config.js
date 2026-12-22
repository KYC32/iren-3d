// Vite 설정 파일
// - React 플러그인만 켜면 JSX를 바로 쓸 수 있습니다.
// - Vercel 루트 배포라 base 경로는 기본값('/')을 그대로 둡니다.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { trimMaplibreCss } from './scripts/lib/maplibre-css.mjs'

// Study의 GPU 랙 그림을 rack.html 의 <!-- rack --> 자리에 끼워 넣음
//   그림은 scripts/anatomy/rack/build.mjs 가 만든 src/boot/rack.html (SVG + 작은 스크립트, 지도 코드와 별개)
//   JS 번들이 아니라 HTML 에 들어가므로 번들 예산(check-size)과 무관하고, 받자마자 그려짐
const bootFigure = () => ({
  name: 'boot-figure',
  transformIndexHtml: (html) => html.replace('<!-- rack -->', () => readFileSync(new URL('./src/boot/rack.html', import.meta.url), 'utf8')),
})

// maplibre-gl.css 에서 이 앱이 만들지 않는 컨트롤(로고·내 위치·전체화면 등)의 규칙을 뺌 → 실제 지도 첫 화면 CSS 가 가벼워짐
//   무엇을 빼는지, 새 컨트롤을 쓸 때 할 일은 scripts/lib/maplibre-css.mjs 맨 위 설명 참고
const maplibreCssLite = () => ({
  name: 'maplibre-css-lite',
  enforce: 'pre', // Vite 가 CSS 를 처리하기 전에 원본 글자 그대로를 받아서 고침 (개발 서버에서도 똑같이)
  transform: (code, id) => (id.split('?')[0].endsWith('/maplibre-gl/dist/maplibre-gl.css') ? trimMaplibreCss(code) : null),
})

export default defineConfig({
  plugins: [react(), bootFigure(), maplibreCssLite()],
  build: {
    manifest: true, // 번들 검사에서 동적 3D 진입점까지 합산
    rolldownOptions: {
      input: ['index.html', 'rack.html'],
      output: {
        codeSplitting: {
          groups: [
            // 본사와 캠퍼스가 함께 쓰는 모델 모듈만 묶고, Three·React 의존성은 기존 청크에 둔다.
            { name: 'shared-kit', test: /src[\\/]scene[\\/]childress[\\/](?:mesh\.js|Model\.jsx|regionalPlants\.js|vegetationLod\.js)$/, priority: 3, includeDependenciesRecursively: false },
            { name: 'three-core', test: /node_modules[\\/]three[\\/]build[\\/]three\.core\.js$/, priority: 2 },
            // three/examples(GLTFLoader 등)는 빼서, 쓰는 화면을 지연 로딩할 때 함께 받게 (첫 3D 지도 예산에 안 들어가게)
            { name: 'three-renderer', test: /node_modules[\\/]three[\\/](?!examples[\\/])/, priority: 1 },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node', // 순수 함수(layoutCampus 등) 테스트만 돌리므로 node 환경이면 충분
  },
})
