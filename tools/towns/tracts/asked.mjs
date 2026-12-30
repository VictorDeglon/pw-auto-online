// Lines asked of files that belong to somebody else, tried by the tools here as if they were in (usePatches) and put in by apply.mjs. Empty when everything asked for is in.
// Old Poway, the civic centre and Poway Road (zones 2, 3, 4): its map houses become the tracts' houses, with rooms, people and locks (houseTown in src/world/towns/tracts.js). The old town, what is built there by hand and the four main streets elsewhere stay as they are.
const F = 'src/world/towns/old-poway.js';
export const PATCHES = [
  { file: F, from: "import * as MAIN from './city/old-poway.js';", to: "import { houseTown } from './tracts.js';\nimport * as MAIN from './city/old-poway.js';" },
  { file: F, from: "import { skip, look, plan, plants, CLEAR, STAND, LOTS } from './old-poway/rules.js';", to: "import { skip, look, plan, plants, CLEAR, STAND, LOTS, oldTown } from './old-poway/rules.js';" },
  { file: F, from: "export default {\n  id: 'old-poway',\n", to: `// the houses between: the first tracts north of the shops (1957 to 1968), the streets behind Poway Road (1960 to 1978), the west end's (1964 to 1982). Not the old town's cottages, nor anything on ground built on by hand
const on = (q, x, z) => { let c = false; for (let i = 0, n = q.length, j = n - 2; i < n; j = i, i += 2) if (q[i + 1] > z !== q[j + 1] > z && x < (q[j] - q[i]) * (z - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) c = !c; return c; };
const HOUSES = houseTown({ span: (x, z) => x < -900 ? [1964, 1982] : z < -100 ? [1957, 1968] : [1960, 1978], mine: (x, z) => !oldTown(x, z) && !MAIN.onMain(x, z) && !STAND.some(q => on(q, x, z)) });
export default {
  id: 'old-poway', ...HOUSES,
` },
  { file: 'src/world/towns/old-poway/rules.js', from: "\nconst oldTown = (x, z) =>", to: "\nexport const oldTown = (x, z) =>" },
];
