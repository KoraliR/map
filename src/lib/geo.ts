import type { MapTheme } from '../types';

export const MOSCOW_CENTER: [number, number] = [55.7558, 37.6173];
export const MOSCOW_ZOOM = 11;

interface TileConfig {
  base: string;
  labels?: string;
  attribution: string;
}

export const TILE_LAYERS: Record<MapTheme, TileConfig> = {
  classic: {
    base: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
  },
  cyberpunk: {
    base: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    labels:
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noreferrer">Esri</a> — Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
  },
  gta6: {
    base: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noreferrer">Esri</a> — Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
  },
};

const COVER_TILES: Record<MapTheme, string> = {
  classic: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  cyberpunk:
    'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
  gta6: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
};

/** A single 256px raster tile centered on the coordinates — used for card covers. */
export function staticTileUrl(lat: number, lng: number, zoom: number, theme: MapTheme = 'classic'): string {
  const n = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return COVER_TILES[theme].replace('{z}', String(zoom)).replace('{x}', String(x)).replace('{y}', String(y));
}

export interface GeocodeResult {
  label: string;
  full: string;
  lat: number;
  lng: number;
}

interface NominatimItem {
  display_name?: string;
  lat?: string;
  lon?: string;
}

export async function geocodeAddress(query: string): Promise<GeocodeResult[]> {
  const clean = query.trim();
  if (clean.length < 3) return [];
  const params = new URLSearchParams({
    format: 'jsonv2',
    limit: '5',
    'accept-language': 'ru',
    q: clean,
    viewbox: '37.25,55.95,38.05,55.45',
    bounded: '1',
  });
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error('Геокодер недоступен');
  const items = (await res.json()) as NominatimItem[];
  return items
    .filter((item) => item.lat && item.lon && item.display_name)
    .map((item) => {
      const parts = (item.display_name ?? '').split(',').map((p) => p.trim());
      return {
        label: parts.slice(0, 2).join(', '),
        full: item.display_name ?? '',
        lat: Number(item.lat),
        lng: Number(item.lon),
      };
    })
    .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));
}
