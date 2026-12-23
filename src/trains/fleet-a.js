// Vancouver: for every line the models that run on it, the newest first, and how many trains of each in December 2026.
// Mark V: TransLink's count of 30 November. The others are the cars that exist, divided into the usual trains; of the Mark I, about 100 of 150 may be left.
import canada from './canada.js';
import mark1 from './mark1.js';
import early, { late } from './mark2.js';
import mark3 from './mark3.js';
import mark5 from './mark5.js';

export default { vancouver: { expo: [[mark5, 15], [mark3, 21], [late, 12], [mark1, 16]], millennium: [[early, 30]], canada: [[canada, 32]] } };
