/**
 * End-to-end API smoke test.
 * Usage: node scripts/smoke.mjs [baseUrl]
 */
const BASE = (process.argv[2] || 'http://127.0.0.1:3001').replace(/\/$/, '');

let failures = 0;
let checks = 0;

function ok(condition, label, extra = '') {
  checks += 1;
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    failures += 1;
    console.error(`  ✗ ${label}${extra ? ` — ${extra}` : ''}`);
  }
}

class Session {
  constructor(label) {
    this.label = label;
    this.cookie = '';
  }

  async call(path, { method = 'GET', body } = {}) {
    const res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(this.cookie ? { cookie: this.cookie } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.getSetCookie?.() ?? [];
    if (setCookie.length) this.cookie = setCookie.map((value) => value.split(';')[0]).join('; ');
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { status: res.status, data };
  }

  async login(email, password) {
    return this.call('/auth/login', { method: 'POST', body: { email, password } });
  }
}

const stamp = Date.now();
const owner = new Session('owner');
const demo = new Session('demo');

console.log(`\nMoscow Map API smoke test → ${BASE}\n`);

const health = await owner.call('/health');
ok(health.status === 200 && health.data?.ok === true, 'health endpoint');
ok(BASE.includes('127.0.0.1') || BASE.includes('localhost'), 'local target');

const unauth = await new Session('anon').call('/maps');
ok(unauth.status === 401, 'unauthorized /maps returns 401');

const email = `tester.${stamp}@moscow.app`;
const register = await owner.call('/auth/register', {
  method: 'POST',
  body: { name: 'Тестер', email, password: 'testpass123' },
});
ok(register.status === 201 && register.data?.user?.email === email, 'register creates user + session');
ok(Boolean(owner.cookie), 'session cookie set');

const dup = await new Session('dup').call('/auth/register', {
  method: 'POST',
  body: { name: 'Тестер 2', email, password: 'testpass123' },
});
ok(dup.status === 409, 'duplicate email rejected');

const weak = await new Session('weak').call('/auth/register', {
  method: 'POST',
  body: { name: 'Слабый', email: `weak.${stamp}@moscow.app`, password: '123' },
});
ok(weak.status === 400, 'weak password rejected');

const login = await demo.login('demo@moscow.app', 'demo1234');
ok(login.status === 200 && login.data?.user?.name === 'Демид', 'demo login works');

const maps = await owner.call('/maps');
ok(maps.status === 200 && maps.data.maps.length === 1, 'new user gets a starter map');
const starter = maps.data.maps[0];

const created = await owner.call('/maps', {
  method: 'POST',
  body: { title: 'Тестовая карта', description: 'Проверка API', emoji: '🧪' },
});
ok(created.status === 201 && created.data?.map?.role === 'owner', 'create map');
const mapId = created.data.map.id;

const badPlace = await owner.call(`/maps/${mapId}/places`, {
  method: 'POST',
  body: { name: '', lat: 55.75, lng: 37.61 },
});
ok(badPlace.status === 400, 'place without name rejected');

const badCoords = await owner.call(`/maps/${mapId}/places`, {
  method: 'POST',
  body: { name: 'Ошибка', lat: 200, lng: 37.61 },
});
ok(badCoords.status === 400, 'invalid coordinates rejected');

const place = await owner.call(`/maps/${mapId}/places`, {
  method: 'POST',
  body: {
    name: 'Тестовое место',
    description: 'Описание для проверки',
    category: 'museum',
    status: 'planned',
    address: 'Москва, Тверская, 1',
    lat: 55.7576,
    lng: 37.5947,
    eventAt: null,
    rating: null,
  },
});
ok(place.status === 201 && place.data?.place?.name === 'Тестовое место', 'create place');
const placeId = place.data.place.id;

const detail = await owner.call(`/maps/${mapId}`);
ok(detail.status === 200 && detail.data.places.length === 1, 'map detail includes place');
const shareCode = detail.data.map.shareCode;
ok(typeof shareCode === 'string' && shareCode.length >= 6, 'share code generated');

const patched = await owner.call(`/places/${placeId}`, {
  method: 'PATCH',
  body: { status: 'visited', rating: 5 },
});
ok(patched.status === 200 && patched.data.place.status === 'visited', 'toggle place to visited');
ok(patched.data.place.rating === 5, 'rating saved');

const joined = await demo.call('/maps/join', { method: 'POST', body: { code: shareCode } });
ok(joined.status === 200 && joined.data?.map?.id === mapId, 'demo joins shared map by code');
ok(joined.data?.map?.role === 'editor', 'joined as editor');

const demoMaps = await demo.call('/maps');
ok(demoMaps.data.maps.some((map) => map.id === mapId), 'shared map appears in demo list');

const demoPlace = await demo.call(`/maps/${mapId}/places`, {
  method: 'POST',
  body: { name: 'Место от Демида', category: 'food', lat: 55.76, lng: 37.6, status: 'planned' },
});
ok(demoPlace.status === 201, 'editor can add places to shared map');

const badPatch = await demo.call(`/places/${placeId}`, { method: 'PATCH', body: { status: 'archived' } });
ok(badPatch.status === 400, 'invalid status rejected');

const members = await owner.call(`/maps/${mapId}`);
const demoMember = members.data.map.members.find((member) => member.email === 'demo@moscow.app');
ok(Boolean(demoMember), 'owner sees members list');

const setViewer = await owner.call(`/maps/${mapId}/members/${demoMember.id}`, {
  method: 'PATCH',
  body: { role: 'viewer' },
});
ok(setViewer.status === 200, 'owner can change member role');

const viewerAdd = await demo.call(`/maps/${mapId}/places`, {
  method: 'POST',
  body: { name: 'Нельзя', category: 'other', lat: 55.75, lng: 37.6 },
});
ok(viewerAdd.status === 403, 'viewer cannot add places');

const viewerPatchMap = await demo.call(`/maps/${mapId}`, { method: 'PATCH', body: { title: 'Взлом' } });
ok(viewerPatchMap.status === 403, 'viewer cannot edit map settings');

const viewerRead = await demo.call(`/maps/${mapId}`);
ok(viewerRead.status === 200 && viewerRead.data.map.role === 'viewer', 'viewer can read map');
ok(viewerRead.data.map.shareCode === undefined, 'viewer does not receive invite code');

const pending = await owner.call(`/places/${placeId}`, { method: 'PATCH', body: { status: 'planned' } });
ok(pending.status === 200 && pending.data.place.status === 'planned', 'status can be reverted');

const invalidJoin = await demo.call('/maps/join', { method: 'POST', body: { code: 'NOPE1234' } });
ok(invalidJoin.status === 404, 'unknown invite code rejected');

const leave = await demo.call(`/maps/${mapId}/leave`, { method: 'POST' });
ok(leave.status === 200, 'non-owner can leave shared map');

const deleted = await owner.call(`/places/${placeId}`, { method: 'DELETE' });
ok(deleted.status === 200, 'delete place');

const deletedMap = await owner.call(`/maps/${mapId}`, { method: 'DELETE' });
ok(deletedMap.status === 200, 'delete map');

const gone = await owner.call(`/maps/${mapId}`);
ok(gone.status === 404, 'deleted map is gone');

const logout = await owner.call('/auth/logout', { method: 'POST' });
ok(logout.status === 200, 'logout');

const afterLogout = await owner.call('/maps');
ok(afterLogout.status === 401, 'session invalid after logout');

console.log(`\n${failures === 0 ? 'PASS' : 'FAIL'}: ${checks - failures}/${checks} checks\n`);
process.exit(failures === 0 ? 0 : 1);
