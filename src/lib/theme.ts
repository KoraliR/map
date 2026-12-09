import { Map as MapIcon, Sunset, Zap, type LucideIcon } from 'lucide-react';
import type { MapTheme } from '../types';

export interface ThemeMeta {
  key: MapTheme;
  label: string;
  full: string;
  hint: string;
  Icon: LucideIcon;
  swatches: [string, string, string];
}

export const MAP_THEMES: ThemeMeta[] = [
  {
    key: 'classic',
    label: 'Схема',
    full: 'Обычная карта',
    hint: 'Чистая схема города для повседневных планов',
    Icon: MapIcon,
    swatches: ['#e9e2d4', '#9ac7a4', '#78a9d4'],
  },
  {
    key: 'cyberpunk',
    label: 'Найт-Сити',
    full: 'Cyberpunk 2077',
    hint: 'Неон, тьма и сетка ночного города',
    Icon: Zap,
    swatches: ['#0a0a12', '#fcee0a', '#00f0ff'],
  },
  {
    key: 'gta6',
    label: 'Вайс-Сити',
    full: 'GTA 6',
    hint: 'Закат, розовый неон и пальмы Леониды',
    Icon: Sunset,
    swatches: ['#2a1128', '#ff2d78', '#1fe0cf'],
  },
];

export function themeMeta(theme: MapTheme): ThemeMeta {
  return MAP_THEMES.find((item) => item.key === theme) ?? MAP_THEMES[0];
}
