// The screens on the App Store page, in order, with the headline above each. They run after states.js.
// StoreTests.swift takes the pictures in the simulator; store/pictures.js adds the headline and the frame.
self.SCENES = (() => {
  const go = async (...names) => { for (const n of names) await RUN.go(n); }, G = () => __t.G, q = s => document.querySelector(s);
  const top = step => G().tl.findIndex((x, i, all) => x.s >= step && /^U'?$/.test(x.t) && all[i - 1]?.s === x.s); // a turn of the top layer: its arrow lies across the front
  const solve = async ms => { // a finished solve of ms: hold, let go, and the clock is put forward before the touch that stops it
    const now = Date.now, touch = t => q('#tm-pad').dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 1 }));
    touch('pointerdown'); await RUN.w(400); touch('pointerup'); const start = now(); await RUN.w(100); Date.now = () => start + ms; touch('pointerdown'); touch('pointerup'); Date.now = now; await RUN.w(400);
  };
  return [
    { name: 'guide', run: () => go('stage1', 'stage4').then(() => RUN.seek(top(3))), say: { vi: 'Xoay theo mũi tên,\ntừng lượt một', en: 'Follow the arrow,\none turn at a time', zh: '跟着箭头\n一步一步转', es: 'Sigue la flecha,\nun giro a la vez' } },
    { name: 'photo', run: () => go('p-one', 'p-ready'), say: { vi: 'Chụp khối của bạn,\napp tự đọc màu', en: 'Photograph your cube,\nthe app reads the colors', zh: '拍下你的魔方\n自动识别颜色', es: 'Fotografía tu cubo,\nla app lee los colores' } },
    { name: 'timer', run: () => go('tm-days').then(() => solve(27860)), say: { vi: 'Bấm giờ luyện tập,\nphá kỷ lục của mình', en: 'Time your solves,\nbeat your best', zh: '计时练习\n刷新自己的纪录', es: 'Cronometra y supera\ntu mejor tiempo' } },
    { name: 'progress', run: () => go('tm-days').then(async () => { await solve(27860); if (innerWidth > 820) return scrollTo(0, 0); scrollTo(0, scrollY + q('.tm-pad').getBoundingClientRect().top - 74); /* the whole clock below the status bar, then the chart */ await RUN.w(200); }), say: { vi: 'Thấy mình tiến bộ\ntừng ngày', en: 'See your progress,\nday by day', zh: '每天的进步\n一目了然', es: 'Mira tu progreso,\ndía a día' } },
    { name: 'sizes', run: async () => { await RUN.hash('solve5'); await RUN.until(() => G().tl?.length && !G().mixing, 40000); await RUN.seek(top(8)); }, say: { vi: '3x3, 4x4,\n5x5 và 6x6', en: '3x3, 4x4,\n5x5 and 6x6', zh: '三阶、四阶\n五阶、六阶', es: '3x3, 4x4,\n5x5 y 6x6' } },
    { name: 'free', run: () => go('f-start', 'f-easy'), say: { vi: 'Không có khối thật?\nXoay ngay trên màn hình', en: 'No cube at hand?\nTurn this one', zh: '手边没有魔方？\n直接在屏幕上转', es: '¿No tienes un cubo?\nGira este' } },
    { name: 'practice', run: () => go('kids'), say: { vi: 'Mới bắt đầu?\nNăm bài học ngắn', en: 'New to the cube?\nFive short lessons', zh: '刚开始学？\n先做五个小练习', es: '¿Empiezas de cero?\nCinco ejercicios cortos' } },
    { name: 'cube', run: () => go('colours'), say: { vi: 'Hình trong app\ngiống khối của bạn', en: 'Looks just like\nyour own cube', zh: '屏幕上的魔方\n和你的一模一样', es: 'Igual que\ntu propio cubo' } }
  ];
})();
