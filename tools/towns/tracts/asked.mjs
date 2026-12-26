// What the tract houses ask of the shared files (build/towns/requests.md has the same, with why), as exact replacements: the viewers run with them, the game once they're in.
export const PATCHES = [
  { file: 'src/world/bldkit.js', from: "Object.entries(blocks())", to: "Object.entries({ ...blocks(), ...(o.blocks ? o.blocks() : {}) })" },
  { file: 'src/world/bldkit.js', from: "it.m = new Float32Array(m4.compose(p, q, s).elements);", to: "it.m ||= new Float32Array(m4.compose(p, q, s).elements); /* (an item may bring its own: a rafter, a panel on a slope) */" },
];
