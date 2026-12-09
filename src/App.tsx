import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyRound, MapPin, Plus, Trash2 } from 'lucide-react';
import { api } from './api';
import type { FilterKey, MapDetail, MapSummary, MapTheme, Place, User, ViewMode } from './types';
import { AuthScreen } from './components/AuthScreen';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { MapView, type MapFocus } from './components/MapView';
import { ListView } from './components/ListView';
import { PlaceEditorModal } from './components/PlaceEditor';
import { MapEditorModal } from './components/MapEditor';
import { JoinModal, ShareModal } from './components/ShareModal';
import { Modal, Spinner, Toasts, type ToastItem } from './components/ui';

type ModalState =
  | { type: 'place'; place: Place | null }
  | { type: 'map'; map: MapSummary | null }
  | { type: 'share' }
  | { type: 'join'; code?: string }
  | null;

const THEME_KEY = 'msk.theme';
const VIEW_KEY = 'msk.view';
const ACTIVE_KEY = 'msk.activeMap';

function readTheme(): MapTheme {
  const stored = localStorage.getItem(THEME_KEY);
  return stored === 'cyberpunk' || stored === 'gta6' ? stored : 'classic';
}

function readView(): ViewMode {
  return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'map';
}

function readJoinCode(): string {
  const params = new URLSearchParams(window.location.search);
  return (params.get('join') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function sortPlaces(places: Place[]): Place[] {
  return [...places].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'planned' ? -1 : 1;
    if (a.status === 'planned') {
      if (a.eventAt && b.eventAt) return a.eventAt.localeCompare(b.eventAt);
      if (a.eventAt) return -1;
      if (b.eventAt) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    }
    return (b.rating ?? 0) - (a.rating ?? 0) || b.updatedAt.localeCompare(a.updatedAt);
  });
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [maps, setMaps] = useState<MapSummary[]>([]);
  const [mapsLoaded, setMapsLoaded] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [detail, setDetail] = useState<MapDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [theme, setTheme] = useState<MapTheme>(readTheme);
  const [view, setView] = useState<ViewMode>(readView);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [modal, setModal] = useState<ModalState>(null);
  const [deleteTarget, setDeleteTarget] = useState<Place | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingJoin, setPendingJoin] = useState<string>(readJoinCode);

  const notify = useCallback(
    (message: string, kind: 'success' | 'error' | 'info' = 'success') => {
      const id = Date.now() + Math.random();
      setToasts((previous) => [...previous.slice(-3), { id, message, kind }]);
      window.setTimeout(() => {
        setToasts((previous) => previous.filter((toast) => toast.id !== id));
      }, 4200);
    },
    [],
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(VIEW_KEY, view);
  }, [view]);

  useEffect(() => {
    document.title = detail ? `${detail.map.title} — МОСКВА // MAP` : 'МОСКВА // MAP — карта мест и событий';
  }, [detail]);

  useEffect(() => {
    let cancelled = false;
    api
      .me()
      .then((result) => {
        if (!cancelled) {
          setUser(result.user);
          setBooting(false);
        }
      })
      .catch(() => {
        if (!cancelled) setBooting(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handler = () => {
      setUser(null);
      setMaps([]);
      setDetail(null);
      setActiveId(null);
      setModal(null);
      notify('Сессия истекла — войдите снова', 'error');
    };
    window.addEventListener('msk:unauthorized', handler);
    return () => window.removeEventListener('msk:unauthorized', handler);
  }, [notify]);

  const loadMaps = useCallback(async () => {
    const result = await api.maps();
    setMaps(result.maps);
    setMapsLoaded(true);
    setActiveId((previous) => {
      if (previous && result.maps.some((map) => map.id === previous)) return previous;
      const stored = localStorage.getItem(ACTIVE_KEY);
      if (stored && result.maps.some((map) => map.id === stored)) return stored;
      return result.maps[0]?.id ?? null;
    });
    return result.maps;
  }, []);

  useEffect(() => {
    if (!user) {
      setMaps([]);
      setMapsLoaded(false);
      setActiveId(null);
      setDetail(null);
      return;
    }
    loadMaps().catch((error) => {
      notify(error instanceof Error ? error.message : 'Не удалось загрузить карты', 'error');
    });
  }, [user, loadMaps, notify]);

  useEffect(() => {
    if (!activeId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setDetail(null);
    setSelectedId(null);
    setFocus(null);
    setDetailLoading(true);
    localStorage.setItem(ACTIVE_KEY, activeId);
    api
      .getMap(activeId)
      .then((result) => {
        if (cancelled) return;
        setDetail(result);
        setDetailLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        setDetailLoading(false);
        notify(error instanceof Error ? error.message : 'Не удалось открыть карту', 'error');
      });
    return () => {
      cancelled = true;
    };
  }, [activeId, notify]);

  useEffect(() => {
    if (!user || !pendingJoin) return;
    setModal({ type: 'join', code: pendingJoin });
    setPendingJoin('');
    window.history.replaceState({}, '', window.location.pathname);
  }, [user, pendingJoin]);

  const refresh = useCallback(async () => {
    if (!activeId) return;
    try {
      const [freshDetail, freshMaps] = await Promise.all([api.getMap(activeId), api.maps()]);
      setDetail((previous) =>
        previous && previous.map.updatedAt === freshDetail.map.updatedAt ? previous : freshDetail,
      );
      setMaps(freshMaps.maps);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось обновить карту', 'error');
    }
  }, [activeId, notify]);

  useEffect(() => {
    if (!user || !activeId) return;
    let cancelled = false;
    const tick = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const [freshDetail, freshMaps] = await Promise.all([api.getMap(activeId), api.maps()]);
        if (cancelled) return;
        setDetail((previous) =>
          previous && previous.map.updatedAt === freshDetail.map.updatedAt ? previous : freshDetail,
        );
        setMaps(freshMaps.maps);
        setSelectedId((previous) =>
          previous && freshDetail.places.some((place) => place.id === previous) ? previous : null,
        );
      } catch {
        // silent background sync
      }
    };
    const interval = window.setInterval(tick, 20000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user, activeId]);

  useEffect(() => {
    if (!selectedId || !detail) return;
    if (!detail.places.some((place) => place.id === selectedId)) setSelectedId(null);
  }, [detail, selectedId]);

  const filteredPlaces = useMemo(() => {
    if (!detail) return [];
    const needle = query.trim().toLowerCase();
    const filtered = detail.places.filter((place) => {
      if (filter === 'planned' && place.status !== 'planned') return false;
      if (filter === 'visited' && place.status !== 'visited') return false;
      if (filter === 'event' && place.category !== 'event') return false;
      if (needle) {
        const haystack = `${place.name} ${place.description} ${place.address}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
    return sortPlaces(filtered);
  }, [detail, filter, query]);

  const activeMap = useMemo(
    () => detail?.map ?? maps.find((map) => map.id === activeId) ?? null,
    [detail, maps, activeId],
  );

  const canEdit = detail ? detail.map.role !== 'viewer' : false;

  const focusPlace = useCallback((place: Place) => {
    setSelectedId(place.id);
    setFocus({ placeId: place.id, lat: place.lat, lng: place.lng, nonce: Date.now() });
  }, []);

  const showOnMap = useCallback(
    (place: Place) => {
      setView('map');
      focusPlace(place);
    },
    [focusPlace],
  );

  const handleMarkerSelect = useCallback((place: Place) => {
    setSelectedId(place.id);
  }, []);

  const togglePlace = useCallback(
    async (place: Place) => {
      const nextStatus = place.status === 'visited' ? 'planned' : 'visited';
      try {
        await api.updatePlace(place.id, { status: nextStatus });
        await refresh();
        notify(
          nextStatus === 'visited'
            ? `«${place.name}» отмечено посещённым`
            : `«${place.name}» снова в планах`,
          'success',
        );
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Не удалось обновить статус', 'error');
      }
    },
    [refresh, notify],
  );

  const deletePlace = useCallback(async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deletePlace(deleteTarget.id);
      notify('Место удалено', 'info');
      setDeleteTarget(null);
      await refresh();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось удалить место', 'error');
    } finally {
      setDeleting(false);
    }
  }, [deleteTarget, refresh, notify]);

  const handleMapSaved = useCallback(
    async (saved: MapSummary, created: boolean) => {
      setModal(null);
      await loadMaps();
      if (created) {
        setActiveId(saved.id);
        localStorage.setItem(ACTIVE_KEY, saved.id);
      } else {
        await refresh();
      }
    },
    [loadMaps, refresh],
  );

  const handleMapDeleted = useCallback(async () => {
    setModal(null);
    setDetail(null);
    setSelectedId(null);
    setActiveId(null);
    await loadMaps();
  }, [loadMaps]);

  const handleJoined = useCallback(
    async (mapId: string) => {
      await loadMaps();
      setActiveId(mapId);
      localStorage.setItem(ACTIVE_KEY, mapId);
      setQuery('');
      setFilter('all');
      setView('map');
    },
    [loadMaps],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setUser(null);
    setMaps([]);
    setMapsLoaded(false);
    setActiveId(null);
    setDetail(null);
    setModal(null);
    setSelectedId(null);
    setQuery('');
    setFilter('all');
  }, []);

  if (booting) {
    return (
      <div className="boot">
        <span className="brand__mark brand__mark--lg">
          <MapPin size={26} />
        </span>
        <div className="boot__title">
          МОСКВА <em>//</em> MAP
        </div>
        <div className="boot__status">
          <Spinner size={15} /> подключаемся к городу…
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        theme={theme}
        onTheme={setTheme}
        onAuthenticated={(nextUser) => setUser(nextUser)}
      />
    );
  }

  if (mapsLoaded && !activeMap && !detailLoading && maps.length === 0) {
    return (
      <div className="app">
        <TopBar
          user={user}
          maps={maps}
          activeMapId={activeId}
          onSelectMap={setActiveId}
          onNewMap={() => setModal({ type: 'map', map: null })}
          onJoin={() => setModal({ type: 'join' })}
          theme={theme}
          onTheme={setTheme}
          onLogout={logout}
        />
        <div className="empty-workspace">
          <div className="empty-workspace__art">
            <span className="empty-workspace__pin">
              <MapPin size={30} />
            </span>
          </div>
          <span className="eyebrow">пустой гараж</span>
          <h1>Пора создать первую карту</h1>
          <p>Личная карта Москвы или общая с друзьями — начните с одного клика.</p>
          <div className="empty-workspace__actions">
            <button className="btn btn--primary" onClick={() => setModal({ type: 'map', map: null })}>
              <Plus size={16} /> Создать карту
            </button>
            <button className="btn btn--ghost" onClick={() => setModal({ type: 'join' })}>
              <KeyRound size={16} /> Войти по коду
            </button>
          </div>
        </div>
        {modal?.type === 'map' ? (
          <MapEditorModal
            map={modal.map}
            onClose={() => setModal(null)}
            onSaved={handleMapSaved}
            onDeleted={handleMapDeleted}
            notify={notify}
          />
        ) : null}
        {modal?.type === 'join' ? (
          <JoinModal
            initialCode={modal.code}
            onClose={() => setModal(null)}
            onJoined={handleJoined}
            notify={notify}
          />
        ) : null}
        <Toasts items={toasts} onDismiss={(id) => setToasts((list) => list.filter((t) => t.id !== id))} />
      </div>
    );
  }

  return (
    <div className="app">
      <TopBar
        user={user}
        maps={maps}
        activeMapId={activeMap?.id ?? null}
        onSelectMap={setActiveId}
        onNewMap={() => setModal({ type: 'map', map: null })}
        onJoin={() => setModal({ type: 'join' })}
        theme={theme}
        onTheme={setTheme}
        onLogout={logout}
      />

      <div className={`workspace ${view === 'list' ? 'is-list' : 'is-map'}`}>
        {detail ? (
          <Sidebar
            detail={detail}
            user={user}
            theme={theme}
            view={view}
            onView={setView}
            query={query}
            onQuery={setQuery}
            filter={filter}
            onFilter={setFilter}
            places={filteredPlaces}
            selectedId={selectedId}
            canEdit={canEdit}
            onSelect={focusPlace}
            onEdit={(place) => setModal({ type: 'place', place })}
            onToggle={togglePlace}
            onDelete={setDeleteTarget}
            onAdd={() => setModal({ type: 'place', place: null })}
            onShare={() => setModal({ type: 'share' })}
            onMapSettings={() => setModal({ type: 'map', map: detail.map })}
            onShowOnMap={showOnMap}
          />
        ) : (
          <aside className="sidebar sidebar--loading">
            <div className="sidebar-skeleton">
              <span className="skeleton skeleton--title" />
              <span className="skeleton skeleton--line" />
              <span className="skeleton skeleton--line skeleton--short" />
              <span className="skeleton skeleton--card" />
              <Spinner /> <span>Открываем карту…</span>
            </div>
          </aside>
        )}

        <main className="stage">
          {detail ? (
            <>
              <div className={`stage__map ${view === 'list' ? 'is-hidden' : ''}`}>
                <MapView
                  mapId={detail.map.id}
                  places={filteredPlaces}
                  theme={theme}
                  selectedId={selectedId}
                  focus={focus}
                  canEdit={canEdit}
                  onSelect={handleMarkerSelect}
                  onEdit={(place) => setModal({ type: 'place', place })}
                  onToggle={togglePlace}
                  onAdd={() => setModal({ type: 'place', place: null })}
                />
              </div>
              {view === 'list' ? (
                <ListView
                  detail={detail}
                  places={filteredPlaces}
                  theme={theme}
                  canEdit={canEdit}
                  total={detail.places.length}
                  filter={filter}
                  query={query}
                  onEdit={(place) => setModal({ type: 'place', place })}
                  onToggle={togglePlace}
                  onDelete={setDeleteTarget}
                  onShowOnMap={showOnMap}
                  onAdd={() => setModal({ type: 'place', place: null })}
                  onReset={() => {
                    setQuery('');
                    setFilter('all');
                  }}
                />
              ) : null}
            </>
          ) : (
            <div className="stage-loading">
              <Spinner size={22} />
              <span>Загружаем места…</span>
            </div>
          )}
        </main>
      </div>

      {modal?.type === 'place' && detail ? (
        <PlaceEditorModal
          mapId={detail.map.id}
          mapName={detail.map.title}
          theme={theme}
          initial={modal.place}
          onClose={() => setModal(null)}
          onSaved={async () => {
            setModal(null);
            await refresh();
          }}
          onDeleted={async () => {
            setModal(null);
            await refresh();
          }}
          notify={notify}
        />
      ) : null}

      {modal?.type === 'map' ? (
        <MapEditorModal
          map={modal.map}
          onClose={() => setModal(null)}
          onSaved={handleMapSaved}
          onDeleted={handleMapDeleted}
          notify={notify}
        />
      ) : null}

      {modal?.type === 'share' && detail ? (
        <ShareModal
          detail={detail}
          currentUser={user}
          onClose={() => setModal(null)}
          onChanged={() => {
            void refresh();
          }}
          onLeft={async () => {
            setDetail(null);
            setSelectedId(null);
            await loadMaps();
          }}
          notify={notify}
        />
      ) : null}

      {modal?.type === 'join' ? (
        <JoinModal
          initialCode={modal.code}
          onClose={() => setModal(null)}
          onJoined={handleJoined}
          notify={notify}
        />
      ) : null}

      {deleteTarget ? (
        <Modal
          title="Удалить место?"
          subtitle={deleteTarget.name}
          icon={<Trash2 size={18} />}
          onClose={() => (deleting ? undefined : setDeleteTarget(null))}
          size="sm"
          footer={
            <div className="modal-actions">
              <div className="modal-actions__left" />
              <div className="modal-actions__right">
                <button className="btn btn--ghost" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                  Отмена
                </button>
                <button className="btn btn--danger" onClick={deletePlace} disabled={deleting}>
                  {deleting ? <Spinner /> : <Trash2 size={15} />} Удалить
                </button>
              </div>
            </div>
          }
        >
          <p className="confirm-text">
            «{deleteTarget.name}» исчезнет из карты и из списка. Это действие нельзя отменить.
          </p>
        </Modal>
      ) : null}

      <Toasts items={toasts} onDismiss={(id) => setToasts((list) => list.filter((t) => t.id !== id))} />
    </div>
  );
}
