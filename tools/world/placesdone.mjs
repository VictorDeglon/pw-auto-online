// The places of Poway made by hand: rooms laid out after that very building. Whoever finishes one adds a line; `node tools/world/places.mjs --write` puts it in docs/places.md.
//   [the name on the map (a pattern), what there is]
export const DONE = [
  [/^poway (branch |community )?library$|^san diego county library.*poway/i, 'every public room, after its published photographs'],
  [/^(poway )?city council chambers$|^poway city hall$/i, 'the lobby and the chamber, after its published photograph; the offices beside it: hall and counters'],
  [/^poway high( school)?$/i, 'the campus: classrooms, halls, gym'],
  [/poway center for the performing arts/i, 'lobby, house, stage, scene shop'],
];
