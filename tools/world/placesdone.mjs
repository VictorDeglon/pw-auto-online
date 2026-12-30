// The places of Poway made by hand: rooms laid out after that very building. Whoever finishes one adds a line; `node tools/world/places.mjs --write` puts it in docs/places.md.
//   [the name on the map (a pattern), what there is]
export const DONE = [
  [/^poway (branch |community )?library$|^san diego county library.*poway/i, 'every public room, after its published photographs'],
  [/^(poway )?city council chambers$|^poway city hall$/i, 'the lobby and the chamber, after its published photograph; the offices beside it: hall and counters'],
  [/^poway post office$/i, "the porch with its boxes and the customers' room with its counter; the outside after photographs and the aerial, the room's contents guessed"],
  [/^poway fire station 1$/i, "the engines' hall with its roll-up door, the lobby and its counter, fitted out as the published guide has it; the outside after the aerial"],
  [/^poway heritage museum$/i, 'the long room after a photograph; the gallery with its carved picture of the valley and the schoolroom, both guessed'],
  [/^poway sheriff('s)? station$/i, 'the lobby, its counter, a report room and an interview room, laid out as such stations are; the outside after the aerial'],
  [/^poway high( school)?$/i, 'the campus: classrooms, halls, gym'],
  [/^poway performing arts theatre$/i, 'lobby with its bar, a house of 96 seats, stage, dressing room, dock; the look after photographs, the layout guessed'],
  [/poway center for the performing arts/i, 'lobby, house, stage, scene shop'],
];
