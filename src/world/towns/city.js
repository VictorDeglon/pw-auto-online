// Downtown, the working neighbourhoods, the inland towns, everything between the towns, and Tijuana: zone 15 and on (src/world/towns/index.js says what goes here; docs/towns/city.md what stands there)
//   city/districts.js the names and where they reach   city/rules.js what each is built of   city/yards.js the lots in front, as dry and as worn as they are   city/gateways.js the names over the avenues, Tijuana's arch   city/avenues.js the shops along them
import { BETWEEN } from './city/districts.js'; import { look, plan, TOWN_ERA } from './city/rules.js'; import { dress, mess, paint } from './city/yards.js'; import { places } from './city/gateways.js'; import { AVENUES as AV } from './city/avenues.js';
export default {
  id: 'city', look, plan, dress, mess, paint, skip: AV.skip, clear: AV.STANDS, stand: AV.STANDS, plants: AV.plants,
  regions: [...Object.keys(TOWN_ERA), ...BETWEEN.map(b => b.id)],
  places: [...places, ...AV.PLACES],
};
