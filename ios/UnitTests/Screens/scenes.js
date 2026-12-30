// The screens on the App Store page, in order, with the headline above each. The first three are also shown in the search results: step by step, the introduction, the lessons. They run after states.js.
// StoreTests.swift takes the pictures in the simulator; store/pictures.js adds the headline and the frame.
self.SCENES = (() => {
  const now = Date.now, G = () => __t.G, q = s => document.querySelector(s), go = async (...names) => { Date.now = now; for (const n of names) { const failed = (await RUN.go(n)).bad.find(x => x.startsWith('STATE FAILED')); if (failed) throw Error(n + ' ' + failed); } };
  const top = step => G().tl.findIndex((x, i, all) => x.s >= step && /^U'?$/.test(x.t) && all[i - 1]?.s === x.s); // a turn of the top layer: its arrow lies across the front
  // The clock without the 15 seconds to look first. One tap starts it, then it is put forward to each time in the list for the next tap: one player's solve, or the places of several players.
  const time = async (...times) => {
    const tap = async () => { for (const t of ['pointerdown', 'pointerup']) q('#tm-pad').dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 1 })); await RUN.w(60); };
    if (q('#tm-look').getAttribute('aria-checked') === 'true') q('#tm-look').click();
    await tap(); const start = now(); for (const ms of times) { Date.now = () => start + ms; await tap(); }
  };
  return [
    { name: 'guide', run: () => go('stage1', 'stage4').then(() => RUN.seek(top(3))), say: { vi: 'Xoay theo mũi tên,\ntừng lượt một', en: 'Follow the arrow,\none turn at a time', zh: '跟着箭头\n一步一步转', es: 'Sigue la flecha,\nun giro a la vez' } },
    { name: 'intro', run: () => go('intro'), say: { vi: 'Mới bắt đầu?\nLàm quen từ đây', en: 'New to the cube?\nStart here', zh: '刚开始学？\n从这里入门', es: '¿Empiezas de cero?\nConoce el cubo' } },
    { name: 'practice', run: () => go('kids'), say: { vi: 'Năm bài ngắn\nđể làm quen', en: 'Five short lessons\nto get started', zh: '五个小练习\n轻松入门', es: 'Cinco ejercicios cortos\npara empezar' } },
    { name: 'solve', run: () => go('home-new'), say: { vi: 'Giải 3x3, 4x4,\n5x5 và 6x6', en: 'Solve 3x3, 4x4,\n5x5 and 6x6', zh: '三阶、四阶\n五阶、六阶', es: 'Resuelve 3x3, 4x4,\n5x5 y 6x6' } },
    { name: 'photo', run: () => go('p-one', 'p-ready'), say: { vi: 'Chụp khối của bạn,\napp tự đọc màu', en: 'Photograph your cube\nand the app reads the colors', zh: '拍下你的魔方\n自动识别颜色', es: 'Fotografía tu cubo\ny la app lee los colores' } },
    { name: 'voice', run: async () => { await go(); await RUN.hash('solve5'); await RUN.until(() => G().tl?.length && !G().mixing, 40000); await RUN.seek(top(8)); }, say: { vi: 'Mỗi bước đều có\ngiọng đọc hướng dẫn', en: 'A clear voice\nguides every step', zh: '每一步\n都有语音提示', es: 'Una voz clara\nte guía en cada paso' } },
    { name: 'free', run: () => go('f-start', 'f-easy'), say: { vi: 'Không có khối thật?\nXoay ngay trên màn hình', en: 'No cube at hand?\nTurn this one', zh: '手边没有魔方？\n直接在屏幕上转', es: '¿No tienes un cubo?\nGira este' } },
    { name: 'timer', run: () => go('tm-first', 'tm-many').then(async () => { await time(24310, 31870, 38420); const last = Date.now(); Date.now = () => last + 3180; /* the clock still runs for the fourth player */ await RUN.w(300); }), say: { vi: 'Thi cùng bạn bè\ntrên một màn hình', en: 'Race your friends\non one screen', zh: '和朋友比一比\n共用一个屏幕', es: 'Compite con amigos\nen una sola pantalla' } },
    { name: 'progress', run: () => go('tm-first', 'tm-days').then(async () => { await time(27860); Date.now = now; await RUN.w(300); const y = e => e.getBoundingClientRect(), days = q('#tm-days'), probe = document.body.appendChild(document.createElement('i')); probe.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top,0px)'; const top = probe.offsetHeight + 8; probe.remove(); if (innerWidth > 820) return scrollTo(0, 0); const from = [q('.tm-pad'), q('.tm-switch'), days.previousElementSibling, days].find(e => y(q('#tm-days .tm-plot')).bottom - y(e).top + top < innerHeight - 20) || days; scrollTo(0, scrollY + y(from).top - top); const short = y(from).top - top; if (short > 1) { /* the page ends a little before that */ days.style.marginBottom = parseFloat(getComputedStyle(days).marginBottom) + short + 'px'; scrollTo(0, scrollY + y(from).top - top); } /* below the status bar: the whole chart and as much above it as fits, the clock first */ await RUN.w(200); }), say: { vi: 'Thấy mình tiến bộ\ntừng ngày', en: 'See your progress,\nday by day', zh: '每天的进步\n一目了然', es: 'Mira tu progreso,\ndía a día' } },
    { name: 'cube', run: () => go('colours'), say: { vi: 'Hình trong app\ngiống khối của bạn', en: 'Looks just like\nyour own cube', zh: '屏幕上的魔方\n和你的一模一样', es: 'Igual que\ntu propio cubo' } }
  ];
})();
