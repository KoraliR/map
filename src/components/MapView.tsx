import { createElement, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { renderToStaticMarkup } from 'react-dom/server';
import { Plus, WifiOff } from 'lucide-react';
import { categoryMeta } from '../lib/categories';
import { formatEventDate } from '../lib/dates';
import { MOSCOW_CENTER, MOSCOW_ZOOM } from '../lib/geo';
import { createThemeTileLayers } from '../lib/mapTiles';
import type { MapTheme, Place } from '../types';

export interface MapFocus {
  placeId: string;
  lat: number;
  lng: number;
  nonce: number;
}

interface MapViewProps {
  mapId: string;
  places: Place[];
  theme: MapTheme;
  selectedId: string | null;
  focus: MapFocus | null;
  canEdit: boolean;
  onSelect: (place: Place) => void;
  onEdit: (place: Place) => void;
  onToggle: (place: Place) => void;
  onAdd: () => void;
}

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char,
  );

function popupHtml(place: Place, canEdit: boolean): string {
  const meta = categoryMeta(place.category);
  const visited = place.status === 'visited';
  const date = formatEventDate(place.eventAt);
  return `
    <div class="pp">
      <div class="pp__top">
        <span class="pp__cat" style="--cat:${meta.color}">${escapeHtml(meta.short)}</span>
        <span class="pp__status pp__status--${place.status}">${visited ? 'Посещено' : 'В планах'}</span>
      </div>
      <h3 class="pp__title">${escapeHtml(place.name)}</h3>
      ${place.description ? `<p class="pp__desc">${escapeHtml(place.description)}</p>` : ''}
      ${
        place.address || date
          ? `<div class="pp__meta">
               ${place.address ? `<span>${escapeHtml(place.address)}</span>` : ''}
               ${date ? `<span class="pp__date">${escapeHtml(date)}</span>` : ''}
             </div>`
          : ''
      }
      ${
        canEdit
          ? `<div class="pp__actions">
               <button type="button" class="pp__btn pp__btn--ghost" data-action="toggle">${
                 visited ? 'Вернуть в план' : 'Отметить посещённым'
               }</button>
               <button type="button" class="pp__btn pp__btn--primary" data-action="edit">Изменить</button>
             </div>`
          : ''
      }
    </div>`;
}

function markerHtml(place: Place, active: boolean): string {
  const meta = categoryMeta(place.category);
  const svg = renderToStaticMarkup(createElement(meta.Icon, { size: 14, strokeWidth: 2.3 }));
  const visited = place.status === 'visited';
  return `<div class="mk ${visited ? 'mk--visited' : 'mk--planned'} ${active ? 'is-active' : ''}" style="--cat:${meta.color}">
      <span class="mk__pulse"></span>
      <span class="mk__pin"><span class="mk__icon">${svg}</span></span>
    </div>`;
}

