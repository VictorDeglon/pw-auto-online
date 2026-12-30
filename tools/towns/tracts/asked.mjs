// Lines asked of files that belong to somebody else, tried by the tools here as if they were in (usePatches) and put in by apply.mjs: { file, from, to }. Everything asked for so far is in the shared files; new wishes go in this list again.
export const PATCHES = [
  { file: 'index.html', from: "if (B.yard && B.yard.own && WALLARR && ch.wall[0].b && !B.low) {", to: "if (B.yard && WALLARR && ch.wall[0].b && !B.low && (B.yard.own || townFits(B))) {" },
  { file: 'index.html', from: "if (Y.gar && !Y.own) { // a trim header over", to: "if (Y.gar && !Y.own && !Y.T) { // a trim header over" },
  { file: 'index.html', from: "import { createTowns, townGrade,", to: "import { createTowns, townFits, townGrade," },
];
