// The planned towns west of Poway (../ring.js) with houses from these parts: their yards, roofs, paint and floors as their own rules have them (../ring/rules.js), the house itself fitted in when its street is drawn.
//   YEARS: when each was built, as far as anybody could say (docs/ZONES.md, the comments in ring/rules.js); a place that isn't in OPEN keeps the shared builder's houses for now
import { fitTown } from '../tracts.js'; import { regionAt } from '../../regions.js';
const YEARS = { 'rancho-bernardo': [1963, 1985], 'high-country': [1965, 1985], westwood: [1974, 1980], 'bernardo-heights': [1981, 1990], 'carmel-mountain': [1984, 1990], 'cm-plaza': [1984, 1990], 'highland-ranch': [1986, 1990], 'rolling-hills': [1978, 1990], 'sabre-springs': [1984, 1990] };
export const OPEN = new Set(['westwood']);
// Carmel Mountain and its neighbours: a round window over the front door, or in the gable where there is one floor. Sabre Springs: lap siding to the street and in the gables, plain stucco round the sides and the back, all in the one colour.
const LATE = new Set(['carmel-mountain', 'cm-plaza', 'highland-ranch', 'rolling-hills']);
function style(T, x, z, P) { const id = regionAt(x, z).id; if (LATE.has(id)) T.win = { ...T.win, round: true, over: true, trim: 'foam' }; else if (id === 'sabre-springs' && P.skin === 'siding_lap') { T.wall = 'stucco_sand'; T.upper = ''; T.front = { skin: 'siding_lap', on: 'all', up: true }; T.roof.gable = 'siding_lap'; T.win = { ...T.win, trim: 'board' }; } }
export const planned = fitTown({ kept: true, span: (x, z) => YEARS[regionAt(x, z).id] || [1975, 1990], on: (x, z) => OPEN.has(regionAt(x, z).id), style });
