// Downtown, the working neighbourhoods, the inland towns, everything between the towns, and Tijuana: zone 15 and on (src/world/towns/index.js says what goes here; docs/towns/city.md what stands there)
//   city/districts.js the names and where they reach   city/rules.js what each is built of
import { BETWEEN } from './city/districts.js'; import { look, plan, TOWN_ERA } from './city/rules.js';
export default {
  id: 'city', look, plan,
  regions: [...Object.keys(TOWN_ERA), ...BETWEEN.map(b => b.id)],
  places: [],
};
