// 개발 중에만 loadFeed가 불러온다. 빌드·갱신 스크립트는 원래 스키마를 직접 검증한다.
import { StockFile, NewsFile, NewsKoFile } from './feedSchema.js'
import { SharesFile } from './sharesSchema.js'
import { AnalystsFile } from './analystsSchema.js'
import { MovesFile, PeersFile, ShortFile } from './marketSchema.js'

export const schemas = {
  stock: StockFile, news: NewsFile, 'news-ko': NewsKoFile,
  shares: SharesFile, analysts: AnalystsFile, moves: MovesFile, peers: PeersFile, short: ShortFile,
}
