import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, uid, nowIso } from './db.js';
import { hashPassword, newShareCode } from './security.js';

function localIso(daysFromNow, hour, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, minute, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Places for «Моя Москва» */
const myMoscow = [
  {
    name: 'Красная площадь',
    description: 'Точка отсчёта. Пройтись по брусчатке в шесть утра, пока город ещё спит, и сфотографировать пустую площадь — обязательно к исполнению.',
    category: 'landmark',
    status: 'visited',
    address: 'Красная площадь',
    lat: 55.7539,
    lng: 37.6208,
    rating: 5,
  },
  {
    name: 'Парк Горького',
    description: 'Прогулка по набережной, прокат велосипеда и лимонад у фонтана. Летом — пляж, зимой — каток. Проверено: работает круглый год.',
    category: 'park',
    status: 'visited',
    address: 'Крымский Вал, 9',
    lat: 55.7298,
    lng: 37.6019,
    rating: 5,
  },
  {
    name: 'Музей «Гараж»',
    description: 'Современное искусство в бывшем ресторане «Времена года». Здание Парка Горького, длинные очереди по выходным и очень сильные выставки.',
    category: 'museum',
    status: 'visited',
    address: 'ул. Крымский Вал, 9, стр. 32',
    lat: 55.7292,
    lng: 37.6025,
    rating: 4,
  },
  {
    name: 'ВДНХ',
    description: 'Огромная территория, на которую нужен целый день. Павильоны, фонтаны, «Космос» и тот самый каток зимой. План: дойти до всех павильонов.',
    category: 'landmark',
    status: 'planned',
    address: 'просп. Мира, 119',
    lat: 55.8264,
    lng: 37.6377,
  },
  {
    name: 'Музей космонавтики',
    description: 'Внутри основания монумента «Покорителям космоса». Настоящие спускаемые аппараты, скафандры и очень атмосферный свет.',
    category: 'museum',
    status: 'planned',
    address: 'просп. Мира, 111',
    lat: 55.8227,
    lng: 37.6399,
  },
  {
    name: 'Парк «Зарядье»',
    description: 'Парящий мост, медиацентр и вид на Кремль с неожиданного ракурса. Лучше приходить за час до заката.',
    category: 'park',
    status: 'visited',
    address: 'ул. Варварка, 6, стр. 1',
    lat: 55.751,
    lng: 37.629,
    rating: 4,
  },
  {
    name: 'Третьяковская галерея',
    description: 'Главное здание в Лаврушинском переулке: от икон Рублёва до «Девочки с персиками». Купить билеты заранее и не спешить.',
    category: 'museum',
    status: 'planned',
    address: 'Лаврушинский пер., 10',
    lat: 55.7415,
    lng: 37.6208,
  },
  {
    name: 'ГМИИ им. А. С. Пушкина',
    description: 'Зал греческого дворика, слепки Микеланджело и импрессионисты. Два часа пролетают незаметно.',
    category: 'museum',
    status: 'visited',
    address: 'ул. Волхонка, 12',
    lat: 55.7473,
    lng: 37.605,
    rating: 5,
  },
  {
    name: 'Смотровая на Воробьёвых горах',
    description: 'Панорама на 180 градусов: Лужники, МГУ и сталинские высотки. Зимой — с термосом, летом — с мороженым.',
    category: 'viewpoint',
    status: 'visited',
    address: 'Воробьёвы горы',
    lat: 55.7103,
    lng: 37.543,
    rating: 5,
  },
  {
    name: 'Патриаршие пруды',
    description: 'Квадрат вокруг пруда, лебеди, кофейни и ощущение маленького города внутри большого. Идеально для медленного воскресенья.',
    category: 'walk',
    status: 'visited',
    address: 'Патриаршие пруды',
    lat: 55.7639,
    lng: 37.592,
    rating: 4,
  },
  {
    name: 'Дом Мельникова',
    description: 'Знаменитый цилиндр в Кривоарбатском переулке — единственный в мире дом-цилиндр, построенный архитектором для себя. Внутрь — только по записи.',
    category: 'landmark',
    status: 'planned',
    address: 'Кривоарбатский пер., 10',
    lat: 55.748,
    lng: 37.582,
  },
  {
    name: 'Парк «Сокольники»',
    description: 'Сосны, велодорожки и тишина в двадцати минутах от центра. Взять кофе и потеряться на пару часов.',
    category: 'park',
    status: 'planned',
    address: 'ул. Сокольнический Вал, 1',
    lat: 55.794,
    lng: 37.676,
  },
  {
    name: 'Кинотеатр «Художественный»',
    description: 'Старейший кинотеатр Москвы после реставрации: бархатные кресла, исторический фасад и хорошая программа. Сходить на ночной сеанс.',
    category: 'culture',
    status: 'planned',
    address: 'Арбатская пл., 14',
    lat: 55.7576,
    lng: 37.5947,
  },
  {
    name: 'Депо Лесная',
    description: 'Бывшее трамвайное депо, теперь фуд-маркет. Внутри — десятки кухонь, на улице — длинные столы и музыка. Идти голодным.',
    category: 'food',
    status: 'visited',
    address: 'ул. Лесная, 20, стр. 3',
    lat: 55.7796,
    lng: 37.5872,
    rating: 4,
  },
  {
    name: 'Коломенское',
    description: 'Деревянный дворец, яблоневые сады и вид на Москву-реку. Забронировать целый день и взять плед.',
    category: 'park',
    status: 'planned',
    address: 'просп. Андропова, 39',
    lat: 55.6698,
    lng: 37.67,
  },
  {
    name: 'Новодевичий монастырь',
    description: 'Белые стены, пруд и тишина. Один из самых красивых архитектурных ансамблей города — особенно на закате.',
    category: 'landmark',
    status: 'visited',
    address: 'Новодевичий пр-д, 1',
    lat: 55.7256,
    lng: 37.5567,
    rating: 5,
  },
  {
    name: 'PANORAMA360',
    description: 'Смотровая на 89-м этаже башни «Федерация». Город как на ладони, а наверху — минусовая температура и фабрика мороженого.',
    category: 'viewpoint',
    status: 'planned',
    address: 'Пресненская наб., 12',
    lat: 55.7495,
    lng: 37.539,
  },
  {
    name: 'Винзавод',
    description: 'Бывший винзавод, ныне — галереи, книжный и кофейня во дворе. Хорошо совмещать с прогулкой по Курскому.',
    category: 'culture',
    status: 'visited',
    address: '4-й Сыромятнический пер., 1, стр. 6',
    lat: 55.7558,
    lng: 37.6634,
    rating: 4,
  },
  {
    name: 'Каток на ВДНХ',
    description: 'Самый большой каток в Москве, с искусственным льдом и музыкой. Взять коньки напрокат и не упасть.',
    category: 'event',
    status: 'planned',
    address: 'ВДНХ, Главный вход',
    lat: 55.8303,
    lng: 37.6324,
    eventAt: localIso(9, 19, 0),
  },
  {
    name: 'Концерт «Мумий Тролль»',
    description: 'Большой зимний концерт. Билеты уже на руках — встретимся у входа за полчаса до начала.',
    category: 'event',
    status: 'planned',
    address: 'Live Arena, Ходынский б-р',
    lat: 55.7895,
    lng: 37.5322,
    eventAt: localIso(17, 20, 0),
  },
];

const weekend = [
  {
    name: 'Чистые пруды',
    description: 'Круг вокруг пруда, книжный «Циолковский» и завтрак в «Кулинарной лавке». Идеальный маршрут на субботнее утро.',
    category: 'walk',
    status: 'planned',
    address: 'Чистопрудный б-р',
    lat: 55.764,
    lng: 37.644,
  },
  {
    name: 'Электротеатр Станиславский',
    description: 'Спектакль «Старший сын» в необычной постановке. Начало в 19:00, не опаздывать — двери закрывают.',
    category: 'culture',
    status: 'planned',
    address: 'ул. Тверская, 23',
    lat: 55.7644,
    lng: 37.6042,
  },
  {
    name: 'Парк «Ходынское поле»',
    description: 'Огромный луг, качели и закаты без толпы. Прихватить плед и что-нибудь из «Депо».',
    category: 'park',
    status: 'visited',
    address: 'Ходынский б-р',
    lat: 55.79,
    lng: 37.53,
    rating: 4,
  },
  {
    name: 'Завтрак в «Кофемании»',
    description: 'Сырники и флэт-уайт на Патриках. Встречаемся в 10:30, столик у окна.',
    category: 'food',
    status: 'planned',
    address: 'Малая Бронная ул., 4',
    lat: 55.7631,
    lng: 37.5932,
  },
  {
    name: 'Выставка в Пушкинском',
    description: 'Совместный поход на новую выставку. Билеты на 14:00, после — обед в «Волхонке».',
    category: 'event',
    status: 'planned',
    address: 'ул. Волхонка, 12',
    lat: 55.7473,
    lng: 37.605,
    eventAt: localIso(23, 14, 0),
  },
  {
    name: 'Москва-Сити',
    description: 'Прогулка по набережной и подъём на смотровую. Вечером включается подсветка — самое время для фото.',
    category: 'landmark',
    status: 'visited',
    address: 'Пресненская наб.',
    lat: 55.7496,
    lng: 37.5395,
    rating: 5,
  },
  {
    name: 'Новогодняя ярмарка на Красной площади',
    description: 'Глинтвейн, карусели и ярмарка. Идём в будний день, чтобы не стоять в очереди.',
    category: 'event',
    status: 'planned',
    address: 'Красная площадь',
    lat: 55.7539,
    lng: 37.6208,
    eventAt: localIso(5, 18, 30),
  },
];

const breakfast = [
  {
    name: 'Столовая №1',
    description: 'Домашняя еда, компот и очень быстро. Проверенное место для обеденного перерыва.',
    category: 'food',
    status: 'visited',
    address: 'Никольская ул., 12',
    lat: 55.7565,
    lng: 37.6235,
    rating: 4,
  },
  {
    name: 'Кофемания на Патриарших',
    description: 'Сырники, флэт-уайт и люди с ноутбуками. Очередь по выходным, но оно того стоит.',
    category: 'food',
    status: 'visited',
    address: 'Малая Бронная ул., 4',
    lat: 55.7631,
    lng: 37.5932,
    rating: 4,
  },
  {
    name: 'Surf Coffee',
    description: 'Кофе с собой и скейтборды на стенах. Взять раф и пойти гулять по Покровке.',
    category: 'food',
    status: 'planned',
    address: 'Покровка, 21',
    lat: 55.7592,
    lng: 37.6444,
  },
  {
    name: 'Пекарня «Хлеб и Соль»',
    description: 'Круассаны и багеты. Забежать утром, пока не разобрали.',
    category: 'food',
    status: 'planned',
    address: 'Тверская ул., 6',
    lat: 55.7588,
    lng: 37.6045,
  },
];

function insertUser(name, email, password, color) {
  const { hash, salt } = hashPassword(password);
  const id = uid();
  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, password_salt, avatar_color, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, name, email, hash, salt, color, nowIso());
  return id;
}

