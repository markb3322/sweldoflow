import { DoleHolidayClassification } from '../types/payroll';

export interface PhilippineHoliday {
  date: string; // YYYY-MM-DD
  month: number; // 1-12
  day: number; // 1-31
  title: string;
  category: 'Regular' | 'Special';
  doleClassification?: DoleHolidayClassification;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function makeDateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

// Meeus/Jones/Butcher Gregorian Easter algorithm
function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=March, 4=April
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function addDays(base: Date, offsetDays: number): Date {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + offsetDays);
  return copy;
}

// Last Monday of August (National Heroes Day)
function getNationalHeroesDay(year: number): Date {
  const aug31 = new Date(year, 7, 31); // month index 7 = August
  const dow = aug31.getDay(); // 0=Sun, 1=Mon...
  const diffToMon = (dow + 6) % 7;
  return addDays(aug31, -diffToMon);
}

// Movable Lunar & Islamic PH Holidays (2024-2032)
const MOVABLE_HOLIDAYS_BY_YEAR: Record<
  number,
  { month: number; day: number; title: string; category: 'Regular' | 'Special' }[]
> = {
  2024: [
    { month: 2, day: 10, title: 'Chinese New Year', category: 'Special' },
    { month: 4, day: 10, title: "Eid'l Fitr", category: 'Regular' },
    { month: 6, day: 17, title: "Eid'l Adha", category: 'Regular' },
  ],
  2025: [
    { month: 1, day: 29, title: 'Chinese New Year', category: 'Special' },
    { month: 3, day: 31, title: "Eid'l Fitr", category: 'Regular' },
    { month: 6, day: 7, title: "Eid'l Adha", category: 'Regular' },
  ],
  2026: [
    { month: 2, day: 17, title: 'Chinese New Year', category: 'Special' },
    { month: 3, day: 20, title: "Eid'l Fitr", category: 'Regular' },
    { month: 5, day: 27, title: "Eid'l Adha", category: 'Regular' },
  ],
  2027: [
    { month: 2, day: 6, title: 'Chinese New Year', category: 'Special' },
    { month: 3, day: 10, title: "Eid'l Fitr", category: 'Regular' },
    { month: 5, day: 17, title: "Eid'l Adha", category: 'Regular' },
  ],
  2028: [
    { month: 1, day: 26, title: 'Chinese New Year', category: 'Special' },
    { month: 2, day: 27, title: "Eid'l Fitr", category: 'Regular' },
    { month: 5, day: 5, title: "Eid'l Adha", category: 'Regular' },
  ],
  2029: [
    { month: 2, day: 13, title: 'Chinese New Year', category: 'Special' },
    { month: 2, day: 14, title: "Eid'l Fitr", category: 'Regular' },
    { month: 4, day: 24, title: "Eid'l Adha", category: 'Regular' },
  ],
  2030: [
    { month: 2, day: 3, title: 'Chinese New Year', category: 'Special' },
    { month: 2, day: 4, title: "Eid'l Fitr", category: 'Regular' },
    { month: 4, day: 13, title: "Eid'l Adha", category: 'Regular' },
  ],
  2031: [
    { month: 1, day: 23, title: 'Chinese New Year', category: 'Special' },
  ],
  2032: [
    { month: 2, day: 11, title: 'Chinese New Year', category: 'Special' },
  ],
};

const FIXED_PH_HOLIDAYS: {
  month: number;
  day: number;
  title: string;
  category: 'Regular' | 'Special';
}[] = [
  { month: 1, day: 1, title: "New Year's Day", category: 'Regular' },
  { month: 2, day: 25, title: 'EDSA Revolution Anniv.', category: 'Special' },
  { month: 4, day: 9, title: 'Araw ng Kagitingan', category: 'Regular' },
  { month: 5, day: 1, title: 'Labor Day', category: 'Regular' },
  { month: 6, day: 12, title: 'Independence Day', category: 'Regular' },
  { month: 8, day: 21, title: 'Ninoy Aquino Day', category: 'Special' },
  { month: 11, day: 1, title: "All Saints' Day", category: 'Special' },
  { month: 11, day: 2, title: "All Souls' Day", category: 'Special' },
  { month: 11, day: 30, title: 'Bonifacio Day', category: 'Regular' },
  { month: 12, day: 8, title: 'Immaculate Conception', category: 'Special' },
  { month: 12, day: 24, title: 'Christmas Eve', category: 'Special' },
  { month: 12, day: 25, title: 'Christmas Day', category: 'Regular' },
  { month: 12, day: 30, title: 'Rizal Day', category: 'Regular' },
  { month: 12, day: 31, title: 'Last Day of the Year', category: 'Special' },
];

