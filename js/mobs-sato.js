'use strict';
// ============================================================
//  Monstros novos do Sato (2026-12-22, "mais monstro, espalha no jogo"): arte das pranchas que ele fez no Gemini.
//  Cada um veste um bicho que já existe (mesma vida, dano, recompensa e jeito de andar), só no Médio e no Difícil.
//  O Normal continua igual.
//    Médio:   Mariposa Errante → Mariposa de Brasa · Golem de Musgo → Carrasco das Correntes
//    Difícil: Mariposa Errante → Espectro da Lanterna (cospe fogo) · Vespa-Lança → Mariposa de Brasa (investida de fogo)
//             Golem de Musgo → Carrasco das Correntes · Besouro-Casco → Gosma de Piche (js/gosma.js)
//  Para desligar um: MOBS_SATO.mapa[bicho][modo] = null.
// ============================================================
const MOBS_SATO = {
  mapa: { flyer: { 1: 'mariposa', 2: 'espectro' }, wasp: { 2: 'mariposa' }, golem: { 1: 'carrasco', 2: 'carrasco' } },
  skins: {
    espectro: { nome: 'Espectro da Lanterna', desc: 'Um manto vazio que carrega a última luz. Atira fogo da lanterna de longe.', src: 'img/mobs/espectro.webp?v=1', escala: .28, ar: true, caixa: { w: 14, h: 16 }, Q: {"parado_0":[0,0,136,109,60,108],"parado_1":[136,0,136,109,63,108],"parado_2":[272,0,135,108,64,111],"parado_3":[407,0,136,109,67,108],"parado_4":[543,0,135,107,70,101],"parado_5":[678,0,136,108,72,107],"mover_0":[814,0,149,108,65,107],"mover_1":[0,109,145,111,80,109],"mover_2":[145,109,140,110,68,108],"mover_3":[285,109,148,106,73,112],"mover_4":[433,109,150,107,81,106],"mover_5":[583,109,151,108,84,107],"golpe_0":[734,109,127,108,66,106],"golpe_1":[861,109,121,105,72,106],"golpe_2":[0,220,158,108,77,102],"golpe_3":[158,220,173,113,84,104],"golpe_4":[331,220,161,102,92,104],"golpe_5":[492,220,136,108,72,107],"fogo_0":[628,220,137,106,60,107],"fogo_1":[765,220,145,109,69,107],"fogo_2":[0,333,205,104,97,107],"fogo_3":[205,333,198,101,99,106],"fogo_4":[403,333,142,107,74,105],"fogo_5":[545,333,136,108,72,107],"dano_0":[681,333,127,103,48,103],"dano_1":[808,333,118,109,47,108],"dano_2":[0,442,123,110,49,107],"dano_3":[123,442,136,108,67,106],"morte_0":[259,442,143,109,66,105],"morte_1":[402,442,139,110,65,102],"morte_2":[541,442,123,105,67,104],"morte_3":[664,442,113,102,63,102],"morte_4":[777,442,89,89,55,99]} },
    mariposa: { nome: 'Mariposa de Brasa', desc: 'Atraída pelo fogo, virou fogo. Quando as asas acendem, ela vai investir.', src: 'img/mobs/mariposa.webp?v=1', escala: .28, ar: true, caixa: { w: 14, h: 14 }, Q: {"parado_0":[0,0,119,97,60,96],"parado_1":[119,0,126,94,63,93],"parado_2":[245,0,121,102,61,97],"parado_3":[366,0,128,91,65,90],"parado_4":[494,0,112,99,58,97],"parado_5":[606,0,118,97,60,96],"mover_0":[724,0,105,92,54,99],"mover_1":[829,0,133,103,70,99],"mover_2":[0,103,157,102,90,97],"mover_3":[157,103,100,102,49,101],"mover_4":[257,103,95,103,47,101],"mover_5":[352,103,98,101,51,101],"golpe_0":[450,103,119,97,61,96],"golpe_1":[569,103,126,104,61,103],"golpe_2":[695,103,154,99,75,96],"golpe_3":[0,207,195,106,100,96],"golpe_4":[195,207,120,103,58,101],"golpe_5":[315,207,117,97,59,96],"fogo_0":[432,207,132,104,66,102],"fogo_1":[564,207,141,109,73,107],"fogo_2":[705,207,212,102,106,100],"fogo_3":[0,316,187,99,93,99],"fogo_4":[187,316,141,97,73,95],"fogo_5":[328,316,118,97,59,95],"dano_0":[446,316,153,109,75,102],"dano_1":[599,316,141,105,72,105],"dano_2":[740,316,142,94,72,95],"dano_3":[882,316,118,96,59,95],"morte_0":[0,425,135,109,66,104],"morte_1":[135,425,120,105,65,96],"morte_2":[255,425,113,92,61,90],"morte_3":[368,425,112,100,63,101],"morte_4":[480,425,89,86,55,95]} },
    carrasco: { nome: 'Carrasco das Correntes', desc: 'Arrasta duas bolas de ferro. Quando ergue as correntes, saia da frente.', src: 'img/mobs/carrasco.webp?v=1', escala: .4, ar: false, caixa: { w: 22, h: 30 }, Q: {"parado_0":[0,0,122,113,60,112],"parado_1":[122,0,122,113,60,112],"parado_2":[244,0,123,116,60,115],"parado_3":[367,0,122,113,60,112],"parado_4":[489,0,122,113,60,112],"parado_5":[611,0,122,113,60,112],"mover_0":[733,0,122,114,56,112],"mover_1":[855,0,117,113,60,111],"mover_2":[0,116,119,113,66,111],"mover_3":[119,116,117,113,63,111],"mover_4":[236,116,119,114,64,112],"mover_5":[355,116,118,114,61,113],"golpe_0":[473,116,130,118,84,117],"golpe_1":[603,116,134,118,83,117],"golpe_2":[737,116,201,118,100,117],"golpe_3":[0,234,176,114,70,109],"golpe_4":[176,234,133,108,88,107],"golpe_5":[309,234,122,113,60,111],"giro_0":[431,234,142,109,83,108],"giro_1":[573,234,182,107,91,106],"giro_2":[755,234,207,109,106,107],"giro_3":[0,348,214,109,106,107],"giro_4":[214,348,117,110,67,109],"giro_5":[331,348,123,112,61,110],"dano_0":[454,348,144,118,71,116],"dano_1":[598,348,126,110,60,109],"dano_2":[724,348,123,111,60,110],"dano_3":[847,348,123,113,60,111],"morte_0":[0,466,147,114,64,112],"morte_1":[147,466,138,92,70,91],"morte_2":[285,466,142,54,71,53],"morte_3":[427,466,142,78,71,76],"morte_4":[569,466,143,94,71,92]} },
  },
  fogo: { alcance: [40, 150], preparo: 30, recarga: [170, 260], vel: 2.2 }, // bola de fogo do Espectro
  _br: {},
  sala: {}, // sala -> bicho -> monstro, vale mais que o mapa (js/mobs-sato2.js)
  id(k, hd, sala = World.id) { if (!hd) return null; const s = this.sala[sala], m = this.mapa[k]; return (s && s[k]) || (m && m[hd]) || null; },
  de(e, k) { return !e || e.puro ? null : e.skin || this.id(e.kind || k, e.hd); /* k: na janela Hunts o bicho vem sem kind */ },
  desenha(c, id, nome, px, py, face, branco, alpha = 1) {
    const s = this.skins[id], q = s.Q[nome]; if (!q || !s.img.complete || !s.img.naturalWidth) return false;
    const [sx, sy, sw, sh, ax, fy] = q, k = s.escala;
    let im = s.img, ox = sx, oy = sy;
    if (branco) { const key = id + nome; im = this._br[key] || (this._br[key] = this.branco(s.img, q)); ox = oy = 0; }
    c.save(); c.globalAlpha *= alpha; c.translate(Math.round(px * 2) / 2, Math.round(py * 2) / 2); if (face < 0) c.scale(-1, 1);
    c.drawImage(im, ox, oy, sw, sh, -ax * k, -fy * k, sw * k, sh * k); c.restore();
    return true;
  },
  branco(img, q) {
    const [sx, sy, sw, sh] = q, o = document.createElement('canvas'); o.width = sw; o.height = sh;
    const g = o.getContext('2d'); g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, sw, sh); return o;
  },
  // veste o bicho: caixa do tamanho do desenho (voadores pelo centro, os de chão pelos pés) e cores
  veste(e, id) {
    const s = this.skins[id], { w, h } = s.caixa;
    if (s.ar) { e.x -= (w - e.w) / 2; e.y -= (h - e.h) / 2; } else { e.x -= (w - e.w) / 2; e.y -= h - e.h; }
    e.w = w; e.h = h; e.skin = id; e.gosma = false; e.home = { x: e.x, y: e.y };
    e.colors = s.cores ? s.cores.slice() : id === 'carrasco' ? ['#6b4a32', '#3a3a40', '#ffb347'] : id === 'espectro' ? ['#3a3f5c', '#ffb347', '#ffe2a0'] : ['#8a5a3a', '#ff9a3c', '#ffd27a'];
  },
  // onde fica a linha de baixo do desenho: voadores centrados na caixa, os de chão com os pés na base
  base(id, e) { const s = this.skins[id], h = e.h || 10; return s.ar ? (e.y || 0) + h / 2 + s.Q.parado_0[5] * s.escala * .5 : (e.y || 0) + h + 1; },
  // quadro pelo estado do bicho
  quadro(id, e, f) {
    if (this.skins[id].v2) return this.quadro2(e.skin ? e : { ...e, skin: id }, f);
    const L = (n, d, a, b) => { const i = Math.floor(f / d) % (b - a + 1) + a; return n + '_' + i; };
    if (e.kbT > 0) return L('dano', 5, 0, 1);
    if (id === 'espectro') {
      if (e.fogoT > 0) { const p = 1 - e.fogoT / e.fogoT0; return p < .5 ? 'fogo_0' : p < .62 ? 'fogo_1' : 'fogo_4'; }
      if (e.swoopT > 0) return L('golpe', 6, 2, 4);
      return Math.hypot(e.vx || 0, e.vy || 0) > .6 ? L('mover', 6, 0, 5) : L('parado', 8, 0, 5);
    }
    if (id === 'mariposa') {
      if (e.state === 'wind') return 'golpe_1';
      if (e.state === 'dash') return (e.st || 0) < 4 ? 'golpe_2' : 'golpe_3';
      if (e.swoopT > 0) return 'golpe_3';
      return e.state === 'rest' ? L('parado', 8, 0, 5) : L('mover', 4, 0, 5);
    }
    // carrasco (golem): ergue as correntes no preparo, bate no chão
    if (e.windT > 0) return e.windT > 10 ? L('golpe', 10, 0, 1) : 'golpe_2';
    if (e.batT > 0) return e.batT > 8 ? 'golpe_3' : 'golpe_4';
    return Math.abs(e.vx || 0) > .05 ? L('mover', 8, 0, 5) : L('parado', 10, 0, 5);
  },
  face(e) { const f = e.facing ?? e.dir; return (f !== undefined ? f : (e.vx || 0) < 0 ? -1 : 1) < 0 ? -1 : 1; },
};
for (const s of Object.values(MOBS_SATO.skins)) { s.img = new Image(); s.img.onload = () => { if (typeof Hunts !== 'undefined') Hunts._bichos = null; }; s.img.src = s.src; s.img.onerror = () => console.error('Monstro novo: ' + s.src + ' não carregou'); }