function insertMap(ownerId, title, description, emoji, shareCode) {
  const id = uid();
  const ts = nowIso();
  db.prepare(
    `INSERT INTO maps (id, owner_id, title, description, emoji, share_code, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, ownerId, title, description, emoji, shareCode, ts, ts);
  db.prepare(`INSERT INTO map_members (map_id, user_id, role, joined_at) VALUES (?, ?, 'owner', ?)`).run(
    id,
    ownerId,
    ts,
  );
  return id;
}

function addMember(mapId, userId, role) {
  db.prepare(
    `INSERT OR REPLACE INTO map_members (map_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)`,
  ).run(mapId, userId, role, nowIso());
}

function insertPlaces(mapId, places, authorId) {
  const stmt = db.prepare(
    `INSERT INTO places (id, map_id, name, description, category, status, address, lat, lng, event_at, rating, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const p of places) {
    const ts = nowIso();
    stmt.run(
      uid(),
      mapId,
      p.name,
      p.description,
      p.category,
      p.status,
      p.address,
      p.lat,
      p.lng,
      p.eventAt ?? null,
      p.rating ?? null,
      authorId,
      ts,
      ts,
    );
  }
}

export function seedDemo({ force = false } = {}) {
  const count = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (count > 0 && !force) return false;

  if (force) {
    db.exec('DELETE FROM places; DELETE FROM map_members; DELETE FROM maps; DELETE FROM sessions; DELETE FROM users;');
  }

  const demoId = insertUser('Демид', 'demo@moscow.app', 'demo1234', '#f5c451');
  const annaId = insertUser('Анна', 'anna@moscow.app', 'anna1234', '#ff5c8a');
  const maxId = insertUser('Максим', 'max@moscow.app', 'max12345', '#5ad1ff');

  const myMap = insertMap(
    demoId,
    'Моя Москва',
    'Личная карта: что уже пройдено и что ещё предстоит. Места, события и планы на выходные.',
    '🌆',
    newShareCode(),
  );
  const weekendMap = insertMap(
    annaId,
    'Москва на выходные',
    'Наша общая карта на двоих. Добавляйте места и события — отмечать вместе веселее.',
    '💛',
    'MOSCOW26',
  );
  const breakfastMap = insertMap(
    demoId,
    'Завтраки и кофе',
    'Куда пойти завтракать в центре. Коллекция проверенных и ещё не опробованных мест.',
    '🥐',
    newShareCode(),
  );

  addMember(weekendMap, demoId, 'editor');
  addMember(weekendMap, maxId, 'editor');

  insertPlaces(myMap, myMoscow, demoId);
  insertPlaces(weekendMap, weekend, annaId);
  insertPlaces(breakfastMap, breakfast, demoId);

  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const done = seedDemo({ force: process.argv.includes('--force') });
  console.log(done ? 'Демо-данные созданы.' : 'База уже содержит пользователей. Используйте --force для пересоздания.');
}
