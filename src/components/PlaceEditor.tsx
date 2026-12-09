import { useEffect, useRef, useState, type FormEvent } from 'react';
import L from 'leaflet';
import {
  Calendar,
  Check,
  Clock,
  LocateFixed,
  MapPin,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import { CATEGORY_KEYS, categoryMeta } from '../lib/categories';
import { toDatetimeLocal } from '../lib/dates';
import { MOSCOW_CENTER, geocodeAddress, type GeocodeResult } from '../lib/geo';
import { createThemeTileLayers } from '../lib/mapTiles';
import type { Category, MapTheme, Place, PlaceInput, PlaceStatus } from '../types';
import { Modal, Spinner } from './ui';

/* ------------------------------------------------------------------ */
/* Location picker                                                     */
/* ------------------------------------------------------------------ */

function LocationPicker({
  lat,
  lng,
  theme,
  onPick,
}: {
  lat: number | null;
  lng: number | null;
  theme: MapTheme;
  onPick: (lat: number, lng: number, label?: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer[]>([]);
  const markerRef = useRef<L.Marker | null>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [geoError, setGeoError] = useState('');

  const ensureMarker = (latitude: number, longitude: number) => {
    const map = mapRef.current;
    if (!map) return;
    if (markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      return;
    }
    const icon = L.divIcon({
      className: 'pick-wrap',
      html: '<span class="pick-pin"><span></span></span>',
      iconSize: [26, 34],
      iconAnchor: [13, 32],
    });
    const marker = L.marker([latitude, longitude], { icon, draggable: true }).addTo(map);
    marker.on('dragend', () => {
      const point = marker.getLatLng();
      pickRef.current(point.lat, point.lng);
    });
    markerRef.current = marker;
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const start = lat !== null && lng !== null ? ([lat, lng] as [number, number]) : MOSCOW_CENTER;
    const map = L.map(container, {
      center: start,
      zoom: lat !== null ? 15 : 11,
      zoomControl: false,
      attributionControl: false,
      minZoom: 3,
      maxZoom: 19,
    });
    mapRef.current = map;
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    map.on('click', (event: L.LeafletMouseEvent) => {
      ensureMarker(event.latlng.lat, event.latlng.lng);
      pickRef.current(event.latlng.lat, event.latlng.lng);
    });
    if (lat !== null && lng !== null) ensureMarker(lat, lng);

    const resize = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    resize.observe(container);
    const timer = window.setTimeout(() => map.invalidateSize({ animate: false }), 180);

    return () => {
      window.clearTimeout(timer);
      resize.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      tileRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const layer of tileRef.current) map.removeLayer(layer);
    const layers = createThemeTileLayers(theme);
    for (const layer of layers) layer.addTo(map);
    tileRef.current = layers;
    return () => {
      for (const layer of layers) {
        if (mapRef.current) map.removeLayer(layer);
      }
      if (tileRef.current === layers) tileRef.current = [];
    };
  }, [theme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || lat === null || lng === null) return;
    ensureMarker(lat, lng);
    map.setView([lat, lng], Math.max(map.getZoom(), 15), { animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng]);

  const runSearch = async (event?: FormEvent) => {
    event?.preventDefault();
    const clean = query.trim();
    if (clean.length < 3) {
      setGeoError('Введите хотя бы 3 символа');
      return;
    }
    setSearching(true);
    setGeoError('');
    setResults([]);
    try {
      const found = await geocodeAddress(clean);
      if (found.length === 0) {
        setGeoError('Ничего не нашлось. Поставьте точку на карте вручную.');
      }
      setResults(found);
    } catch {
      setGeoError('Поиск адреса недоступен. Поставьте точку на карте вручную.');
    } finally {
      setSearching(false);
    }
  };

  const locateMe = () => {
    if (!navigator.geolocation) {
      setGeoError('Браузер не поддерживает геолокацию');
      return;
    }
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        pickRef.current(latitude, longitude);
      },
      () => setGeoError('Не удалось определить местоположение'),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <div className="locator">
      <div className="locator__label">
        <MapPin size={13} />
        <span>Точка на карте</span>
        <em>клик или перетащите маркер</em>
      </div>

      <form className="locator__search" onSubmit={runSearch}>
        <Search size={14} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Найти адрес или место"
          aria-label="Поиск адреса"
        />
        <button type="submit" className="locator__search-btn" disabled={searching}>
          {searching ? <Spinner size={14} /> : 'Найти'}
        </button>
      </form>

      {geoError ? <div className="locator__error">{geoError}</div> : null}

      {results.length > 0 ? (
        <div className="locator__results">
          {results.map((result) => (
            <button
              key={`${result.lat}-${result.lng}`}
              type="button"
              className="locator__result"
              onClick={() => {
                pickRef.current(result.lat, result.lng, result.label);
                setQuery(result.label);
                setResults([]);
              }}
            >
              <MapPin size={13} />
              <span>
                <strong>{result.label}</strong>
                <em>{result.full}</em>
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="locator__map-wrap">
        <div ref={containerRef} className="locator__map" data-theme={theme} />
        <button type="button" className="locator__locate" onClick={locateMe} title="Моё местоположение">
          <LocateFixed size={15} />
        </button>
        <span className="locator__attrib">© OpenStreetMap · Esri</span>
      </div>

      <div className={`locator__coords ${lat === null ? 'is-empty' : ''}`}>
        {lat !== null && lng !== null ? (
          <>
            <span>{lat.toFixed(5)}° N</span>
            <span>{lng.toFixed(5)}° E</span>
          </>
        ) : (
          'Поставьте точку на карте, чтобы сохранить место'
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Place editor                                                        */
/* ------------------------------------------------------------------ */

export function PlaceEditorModal({
  mapId,
  mapName,
  theme,
  initial,
  onClose,
  onSaved,
  onDeleted,
  notify,
}: {
  mapId: string;
  mapName: string;
  theme: MapTheme;
  initial: Place | null;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
  notify: (message: string, kind?: 'success' | 'error' | 'info') => void;
}) {
  const editing = Boolean(initial);
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [category, setCategory] = useState<Category>(initial?.category ?? 'landmark');
  const [status, setStatus] = useState<PlaceStatus>(initial?.status ?? 'planned');
  const [address, setAddress] = useState(initial?.address ?? '');
  const [lat, setLat] = useState<number | null>(initial?.lat ?? null);
  const [lng, setLng] = useState<number | null>(initial?.lng ?? null);
  const [eventDate, setEventDate] = useState(toDatetimeLocal(initial?.eventAt));
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [hoverRating, setHoverRating] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const pick = (latitude: number, longitude: number, label?: string) => {
    setLat(latitude);
    setLng(longitude);
    if (label) setAddress(label);
  };

  const submit = async () => {
    setError('');
    if (!name.trim()) {
      setError('Придумайте название месту');
      return;
    }
    if (lat === null || lng === null) {
      setError('Поставьте точку на карте справа');
      return;
    }
    if (category === 'event' && !eventDate) {
      setError('Для события укажите дату и время');
      return;
    }

    const payload: PlaceInput = {
      name: name.trim(),
      description: description.trim(),
      category,
      status,
      address: address.trim(),
      lat,
      lng,
      eventAt: eventDate || null,
      rating: status === 'visited' && rating > 0 ? rating : null,
    };

    setSaving(true);
    try {
      if (initial) {
        await api.updatePlace(initial.id, payload);
        notify('Место обновлено', 'success');
      } else {
        await api.createPlace(mapId, payload);
        notify('Место добавлено на карту', 'success');
      }
      onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось сохранить место');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!initial) return;
    setDeleting(true);
    setError('');
    try {
      await api.deletePlace(initial.id);
      notify('Место удалено', 'info');
      onDeleted();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось удалить место');
      setDeleting(false);
    }
  };

  const footer = (
    <div className="modal-actions">
      <div className="modal-actions__left">
        {editing ? (
          confirmDelete ? (
            <span className="inline-confirm">
              Удалить место?
              <button className="btn btn--danger btn--sm" onClick={remove} disabled={deleting}>
                {deleting ? <Spinner /> : null} Да, удалить
              </button>
              <button className="btn btn--ghost btn--sm" onClick={() => setConfirmDelete(false)}>
                Отмена
              </button>
            </span>
          ) : (
            <button className="btn btn--danger-ghost btn--sm" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={14} /> Удалить
            </button>
          )
        ) : null}
      </div>
      <div className="modal-actions__right">
        <button className="btn btn--ghost" onClick={onClose} disabled={saving}>
          Отмена
        </button>
        <button className="btn btn--primary" onClick={submit} disabled={saving}>
          {saving ? <Spinner /> : null}
          {editing ? 'Сохранить' : 'Добавить место'}
        </button>
      </div>
    </div>
  );

  return (
    <Modal
      title={editing ? 'Редактировать место' : 'Новое место на карте'}
      subtitle={mapName}
      icon={<MapPin size={18} />}
      onClose={onClose}
      footer={footer}
      size="xl"
    >
      <div className="place-editor">
        <div className="place-editor__form">
          <label className="field">
            <span className="field__label">Название</span>
            <span className="field__control">
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Например, Парк Горького"
                maxLength={120}
              />
            </span>
          </label>

          <div className="field">
            <span className="field__label">Категория</span>
            <div className="cat-grid">
              {CATEGORY_KEYS.map((key) => {
                const meta = categoryMeta(key);
                const Icon = meta.Icon;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`cat-btn ${category === key ? 'is-active' : ''}`}
                    style={{ ['--cat' as string]: meta.color }}
                    onClick={() => setCategory(key)}
                  >
                    <Icon size={15} />
                    <span>{meta.short}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <span className="field__label">Статус</span>
              <div className="segmented">
                <button
                  type="button"
                  className={status === 'planned' ? 'is-active' : ''}
                  onClick={() => setStatus('planned')}
                >
                  <Clock size={14} /> В планах
                </button>
                <button
                  type="button"
                  className={status === 'visited' ? 'is-active' : ''}
                  onClick={() => setStatus('visited')}
                >
                  <Check size={14} /> Посещено
                </button>
              </div>
            </div>

            <label className={`field ${category === 'event' ? 'is-required' : ''}`}>
              <span className="field__label">
                Дата и время {category === 'event' ? '' : <em>· если это событие</em>}
              </span>
              <span className="field__control">
                <Calendar size={15} />
                <input
                  type="datetime-local"
                  value={eventDate}
                  onChange={(event) => setEventDate(event.target.value)}
                />
              </span>
            </label>
          </div>

          {status === 'visited' ? (
            <div className="field">
              <span className="field__label">
                Ваша оценка <em>· звёзды как в GTA</em>
              </span>
              <div className="stars-input" onMouseLeave={() => setHoverRating(0)}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={value <= (hoverRating || rating) ? 'is-on' : ''}
                    onMouseEnter={() => setHoverRating(value)}
                    onClick={() => setRating(value === rating ? 0 : value)}
                    aria-label={`Оценка ${value}`}
                  >
                    <Star size={20} fill={value <= (hoverRating || rating) ? 'currentColor' : 'none'} />
                  </button>
                ))}
                <span>{rating > 0 ? `${rating} / 5` : 'без оценки'}</span>
              </div>
            </div>
          ) : null}

          <label className="field">
            <span className="field__label">
              Описание <em>· что здесь нужно сделать или почему стоит прийти</em>
            </span>
            <span className="field__control field__control--textarea">
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Пара предложений о месте, планы на визит, детали встречи…"
                rows={4}
                maxLength={1000}
              />
            </span>
            <span className="field__counter">{description.length} / 1000</span>
          </label>

          <label className="field">
            <span className="field__label">Адрес</span>
            <span className="field__control">
              <MapPin size={15} />
              <input
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Улица, дом или ориентир"
                maxLength={200}
              />
            </span>
          </label>

          {error ? <div className="form-error">{error}</div> : null}
        </div>

        <div className="place-editor__side">
          <LocationPicker lat={lat} lng={lng} theme={theme} onPick={pick} />
          <div className="place-editor__tip">
            <strong>Подсказка</strong>
            <p>
              Найдите адрес через OpenStreetMap или кликните по карте. Маркер можно перетащить —
              координаты обновятся автоматически.
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
