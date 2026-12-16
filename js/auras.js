'use strict';
// ============================================================
//  Auras das transformações: uma prancha do usuário (img/vfx/aura-*.png) por
//  forma, em grade de 6 colunas.
//  Instinto Superior: 30 quadros, todos com a aura cheia. Começa no 1 e repete do 9 ao 30; para nascer ela cresce
//  a partir do pé e, quando o tempo está acabando, encolhe até sumir.
//  Dourada: 30 quadros. Cresce no 1 a 12, faísca no 13 a 18, repete do 19 ao 30 e, quando o tempo está acabando,
//  diminui (12 a 1) até sumir. A Azul é a prancha da Dourada pintada de azul.
//  Kaioken: igual ao Instinto Superior (mesmo desenho, com o vermelho), mais o vapor subindo.
// ============================================================
const AURA_ALPHA = .75; // um pouco transparente (pedido do usuário: dá para ver o fundo através da aura)
// loop = primeiro e último quadro que repetem (antes nasce, depois apaga até o fim); T = ticks por quadro do loop
// cresce = quantos quadros do começo são de crescer; no fim eles tocam ao contrário (diminuir até sumir)
// escala = prancha sem quadros de nascer e apagar: o tamanho cresce no começo e encolhe no fim
// w/h = tamanho do quadro; ax/ab = meio e base do fogo; ah = altura da maior chama (#05); alt = altura dela no jogo
const AURAS = [
  { src: 'img/vfx/aura-dourada-v3.png?v=1', w: 290, h: 268, ax: 144.6, ab: 256, ah: 238, alt: 66, loop: [18, 29], T: 6, cresce: 12 },
  { azul: true, w: 290, h: 268, ax: 144.6, ab: 256, ah: 238, alt: 66, loop: [18, 29], T: 6, cresce: 12 },
  { src: 'img/vfx/aura-instinto-v3.png?v=1', w: 290, h: 282, ax: 144.6, ab: 271, ah: 268, alt: 66 * 1.15, loop: [8, 29], T: 6, nasce: 6, fim: 29, escala: true },
  { src: 'img/vfx/aura-kaioken-v4.png?v=1', w: 290, h: 282, ax: 144.6, ab: 271, ah: 268, alt: 66 * 1.15 * 1.15, loop: [8, 29], T: 6, nasce: 6, fim: 29, escala: true, vapor: true },
];
const AuraSheet = {
  ready: true, // sempre as pranchas: enquanto uma carrega, a aura dela só não aparece
  LOOP: [4, 7], T: 10, FIM: 11, NASCE: 4, APAGA: 5, // pranchas de 12 quadros; NASCE e APAGA = ticks por quadro no começo e no fim
  load() {
    for (const A of AURAS) {
      if (!A.src) continue;
      const im = new Image();
      im.onload = () => {
        A.im = im;
        if (A.vapor) A.vap = this.soTopo(A);
        if (A === AURAS[0]) { try { AURAS[1].im = this.pintaAzul(im); } catch (e) { console.warn('AuraSheet azul', e); } }
      };
      im.onerror = () => console.warn('AuraSheet: não carregou ' + A.src);
      im.src = A.src;
    }
  },
  // Vapor (pedido do usuário, Kaioken evaporando e subindo): cópia da prancha em que a chama vai sumindo até a base
  soTopo(A) {
    const cv = document.createElement('canvas'); cv.width = A.im.width; cv.height = A.im.height;
    const g = cv.getContext('2d'); g.drawImage(A.im, 0, 0); g.globalCompositeOperation = 'destination-in';
    const m = document.createElement('canvas'); m.width = 1; m.height = cv.height;
    const mg = m.getContext('2d');
    for (let y = 0; y < cv.height; y += A.h) {
      const gr = mg.createLinearGradient(0, y, 0, y + A.h);
      gr.addColorStop(0, '#000'); gr.addColorStop(.35, '#000'); gr.addColorStop(.8, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      mg.fillStyle = gr; mg.fillRect(0, y, 1, A.h);
    }
    g.drawImage(m, 0, 0, cv.width, cv.height);
    return cv;
  },
  // três nuvens em rodízio: cada uma solta do fogo com o desenho daquele instante, sobe, afina e some
  VAPOR: { vida: 72, n: 3, sobe: 44, alfa: .7 },
  fumaca(c, A, lv, el, x, base, k) {
    const V = this.VAPOR, env = Math.max(0, Math.min(1, (el - 8) / 20, (TRANSFORMS[lv].time - el) / 15));
    if (!A.vap || !env) return;
    const a0 = c.globalAlpha;
    for (let j = 0; j < V.n; j++) {
      const u = ((el + j * V.vida / V.n) % V.vida) / V.vida, nasceu = el - u * V.vida; if (nasceu < 0) continue;
      const i = this.quadro(nasceu, lv), kx = k * (1 - .22 * u), ky = k * (1 + .1 * u);
      c.globalAlpha = a0 * env * V.alfa * Math.min(1, u * 5) * (1 - u);
      c.drawImage(A.vap, (i % 6) * A.w, Math.floor(i / 6) * A.h, A.w, A.h, x - A.ax * kx + Math.sin(u * 5 + j * 2) * 1.5 * u, base - A.ab * ky - V.sobe * u, A.w * kx, A.h * ky);
    }
    c.globalAlpha = a0;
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
    const A = AURAS[lv], [a, b] = A.loop || this.LOOP, fim = A.fim || this.FIM, rem = TRANSFORMS[lv].time - el;
    if (A.cresce) {
      const n = A.cresce, t0 = n * this.NASCE, i = Math.floor((el - t0) / A.T);
      if (rem < n * this.APAGA) return Math.max(0, Math.ceil(rem / this.APAGA) - 1);
      if (el < t0) return Math.max(0, Math.floor(el / this.NASCE));
      return n + i < a ? n + i : a + (n + i - a) % (b - a + 1);
    }
    if (rem < (fim - b) * this.APAGA) return Math.min(fim, fim + 1 - Math.ceil(rem / this.APAGA));
    const N = A.nasce || this.NASCE;
    if (el < a * N) return Math.max(0, Math.floor(el / N));
    return a + Math.floor((el - a * N) / (A.T || this.T)) % (b - a + 1);
  },
  // desenha atrás do boneco, com a base da chama no pé dele
  draw(c, p, X, Y, lv, el, f, alpha = 1, op = 'source-over') {
    const A = AURAS[lv]; if (!A || !A.im) return false;
    const i = this.quadro(el, lv), rem = TRANSFORMS[lv].time - el;
    let k = A.alt / A.ah;
    if (A.escala) { const s = Math.max(0, Math.min(1, el / 36, rem / 60)); k *= .15 + .85 * s * (2 - s); }
    if (A.cresce || A.escala) alpha *= Math.max(0, Math.min(1, rem / 10)); // some de vez no final
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.globalCompositeOperation = op; c.globalAlpha = alpha * (op === 'source-over' ? AURA_ALPHA : 1);
    if (A.vapor && op === 'source-over') this.fumaca(c, A, lv, el, X + p.w / 2, Y + p.h + 3, k);
    c.drawImage(A.im, (i % 6) * A.w, Math.floor(i / 6) * A.h, A.w, A.h, X + p.w / 2 - A.ax * k, Y + p.h + 3 - A.ab * k, A.w * k, A.h * k);
    c.restore();
    return true;
  },
};
AuraSheet.load();
