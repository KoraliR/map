import { Calendar, CheckCheck, Clock, List, MapPin, Plus, RotateCcw, Sparkles } from 'lucide-react';
import type { FilterKey, MapDetail, MapTheme, Place } from '../types';
import { PlaceCard } from './PlaceCard';

export function ListView({
  detail,
  places,
  theme,
  canEdit,
  total,
  filter,
  query,
  onEdit,
  onToggle,
  onDelete,
  onShowOnMap,
  onAdd,
  onReset,
}: {
  detail: MapDetail;
  places: Place[];
  theme: MapTheme;
  canEdit: boolean;
  total: number;
  filter: FilterKey;
  query: string;
  onEdit: (place: Place) => void;
  onToggle: (place: Place) => void;
  onDelete: (place: Place) => void;
  onShowOnMap: (place: Place) => void;
  onAdd: () => void;
  onReset: () => void;
}) {
  const visited = detail.places.filter((place) => place.status === 'visited').length;
  const planned = detail.places.length - visited;
  const events = detail.places.filter((place) => place.category === 'event').length;
  const plannedPlaces = places.filter((place) => place.status === 'planned');
  const visitedPlaces = places.filter((place) => place.status === 'visited');
  const filtering = filter !== 'all' || query.trim().length > 0;

  return (
    <div className="list-view">
      <div className="list-view__bg" aria-hidden="true" />
      <header className="list-view__head">
        <div>
          <span className="eyebrow">
            <List size={13} /> список миссий
          </span>
          <h1>Все места и события</h1>
          <p>
            {detail.map.title} · {places.length} из {total}
            {filtering ? ' по фильтру' : ' на карте'}
          </p>
        </div>
        {canEdit ? (
          <button className="btn btn--primary" onClick={onAdd}>
            <Plus size={16} /> Добавить место
          </button>
        ) : null}
      </header>

      <div className="list-stats">
        <div className="list-stat">
          <span className="list-stat__icon list-stat__icon--visited">
            <CheckCheck size={16} />
          </span>
          <div>
            <strong>{visited}</strong>
            <span>посещено</span>
          </div>
        </div>
        <div className="list-stat">
          <span className="list-stat__icon list-stat__icon--planned">
            <Clock size={16} />
          </span>
          <div>
            <strong>{planned}</strong>
            <span>в планах</span>
          </div>
        </div>
        <div className="list-stat">
          <span className="list-stat__icon list-stat__icon--event">
            <Calendar size={16} />
          </span>
          <div>
            <strong>{events}</strong>
            <span>события</span>
          </div>
        </div>
        <div className="list-stats__hint">
          <Sparkles size={14} />
          Кликните «На карте», чтобы увидеть место в выбранном стиле
        </div>
      </div>

      {places.length === 0 ? (
        <div className="list-view__empty">
          <span className="list-view__empty-icon">
            <MapPin size={30} />
          </span>
          <h2>{total === 0 ? 'Здесь пока тихо' : 'Ничего не найдено'}</h2>
          <p>
            {total === 0
              ? 'Добавьте первое место — и карта Москвы начнёт наполняться.'
              : 'Попробуйте изменить запрос или сбросить фильтры.'}
          </p>
          {total === 0 && canEdit ? (
            <button className="btn btn--primary" onClick={onAdd}>
              <Plus size={16} /> Добавить первое место
            </button>
          ) : (
            <button className="btn btn--ghost" onClick={onReset}>
              <RotateCcw size={15} /> Сбросить фильтры
            </button>
          )}
        </div>
      ) : (
        <div className="list-groups">
          {plannedPlaces.length > 0 ? (
            <section className="list-group">
              <div className="list-group__head">
                <span className="list-group__title">
                  <Clock size={15} /> В планах
                </span>
                <span className="list-group__count">{plannedPlaces.length}</span>
                <i />
              </div>
              <div className="places-grid">
                {plannedPlaces.map((place) => (
                  <PlaceCard
                    key={place.id}
                    place={place}
                    variant="grid"
                    theme={theme}
                    canEdit={canEdit}
                    onSelect={() => undefined}
                    onEdit={onEdit}
                    onToggle={onToggle}
                    onDelete={onDelete}
                    onShowOnMap={onShowOnMap}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {visitedPlaces.length > 0 ? (
            <section className="list-group">
              <div className="list-group__head">
                <span className="list-group__title list-group__title--visited">
                  <CheckCheck size={15} /> Посещено
                </span>
                <span className="list-group__count">{visitedPlaces.length}</span>
                <i />
              </div>
              <div className="places-grid">
                {visitedPlaces.map((place) => (
                  <PlaceCard
                    key={place.id}
                    place={place}
                    variant="grid"
                    theme={theme}
                    canEdit={canEdit}
                    onSelect={() => undefined}
                    onEdit={onEdit}
                    onToggle={onToggle}
                    onDelete={onDelete}
                    onShowOnMap={onShowOnMap}
                  />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
