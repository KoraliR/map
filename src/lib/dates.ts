const MONTHS_SHORT = [
  'янв',
  'фев',
  'мар',
  'апр',
  'мая',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
];

function parseLocal(value: string): Date {
  const normalized = value.length === 10 ? `${value}T12:00` : value;
  return new Date(normalized);
}

export function isEventPast(value: string | null | undefined): boolean {
  if (!value) return false;
  return parseLocal(value).getTime() < Date.now();
}

export function formatEventDate(value: string | null | undefined, withTime = true): string {
  if (!value) return '';
  const date = parseLocal(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameYear = date.getFullYear() === now.getFullYear();
  const day = date.getDate();
  const month = MONTHS_SHORT[date.getMonth()];
  const year = sameYear ? '' : ` ${date.getFullYear()}`;
  const time = withTime
    ? `, ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
    : '';
  return `${day} ${month}${year}${time}`;
}

export function eventDayParts(value: string | null | undefined): { day: string; month: string } | null {
  if (!value) return null;
  const date = parseLocal(value);
  if (Number.isNaN(date.getTime())) return null;
  return { day: String(date.getDate()), month: MONTHS_SHORT[date.getMonth()] };
}

export function relativeEventLabel(value: string | null | undefined): string {
  if (!value) return '';
  const date = parseLocal(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const targetDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diff = Math.round((targetDay - startOfToday) / 86_400_000);
  if (diff === 0) return 'Сегодня';
  if (diff === 1) return 'Завтра';
  if (diff === 2) return 'Послезавтра';
  if (diff < 0) return 'Прошло';
  return `через ${diff} ${pluralDays(diff)}`;
}

export function pluralDays(n: number): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return 'дней';
  if (last === 1) return 'день';
  if (last >= 2 && last <= 4) return 'дня';
  return 'дней';
}

export function toDatetimeLocal(value: string | null | undefined): string {
  if (!value) return '';
  return value.length >= 16 ? value.slice(0, 16) : `${value}T12:00`;
}

export interface Rank {
  title: string;
  hint: string;
  level: number;
}

export function explorerRank(percent: number): Rank {
  if (percent >= 85) return { title: 'Легенда Москвы', hint: 'Город у ваших ног', level: 4 };
  if (percent >= 60) return { title: 'Москвич', hint: 'Знаете город лучше многих', level: 3 };
  if (percent >= 30) return { title: 'Горожанин', hint: 'Уже есть любимые маршруты', level: 2 };
  return { title: 'Новичок', hint: 'Всё только начинается', level: 1 };
}
