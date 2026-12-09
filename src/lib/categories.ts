import {
  Binoculars,
  Building2,
  Footprints,
  Landmark,
  MapPin,
  Palette,
  PartyPopper,
  ShoppingBag,
  Trees,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import type { Category } from '../types';

export interface CategoryMeta {
  label: string;
  short: string;
  Icon: LucideIcon;
  color: string;
}

export const CATEGORY_META: Record<Category, CategoryMeta> = {
  landmark: { label: 'Достопримечательность', short: 'Место', Icon: Landmark, color: '#ffd166' },
  park: { label: 'Парк', short: 'Парк', Icon: Trees, color: '#7ee081' },
  museum: { label: 'Музей', short: 'Музей', Icon: Building2, color: '#c39bff' },
  food: { label: 'Еда', short: 'Еда', Icon: UtensilsCrossed, color: '#ff9d5c' },
  culture: { label: 'Культура', short: 'Культура', Icon: Palette, color: '#ff7eb6' },
  viewpoint: { label: 'Вид', short: 'Вид', Icon: Binoculars, color: '#5ad1ff' },
  walk: { label: 'Прогулка', short: 'Прогулка', Icon: Footprints, color: '#8fe3c0' },
  shopping: { label: 'Шоппинг', short: 'Шоппинг', Icon: ShoppingBag, color: '#f6a6ff' },
  event: { label: 'Событие', short: 'Событие', Icon: PartyPopper, color: '#ff6b6b' },
  other: { label: 'Другое', short: 'Другое', Icon: MapPin, color: '#aab4c3' },
};

export const CATEGORY_KEYS = Object.keys(CATEGORY_META) as Category[];

export function categoryMeta(category: string): CategoryMeta {
  return CATEGORY_META[category as Category] ?? CATEGORY_META.other;
}
