// PART 12 inputs from the repository data, for golden tests and the bench. Node only.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { hallPartsFromGlb } from './hall.mjs'
export { collectParts } from './hall.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))
export const hqFile = () => readJson('public/data/hq-city.json')

export async function hallParts() {
  const glb = gunzipSync(readFileSync(resolve(root, 'public/models/horizon-hall.glb.gz')))
  return hallPartsFromGlb(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength))
}
