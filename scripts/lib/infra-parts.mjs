import { createHash } from 'node:crypto'

// 같은 날짜에도 정정이 가능하다. 자료와 분할 방식 모두 버전에 반영한다.
export function splitInfra(infra) {
  const version = '1-' + createHash('sha256').update(JSON.stringify(infra)).digest('hex')
  const { changelog = [], ...data } = infra
  return {
    summary: { version, historyLength: changelog.length, data },
    history: { version, data: changelog },
  }
}
