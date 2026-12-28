// A breath between two slices of work: what waited gets its turn (a frame, a click), then the work goes on. A message to
// ourselves, not a timer: a browser holds timers to 4 ms each, and to one a second in a tab that isn't in front, so a town
// built in 40 ms slices took ten minutes for whoever switched tabs while it loaded.
const wait = [], C = new MessageChannel(); C.port1.onmessage = () => { const f = wait.shift(); if (f) f(); };
export const pause = () => new Promise(r => { wait.push(r); C.port2.postMessage(0); });
