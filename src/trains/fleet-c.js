// Light rail, streetcars and Ottawa. For every line the models that run on it, the newest first, and how many trains of each (December 2026). Where only cars are counted, that is the cars divided by the cars in a train.
import outlook from './outlook.js';
import s200 from './s200.js';
import sd160, { edmonton as sd160E, metro as sd160M } from './sd160.js';
import u2, { edmonton as u2E, metro as u2M } from './u2.js';
import { ion, eglinton, valley, valleyTwo } from './freedom.js';
import spirit, { finch } from './citadis.js';
import { flirt, lint, lintTwo } from './otrain.js';

const calgary = [[s200, 18], [sd160, 27], [u2, 8]]; // 72, 109 and 32 cars, four a train. Which line gets which is not published
export default {
  toronto: { streetcar: [[outlook, 264]], line5: [[eglinton, 38]], line6: [[finch, 18]] },
  calgary: { red: calgary, blue: calgary },
  edmonton: { capital: [[sd160E, 57], [u2E, 37]], metro: [[sd160M, 57], [u2M, 37]], valley: [[valley, 2], [valleyTwo, 1]] }, // 57 and 37 cars. On the Valley Line every third train is a double one
  ottawa: { line1: [[spirit, 13]], line2: [[flirt, 6], [lintTwo, 1]], line4: [[lint, 1]] },
  waterloo: { ion: [[ion, 15]] },
};
