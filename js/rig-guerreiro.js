'use strict';
// ============================================================
//  TESTE: Guerreiro com esqueleto (rigging), pedido do Sato em 2026-12-23.
//  As peças vêm da prancha dele (img/herois/guerreiro-rig-v1.webp, recortada a 30%). Cada peça é presa num osso;
//  as poses (parado, correr, pulo, queda, golpe, dano, morte) são ângulos calculados aqui, sem quadros desenhados.
//  Desligado por padrão: liga em Admin > "Guerreiro com esqueleto" (ou RIG.liga(true)). Só muda o desenho do
//  Guerreiro do jogador; dano, alcance e o resto não mudam.
//  Medidas em px da prancha original (2688x1512); ângulo 0 = peça pendurada para baixo, negativo = para a frente.
// ============================================================
const RIG = {
  ligado: (() => { try { return localStorage.getItem('rigGuerreiro') === '1'; } catch (e) { return false; } })(),
  liga(v) { this.ligado = !!v; try { localStorage.setItem('rigGuerreiro', v ? '1' : '0'); } catch (e) { } },
  src: 'img/herois/guerreiro-rig-v1.webp?v=1', E: .3, im: null,
  ALT: 34, H: 747, // altura do boneco em px do jogo (o Guerreiro desenhado tem ~33)
  // atlas: peça -> [x, y, w, h no atlas, x0, y0 na prancha]
  A: {"espada":[0,0,45,140,2449,75],"cabeca":[47,0,130,119,803,97],"peito":[179,0,69,100,1307,132],"capa":[250,0,136,105,1937,138],"quadril":[388,0,81,64,1601,203],"bracoF":[471,0,37,63,972,558],"anteF":[510,0,29,44,964,782],"maoF":[541,0,33,52,1398,776],"bracoT":[576,0,39,62,1685,558],"anteT":[617,0,31,50,1713,762],"maoT":[650,0,30,52,2141,776],"coxaF":[682,0,37,69,957,986],"canelaF":[721,0,31,65,950,1230],"peF":[754,0,44,31,1384,1329],"coxaT":[800,0,37,69,1706,986],"canelaT":[839,0,33,60,1713,1230],"peT":[874,0,44,31,2147,1329]},
  // ponto de apoio de cada peça (onde ela gira) e os encaixes dos filhos, na prancha
  PIV: {
    quadril: [1734, 226], peito: [1420, 425], cabeca: [1010, 448], capa: [2330, 175], espada: [2523, 448],
    bracoF: [1032, 602], anteF: [1011, 816], maoF: [1452, 806],
    bracoT: [1749, 602], anteT: [1763, 796], maoT: [2190, 806],
    coxaF: [1018, 1032], canelaF: [1000, 1264], peF: [1424, 1352],
    coxaT: [1767, 1032], canelaT: [1767, 1264], peT: [2190, 1352],
  },
  SOCK: { // filho: [peça mãe, x, y]
    peito: ['quadril', 1734, 230], coxaF: ['quadril', 1810, 372], coxaT: ['quadril', 1660, 372],
    cabeca: ['peito', 1420, 175], capa: ['peito', 1385, 215], bracoF: ['peito', 1345, 252], bracoT: ['peito', 1395, 250],
    anteF: ['bracoF', 1032, 728], maoF: ['anteF', 1011, 898], espada: ['maoF', 1452, 905],
    anteT: ['bracoT', 1749, 728], maoT: ['anteT', 1763, 895],
    canelaF: ['coxaF', 1018, 1168], peF: ['canelaF', 1000, 1400],
    canelaT: ['coxaT', 1767, 1168], peT: ['canelaT', 1767, 1392],
  },
  // proporção chibi (pedido do Sato): cabeça grande, corpo curto, braços e pernas curtinhos e grossos. [largura, altura]
  ESC: { cabeca: [1.04, 1.04], peito: [.82, .62], quadril: [.82, .56], capa: [.7, .7], espada: [.9, .9],
    bracoF: [.85, .56], anteF: [.85, .56], maoF: [.75, .75], bracoT: [.85, .56], anteT: [.85, .56], maoT: [.75, .75],
    coxaF: [.9, .5], canelaF: [.9, .5], peF: [.78, .72], coxaT: [.9, .5], canelaT: [.9, .5], peT: [.78, .72] },
  ALTK: .7, // as alturas do quadril nas poses (alt) foram medidas com o corpo comprido
  esc(k) { return this.ESC[k] || [1, 1]; },
  // ordem de desenho (de trás para a frente, olhando para a direita)
  ORDEM: ['capa', 'bracoT', 'anteT', 'maoT', 'coxaT', 'canelaT', 'peT', 'quadril', 'coxaF', 'canelaF', 'peF', 'peito', 'cabeca', 'espada', 'bracoF', 'anteF', 'maoF'],
  MAE: null,
  arvore() {
    if (this.MAE) return this.MAE;
    const M = { quadril: null }; for (const k in this.SOCK) M[k] = this.SOCK[k][0];
    const L = [], vis = new Set(), vai = k => { if (vis.has(k)) return; if (M[k]) vai(M[k]); vis.add(k); L.push(k); };
    for (const k in M) vai(k);
    return (this.MAE = { M, L });
  },
  // monta o boneco na pose P (ângulos em graus) e desenha; (0,0) = entre os pés, no chão
  desenha(c, P) {
    if (!this.im) return;
    const { M, L } = this.arvore(), W = {}, R = Math.PI / 180;
    const s = this.ALT / this.H; // H: altura do boneco montado em pé, em px da prancha
    for (const k of L) {
      const m = new DOMMatrix();
      const ek = this.esc(k);
      if (!M[k]) { m.translateSelf(P.x || 0, P.y || 0); m.scaleSelf(s, s); m.translateSelf(0, -(P.alt || 0) * this.ALTK); }
      else {
        const [mae, sx, sy] = this.SOCK[k], pm = this.PIV[mae], em = this.esc(mae);
        m.multiplySelf(W[mae]); m.translateSelf(sx - pm[0], sy - pm[1]); m.scaleSelf(1 / em[0], 1 / em[1]);
      }
      let a = P[k] || 0;
      if (P.abs && P.abs[k] !== undefined) { // ângulo fixo no mundo (a espada)
        const g = W[M[k]]; a = P.abs[k] - Math.atan2(g.b, g.a) / R;
      }
      m.rotateSelf(a); m.scaleSelf(ek[0], ek[1]);
      W[k] = m;
    }
    const base = c.getTransform(), A = this.A, E = this.E;
    for (const k of this.ORDEM) {
      const q = A[k], pv = this.PIV[k]; if (!q) continue;
      c.setTransform(base.multiply(W[k]));
      c.drawImage(this.im, q[0], q[1], q[2], q[3], q[4] - pv[0], q[5] - pv[1], q[2] / E, q[3] / E);
    }
    c.setTransform(base);
  },

  // ---------- poses ----------
  mix(a, b, t) { const o = {}; for (const k in a) o[k] = typeof a[k] === 'number' ? a[k] + ((b[k] ?? a[k]) - a[k]) * t : a[k]; for (const k in b) if (o[k] === undefined) o[k] = b[k]; o.abs = Object.assign({}, a.abs, b.abs); if (a.abs && b.abs) for (const k in b.abs) if (a.abs[k] !== undefined) o.abs[k] = a.abs[k] + (b.abs[k] - a.abs[k]) * t; return o; },
  BASE: { alt: 330, quadril: 0, peito: -4, cabeca: 2, capa: 32, bracoF: -12, anteF: -48, maoF: 0, bracoT: -10, anteT: -55, maoT: 0, coxaF: -14, canelaF: 10, peF: 0, coxaT: 12, canelaT: 6, peT: 0, abs: { espada: 42 } },
  pose(p) {
    const f = Game.frame, B = this.BASE, air = !p.onGround, sn = Math.sin;
    let P = Object.assign({}, B, { abs: Object.assign({}, B.abs) });
    if (p.state === 'dead') {
      const k = Math.min(1, (f - (p._deadF ?? f)) / 24);
      return this.mix(P, { alt: 90, quadril: -85, peito: -5, cabeca: -10, coxaF: -10, coxaT: 0, bracoF: -150, anteF: -20, capa: 40, abs: { espada: 100 } }, k);
    }
    const run = p._moving && !air, ph = (p._runD || 0) / 96 * Math.PI * 2 * 2; // 2 passos a cada 96 px
    if (run) {
      const a = sn(ph);
      Object.assign(P, { alt: 330 - Math.abs(Math.cos(ph)) * 10, peito: -12, cabeca: 6, quadril: 0,
        coxaF: -a * 38, canelaF: 12 + Math.max(0, a) * 55, peF: -a * 10,
        coxaT: a * 38, canelaT: 12 + Math.max(0, -a) * 55, peT: a * 10,
        bracoT: a * 30 - 10, bracoF: -12 - a * 10, capa: 45 + sn(f * .35) * 8 });
    } else if (!air) {
      const b = sn(f * .06); P.alt += b * 3; P.peito += b * 1.5; P.capa += sn(f * .05) * 4; P.bracoT += b * 3;
    }
    if (air) {
      const sobe = p.vy < 0, k = Math.min(1, Math.abs(p.vy) / 5);
      Object.assign(P, sobe ? { coxaF: -45, canelaF: 70, coxaT: -10, canelaT: 65, bracoT: 30, capa: 25 + k * 30 }
        : { coxaF: -20, canelaF: 25, coxaT: 15, canelaT: 30, bracoT: -40, capa: -15 - k * 20, bracoF: -50 });
    }
    if (p._land > 0) { const k = p._land / 6; P.alt -= 40 * k; P.coxaF -= 30 * k; P.canelaF += 55 * k; P.coxaT -= 20 * k; P.canelaT += 45 * k; P.peito -= 10 * k; }
    if (Input && p === Game.player && !air && !run && p.atkT <= 0) { if (Input.held('up')) P.cabeca = -18; else if (Input.held('down')) P.cabeca = 20; }
    // golpe: atkT vai de 12 a 0
    if (p.atkT > 0) {
      const k = 1 - p.atkT / 12, e = k < .3 ? k / .3 : 1, g = k < .3 ? 0 : Math.min(1, (k - .3) / .35);
      const ease = t => 1 - (1 - t) * (1 - t);
      if (p.atkDir === 'up') {
        P.bracoF = -40 + (-150 - -40) * ease(g); P.anteF = -40 + 30 * g; P.abs.espada = 80 - 100 * ease(g) - 20 * e * (1 - g); P.cabeca = -12; P.peito = -2;
      } else if (p.atkDir === 'down') {
        P.bracoF = -60 + 50 * ease(g); P.anteF = -40 + 30 * g; P.abs.espada = 120 + 50 * ease(g); P.coxaF = -50; P.canelaF = 60; P.cabeca = 14;
      } else {
        // prepara (espada para trás e para cima) e corta para a frente e para baixo
        const bf = -12 + (-170 - -12) * e + (-35 - -170) * ease(g), af = -48 + (10 - -48) * e + (-30 - 10) * ease(g);
        P.bracoF = bf; P.anteF = af; P.abs.espada = 42 + (-60 - 42) * e + (130 - -60) * ease(g);
        P.peito = -4 + 8 * e - 22 * ease(g); P.cabeca = 2 - 4 * e + 8 * g; P.bracoT = -10 + 30 * e - 40 * g;
        if (!air) { P.coxaF = -14 - 20 * g; P.canelaF = 10 + 25 * g; P.alt -= 18 * g; }
      }
    }
    // dano: joga para trás
    if (f - (p._hitF ?? -99) >= 0 && f - p._hitF < 16) { const k = 1 - (f - p._hitF) / 16; P.peito += 16 * k; P.cabeca += 14 * k; P.bracoF += 20 * k; }
    if (p.dashT) { P.peito -= 22; P.capa += 40; P.coxaT += 25; }
    return P;
  },
};
Loader.usa(RIG.src, im => { RIG.im = im; });

(() => {
  const player = Art.player, blit = Hero.blit;
  let pula = false;
  Hero.blit = function () { if (pula) return; return blit.apply(this, arguments); };
  Art.player = function (c, p, X, Y, o = {}) {
    const cls = o.cls || CLS;
    if (!RIG.ligado || !RIG.im || cls !== 'andarilho' || o.shadow || p !== Game.player) return player.apply(this, arguments);
    pula = true; try { player.apply(this, arguments); } finally { pula = false; } // contas da animação (passos, pouso, dano), sem desenhar
    c.save();
    c.translate(Math.round((X + p.w / 2) * 2) / 2, Math.round((Y + p.h) * 2) / 2);
    if (p.facing < 0) c.scale(-1, 1);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    if (p.dashT) c.globalAlpha *= .85;
    RIG.desenha(c, RIG.pose(p));
    c.restore();
  };
})();