export function getPhilippineHolidaysForYear(year: number): PhilippineHoliday[] {
  const byDate = new Map<string, PhilippineHoliday>();

  const pushHoliday = (
    month: number,
    day: number,
    title: string,
    category: 'Regular' | 'Special',
    explicitDole?: DoleHolidayClassification
  ) => {
    const date = makeDateKey(year, month, day);
    const existing = byDate.get(date);
    if (existing) {
      const bothRegular =
        existing.category === 'Regular' && category === 'Regular';
      const nextCategory: 'Regular' | 'Special' =
        existing.category === 'Regular' || category === 'Regular'
          ? 'Regular'
          : 'Special';
      const nextDole: DoleHolidayClassification = bothRegular
        ? 'double_regular'
        : nextCategory === 'Regular'
        ? 'regular_holiday'
        : explicitDole || 'special_non_working';
      byDate.set(date, {
        date,
        month,
        day,
        title: `${existing.title} / ${title}`,
        category: nextCategory,
        doleClassification: nextDole,
      });
    } else {
      byDate.set(date, {
        date,
        month,
        day,
        title,
        category,
        doleClassification:
          explicitDole ||
          (category === 'Regular' ? 'regular_holiday' : 'special_non_working'),
      });
    }
  };

  FIXED_PH_HOLIDAYS.forEach((h) =>
    pushHoliday(
      h.month,
      h.day,
      h.title,
      h.category,
      h.month === 2 && h.day === 25
        ? 'special_working'
        : h.category === 'Regular'
        ? 'regular_holiday'
        : 'special_non_working'
    )
  );

  // Holy Week
  const easter = getEasterSunday(year);
  const maundyThursday = addDays(easter, -3);
  const goodFriday = addDays(easter, -2);
  const blackSaturday = addDays(easter, -1);

  pushHoliday(
    maundyThursday.getMonth() + 1,
    maundyThursday.getDate(),
    'Maundy Thursday',
    'Regular',
    'regular_holiday'
  );
  pushHoliday(
    goodFriday.getMonth() + 1,
    goodFriday.getDate(),
    'Good Friday',
    'Regular',
    'regular_holiday'
  );
  pushHoliday(
    blackSaturday.getMonth() + 1,
    blackSaturday.getDate(),
    'Black Saturday',
    'Special',
    'special_non_working'
  );

  // National Heroes Day (Last Monday of August)
  const heroesDay = getNationalHeroesDay(year);
  pushHoliday(
    heroesDay.getMonth() + 1,
    heroesDay.getDate(),
    'National Heroes Day',
    'Regular',
    'regular_holiday'
  );

  // Movable Lunar & Islamic Holidays
  const movable = MOVABLE_HOLIDAYS_BY_YEAR[year] || [];
  movable.forEach((h) =>
    pushHoliday(
      h.month,
      h.day,
      h.title,
      h.category,
      h.category === 'Regular' ? 'regular_holiday' : 'special_non_working'
    )
  );

  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function getPhilippineHolidaysForMonth(
  year: number,
  month: number
): PhilippineHoliday[] {
  return getPhilippineHolidaysForYear(year).filter((h) => h.month === month);
}

export function getPhilippineHolidayByDate(
  year: number,
  month: number,
  day: number
): PhilippineHoliday | undefined {
  const key = makeDateKey(year, month, day);
  return getPhilippineHolidaysForMonth(year, month).find((h) => h.date === key);
}

export function getDoleHolidaysForMonth(
  year: number,
  month: number,
  customOverrides: {
    date: string;
    name: string;
    classification: DoleHolidayClassification;
  }[] = []
): PhilippineHoliday[] {
  const base = getPhilippineHolidaysForMonth(year, month);
  const byDate = new Map<string, PhilippineHoliday>();
  base.forEach((h) => byDate.set(h.date, h));

  customOverrides.forEach((ov) => {
    const parts = ov.date.split('-').map(Number);
    if (parts.length === 3 && parts[0] === year && parts[1] === month) {
      byDate.set(ov.date, {
        date: ov.date,
        month: parts[1],
        day: parts[2],
        title: ov.name || 'Company / DOLE Holiday',
        category:
          ov.classification === 'regular_holiday' ||
          ov.classification === 'double_regular' ||
          ov.classification === 'regular_on_rest_day'
            ? 'Regular'
            : 'Special',
        doleClassification: ov.classification,
      });
    }
  });

  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}
