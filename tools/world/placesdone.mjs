// The places of Poway made by hand: rooms laid out after that very building. Whoever finishes one adds a line; `node tools/world/places.mjs --write` puts it in docs/places.md.
//   [the name on the map (a pattern), what there is]
export const DONE = [
  [/^poway (branch )?library|^san diego county library.*poway/i, 'every public room, after its published photographs'],
  [/^poway high( school)?$/i, 'the campus: classrooms, halls, gym'],
  [/poway center for the performing arts/i, 'lobby, house, stage, scene shop'],
];
