// The game's own songs (assets/music): the theme and the exploring music. The car radio's own songs are a station in
// index.html (STATIONS).
//   theme    'Descent into Luxury', looped on the main menu (after the loading screen) and the pause screen
//   explore  'Sunset Freeway' and 'California Twilight', on foot, taking turns, with quiet spells between them
// Plain <audio> elements (they stream: no song is ever decoded whole into memory), faded by hand; the exploring songs
// take turns in one element, so the page never holds more than the theme and one song.
// Going into the world crossfades (M.enter): the theme goes out over three seconds while the first exploring song comes
// up under it at once (it's fetched while you're on the menu, M.prep), so there's never a gap or a lone beep.
//   const M = createMusic()   M.theme(on)   M.explore(on)   M.update(dt)   M.prep()   M.enter()   M.volume = 0..1
export const OWN = {
  theme: { title: 'Descent into Luxury', file: 'assets/music/Descent_into_Luxury.m4a' },
  explore: [{ title: 'Sunset Freeway', file: 'assets/music/Sunset_Freeway.m4a' }, { title: 'California Twilight', file: 'assets/music/California_Twilight.m4a' }],
  radio: [{ title: 'Out of Pocket', file: 'assets/music/Out_of_Pocket.m4a', electro: true }, { title: "California Dreamin'", file: 'assets/music/California_Dreamin.m4a' },
    { title: 'Bad Investment', file: 'assets/music/Bad_Investment.m4a' }],
};
export function createMusic() {
  const mk = (src, loop) => { const a = new Audio(); a.preload = 'none'; a.loop = loop; a.src = src; a.volume = 0; return a; };
  const T = { el: mk(OWN.theme.file, true), want: 0, level: 0, peak: 0.55, out: 2 };
  const E = { el: null, want: 0, level: 0, peak: 0.32, i: Math.floor(Math.random() * 2), restT: 6, on: false };
  const M = { volume: 1 };
  const play = el => { const p = el.play(); if (p && p.catch) p.catch(() => { }); };
  M.theme = on => { T.want = on ? 1 : 0; if (on && T.el.paused) { T.out = 2; if (T.el.currentTime > 200) T.el.currentTime = 0; play(T.el); } };
  const song = file => { // the exploring songs share one element (the last one's buffered media goes when the next is set)
    if (!E.el) { E.el = mk(file, false); E.el.addEventListener('ended', () => { E.want = 0; E.restT = 40 + Math.random() * 50; }); }
    else if (!E.el.src.endsWith(file)) { E.el.pause(); E.el.src = file; }
  };
  M.prep = () => { if (E.el && !E.el.paused) return; song(OWN.explore[E.i % OWN.explore.length].file); E.el.preload = 'auto'; }; // the next song, fetched ahead
  M.enter = () => { E.restT = 0; T.out = 3; }; // into the world: the song now, under the theme as it goes
  M.explore = on => { E.on = on; if (!on) E.want = 0; };
  M.playing = () => !T.el.paused || (E.el && !E.el.paused);
  M.update = dt => {
    // the theme fades in over a second and a half, out over two
    T.level += Math.max(-dt / T.out, Math.min(dt / 1.5, T.want - T.level)); T.el.volume = Math.max(0, Math.min(1, T.level * T.peak * M.volume));
    if (T.level <= 0.001 && !T.el.paused && !T.want) T.el.pause();
    // exploring: a song, then a quiet spell (the world gets to be heard), then the other song
    if (E.on && !T.want) {
      if (!E.el || E.el.ended || (E.el.paused && E.want === 0 && E.level <= 0.001)) {
        E.restT -= dt;
        if (E.restT <= 0) { const t = OWN.explore[E.i++ % OWN.explore.length]; song(t.file); if (E.el.ended) E.el.currentTime = 0; play(E.el); E.want = 1; }
      }
    } else E.want = 0;
    if (E.el) { E.level += Math.max(-dt / 3, Math.min(dt / 4, E.want - E.level)); E.el.volume = Math.max(0, Math.min(1, E.level * E.peak * M.volume)); if (E.level <= 0.001 && !E.want && !E.el.paused) { E.el.pause(); if (!E.el.ended) E.restT = 12 + Math.random() * 20; } }
  };
  return M;
}
