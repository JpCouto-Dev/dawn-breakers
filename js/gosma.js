'use strict';
// ============================================================
//  Gosma de Piche: no modo Difícil, ocupa o lugar do Besouro-Casco (pedido do Sato, 2026-12-22, opção 2).
//  Normal e Médio continuam com o Besouro-Casco. Arte: prancha do Sato feita no Gemini (img/mobs/gosma-piche.webp).
//  Mesmo bicho por baixo (classe Crawler, mesma vida/dano/recompensa do Difícil), com:
//   - o bote (preparo + dash) virando um pulo com splash;
//   - cuspe de bola de fogo quando vê o jogador de média distância;
//   - animação de derreter ao morrer.
//  Para desligar: GOSMA.ligada = false.
// ============================================================
const GOSMA = {
  ligada: true,
  nome: 'Gosma de Piche',
  desc: 'Piche vivo que rasteja nas áreas mais perigosas. Pula de surpresa e cospe fogo de longe.',
  escala: .32,               // px do jogo por px da imagem guardada (~26 px de altura, metade do herói)
  caixa: { w: 36, h: 17 },
  cuspe: { alcance: [44, 150], preparo: 26, recarga: [200, 300], vel: 2.4, vida: 110 },
  img: new Image(),
  Q: {"parado_0":[0,0,167,81,83,79],"parado_1":[167,0,167,74,83,73],"parado_2":[334,0,166,86,83,84],"parado_3":[500,0,167,101,83,99],"parado_4":[667,0,167,93,83,92],"parado_5":[834,0,167,81,83,79],"andar_0":[0,101,148,83,74,81],"andar_1":[148,101,185,87,95,86],"andar_2":[333,101,152,93,78,92],"andar_3":[485,101,177,70,89,69],"andar_4":[662,101,145,82,71,80],"andar_5":[807,101,179,84,92,82],"pulo_0":[0,194,122,87,61,86],"pulo_1":[122,194,139,103,67,106],"pulo_2":[261,194,154,103,81,106],"pulo_3":[415,194,182,103,92,101],"pulo_4":[597,194,174,89,87,85],"pulo_5":[771,194,167,81,83,78],"ataque_0":[0,297,146,105,82,104],"ataque_1":[146,297,153,114,84,112],"ataque_2":[299,297,201,107,95,105],"ataque_3":[500,297,205,88,101,86],"ataque_4":[705,297,167,81,82,80],"dano_0":[0,411,169,103,83,101],"dano_1":[169,411,157,89,75,88],"dano_2":[326,411,149,99,78,98],"dano_3":[475,411,167,81,82,80],"morte_0":[642,411,175,110,89,106],"morte_1":[817,411,174,84,86,82],"morte_2":[0,521,162,72,80,71],"morte_3":[162,521,155,70,76,70],"morte_4":[317,521,149,61,74,63]},
  // parado só com os quadros calmos (os outros mudam a cara a cada quadro)
  A: { parado: ['parado_0', 'parado_5'], andar: ['andar_0', 'andar_1', 'andar_2', 'andar_3', 'andar_4', 'andar_5'],
    bote: ['pulo_0'], salto: ['pulo_1', 'pulo_2', 'pulo_3'], dano: ['dano_0', 'dano_1'],
    cuspe: ['ataque_0', 'ataque_1', 'ataque_2', 'ataque_3', 'ataque_4'], morte: ['morte_0', 'morte_1', 'morte_2', 'morte_3', 'morte_4'] },
  _br: {},
  // vale para este bicho? (Besouro-Casco no Difícil; na janela Hunts, a aba Difícil)
  eh(e) { return this.ligada && e && !e.puro && (e.kind === 'crawler' || e.kind === undefined) && (e.gosma || e.hd === 2); }, // na janela Hunts o bicho vem sem kind
  // vira a gosma: caixa maior, mesmos pés no chão
  veste(e) {
    const { w, h } = this.caixa;
    e.x -= (w - e.w) / 2; e.y -= h - e.h; e.w = w; e.h = h; e.gosma = true; e.home = { x: e.x, y: e.y };
    e.colors = ['#2a2420', '#ff9a3c', '#ffd27a'];
  },
  desenha(c, nome, px, py, face, branco, alpha = 1) {
    const q = this.Q[nome]; if (!q || !this.img.complete || !this.img.naturalWidth) return false;
    const [sx, sy, sw, sh, ax, fy] = q, k = this.escala;
    let im = this.img, ox = sx, oy = sy;
    if (branco) { im = this._br[nome] || (this._br[nome] = this.branco(q)); ox = oy = 0; }
    c.save(); c.globalAlpha *= alpha; c.translate(Math.round(px * 2) / 2, Math.round(py * 2) / 2); if (face < 0) c.scale(-1, 1);
    c.drawImage(im, ox, oy, sw, sh, -ax * k, -fy * k, sw * k, sh * k); c.restore();
    return true;
  },
  branco(q) {
    const [sx, sy, sw, sh] = q, o = document.createElement('canvas'); o.width = sw; o.height = sh;
    const g = o.getContext('2d'); g.drawImage(this.img, sx, sy, sw, sh, 0, 0, sw, sh);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, sw, sh); return o;
  },
  quadro(e, f) {
    const A = this.A, q = (l, d) => l[Math.floor(f / d) % l.length];
    if (e.kbT > 0) return q(A.dano, 5);
    if (e.cuspeT > 0) { const n = A.cuspe.length, i = Math.min(n - 1, Math.floor((1 - e.cuspeT / (e.cuspeT0 || 1)) * n)); return A.cuspe[i]; }
    if (e.windT > 0) return A.bote[0];
    if (e.dashT > 0 || e.onGround === false) return q(A.salto, 4);
    return Math.abs(e.vx) > .05 ? q(A.andar, 7) : q(A.parado, 24);
  },
};
GOSMA.img.onload = () => { if (typeof Hunts !== 'undefined') Hunts._bichos = null; }; // a janela Hunts redesenha quando a arte chega
GOSMA.img.src = 'img/mobs/gosma-piche.webp?v=1';
GOSMA.img.onerror = () => console.error('Gosma de Piche: img/mobs/gosma-piche.webp não carregou');

