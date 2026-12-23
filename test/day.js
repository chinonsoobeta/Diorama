// The days on which the timetables are checked. They come from the data, so new timetables need no new dates here.
import { readFileSync } from 'node:fs';
import { WEST_TO_EAST } from '../src/cities.js';
import { shift } from '../src/network.js';

const [first, ...rest] = WEST_TO_EAST.map((c) => new Set(Object.entries(JSON.parse(readFileSync(`public/data/${c}.json`)).dates).flatMap(([day, services]) => (services.length ? [day] : []))));
const all = [...first].sort().filter((d) => rest.every((days) => days.has(d))), HOLIDAY = /(01-01|06-24|07-01|09-30|11-11|12-2[456]|12-31)$/; // the others fall on a Monday or a Friday
const pick = (...weekdays) => all.find((d) => weekdays.includes(new Date(d).getUTCDay()));
/** The first ordinary Tuesday, Wednesday or Thursday that every city covers, with the day after it. */
export const DAY = all.find((d) => [2, 3, 4].includes(new Date(d).getUTCDay()) && !HOLIDAY.test(d) && all.includes(shift(d, 1)));
export const SATURDAY = pick(6), SUNDAY = pick(0) ?? SATURDAY; // Toronto's timetables are short, and some have no Sunday
