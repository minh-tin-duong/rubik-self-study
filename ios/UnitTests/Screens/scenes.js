// The six screens on the App Store page, in order, with the headline above each. They run after states.js.
// StoreTests.swift takes the pictures in the simulator; store/pictures.js adds the headline and the frame.
self.SCENES = (() => {
  const go = async (...names) => { for (const n of names) await RUN.go(n); }, G = () => __t.G;
  const top = step => G().tl.findIndex((x, i, all) => x.s >= step && /^U'?$/.test(x.t) && all[i - 1]?.s === x.s); // a turn of the top layer: its arrow lies across the front
  return [
    { name: 'guide', run: () => go('stage1', 'stage4').then(() => RUN.seek(top(3))), say: { vi: 'Xoay theo mũi tên,\ntừng lượt một', en: 'Follow the arrow,\none turn at a time', zh: '跟着箭头\n一步一步转', es: 'Sigue la flecha,\nun giro a la vez' } },
    { name: 'photo', run: () => go('p-one', 'p-ready'), say: { vi: 'Chụp khối của bạn,\nứng dụng tự đọc màu', en: 'Photograph your cube,\nthe app reads the colours', zh: '拍下你的魔方\n自动识别颜色', es: 'Fotografía tu cubo,\nla app lee los colores' } },
    { name: 'sizes', run: async () => { await RUN.hash('solve5'); await RUN.until(() => G().tl?.length && !G().mixing, 40000); await RUN.seek(top(8)); }, say: { vi: '3x3, 4x4,\n5x5 và 6x6', en: '3x3, 4x4,\n5x5 and 6x6', zh: '三阶、四阶\n五阶、六阶', es: '3x3, 4x4,\n5x5 y 6x6' } },
    { name: 'free', run: () => go('f-start', 'f-easy'), say: { vi: 'Không có khối thật?\nXoay ngay trên màn hình', en: 'No cube at hand?\nTurn this one', zh: '手边没有魔方？\n直接在屏幕上转', es: '¿No tienes un cubo?\nGira este' } },
    { name: 'colours', run: () => go('colors'), say: { vi: 'Trò chơi ngắn\nđể làm quen', en: 'Short games\nto get started', zh: '入门小游戏\n轻松上手', es: 'Juegos cortos\npara empezar' } },
    { name: 'languages', run: () => go('stage1', 'stage4', 'lang'), say: { vi: 'Bốn ngôn ngữ,\nđều có giọng đọc', en: 'Four languages,\neach with a voice', zh: '四种语言\n都有语音', es: 'Cuatro idiomas,\ntodos con voz' } }
  ];
})();
