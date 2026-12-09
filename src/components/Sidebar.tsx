import type { ReactNode } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  CheckCheck,
  Clock,
  List,
  Map as MapIcon,
  MapPin,
  Plus,
  Search,
  Settings2,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { explorerRank, formatEventDate, relativeEventLabel } from '../lib/dates';
import type { FilterKey, MapDetail, MapTheme, Place, User, ViewMode } from '../types';
import { Avatar, ProgressRing } from './ui';
import { PlaceCard } from './PlaceCard';

interface SidebarProps {
  detail: MapDetail;
  user: User;
  theme: MapTheme;
  view: ViewMode;
  onView: (view: ViewMode) => void;
  query: string;
  onQuery: (query: string) => void;
  filter: FilterKey;
  onFilter: (filter: FilterKey) => void;
  places: Place[];
  selectedId: string | null;
  canEdit: boolean;
  onSelect: (place: Place) => void;
  onEdit: (place: Place) => void;
  onToggle: (place: Place) => void;
  onDelete: (place: Place) => void;
  onAdd: () => void;
  onShare: () => void;
  onMapSettings: () => void;
  onShowOnMap: (place: Place) => void;
}

export function Sidebar({
  detail,
  user,
  theme,
  view,
  onView,
  query,
  onQuery,
  filter,
  onFilter,
  places,
  selectedId,
  canEdit,
  onSelect,
  onEdit,
  onToggle,
  onDelete,
  onAdd,
  onShare,
  onMapSettings,
  onShowOnMap,
}: SidebarProps) {
  const { map } = detail;
  const all = detail.places;
  const total = all.length;
  const visited = all.filter((place) => place.status === 'visited').length;
  const planned = total - visited;
  const events = all.filter((place) => place.category === 'event').length;
  const percent = total ? (visited / total) * 100 : 0;
  const rank = explorerRank(percent);

  const nextEvent =
    all
      .filter(
        (place) =>
          place.category === 'event' &&
          place.status === 'planned' &&
          place.eventAt &&
          new Date(place.eventAt).getTime() > Date.now(),
      )
      .sort((a, b) => (a.eventAt ?? '').localeCompare(b.eventAt ?? ''))[0] ?? null;

  const isShared = map.members.length > 1;

  return (
    <aside className="sidebar">
      <div className="sidebar__scroll">
        <div className="map-head">
          <div className="map-head__top">
            <div className="map-head__emoji">{map.emoji}</div>
            <div className="map-head__titles">
              <div className="map-head__title-row">
                <h2>{map.title}</h2>
              </div>
              <div className="map-head__sub">
                {map.role === 'owner' ? 'Ваша карта' : `Карта ${map.owner.name}`}
                {isShared ? (
                  <span className="badge badge--shared">
                    <Users size={10} /> совместная
                  </span>
                ) : null}
                {map.role === 'viewer' ? <span className="badge">только просмотр</span> : null}
              </div>
            </div>
            <div className="map-head__actions">
              {map.role === 'owner' ? (
                <button className="icon-btn" onClick={onMapSettings} title="Настройки карты">
                  <Settings2 size={16} />
                </button>
              ) : null}
              {canEdit ? (
                <button className="icon-btn icon-btn--accent" onClick={onShare} title="Пригласить участников">
                  <Share2 size={16} />
                </button>
              ) : null}
            </div>
          </div>

          {map.description ? <p className="map-head__desc">{map.description}</p> : null}

          <div className="map-head__members">
            <div className="avatar-stack">
              {map.members.slice(0, 4).map((member) => (
                <Avatar
                  key={member.id}
                  name={member.name}
                  color={member.avatarColor}
                  size={24}
                  className="avatar--ring"
                  title={`${member.name}${member.role === 'owner' ? ' · владелец' : ''}`}
                />
              ))}
              {map.members.length > 4 ? <span className="avatar-stack__more">+{map.members.length - 4}</span> : null}
            </div>
            <button className="members-link" onClick={canEdit ? onShare : undefined}>
              {map.members.length} {memberWord(map.members.length)}
              {canEdit ? <ArrowUpRight size={12} /> : null}
            </button>
            <span className="map-head__author">создал(а) {map.owner.name}</span>
          </div>
        </div>

        <div className="progress-card">
          <ProgressRing value={percent} />
          <div className="progress-card__main">
            <span className="progress-card__eyebrow">Исследовано</span>
            <strong className="progress-card__rank">{rank.title}</strong>
            <span className="progress-card__hint">
              {visited} из {total} {placeWord(total)} · {rank.hint.toLowerCase()}
            </span>
          </div>
          <div className="progress-card__stats">
            <div>
              <span>{planned}</span>
              <em>в планах</em>
            </div>
            <div>
              <span>{events}</span>
              <em>события</em>
            </div>
          </div>
        </div>

        {nextEvent ? (
          <button className="next-event" onClick={() => onSelect(nextEvent)}>
            <span className="next-event__icon">
              <Calendar size={15} />
            </span>
            <span className="next-event__text">
              <em>
                Ближайшее событие · {relativeEventLabel(nextEvent.eventAt)}
              </em>
              <strong>{nextEvent.name}</strong>
            </span>
            <span className="next-event__date">{formatEventDate(nextEvent.eventAt)}</span>
          </button>
        ) : null}

        <div className="view-switch" role="tablist" aria-label="Режим отображения">
          <button
            role="tab"
            aria-selected={view === 'map'}
            className={view === 'map' ? 'is-active' : ''}
            onClick={() => onView('map')}
          >
            <MapIcon size={15} /> Карта
          </button>
          <button
            role="tab"
            aria-selected={view === 'list'}
            className={view === 'list' ? 'is-active' : ''}
            onClick={() => onView('list')}
          >
            <List size={15} /> Список
          </button>
        </div>

        <div className="search-row">
          <label className="search">
            <Search size={15} />
            <input
              value={query}
              onChange={(event) => onQuery(event.target.value)}
              placeholder="Поиск по местам и событиям"
              aria-label="Поиск по местам"
            />
            {query ? (
              <button className="search__clear" onClick={() => onQuery('')} aria-label="Очистить поиск">
                <X size={13} />
              </button>
            ) : null}
          </label>
          {canEdit ? (
            <button className="btn btn--primary btn--add" onClick={onAdd} title="Добавить место">
              <Plus size={16} />
              <span>Место</span>
            </button>
          ) : null}
        </div>

        <div className="filters" role="group" aria-label="Фильтр мест">
          <FilterChip active={filter === 'all'} onClick={() => onFilter('all')}>
            Все <b>{total}</b>
          </FilterChip>
          <FilterChip active={filter === 'planned'} onClick={() => onFilter('planned')}>
            <Clock size={12} /> В планах <b>{planned}</b>
          </FilterChip>
          <FilterChip active={filter === 'visited'} onClick={() => onFilter('visited')}>
            <CheckCheck size={12} /> Посетил <b>{visited}</b>
          </FilterChip>
          <FilterChip active={filter === 'event'} onClick={() => onFilter('event')}>
            <Sparkles size={12} /> События <b>{events}</b>
          </FilterChip>
        </div>

        {view === 'map' ? (
          <div className="place-list">
            <div className="place-list__head">
              <span>
                {filter === 'all' ? 'Все миссии' : 'Отфильтровано'} <b>{places.length}</b>
              </span>
              <span className="place-list__hint">клик — показать на карте</span>
            </div>

            {places.length === 0 ? (
              <div className="list-empty">
                <span className="list-empty__icon">
                  <MapPin size={22} />
                </span>
                {total === 0 ? (
                  <>
                    <strong>Карта пока пуста</strong>
                    <p>Добавьте первое место — и Москва начнёт обрастать миссиями.</p>
                    {canEdit ? (
                      <button className="btn btn--primary btn--sm" onClick={onAdd}>
                        <Plus size={14} /> Добавить место
                      </button>
                    ) : null}
                  </>
                ) : (
                  <>
                    <strong>Ничего не найдено</strong>
                    <p>Попробуйте другой запрос или сбросьте фильтры.</p>
                    <button
                      className="btn btn--ghost btn--sm"
                      onClick={() => {
                        onQuery('');
                        onFilter('all');
                      }}
                    >
                      Сбросить фильтры
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="place-list__items">
                {places.map((place, index) => {
                  const previous = places[index - 1];
                  const showDivider = !previous || previous.status !== place.status;
                  return (
                    <div key={place.id}>
                      {showDivider ? (
                        <div className="group-divider">
                          <span>
                            {place.status === 'visited' ? (
                              <>
                                <Check size={11} /> Посещено
                              </>
                            ) : (
                              <>
                                <Clock size={11} /> В планах
                              </>
                            )}
                          </span>
                          <i />
                        </div>
                      ) : null}
                      <PlaceCard
                        place={place}
                        variant="compact"
                        theme={theme}
                        canEdit={canEdit}
                        selected={selectedId === place.id}
                        onSelect={onSelect}
                        onEdit={onEdit}
                        onToggle={onToggle}
                        onDelete={onDelete}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="sidebar-hint">
            <List size={15} />
            <span>Список открыт справа. Фильтры и поиск применяются к нему.</span>
          </div>
        )}
      </div>

      <div className="sidebar__foot">
        <span className="live-dot" />
        {isShared ? 'Общая карта · обновляется автоматически' : `${user.name} · личная карта`}
      </div>
    </aside>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button className={`filter-chip ${active ? 'is-active' : ''}`} onClick={onClick} aria-pressed={active}>
      {children}
    </button>
  );
}

function memberWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'участник';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'участника';
  return 'участников';
}

function placeWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'места';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'мест';
  return 'мест';
}
