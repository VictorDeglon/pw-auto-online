// Poway High and Espola Road (zone 1 of docs/ZONES.md): its houses. Everything else there (the school, the road, the banks) is built in the shared files; this town only says who builds the houses.
// Custom homes on half an acre and more, put up from the middle of the 1960s, when the school had opened, to the end of the 1980s, on old avocado ground, with the oaks left in the draws: the tracts' houses, ranch-wide.
import { houseTown } from './tracts.js';
export default { id: 'espola', boxes: [[100, -5300, 1900, -3600]], regions: ['espola'], ...houseTown({ span: () => [1965, 1988], oaks: () => true }) };
