// Diagnostic build helper: wrap the useFrame a module imports from @react-three/fiber
// so each callback is timed under its source-file label (scripts/cost/probe.js).
// `import { a, useFrame, b } from '@react-three/fiber'` → raw import plus a labelled local useFrame.
const fiberImport = /import\s*\{([^}]*)\}\s*from\s*['"]@react-three\/fiber['"]/
export function labelUseFrame(code, label) {
  const m = code.match(fiberImport)
  if (!m || !/\buseFrame\b/.test(m[1])) return null
  const specifiers = m[1].replace(/\buseFrame\b/, 'useFrame as __costUseFrame')
  const local = `\nconst useFrame = (callback, priority) => __costUseFrame(window.__cost.wrap(${JSON.stringify(label)}, callback), priority)\n`
  const end = m.index + m[0].length
  return code.slice(0, m.index) + m[0].replace(m[1], specifiers) + local + code.slice(end)
}
