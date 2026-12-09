import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  KeyRound,
  LogOut,
  MapPin,
  Plus,
  Users,
} from 'lucide-react';
import { MAP_THEMES } from '../lib/theme';
import type { MapSummary, MapTheme, User } from '../types';
import { Avatar } from './ui';

function useOutsideClose(onClose: () => void, active: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!active) return;
    const handler = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', key);
    };
  }, [active, onClose]);
  return ref;
}

export function TopBar({
  user,
  maps,
  activeMapId,
  onSelectMap,
  onNewMap,
  onJoin,
  theme,
  onTheme,
  onLogout,
}: {
  user: User;
  maps: MapSummary[];
  activeMapId: string | null;
  onSelectMap: (id: string) => void;
  onNewMap: () => void;
  onJoin: () => void;
  theme: MapTheme;
  onTheme: (theme: MapTheme) => void;
  onLogout: () => void;
}) {
  const [mapsOpen, setMapsOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const mapsRef = useOutsideClose(() => setMapsOpen(false), mapsOpen);
  const userRef = useOutsideClose(() => setUserOpen(false), userOpen);

  const active = maps.find((map) => map.id === activeMapId) ?? null;
  const owned = maps.filter((map) => map.role === 'owner');
  const shared = maps.filter((map) => map.role !== 'owner');

  return (
    <header className="topbar">
      <div className="topbar__brand brand">
        <span className="brand__mark">
          <MapPin size={18} strokeWidth={2.4} />
        </span>
        <span className="brand__word">
          МОСКВА <em>//</em> MAP
        </span>
      </div>

      <div className="map-switcher" ref={mapsRef}>
        <button
          className={`map-switcher__btn ${mapsOpen ? 'is-open' : ''}`}
          onClick={() => setMapsOpen((open) => !open)}
          aria-haspopup="menu"
          aria-expanded={mapsOpen}
        >
          <span className="map-switcher__emoji">{active?.emoji ?? '🗺️'}</span>
          <span className="map-switcher__text">
            <span className="map-switcher__title">{active?.title ?? 'Выберите карту'}</span>
            <span className="map-switcher__meta">
              {active
                ? `${active.counts.places} ${placeWord(active.counts.places)} · ${
                    active.counts.members > 1 ? 'совместная' : 'личная'
                  }`
                : 'нет карт'}
            </span>
          </span>
          <ChevronDown size={16} className={`map-switcher__chevron ${mapsOpen ? 'is-up' : ''}`} />
        </button>

        {mapsOpen ? (
          <div className="maps-pop" role="menu">
            {owned.length > 0 ? (
              <>
                <div className="maps-pop__label">Мои карты</div>
                {owned.map((map) => (
                  <MapItem
                    key={map.id}
                    map={map}
                    active={map.id === activeMapId}
                    onPick={() => {
                      onSelectMap(map.id);
                      setMapsOpen(false);
                    }}
                  />
                ))}
              </>
            ) : null}

            {shared.length > 0 ? (
              <>
                <div className="maps-pop__label">Совместные</div>
                {shared.map((map) => (
                  <MapItem
                    key={map.id}
                    map={map}
                    active={map.id === activeMapId}
                    onPick={() => {
                      onSelectMap(map.id);
                      setMapsOpen(false);
                    }}
                  />
                ))}
              </>
            ) : null}

            {maps.length === 0 ? <div className="maps-pop__empty">Пока нет карт. Создайте первую.</div> : null}

            <div className="maps-pop__foot">
              <button
                className="btn btn--primary btn--sm"
                onClick={() => {
                  setMapsOpen(false);
                  onNewMap();
                }}
              >
                <Plus size={15} /> Новая карта
              </button>
              <button
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  setMapsOpen(false);
                  onJoin();
                }}
              >
                <KeyRound size={15} /> По коду
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="topbar__right">
        <div className="theme-switch" role="group" aria-label="Стиль карты">
          {MAP_THEMES.map((item) => {
            const Icon = item.Icon;
            return (
              <button
                key={item.key}
                className={`theme-switch__btn ${theme === item.key ? 'is-active' : ''}`}
                onClick={() => onTheme(item.key)}
                title={`${item.full} — ${item.hint}`}
                aria-pressed={theme === item.key}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="user-menu" ref={userRef}>
          <button
            className={`user-menu__btn ${userOpen ? 'is-open' : ''}`}
            onClick={() => setUserOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={userOpen}
          >
            <Avatar name={user.name} color={user.avatarColor} size={30} />
            <span className="user-menu__name">{user.name}</span>
            <ChevronDown size={14} />
          </button>
          {userOpen ? (
            <div className="user-pop" role="menu">
              <div className="user-pop__head">
                <Avatar name={user.name} color={user.avatarColor} size={38} />
                <div>
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                </div>
              </div>
              <div className="user-pop__row">
                <Users size={15} />
                <span>
                  {maps.length} {maps.length === 1 ? 'карта' : maps.length < 5 ? 'карты' : 'карт'} ·{' '}
                  {maps.filter((map) => map.role !== 'owner').length} совместных
                </span>
              </div>
              <button className="user-pop__logout" onClick={onLogout}>
                <LogOut size={15} /> Выйти
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}

function MapItem({
  map,
  active,
  onPick,
}: {
  map: MapSummary;
  active: boolean;
  onPick: () => void;
}) {
  return (
    <button className={`maps-pop__item ${active ? 'is-active' : ''}`} onClick={onPick} role="menuitem">
      <span className="maps-pop__emoji">{map.emoji}</span>
      <span className="maps-pop__info">
        <span className="maps-pop__name">{map.title}</span>
        <span className="maps-pop__meta">
          {map.counts.places} {placeWord(map.counts.places)}
          {map.counts.members > 1 ? ` · ${map.counts.members} участника` : ''}
          {map.role === 'editor' ? ' · ред.' : map.role === 'viewer' ? ' · просмотр' : ''}
        </span>
      </span>
      {active ? <Check size={16} className="maps-pop__check" /> : null}
    </button>
  );
}

function placeWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'место';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'места';
  return 'мест';
}