// nome no Bestiário, na janela Hunts, no AUTO e nas missões
function bichoNome(k, hd) { return k === 'crawler' && hd === 2 && GOSMA.ligada ? GOSMA.nome : BESTIARY[k].name; }
// nome de um bicho em jogo (os invocados pelo ADMIN não seguem a sala)
function bichoNomeDe(e) { return e.puro ? BESTIARY[e.kind].name : e.skin ? MOBS_SATO.skins[e.skin].nome : e.gosma ? GOSMA.nome : bichoNome(e.kind, e.hd || 0); }

// ---------- bola de fogo cuspida ----------
class GosmaFogo {
  constructor(x, y, dir, dmg) { Object.assign(this, { kind: 'gosmaFogo', x: x - 4, y: y - 4, w: 8, h: 8, vx: dir * GOSMA.cuspe.vel, vy: 0, t: 0, dmg, dead: false }); }
  update() {
    this.t++; this.x += this.vx; this.y += this.vy;
    if (Game.frame % 2 === 0) FX.parts.push({ x: this.x + 4 - Math.sign(this.vx) * 3, y: this.y + 4, vx: -this.vx * .2, vy: (Math.random() - .5) * .4, life: 12, max: 12, size: 1, color: Math.random() < .5 ? '#ff9a3c' : '#ffd27a', grav: -.01, drag: .95, glow: true });
    const tx = Math.floor((this.x + 4) / T), ty = Math.floor((this.y + 4) / T);
    if (this.t > GOSMA.cuspe.vida || World.isSolid(tx, ty)) { this.dead = true; FX.burst(this.x + 4, this.y + 4, 8, ['#ff9a3c', '#ffd27a', '#3a2a20'], { speed: 1.6, life: 16, glow: true }); }
  }
  draw(c, X, Y) {
    const cx = X + 4, cy = Y + 4, r = 3 + Math.sin(this.t * .5) * .4;
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, r * 2.6); g.addColorStop(0, 'rgba(255,220,140,.95)'); g.addColorStop(.4, 'rgba(255,140,40,.7)'); g.addColorStop(1, 'rgba(255,90,20,0)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r * 2.6, 0, Math.PI * 2); c.fill(); c.restore();
    c.fillStyle = '#1a1210'; c.beginPath(); c.arc(cx, cy, r * .7, 0, Math.PI * 2); c.fill();
  }
}
// derretendo depois de morrer (só efeito)
class GosmaMorte {
  constructor(e) { Object.assign(this, { kind: 'gosmaMorte', harmless: true, under: true, x: e.cx, y: e.y + e.h, w: 0, h: 0, face: e.dir < 0 ? -1 : 1, t: 0, dead: false }); }
  update() { if (++this.t >= 40) this.dead = true; }
  draw(c) { const L = GOSMA.A.morte, i = Math.min(L.length - 1, Math.floor(this.t / 8)); GOSMA.desenha(c, L[i], this.x - Game.cam.x, this.y - Game.cam.y + 1, this.face, false, this.t > 32 ? (40 - this.t) / 8 : 1); }
}

