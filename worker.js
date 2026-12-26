// Works out the way home for a big cube off the main thread, so the screen never freezes.
const v = location.search; importScripts('cube.js' + v, 'solver.js' + v, 'big.js' + v);
onmessage = e => postMessage(Big.make(e.data));
