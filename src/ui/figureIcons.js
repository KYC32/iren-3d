// =============================================================
// figureIcons.js — 그림마다 단추 아이콘 (전력 경로 = 플러그, 액체냉각 홀 = 물방울, 변전소부터 보는 그림 = 전신주)
// =============================================================
import { PlugZap, Droplets, UtilityPole } from 'lucide-react'

const FIGURE_ICON = { 'power-block': PlugZap, 'horizon-hall': Droplets, 'sweetwater-1': UtilityPole }
export const figureIcon = (name) => FIGURE_ICON[name] ?? PlugZap   // 모르는 그림이면 플러그
