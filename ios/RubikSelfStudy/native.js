// Runs before the web app, only inside the iPhone and iPad app: joins the page to what the device can do.
(() => {
  const send = m => webkit.messageHandlers.native.postMessage(m);
  document.documentElement.classList.add('native');

  // Safari has no vibration; the app does.
  Object.defineProperty(navigator, 'vibrate', { value: () => (send({ do: 'tap' }), true) });

  // The shortcuts of the Home Screen icon open one place of the app: the guide (of the size used last), the photos, free play or the timer.
  const place = () => {
    const id = /^#open=(\w+)/.exec(location.hash)?.[1], n = +localStorage.getItem('rubik-kids-size') || 3;
    if (id) history.replaceState(null, '', '#' + (id === 'solve' && n > 3 ? id + n : id));
  };
  addEventListener('hashchange', () => { if (location.hash.startsWith('#open=')) { document.querySelector('dialog[open]')?.close(); place(); } }); // before the app looks at the address
  place();

  // Someone who turns a real cube along with the guide does not touch the screen for minutes, nor does someone whose solve is timed, so it must not go dark.
  const awake = () => send({ do: 'awake', on: /^#(solve|timer)/.test(location.hash) });
  const replace = history.replaceState.bind(history); history.replaceState = (...a) => { replace(...a); awake(); }; // the app opens the tab used last this way, without a hashchange
  addEventListener('hashchange', awake); awake();

  // The cube, the best times and the settings stay when the device runs short of space.
  navigator.storage?.persist?.().catch(() => { });

  // On a Mac the Escape key also takes the keyboard away from the page: the app gives it back, so that the next key works.
  addEventListener('keyup', e => { if (e.key === 'Escape') send({ do: 'keys' }); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape') for (const ms of [100, 400]) setTimeout(send, ms, { do: 'keys' }); }, true);

  // Two fingers on a trackpad: iOS tells only the app, not the page. The cube gets what a browser on a computer sends for it, the wheel with the Control key.
  // `scale` counts from the start of the gesture, so many small steps do not get lost where the page holds the cube at 100 %.
  const size = () => parseInt(document.querySelector('#f-size')?.textContent) / 100; let from = 0;
  self.trackpad = (scale, x, y, began) => {
    if (began || !from) from = size();
    const now = size(), at = document.elementFromPoint(x, y); if (!(from > 0 && now > 0 && scale > 0) || !at) return;
    const deltaY = -Math.log(from * scale / now) * 100;
    if (Math.abs(deltaY) > .5) at.dispatchEvent(new WheelEvent('wheel', { deltaY, ctrlKey: true, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  };

  // The camera was refused earlier: the app offers the way to Settings.
  const media = navigator.mediaDevices, ask = media?.getUserMedia?.bind(media);
  if (ask) media.getUserMedia = o => ask(o).catch(e => { send({ do: 'camera' }); throw e; });

  addEventListener('DOMContentLoaded', () => {
    // While a solve is timed the whole screen is dark: the clock and the battery above it turn white.
    let dark = false;
    new MutationObserver(() => { const now = document.body.classList.contains('timing'); if (now !== dark) send({ do: 'bar', dark: dark = now }); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

    // An app does not zoom by accident when someone taps twice.
    document.querySelector('meta[name=viewport]').content += ',maximum-scale=1,user-scalable=no';
    const css = document.createElement('style');
    css.textContent = 'body{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}#top{padding-left:calc(16px + var(--corner,0px))}';
    document.head.append(css);
  });
})();
