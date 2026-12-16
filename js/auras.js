'use strict';
// ============================================================
//  Auras das transformações: uma prancha do usuário (img/vfx/aura-*-v2.png) por
//  forma, 12 quadros em grade de 6 x 2. A aura nasce no #00 a #03, fica repetindo
//  do #04 ao #07 (do #07 volta direto ao #04) e apaga no #08 a #11. A Azul é a prancha da Dourada
//  pintada de azul.
// ============================================================
const AURA_ALPHA = .75; // um pouco transparente (pedido do usuário: dá para ver o fundo através da aura)
// w/h = tamanho do quadro; ax/ab = meio e base do fogo; ah = altura da maior chama (#05); alt = altura dela no jogo
const AURAS = [
  { src: 'img/vfx/aura-dourada-v2.png?v=1', w: 436, h: 618, ax: 218, ab: 553, ah: 519, alt: 66 },
  { azul: true, w: 436, h: 618, ax: 218, ab: 553, ah: 519, alt: 66 },
  { src: 'img/vfx/aura-instinto-v2.png?v=1', w: 452, h: 634, ax: 226, ab: 600, ah: 551, alt: 66 * 1.15 },
  { src: 'img/vfx/aura-kaioken-v2.png?v=1', w: 452, h: 634, ax: 226, ab: 600, ah: 551, alt: 66 * 1.15 * 1.15 },
];
const AuraSheet = {
  ready: true, // sempre as pranchas: enquanto uma carrega, a aura dela só não aparece
  LOOP: [4, 5, 6, 7], T: 10, NASCE: 4, APAGA: 5, // T, NASCE e APAGA = ticks por quadro no loop, no começo e no fim
  load() {
    for (const A of AURAS) {
      if (!A.src) continue;
      const im = new Image();
      im.onload = () => {
        A.im = im;
        if (A === AURAS[0]) { try { AURAS[1].im = this.pintaAzul(im); } catch (e) { console.warn('AuraSheet azul', e); } }
      };
      im.onerror = () => console.warn('AuraSheet: não carregou ' + A.src);
      im.src = A.src;
    }
  },
  // Azul (pedido do usuário): a mesma animação da Dourada, pintada de azul. Troca só o tom de cada pixel
  // (brilho e saturação ficam): vermelho-laranja vira azul fundo, amarelo vira azul-claro, o branco continua branco
  pintaAzul(im) {
    const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
    const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
    const id = g.getImageData(0, 0, cv.width, cv.height), d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), dd = mx - mn, l = (mx + mn) / 2;
      if (dd < .02) continue;
      const sat = l > .5 ? dd / (2 - mx - mn) : dd / (mx + mn);
      let h = mx === r ? ((gg - b) / dd) % 6 : mx === gg ? (b - r) / dd + 2 : (r - gg) / dd + 4; h *= 60; if (h < 0) h += 360;
      if (h > 90 && h < 330) continue; // só mexe nos tons quentes
      const hw = h >= 330 ? h - 360 : h, nh = Math.max(190, Math.min(232, 225 - (hw - 15) * .6)) / 360;
      const q2 = l < .5 ? l * (1 + sat) : l + sat - l * sat, p2 = 2 * l - q2;
      const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p2 + (q2 - p2) * 6 * t : t < .5 ? q2 : t < 2 / 3 ? p2 + (q2 - p2) * (2 / 3 - t) * 6 : p2; };
      d[i] = f(nh + 1 / 3) * 255; d[i + 1] = f(nh) * 255; d[i + 2] = f(nh - 1 / 3) * 255;
    }
    g.putImageData(id, 0, 0);
    return cv;
  },
  // el = ticks desde que transformou; o apagar ocupa os últimos ticks da transformação
  quadro(el, lv) {
    const rem = TRANSFORMS[lv].time - el;
    if (rem < 4 * this.APAGA) return Math.min(11, 12 - Math.ceil(rem / this.APAGA));
    if (el < 4 * this.NASCE) return Math.max(0, Math.floor(el / this.NASCE));
    return this.LOOP[Math.floor((el - 4 * this.NASCE) / this.T) % this.LOOP.length];
  },
  // desenha atrás do boneco, com a base da chama no pé dele
  draw(c, p, X, Y, lv, el, f, alpha = 1, op = 'source-over') {
    const A = AURAS[lv]; if (!A || !A.im) return false;
    const k = A.alt / A.ah, i = this.quadro(el, lv);
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.globalCompositeOperation = op; c.globalAlpha = alpha * (op === 'source-over' ? AURA_ALPHA : 1);
    c.drawImage(A.im, (i % 6) * A.w, Math.floor(i / 6) * A.h, A.w, A.h, X + p.w / 2 - A.ax * k, Y + p.h + 3 - A.ab * k, A.w * k, A.h * k);
    c.restore();
    return true;
  },
};
AuraSheet.load();
