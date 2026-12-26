// Works out the way home for a big cube off the main thread, so the screen never freezes.
const v = location.search; importScripts('cube.js' + v, 'solver.js' + v, 'big.js' + v);
onmessage = ({ data: d }) => postMessage(d.st ? { n: d.n, st0: d.st, plan: Big.solve(d.n, d.st), own: true } : Big.make(d)); // a number: a fresh random cube of that size; otherwise a given cube
