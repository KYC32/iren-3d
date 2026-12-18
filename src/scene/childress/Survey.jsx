import { Model } from './Model.jsx'
import { survey } from './commonGround.js'

const stakes = survey()

export function Survey() {
  return <Model shape={stakes}/>
}
