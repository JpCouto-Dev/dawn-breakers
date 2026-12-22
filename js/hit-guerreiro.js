'use strict';
// ============================================================
//  Acerto do Guerreiro com a "estrela de energia" (GIF que o Sato mandou em 2026-12-22): 4 estrelas brancas,
//  sorteadas a cada golpe e pintadas na cor do anel equipado (sem anel: azul-claro do Guerreiro).
//  Só o golpe de perto do Guerreiro; as outras classes seguem com o acerto de js/impact.js.
//  Imagem: img/skills/hit-guerreiro-estrela.webp, 8 quadros de 256 px por linha (os 32 quadros do GIF em ordem).
//  Para desligar: HIT_GUERREIRO.ligado = false.
// ============================================================
const HIT_GUERREIRO = {
  ligado: true,
  src: 'img/skills/hit-guerreiro-estrela.webp?v=1', C: 256, COLS: 8, T: 2, // T: passos do jogo por quadro (o GIF roda a ~30 ms)
  VAR: [[0, 1, 2, 3], [8, 9, 10, 11, 12, 13], [18, 19, 20, 21], [24, 26, 27, 28, 29]], // quadros com desenho de cada estrela
  TAM: [52, 58, 66, 76],     // tamanho em px do jogo pela raridade do anel (sem anel = o primeiro)
  SEM_ANEL: '#9ad8ff',
  im: null, cor: {},
  // a imagem pintada numa cor: o branco vira a cor do anel, o miolo continua claro
  pinta(col) {
    if (this.cor[col]) return this.cor[col];
    const im = this.im, o = document.createElement('canvas'); o.width = im.width; o.height = im.height;
    const g = o.getContext('2d'); g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .72; g.fillStyle = col; g.fillRect(0, 0, o.width, o.height);
    return (this.cor[col] = o);
  },
  corAnel() { const r = Rings.equipped(), E = r && RING_ELEMENTS[r.el]; return { col: E ? E.colors[0] : this.SEM_ANEL, r: r ? r.r : 0, el: r ? r.el : '' }; },
};
Loader.usa(HIT_GUERREIRO.src, im => { HIT_GUERREIRO.im = im; });

(() => {
  // no lugar do acerto comum, só para o golpe de perto do Guerreiro
  const acerto = Impact.acerto;
  Impact.acerto = function (e) {
    const H = HIT_GUERREIRO;
    if (!H.ligado || !H.im || CLS !== 'andarilho' || Impact._ranged) return acerto.call(this, e);
    const { col, r, el } = H.corAnel(), v = H.VAR[Math.floor(Math.random() * H.VAR.length)];
    this.add({ k: 'estrelaG', x: e.cx, y: e.cy, max: v.length * H.T, v, col, el, tam: H.TAM[r] || H.TAM[0], rot: Math.random() < .5 ? 0 : Math.PI / 2 * (Math.random() < .5 ? 1 : -1) });
  };
  const hit = Game.hitEnemy;
  Game.hitEnemy = function (e, o = {}) { Impact._ranged = !!o.ranged; try { return hit.call(this, e, o); } finally { Impact._ranged = false; } };
  // desenho: por cima dos outros efeitos, em cor cheia (o Sombrio fica escuro de verdade)
  const draw = Impact.draw;
  Impact.draw = function (c, cx, cy, f) {
    draw.call(this, c, cx, cy, f);
    const H = HIT_GUERREIRO;
    for (const o of this.list) {
      if (o.k !== 'estrelaG' || !H.im) continue;
      const X = Math.round(o.x - cx), Y = Math.round(o.y - cy), q = o.v[Math.min(o.v.length - 1, Math.floor(o.t / H.T))];
      const im = H.pinta(o.col), sx = (q % H.COLS) * H.C, sy = Math.floor(q / H.COLS) * H.C;
      c.save(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; // cor cheia: visível mesmo sobre o inimigo piscando branco
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.translate(X, Y); if (o.rot) c.rotate(o.rot);
      c.drawImage(im, sx, sy, H.C, H.C, -o.tam / 2, -o.tam / 2, o.tam, o.tam); c.restore();
    }
  };
})();
