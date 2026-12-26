// Runs before the web app, only inside the iPhone and iPad app: joins the page to what the device can do.
(() => {
  const send = m => webkit.messageHandlers.native.postMessage(m);
  document.documentElement.classList.add('native');

  // Safari has no vibration; the app does.
  Object.defineProperty(navigator, 'vibrate', { value: () => (send({ do: 'tap' }), true) });

  // Someone who turns a real cube along with the guide does not touch the screen for minutes, so it must not go dark.
  const awake = () => send({ do: 'awake', on: /^#solve/.test(location.hash) });
  addEventListener('hashchange', awake); awake();

  // The camera was refused earlier: the app offers the way to Settings.
  const media = navigator.mediaDevices, ask = media?.getUserMedia?.bind(media);
  if (ask) media.getUserMedia = o => ask(o).catch(e => { send({ do: 'camera' }); throw e; });

  addEventListener('DOMContentLoaded', () => {
    // An app does not zoom by accident when a child taps twice.
    document.querySelector('meta[name=viewport]').content += ',maximum-scale=1,user-scalable=no';
    const css = document.createElement('style');
    css.textContent = 'body{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}#top{padding-left:calc(16px + var(--corner,0px))}';
    document.head.append(css);
  });
})();