(() => {
  // desenho: no Difícil (e na aba Difícil da janela Hunts) usa a arte da gosma; senão, o desenho de antes
  const antes = Art.crawler;
  Art.crawler = function (c, e, X, Y, frame) {
    if (!GOSMA.eh(e)) return antes.call(Art, c, e, X, Y, frame);
    const w = e.w || 14, h = e.h || 10, face = (e.dir ?? 1) < 0 ? -1 : 1;
    const nome = GOSMA.quadro(e, frame + Math.floor((e.seed || 0) * 13));
    // na janela Hunts o bicho chega com a caixa do Besouro: centraliza na base
    if (!GOSMA.desenha(c, nome, X + w / 2, Y + h + 1, face, e.flash > 0)) return antes.call(Art, c, e, X, Y, frame);
  };

  // o mesmo Crawler, com caixa maior, pulo no bote e cuspe
  const upd = Crawler.prototype.update;
  Crawler.prototype.update = function () {
    if (!this.gosma) return upd.call(this);
    const C = GOSMA.cuspe, p = Game.player;
    this.cuspeCD = (this.cuspeCD ?? C.recarga[0] * Math.random()) - 1;
    if (this.cuspeT > 0) { // parado, enche e cospe no meio da animação
      this.vx = 0; this.cuspeT--;
      if (this.cuspeT === Math.round(this.cuspeT0 * .45)) { Game.projectiles.push(new GosmaFogo(this.cx + this.dir * 12, this.y + this.h - 7, this.dir, this.contactDmg || 1)); Sfx.play('slash'); }
      this.vy = Math.min(this.vy + GRAV, MAXFALL); moveBody(this); return;
    }
    const dashAntes = this.dashT;
    upd.call(this);
    if (this.kbT > 0) { this.cuspeT = 0; return; }
    if (!dashAntes && this.dashT > 0 && this.onGround) this.vy = -2.6; // o bote vira um pulo
    // vê o jogador de média distância e na mesma altura: cospe fogo
    const dx = p.cx - this.cx, ad = Math.abs(dx);
    if (!this.windT && !this.dashT && this.onGround && this.cuspeCD <= 0 && ad > C.alcance[0] && ad < C.alcance[1] && Math.abs(p.cy - this.cy) < 18 && this.seesPlayer(C.alcance[1])) {
      this.dir = Math.sign(dx) || this.dir; this.cuspeT = this.cuspeT0 = C.preparo + 14;
      this.cuspeCD = C.recarga[0] + Math.random() * (C.recarga[1] - C.recarga[0]);
    }
  };
  Crawler.prototype.kill = function () {
    if (this.gosma && !Game.pvp) Game.projectiles.push(new GosmaMorte(this));
    return Enemy.prototype.kill.call(this); // busca na hora: js/mobs-sato.js põe a morte dos monstros novos aqui
  };

  // nascimento: no Difícil o Besouro-Casco vira a gosma (caixa maior, mesmos pés no chão)
  const spawn = Game.spawnEnemy;
  Game.spawnEnemy = function (sp) {
    spawn.call(this, sp);
    const e = sp.e;
    if (GOSMA.ligada && e && e.kind === 'crawler' && this.huntD() === 2) {
      GOSMA.veste(e);
    }
  };
})();
