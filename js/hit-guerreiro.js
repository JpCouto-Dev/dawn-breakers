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
  src: 'img/skills/hit-guerreiro-estrela.webp?v=1', C: 256, COLS: 8, T: 3, // T: passos do jogo por quadro (3 = ~0,25 s; com 2 ninguém via)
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
    const p = Game.player, lado = Math.sign(p.cx - e.cx) || 0; // nasce no ponto do golpe, do lado da espada
    this.add({ k: 'estrelaG', x: e.cx + lado * Math.max(4, e.w / 2 - 2), y: e.cy - 1, /* na borda do inimigo virada para o herói */ max: v.length * H.T, v, col, el, tam: H.TAM[r] || H.TAM[0], rot: Math.random() < .5 ? 0 : Math.PI / 2 * (Math.random() < .5 ? 1 : -1) });
  };
  const hit = Game.hitEnemy;
  // golpe do Guerreiro: sem as faíscas soltas (a estrela faz esse papel; pedido do Sato, 2026-12-22)
  Game.hitEnemy = function (e, o = {}) {
    Impact._ranged = !!o.ranged; const sem = HIT_GUERREIRO.ligado && CLS === 'andarilho' && !o.ranged; if (sem) FX._semBurst++;
    try { return hit.call(this, e, o); } finally { Impact._ranged = false; if (sem) FX._semBurst--; }
  };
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

// ============================================================
//  Morte e drops mais limpos (pedido do Sato, 2026-12-22), em todas as classes:
//   - sem a explosão de partículas e sem o clarão quando o inimigo morre (fica só a onda fina);
//   - os Fragmentos voam até o personagem como um pontinho de luz (no lugar da chama azul) e, ao chegar,
//     um anel pequeno no herói. Fragmento Dourado continua com a moeda e o rastro dourado.
//  Chefes não mudam.
// ============================================================
FX._semBurst = 0;
(() => {
  const burst = FX.burst;
  FX.burst = function () { if (this._semBurst > 0) return; return burst.apply(this, arguments); };
  const kill = Enemy.prototype.kill;
  Enemy.prototype.kill = function () {
    if (this.isBoss) return kill.apply(this, arguments);
    const n0 = Impact.list.length; FX._semBurst++;
    try { return kill.apply(this, arguments); } finally {
      FX._semBurst--;
      for (let i = Impact.list.length - 1; i >= n0; i--) if (Impact.list[i].k === 'flash') Impact.list.splice(i, 1);
    }
  };
  const draw = Coin.prototype.draw;
  Coin.prototype.draw = function (c, X, Y, f) {
    if (this.gold) return draw.call(this, c, X, Y, f);
    const x = X + 2, y = Y + 2, a = this.t < 6 ? this.t / 6 : 1;
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .35 * a; c.fillStyle = '#7fe0ff';
    c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill();
    c.globalAlpha = a; c.fillStyle = '#e8fbff'; c.beginPath(); c.arc(x, y, 1.2, 0, Math.PI * 2); c.fill(); c.restore();
  };
  if (typeof Souls !== 'undefined') Souls.pop = function () { }; // o anel pequeno no herói (js/impact.js) já marca a chegada
})();
