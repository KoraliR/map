import L from 'leaflet';
import { TILE_LAYERS } from './geo';
import type { MapTheme } from '../types';

/**
 * Builds the tile stack for a theme. The cyberpunk map uses an Esri dark
 * canvas plus a transparent labels layer on top.
 */
export function createThemeTileLayers(theme: MapTheme): L.TileLayer[] {
  const config = TILE_LAYERS[theme];
  const base = L.tileLayer(config.base, {
    minZoom: 3,
    maxZoom: 19,
    attribution: config.attribution,
    className: `map-tiles map-tiles--${theme}`,
    zIndex: 1,
  });
  const layers = [base];

  if (config.labels) {
    layers.push(
      L.tileLayer(config.labels, {
        minZoom: 3,
        maxZoom: 19,
        attribution: '',
        className: 'map-labels',
        zIndex: 2,
        opacity: 0.95,
      }),
    );
  }

  return layers;
}