// nome na janela Hunts e no AUTO (estende o da Gosma)
(() => {
  const antes = bichoNome;
  bichoNome = function (k, hd, sala) { const id = MOBS_SATO.id(k, hd, sala); return id ? MOBS_SATO.skins[id].nome : antes(k, hd); };
})();

// morte: o bicho se desfaz com a animação da prancha
class MobSatoMorte {
  constructor(id, e) { Object.assign(this, { kind: 'mobSatoMorte', harmless: true, id, x: e.cx, y: MOBS_SATO.base(id, e), w: 0, h: 0, face: MOBS_SATO.face(e), t: 0, dead: false }); }
  update() { if (++this.t >= 45) this.dead = true; }
  draw(c) { const n = MOBS_SATO.skins[this.id].v2 ? 6 : 5, i = Math.min(n - 1, Math.floor(this.t * n / 45)); MOBS_SATO.desenha(c, this.id, 'morte_' + i, this.x - Game.cam.x, this.y - Game.cam.y, this.face, false, this.t > 36 ? (45 - this.t) / 9 : 1); }
}

(() => {
  // desenho
  for (const k of ['crawler', 'flyer', 'hopper', 'wasp', 'golem']) {
    const antes = Art[k];
    Art[k] = function (c, e, X, Y, frame) {
      const id = MOBS_SATO.de(e, k);
      if (!id) return antes.call(Art, c, e, X, Y, frame);
      const w = e.w || 14, nome = MOBS_SATO.quadro(id, e, frame + Math.floor((e.seed || 0) * 13));
      const by = MOBS_SATO.base(id, { y: Y, h: e.h || 10 });
      if (!MOBS_SATO.desenha(c, id, nome, X + w / 2, by, MOBS_SATO.face(e), e.flash > 0)) return antes.call(Art, c, e, X, Y, frame);
    };
  }
  // nascimento
  const spawn = Game.spawnEnemy;
  Game.spawnEnemy = function (sp) {
    spawn.call(this, sp);
    const e = sp.e, id = e && MOBS_SATO.id(e.kind, this.huntD());
    if (id) MOBS_SATO.veste(e, id);
  };
  const kill = Enemy.prototype.kill;
  Enemy.prototype.kill = function () {
    if (this.skin && !Game.pvp) Game.projectiles.push(new MobSatoMorte(this.skin, this));
    return kill.call(this);
  };
  // Espectro: para e atira fogo da lanterna mirando no jogador
  const upF = Flyer.prototype.update;
  Flyer.prototype.update = function () {
    if (this.skin !== 'espectro') return upF.call(this);
    const C = MOBS_SATO.fogo, p = Game.player;
    this.fogoCD = (this.fogoCD ?? C.recarga[0] * Math.random()) - 1;
    if (this.fogoT > 0 && this.kbT === 0) {
      this.vx *= .85; this.vy *= .85; this.fogoT--;
      const dx = p.cx - this.cx; if (Math.abs(dx) > 2) this.facing = Math.sign(dx);
      if (this.fogoT === Math.round(this.fogoT0 * .45)) {
        const sx = this.cx + this.facing * 9, sy = this.cy + 2, ddx = p.cx - sx, ddy = p.cy - sy, d = Math.hypot(ddx, ddy) || 1;
        const b = new GosmaFogo(sx, sy, 1, this.contactDmg || 1); b.vx = ddx / d * C.vel; b.vy = ddy / d * C.vel; Game.projectiles.push(b); Sfx.play('slash');
      }
      this.x += this.vx; this.y += this.vy; return;
    }
    upF.call(this);
    if (this.kbT > 0) { this.fogoT = 0; return; }
    if (Math.abs(this.vx) > .2) this.facing = Math.sign(this.vx);
    const dx = p.cx - this.cx, dy = p.cy - this.cy, d = Math.hypot(dx, dy);
    if (!this.minion && !this.swoopT && this.fogoCD <= 0 && d > C.alcance[0] && d < C.alcance[1] && p.state === 'normal' && Cls.los(this.cx, this.cy, p.cx, p.cy)) {
      this.fogoT = this.fogoT0 = C.preparo + 16; this.fogoCD = C.recarga[0] + Math.random() * (C.recarga[1] - C.recarga[0]);
    }
  };
  // Carrasco: segura a pose da batida um instante depois do golpe
  const upG = Golem.prototype.update;
  Golem.prototype.update = function () {
    const w = this.windT; upG.call(this);
    if (this.skin === 'carrasco') { if (w === 1 && this.windT === 0) this.batT = 16; else if (this.batT > 0) this.batT--; }
  };
})();
