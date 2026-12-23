// The line above the time bar, for what the map cannot show by itself.
import { DAY_END, shift } from './network.js';
import { serviceTime } from './time.js';
import { $, put } from './ui.js';
import { date, locale, say } from './words.js';
import { changed, city, net, state } from './world.js';

let told = null, asked = null, lacking = {}; // asked: the calendar is open, and is so many days ahead of the service day. lacking: the agencies without a timetable on the shown day
/** Something to say for a while. `words` is a function, because the language may change in the meantime. Without any, what was said last goes away. */
export function tell(words) { told = words ? { words } : null; changed(); }
/** The calendar opens, or closes again with null. */
export function asking(days) { asked = days; changed(); }
/** Has the timetable run out? Then there is no "now" to show. */
export const over = () => !net.dates[serviceTime().date]?.length;
/** Is a message still fresh? Its time starts when it first gets its turn. */
const fresh = (message) => performance.now() < (message.until ??= performance.now() + 12_000);

const list = (words) => new Intl.ListFormat(locale()).format(words), called = (agency) => say(city.agencies[agency]);
/** Which days can be chosen, and which agencies' timetables end sooner. After midnight the calendar is `days` ahead. */
export function span(days = 0) {
  const on = (day) => date(shift(day, days), 'plain'), sooner = Object.entries(net.ends).map(([agency, last]) => `${called(agency)} (${on(last)})`);
  return `${say('Timetables cover {first} to {last}.', { first: on(net.days[0]), last: on(net.days.at(-1)) })}${sooner.length ? ` ${say('They end sooner for {names}.', { names: list(sooner) })}` : ''}`;
}
/** Is one of the lines shown by themselves run by an agency without a timetable on this day? */
const missed = () => state.only && net.routes.some((r, i) => (state.only.routes?.has(i) ?? state.only.modes?.has(r.mode.key)) && lacking.agencies.some((a) => r.id.startsWith(`${a}:`)));

export function renderNotice() {
  if (told && !fresh(told)) told = null;
  if (lacking.day !== net.day) lacking = { day: net.day, agencies: Object.keys(net.ends).filter((a) => net.ends[a] < net.day) };
  const last = net.day === net.days.at(-1);
  const text = asked !== null ? span(asked) : told ? told.words() : last && state.t >= DAY_END - 1 ? say('The timetable ends here.')
    : last && over() ? say('You’re viewing {date}, the last day in the timetable.', { date: date(net.day, 'plain') })
    : lacking.agencies.length && (missed() || fresh(lacking)) ? say('The map is missing {names} on this day, because there’s no timetable yet.', { names: list(lacking.agencies.map(called)) }) : '';
  $('notice').hidden = !text; if (text) put($('notice'), text);
}