export function MapView({
  mapId,
  places,
  theme,
  selectedId,
  focus,
  canEdit,
  onSelect,
  onEdit,
  onToggle,
  onAdd,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer[]>([]);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef(new Map<string, L.Marker>());
  const lastFitRef = useRef<string | null>(null);
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const callbacksRef = useRef({ onSelect, onEdit, onToggle, canEdit });
  callbacksRef.current = { onSelect, onEdit, onToggle, canEdit };

  const [hud, setHud] = useState({ lat: MOSCOW_CENTER[0], lng: MOSCOW_CENTER[1], zoom: MOSCOW_ZOOM });
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const map = L.map(container, {
      center: MOSCOW_CENTER,
      zoom: MOSCOW_ZOOM,
      zoomControl: false,
      attributionControl: true,
      minZoom: 3,
      maxZoom: 19,
      worldCopyJump: true,
    });
    mapRef.current = map;

    L.control.zoom({ position: 'topright' }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false, maxWidth: 110 }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);

    const pane = map.createPane('atmosphere');
    pane.style.zIndex = '250';
    pane.style.pointerEvents = 'none';
    pane.innerHTML =
      '<div class="map-atmos"><span class="map-atmos__grid"></span><span class="map-atmos__scan"></span><span class="map-atmos__glow"></span><span class="map-atmos__sun"></span><span class="map-atmos__frame"></span></div>';

    const updateHud = () => {
      const center = map.getCenter();
      setHud({ lat: center.lat, lng: center.lng, zoom: map.getZoom() });
    };
    map.on('moveend', updateHud);
    map.on('zoomend', updateHud);
    updateHud();

    const resize = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    resize.observe(container);
    const timer = window.setTimeout(() => map.invalidateSize({ animate: false }), 150);

    return () => {
      window.clearTimeout(timer);
      resize.disconnect();
      map.remove();
      mapRef.current = null;
      tileRef.current = [];
      layerRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const layer of tileRef.current) map.removeLayer(layer);
    setOffline(false);
    let errors = 0;
    const layers = createThemeTileLayers(theme);
    for (const layer of layers) {
      layer.on('tileerror', () => {
        errors += 1;
        if (errors >= 4) setOffline(true);
      });
      layer.on('tileload', () => {
        errors = 0;
        setOffline(false);
      });
      layer.addTo(map);
    }
    tileRef.current = layers;
    return () => {
      for (const layer of layers) {
        if (mapRef.current) map.removeLayer(layer);
      }
      if (tileRef.current === layers) tileRef.current = [];
    };
  }, [theme]);

  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();
    markersRef.current.clear();

    for (const place of places) {
      const icon = L.divIcon({
        className: 'mk-wrap',
        html: markerHtml(place, place.id === selectedRef.current),
        iconSize: [34, 42],
        iconAnchor: [17, 37],
        popupAnchor: [0, -32],
      });
      const marker = L.marker([place.lat, place.lng], {
        icon,
        title: place.name,
        alt: place.name,
        riseOnHover: true,
      });
      marker.bindPopup(popupHtml(place, canEdit), {
        className: 'place-popup',
        maxWidth: 300,
        minWidth: 240,
        closeButton: true,
        autoPanPadding: [30, 30],
        offset: [0, 4],
      });
      marker.on('click', () => callbacksRef.current.onSelect(place));
      marker.on('popupopen', (event) => {
        const node = event.popup.getElement();
        if (!node) return;
        node
          .querySelector<HTMLButtonElement>('[data-action="edit"]')
          ?.addEventListener('click', () => callbacksRef.current.onEdit(place));
        node
          .querySelector<HTMLButtonElement>('[data-action="toggle"]')
          ?.addEventListener('click', () => callbacksRef.current.onToggle(place));
      });
      marker.addTo(group);
      markersRef.current.set(place.id, marker);
    }
  }, [places, theme, canEdit]);

  useEffect(() => {
    markersRef.current.forEach((marker, id) => {
      const element = marker.getElement();
      element?.querySelector('.mk')?.classList.toggle('is-active', id === selectedId);
    });
    if (selectedId) {
      const marker = markersRef.current.get(selectedId);
      if (marker && !marker.isPopupOpen()) marker.openPopup();
    }
  }, [selectedId]);

  useEffect(() => {
    if (!focus) return;
    const map = mapRef.current;
    if (!map) return;
    map.invalidateSize({ animate: false });
    if (map.getSize().x === 0) return;
    map.flyTo([focus.lat, focus.lng], Math.max(map.getZoom(), 15), { duration: 0.75 });
    const timer = window.setTimeout(() => {
      markersRef.current.get(focus.placeId)?.openPopup();
    }, 620);
    return () => window.clearTimeout(timer);
  }, [focus]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (lastFitRef.current === mapId) return;
    lastFitRef.current = mapId;
    map.invalidateSize({ animate: false });
    if (places.length === 0) {
      map.setView(MOSCOW_CENTER, MOSCOW_ZOOM, { animate: false });
      return;
    }
    const bounds = L.latLngBounds(places.map((place) => [place.lat, place.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [54, 54], maxZoom: 13, animate: false });
  }, [mapId, places]);

  return (
    <div className="map-view" data-theme={theme}>
      <div ref={containerRef} className="map-canvas" />
      <div className="map-hud">
        <span className="map-hud__live">
          <i /> LIVE
        </span>
        <span className="map-hud__coord">
          {hud.lat.toFixed(4)}° N · {hud.lng.toFixed(4)}° E
        </span>
        <span className="map-hud__zoom">ZOOM {hud.zoom}</span>
      </div>

      <div className="map-legend">
        <span className="map-legend__item">
          <i className="map-legend__dot map-legend__dot--planned" /> в планах
        </span>
        <span className="map-legend__item">
          <i className="map-legend__dot map-legend__dot--visited" /> посещено
        </span>
      </div>

      {offline ? (
        <div className="map-offline">
          <WifiOff size={14} /> Подложка карты не загрузилась — проверьте интернет
        </div>
      ) : null}

      {canEdit ? (
        <button className="map-fab" onClick={onAdd}>
          <Plus size={18} />
          <span>Добавить место</span>
        </button>
      ) : null}
    </div>
  );
}
