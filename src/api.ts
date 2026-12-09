import type {
  MapDetail,
  MapInput,
  MapMember,
  MapSummary,
  Place,
  PlaceInput,
  Role,
  User,
} from './types';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      credentials: 'same-origin',
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(0, 'Нет соединения с сервером. Проверьте, что он запущен.');
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const message =
      (data as { error?: string } | null)?.error || `Сервер ответил ошибкой ${res.status}`;
    if (res.status === 401 && !path.startsWith('/auth')) {
      window.dispatchEvent(new Event('msk:unauthorized'));
    }
    throw new ApiError(res.status, message);
  }

  return data as T;
}

const body = (value: unknown) => JSON.stringify(value);

export const api = {
  config: () => request<{ demoMode: boolean }>('/config'),
  me: () => request<{ user: User | null }>('/auth/me'),
  login: (email: string, password: string) =>
    request<{ user: User }>('/auth/login', { method: 'POST', body: body({ email, password }) }),
  register: (name: string, email: string, password: string) =>
    request<{ user: User }>('/auth/register', { method: 'POST', body: body({ name, email, password }) }),
  logout: () => request<{ ok: true }>('/auth/logout', { method: 'POST' }),

  maps: () => request<{ maps: MapSummary[] }>('/maps'),
  getMap: (id: string) => request<MapDetail>(`/maps/${id}`),
  createMap: (input: MapInput) => request<{ map: MapSummary }>('/maps', { method: 'POST', body: body(input) }),
  updateMap: (id: string, input: MapInput) =>
    request<{ map: MapSummary }>(`/maps/${id}`, { method: 'PATCH', body: body(input) }),
  deleteMap: (id: string) => request<{ ok: true }>(`/maps/${id}`, { method: 'DELETE' }),
  joinMap: (code: string) =>
    request<{ map: MapSummary; alreadyMember: boolean }>('/maps/join', {
      method: 'POST',
      body: body({ code }),
    }),

  addMember: (mapId: string, email: string, role: Role) =>
    request<{ member: MapMember }>(`/maps/${mapId}/members`, {
      method: 'POST',
      body: body({ email, role }),
    }),
  setMemberRole: (mapId: string, userId: string, role: Role) =>
    request<{ ok: true }>(`/maps/${mapId}/members/${userId}`, {
      method: 'PATCH',
      body: body({ role }),
    }),
  removeMember: (mapId: string, userId: string) =>
    request<{ ok: true }>(`/maps/${mapId}/members/${userId}`, { method: 'DELETE' }),
  leaveMap: (mapId: string) => request<{ ok: true }>(`/maps/${mapId}/leave`, { method: 'POST' }),

  createPlace: (mapId: string, input: PlaceInput) =>
    request<{ place: Place }>(`/maps/${mapId}/places`, { method: 'POST', body: body(input) }),
  updatePlace: (id: string, input: Partial<PlaceInput>) =>
    request<{ place: Place }>(`/places/${id}`, { method: 'PATCH', body: body(input) }),
  deletePlace: (id: string) => request<{ ok: true }>(`/places/${id}`, { method: 'DELETE' }),
};
