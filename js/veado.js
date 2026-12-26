'use strict';
// ============================================================
//  O Veado da Primeira Luz (Teste): chefe da Clareira Musgosa, pedido pelo Sato em 2026-12-26.
//  Arte do Sato: img/bosses/veado.webp (6 x 8 quadros) e veado-fx.webp (6 x 6 efeitos). Só baixa ao entrar na luta.
//  Entra pelo painel Bosses, na lista de chefes de teste (js/phantom.js): sem recompensa, sem entrada da semana, sem save.
//  Fase 1 (100% a 70%), fase 2 (70% a 40%) e fase 3 (40% a 0%). Tempos em quadros (60 por segundo).
//  Dano: 1 = 20% da Vida base do nível da luta (.6 = 12%, .9 = 18%); bloqueio e defesa valem como nos outros chefes.
// ============================================================
const VEADO_CONFIG = {
  mostrar: true,
  nome: 'O Veado da Primeira Luz',
  arena: 'arena_veado',
  nivel: 50, hp: 150000,           // escolhidos pelo Sato
  w: 60, h: 62, escala: .38,       // caixa do corpo e tamanho do desenho
  fases: [.7, .4],
  dano: { contato: .6, luz: .6, broto: .6, espinho: .6, pisao: .65, pisao3: .8, investida: .85, investida3: .9 },
  t: { pisao: 60, investida: 48, pensa: [34, 60], pensa3: [18, 34], volta: 16 }, // avisos: 1 s e 0,8 s
  vel: { anda: .8, investida: 5.6, investida3: 6.8 },
  raizes: { passo: 26, atraso: 5, ativa: 14, alto: 30 },
  banho: { cura: 200, max: 720, recarga: 1200, primeiro: 480, interrompe: 1200, raiz: 1500, luz: 45 }, // cura por segundo; no máximo 12 s
  brotos: { hp: 400, max: 3, vel: .8, estouro: 26, raio: 28 },
  auto: { esquiva: .75 },          // chance de o AUTO esquivar de cada golpe
};

// ---------- imagens ----------
const VE_IMG = { corpo: null, fx: null, falhou: false, _br: {},
  carrega() {
    if (this.corpo && !this.falhou) return;
    this.falhou = false;
    for (const [k, src] of [['corpo', 'veado'], ['fx', 'veado-fx']]) {
      const i = this[k] = new Image();
      i.onerror = () => { this.falhou = true; console.error(`Veado: img/bosses/${src}.webp não carregou`); };
      i.src = `img/bosses/${src}.webp?v=1`;
    }
  },
  pronta() { return !!this.corpo && this.corpo.complete && this.fx.complete && !this.falhou; },
};
const VE_PE = [282, 280, 281, 277, 282, 281, 281, 276]; // linha dos pés em cada fileira de 288 px
const VE_FX = [[13, 173, 167], [248, 331, 330], [340, 513, 512], [527, 658, 592], [694, 847, 846], [896, 1000, 948]]; // alto, baixo e apoio de cada fileira
const VE_FXW = 1024 / 6;
// quadro de efeito com o apoio em (x, y); alt = altura no jogo de uma fileira inteira
function veFx(c, lin, col, x, y, esc, a = 1, vira = false) {
  if (!VE_IMG.pronta()) return;
  const [y0, y1, ap] = VE_FX[lin];
  c.save(); c.globalAlpha *= a; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.translate(x, y); if (vira) c.scale(-1, 1);
  c.drawImage(VE_IMG.fx, col * VE_FXW, y0, VE_FXW, y1 - y0, -VE_FXW / 2 * esc, (y0 - ap) * esc, VE_FXW * esc, (y1 - y0) * esc);
  c.restore();
}

// ---------- efeitos e perigos (ficam em Game.projectiles; quem dá o dano é o chefe) ----------
class VeEfeito { // animação curta: poeira, vento, lascas
  constructor(lin, x, y, esc, o = {}) { Object.assign(this, { kind: 've', harmless: true, lin, x, y, w: 0, h: 0, esc, t: 0, de: 0, ate: 5, ritmo: 5, a: 1, vira: false, vx: 0, dead: false }, o); }
  update() { this.t++; this.x += this.vx; if (this.de + Math.floor(this.t / this.ritmo) > this.ate) this.dead = true; }
  draw(c) { veFx(c, this.lin, Math.min(this.ate, this.de + Math.floor(this.t / this.ritmo)), this.x - Game.cam.x, this.y - Game.cam.y, this.esc, this.a, this.vira); }
}
class VeEspeto { // uma raiz da fileira do Pisotão: rachadura no chão, espeta, some
  constructor(x, y, espera, mult, tag) { Object.assign(this, { kind: 'veEspeto', harmless: true, x, y, w: 0, h: 0, t: -espera, mult, tag, dead: false }); }
  ativa() { return this.t >= 0 && this.t < VEADO_CONFIG.raizes.ativa; }
  box() { return { x: this.x - 8, y: this.y - VEADO_CONFIG.raizes.alto, w: 16, h: VEADO_CONFIG.raizes.alto }; }
  update() { this.t++; if (this.t === 0) FX.burst(this.x, this.y, 5, ['#6b4a2c', '#4c8a2c', '#a08050'], { speed: 1.8, life: 20, angle: -Math.PI / 2, spread: 1.6 }); if (this.t > 30) this.dead = true; }
  draw(c) {
    const t = this.t, x = this.x - Game.cam.x, y = this.y - Game.cam.y;
    if (t < -16) return;
    if (t < 0) { c.fillStyle = 'rgba(40,24,12,.8)'; c.fillRect(x - 7, y - 1, 14, 1); c.fillStyle = 'rgba(255,214,120,.75)'; c.fillRect(x - 4 + t % 3, y - 1, 8, .5); return; }
    veFx(c, 0, t < 2 ? 1 : t < 4 ? 2 : t < 15 ? 3 : t < 23 ? 4 : 5, x, y, .245, t > 24 ? (31 - t) / 7 : 1);
  }
}
class VeSemente { // cai dos galhos e vira broto
  constructor(x, y, vx, dono) { Object.assign(this, { kind: 've', harmless: true, x, y, w: 4, h: 4, vx, vy: -3.2, dono, dead: false }); }
  update() {
    this.vy = Math.min(this.vy + .16, 4); this.x = PH.prende(this.x + this.vx, 14); this.y += this.vy;
    if (this.y >= PH.chao() - 3) { this.dead = true; if (!this.dono.dead && this.dono.st !== 'morte') Game.enemies.push(new VeBroto(this.x, this.dono)); }
  }
  draw(c) { veFx(c, 4, 0, this.x - Game.cam.x, this.y - Game.cam.y + 14, .2); }
}
class VeEspinhos { // estouro do broto: aviso curto e depois o dano
  constructor(x, y, dono) { Object.assign(this, { kind: 'veEspinhos', harmless: true, x, y, w: 0, h: 0, t: 0, dono, tag: 'esp' + Game.frame + Math.random(), dead: false }); }
  box() { const r = VEADO_CONFIG.brotos.raio; return { x: this.x - r, y: this.y - 34, w: r * 2, h: 34 }; }
  update() {
    const E = VEADO_CONFIG.brotos.estouro; this.t++;
    if (this.t === E) Sfx.play('hit');
    if (this.t >= E && this.t < E + 6) this.dono.golpe(this.box(), VEADO_CONFIG.dano.espinho, this.tag);
    if (this.t > E + 20) this.dead = true;
  }
  draw(c, X, Y, f) {
    const E = VEADO_CONFIG.brotos.estouro, x = this.x - Game.cam.x, y = this.y - Game.cam.y;
    if (this.t < E) {
      c.save(); c.globalAlpha = .3 + .3 * (this.t / E); c.strokeStyle = '#ffd25a'; c.lineWidth = 1; c.beginPath(); c.ellipse(x, y - 1, VEADO_CONFIG.brotos.raio, 4, 0, 0, 7); c.stroke(); c.restore();
      veFx(c, 4, 3, x + Math.sin(f * 1.6) * .8, y, .2);
    } else veFx(c, 4, this.t < E + 9 ? 4 : 5, x, y, .3, this.t > E + 12 ? (E + 21 - this.t) / 9 : 1);
  }
}
class VeLuz { // raio de sol no centro da arena
  constructor(dono) { Object.assign(this, { kind: 've', harmless: true, under: true, x: 0, y: 0, w: 0, h: 0, dono, f: .3, dead: false }); }
  update() {
    const d = this.dono, alvo = d.fase === 3 || d.st === 'morte' ? 0 : d.st === 'banho' ? 1 : .3;
    this.f += Math.sign(alvo - this.f) * Math.min(Math.abs(alvo - this.f), d.fase === 3 ? .0025 : .02);
    if (this.f > .05 && Game.frame % (d.st === 'banho' ? 3 : 12) === 0) FX.parts.push({ x: VE.meio() + (Math.random() - .5) * 70, y: PH.chao() - Math.random() * 120, vx: 0, vy: .25, life: 50, max: 50, size: 1, color: '#ffe9a0', grav: 0, drag: 1, glow: true });
  }
  draw(c, X, Y, f) {
    if (this.f <= .01) return;
    const x = VE.meio() - Game.cam.x, y = PH.chao() - Game.cam.y, k = this.f * (.92 + Math.sin(f * .05) * .08);
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createLinearGradient(0, y - 210, 0, y); g.addColorStop(0, `rgba(255,226,140,${.42 * k})`); g.addColorStop(1, `rgba(255,214,110,${.2 * k})`);
    for (const [a, b, m] of [[22, 46, .5], [15, 34, .6], [7, 17, .7]]) { c.globalAlpha = m; c.fillStyle = g; c.beginPath(); c.moveTo(x - a, y - 230); c.lineTo(x + a, y - 230); c.lineTo(x + b, y); c.lineTo(x - b, y); c.fill(); }
    c.globalAlpha = 1; const e = c.createRadialGradient(x, 0, 2, x, 0, 52); e.addColorStop(0, `rgba(255,232,150,${.5 * k})`); e.addColorStop(1, 'rgba(255,220,120,0)');
    c.translate(0, y); c.scale(1, .14); c.fillStyle = e; c.fillRect(x - 54, -54, 108, 108);
    c.restore();
    if (this.f > .5) veFx(c, 2, 5, x, y - 6, .75, (this.f - .5) * 1.6);
  }
}
class VeArvore { // marco da vitória
  constructor(x) { Object.assign(this, { kind: 've', harmless: true, x, y: PH.chao(), w: 0, h: 0, t: 0, dead: false }); }
  update() { if (++this.t % 14 === 0) FX.parts.push({ x: this.x + (Math.random() - .5) * 60, y: this.y - 50 - Math.random() * 24, vx: (Math.random() - .5) * .3, vy: .2, life: 90, max: 90, size: 1, color: '#ffe08a', grav: 0, drag: 1, glow: true }); }
  draw(c) { VE.quadro(c, 7, 5, this.x - Game.cam.x, this.y - Game.cam.y, 1, 1, 0); }
}

// ---------- raiz do Banho de Luz e broto (alvos do jogador; nada deles conta para tarefas, bestiário ou save) ----------
class VeRaiz extends Enemy {
  constructor(x) { super(x - 10, PH.chao() - 40, 20, 40, VEADO_CONFIG.banho.raiz, 'veRaiz'); Object.assign(this, { nomeAlvo: 'raiz da luz', minion: true, noContact: true, colors: ['#8a6238', '#4c8a2c'], t: 0, onGround: true }); }
  update() { this.t++; if (this.flash) this.flash--; }
  kill() { if (this.dead) return; this.dead = true; Sfx.play('kill'); Game.projectiles.push(new VeEfeito(0, this.cx, this.y + this.h, .3, { de: 4, ritmo: 8 })); FX.burst(this.cx, this.cy, 16, ['#8a6238', '#4c8a2c', '#ffe08a'], { speed: 2.4, life: 30 }); }
  some() { this.dead = true; Game.projectiles.push(new VeEfeito(0, this.cx, this.y + this.h, .3, { de: 4, ritmo: 8, a: .7 })); }
  draw(c, X, Y, f) {
    const x = X + this.w / 2 + (this.flash ? Math.sin(f * 2) : 0), y = Y + this.h;
    c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y - 18, 2, x, y - 18, 26); g.addColorStop(0, `rgba(255,214,110,${.3 + Math.sin(f * .12) * .1})`); g.addColorStop(1, 'rgba(255,214,110,0)'); c.fillStyle = g; c.fillRect(x - 26, y - 44, 52, 52); c.restore();
    veFx(c, 0, Math.min(3, Math.floor(this.t / 5)), x, y, .3);
  }
}
class VeBroto extends Enemy {
  constructor(x, dono) { const C = VEADO_CONFIG; super(x - 7, PH.chao() - 22, 14, 22, C.brotos.hp, 'veBroto'); Object.assign(this, { nomeAlvo: 'broto', minion: true, dono, contactDmg: C.dano.broto, noContact: true, colors: ['#6fb43a', '#4c8a2c'], t: 0 }); }
  update() {
    this.t++; if (this.flash) this.flash--;
    this.noContact = this.t < 40;
    const dx = Game.player.cx - this.cx;
    if (this.t < 40) this.vx = 0; else if (this.kbT > 0) { this.kbT--; this.vx *= .85; } else this.vx = Math.abs(dx) > 5 ? Math.sign(dx) * VEADO_CONFIG.brotos.vel : 0;
    this.vy = Math.min(this.vy + GRAV, MAXFALL); moveBody(this);
  }
  kill() { if (this.dead) return; this.dead = true; Game.projectiles.push(new VeEspinhos(this.cx, PH.chao(), this.dono)); }
  draw(c, X, Y, f) { veFx(c, 4, this.t < 18 ? 1 : 2, X + this.w / 2 + (this.vx ? Math.sin(f * .3) * .8 : 0), Y + this.h, .25 * Math.min(1, .4 + this.t / 30), 1, this.vx < 0); }
}

// ---------- o chefe ----------
const VE_ATAQUE = new Set(['pisaoPrep', 'raspa']); // onde o AUTO sorteia se vai esquivar
class Veado extends Enemy {
  constructor(tx, ty) {
    const C = VEADO_CONFIG; VE_IMG.carrega();
    super(tx * T, (ty + 1) * T - C.h, C.w, C.h, C.hp, 'veado');
    Object.assign(this, { isBoss: true, teste: true, noContact: true, untargetable: true, def: { name: C.nome, level: C.nivel }, colors: ['#8a6238', '#6fb43a', '#ffe08a', '#ffffff'],
      st: 'entrada', t: 0, facing: -1, fase: 1, fila: 0, banhoCD: C.banho.primeiro, ultimo: '', usados: new Set(), acc: 0, hpA: C.hp, naLuz: 0, nAtk: 0, erra: false, raizes: [], fiz: 0 });
  }
  get C() { return VEADO_CONFIG; }
  set(st) { this.st = st; this.t = 0; if (VE_ATAQUE.has(st)) { this.nAtk++; this.erra = Math.random() >= this.C.auto.esquiva; } }
  face() { const d = Game.player.cx - this.cx; if (Math.abs(d) > 14) this.facing = d < 0 ? -1 : 1; }
  forte() { return this.fase === 3; }
  golpe(box, mult, tag) { return Phantom.prototype.golpe.call(this, box, mult, tag); }
  brotos() { return Game.enemies.filter(e => e.kind === 'veBroto' && !e.dead); }
  poeira(x, vira) { Game.projectiles.push(new VeEfeito(1, x, PH.chao(), .34, { vira, ritmo: 5 })); }
  onHurt() { }
  kill() { // a vida acabou: vai até o centro e vira árvore
    if (this.st === 'morte' || this.dead) return;
    this.hp = 0; this.untargetable = true; this.vx = 0;
    if (Game.arena) { this.tempo = Game.arena.fightT; Game.player.inv = Math.max(Game.player.inv, 60); }
    for (const e of Game.enemies) if (e.kind === 'veRaiz') e.some(); else if (e.kind === 'veBroto') { e.dead = true; FX.burst(e.cx, e.cy, 8, e.colors, { speed: 1.5, life: 24 }); }
    Game.projectiles = Game.projectiles.filter(z => z.kind !== 'veEspeto' && z.kind !== 'veEspinhos');
    Sfx.play('roar'); Game.shake = 6; UI.bossBar(false); this.set('morte'); this.passo = 0;
  }

  pensa() {
    const C = this.C, p = Game.player, ad = Math.abs(p.cx - this.cx);
    if (this.fase < 3 && this.banhoCD <= 0 && this.hp < this.teto()) return this.set('vaiLuz');
    let op = ['pisao', 'investida'];
    if (this.fase === 2 && this.brotos().length < 2) op.push('sementes');
    op = op.filter(o => o !== this.ultimo);
    if (ad < 70 && op.includes('pisao')) op.push('pisao');
    const o = this.ultimo = op[Math.floor(Math.random() * op.length)];
    this.face(); this.vx = 0;
    this.set(o === 'pisao' ? 'pisaoPrep' : o === 'investida' ? 'raspa' : 'sementes'); this.volta = o === 'investida' && this.forte();
  }
  teto() { return this.fase === 1 ? this.maxHp : this.maxHp * this.C.fases[this.fase - 2]; } // a cura não devolve uma fase já vencida
  update() {
    const C = this.C, p = Game.player;
    if (this.flash) this.flash--;
    this.t++;
    if (this.banhoCD > 0 && this.st !== 'banho') this.banhoCD--;
    const perdeu = Math.max(0, this.hpA - this.hp);
    // troca de fase: só entre golpes, para nenhum ataque sumir no meio
    const nova = this.hp <= this.maxHp * C.fases[1] ? 3 : this.hp <= this.maxHp * C.fases[0] ? 2 : 1;
    if (nova > this.fase && ['pensa', 'recupera', 'banho', 'dor', 'vaiLuz'].includes(this.st)) {
      if (this.st === 'banho') this.fimBanho();
      this.fase++; this.vx = 0; this.set('vira'); Sfx.play('roar'); Game.shake = 12;
      UI.toast(this.fase === 2 ? 'Fase 2: destrua as raízes que sustentam a luz!' : 'Fase 3: a última florada!', 'warn');
    }
    switch (this.st) {
      case 'entrada':
        if (this.t === 1) { World.locked = true; Game.projectiles.push(new VeLuz(this)); }
        this.face();
        if (this.t > 70 && (VE_IMG.pronta() || VE_IMG.falhou || this.t > 900)) { this.untargetable = false; UI.bossBar(true, C.nome); Sfx.play('roar'); Game.shake = 12; this.set('ruge'); }
        break;
      case 'ruge': case 'vira': if (this.t > 60) this.set('pensa'); break;
      case 'pensa': {
        this.face(); const L = this.forte() ? C.t.pensa3 : C.t.pensa;
        if (this.t === 1) this.espera = L[0] + Math.floor(Math.random() * (L[1] - L[0]));
        this.vx = Math.abs(p.cx - this.cx) > 60 ? this.facing * C.vel.anda * (this.forte() ? 1.5 : 1) : 0;
        if (this.t >= this.espera) this.pensa();
        break;
      }
      case 'pisaoPrep':
        this.vx = 0;
        if (this.t % 9 === 0) FX.burst(this.cx + this.facing * 24, PH.chao(), 3, ['#a08a68', '#6b5a48'], { speed: 1, life: 22, angle: -Math.PI / 2, spread: 2 });
        if (this.t >= C.t.pisao) {
          this.set('pisao'); Sfx.play('slam'); Game.shake = 10;
          const m = this.forte() ? C.dano.pisao3 : C.dano.pisao, R = C.raizes;
          for (const d of this.fase === 1 ? [this.facing] : [1, -1]) {
            this.poeira(this.cx + d * 30, d < 0);
            for (let i = 0, x = this.cx + d * 34; x > PH.esq() + 4 && x < PH.dir() - 4; i++, x += d * R.passo) Game.projectiles.push(new VeEspeto(x, PH.chao(), 4 + i * R.atraso, m, 'pisao' + this.nAtk));
          }
        }
        break;
      case 'pisao': if (this.t > 34) this.set('recupera'); break;
      case 'raspa':
        this.vx = 0; if (this.t < 8) this.face();
        if (this.t % 12 === 4) { FX.burst(this.cx - this.facing * 10, PH.chao(), 5, ['#a08a68', '#6b5a48', '#4c8a2c'], { speed: 1.8, life: 24, angle: this.facing > 0 ? -2.5 : -.6, spread: .8 }); }
        if (this.t >= (this.segunda ? C.t.volta : C.t.investida)) { this.set('investida'); this.segunda = false; Sfx.play('dash'); this.poeira(this.cx - this.facing * 20, this.facing < 0); }
        break;
      case 'investida':
        this.vx = this.facing * (this.forte() ? C.vel.investida3 : C.vel.investida);
        if (this.t % 9 === 1) Game.projectiles.push(new VeEfeito(5, this.cx - this.facing * 30, this.y + 26, .34, { vira: this.facing < 0, ritmo: 4, a: .8 }));
        if (this.t % 4 === 0) FX.burst(this.cx - this.facing * 24, PH.chao(), 2, ['#a08a68', '#4c8a2c'], { speed: 1.2, life: 18, angle: -Math.PI / 2, spread: 2 });
        // o dash passa por dentro dele; as plataformas e o pulo passam por cima
        if (!p.dashT) this.golpe({ x: this.x + 2, y: this.y + this.h - 40, w: this.w - 4, h: 40 }, this.forte() ? C.dano.investida3 : C.dano.investida, 'inv' + this.nAtk);
        if (this.hitWall || this.t > 260) {
          Game.shake = 8; Sfx.play('slam'); this.vx = 0; this.poeira(this.cx + this.facing * 26, this.facing > 0);
          if (this.volta) { this.volta = false; this.segunda = true; this.facing *= -1; this.set('raspa'); this.t = 0; } else this.set('recupera');
        }
        break;
      case 'recupera': this.vx = 0; if (this.t > (this.forte() ? 22 : 40)) this.set('pensa'); break;
      case 'sementes':
        this.vx = 0;
        if ([18, 30, 42].includes(this.t) && this.brotos().length + Game.projectiles.filter(z => z instanceof VeSemente).length < C.brotos.max) Game.projectiles.push(new VeSemente(this.cx + this.facing * 26, this.y - 8, (Math.random() - .5) * 4 + this.facing * 1.2, this));
        if (this.t > 60) this.set('recupera');
        break;
      case 'vaiLuz': {
        const dx = VE.meio() - this.cx;
        if (Math.abs(dx) > 3) { this.facing = Math.sign(dx); this.vx = this.facing * 2; }
        else { this.vx = 0; this.acc = 0; this.set('banho'); Sfx.play('relic');
          if (this.fase === 2) { const l = Math.random() < .5 ? 1 : -1; this.raizes = [-76, 76, 122 * l].map(o => new VeRaiz(VE.meio() + o)); Game.enemies.push(...this.raizes); } }
        break;
      }
      case 'banho': {
        this.vx = 0; const v = C.banho;
        if (this.t % 30 === 0 && this.hp < this.teto()) { const n = Math.min(v.cura / 2, this.teto() - this.hp); this.hp += n; if (this.t % 60 === 0) FX.num(this.cx, this.y - 6, '+' + fmt(v.cura), '#9ae86a'); }
        if (this.fase === 1) { this.acc += perdeu; if (this.acc >= v.interrompe) { this.fimBanho(); this.set('dor'); UI.toast('A cura foi interrompida!', 'gold'); break; } }
        else {
          if (this.raizes.every(r => r.dead)) { this.fimBanho(); this.set('dor'); UI.toast('As raízes caíram: a luz perdeu a força!', 'gold'); break; }
          // da fase 2 em diante a luz queima quem fica parado dentro dela
          this.naLuz = Math.abs(p.cx - VE.meio()) < 38 ? this.naLuz + 1 : 0;
          if (this.naLuz > v.luz) { this.golpe({ x: VE.meio() - 40, y: 0, w: 80, h: PH.chao() }, C.dano.luz); if (p.inv > 0) this.naLuz = 0; }
        }
        if (this.t >= v.max) { this.fimBanho(); this.set('recupera'); }
        break;
      }
      case 'dor': this.vx = 0; if (this.t > 46) this.set('pensa'); break;
      case 'morte': this.morre(); break;
    }
    // encostar no corpo
    if (['pensa', 'recupera', 'vaiLuz', 'pisao', 'pisaoPrep'].includes(this.st) && !p.dashT) this.golpe({ x: this.x + 16, y: this.y + 16, w: this.w - 32, h: this.h - 16 }, C.dano.contato);
    for (const z of Game.projectiles) if (z.kind === 'veEspeto' && z.ativa()) this.golpe(z.box(), z.mult, z.tag);
    this.hpA = this.hp;
    this.vy = Math.min(this.vy + GRAV, MAXFALL); moveBody(this);
    if (this.st !== 'entrada' && this.st !== 'morte' && !this.dead) PH.barra(this, C.fases);
  }
  fimBanho() { this.banhoCD = this.C.banho.recarga; this.naLuz = 0; for (const r of this.raizes) if (!r.dead) r.some(); this.raizes = []; }
  morre() {
    const dx = VE.meio() - this.cx;
    if (this.passo === 0) { if (Math.abs(dx) > 3 && this.t < 260) { this.facing = Math.sign(dx); this.vx = this.facing * 2.4; } else { this.vx = 0; this.passo = 1; this.t = 0; } return; }
    if (this.passo === 1 && this.t >= 5 * 26) { this.passo = 2; this.t = 0; Game.projectiles.push(new VeArvore(this.cx)); Sfx.play('relic'); FX.burst(this.cx, this.cy, 50, ['#ffe08a', '#fff4c8', '#6fb43a'], { speed: 2.4, life: 70, grav: .02, glow: true }); }
    if (this.passo === 2 && this.t > 100) { this.dead = true; if (Game.arena && this.tempo) Game.arena.fightT = this.tempo; Game.bossDefeated(this); }
  }

  // ---------- desenho ----------
  pose() {
    const t = this.t, seq = (L, r) => L[Math.floor(t / r) % L.length], fim = (L, r) => L[Math.min(L.length - 1, Math.floor(t / r))];
    switch (this.st) {
      case 'pensa': return this.vx ? [1, seq([0, 1, 2, 3, 4, 5], 7)] : [0, seq([0, 1, 2, 3, 4, 5], 10)];
      case 'vaiLuz': return [1, seq([0, 1, 2, 3, 4, 5], 4)];
      case 'pisaoPrep': return [2, t > this.C.t.pisao - 5 ? 2 : seq([0, 1], 9)];
      case 'pisao': return [2, fim([3, 3, 4, 4, 5], 7)];
      case 'raspa': return [3, seq([0, 1], 8)];
      case 'investida': return [3, seq([2, 3, 4, 5], 4)];
      case 'banho': return [4, t < 10 ? 0 : t < 20 ? 1 : seq([2, 3, 4, 3], 12)];
      case 'sementes': return [5, fim([0, 1, 2, 3, 4, 5, 4, 5], 8)];
      case 'dor': return [6, fim([0, 1, 2, 3, 4, 5], 8)];
      case 'ruge': case 'vira': return [6, seq([0, 1, 2, 3], 9)];
      case 'morte': return this.passo === 0 ? [1, seq([0, 1, 2, 3, 4, 5], 5)] : [7, Math.min(4, Math.floor(t / 26))];
    }
    return [0, seq([0, 1, 2, 3, 4, 5], 10)];
  }
  draw(c, X, Y, f) {
    if (this.forte()) VE.polen(c, f, this);
    if (VE_IMG.falhou) { c.fillStyle = '#ff3a3a'; c.fillRect(X, Y, this.w, this.h); return; } // erro visível
    if (!VE_IMG.pronta() || (this.st === 'morte' && this.passo === 2)) return;
    const [l, q] = this.pose(), treme = this.st === 'raspa' ? Math.sin(f * 1.3) * .6 : 0;
    VE.quadro(c, l, q, X + this.w / 2 + treme, Y + this.h, this.facing, this.st === 'entrada' ? Math.min(1, this.t / 40) : 1, this.flash > 3 ? .22 : 0);
  }

  // ---------- AUTO ----------
  // prioridade: raízes do Banho de Luz, depois brotos perto do herói, depois o chefe
  botAlvos(L, p) {
    const r = L.filter(e => e.kind === 'veRaiz'), b = L.filter(e => e.kind === 'veBroto' && Math.abs(e.cx - p.cx) < 90);
    if (r.length) { const lado = Math.sign(p.cx - this.cx) || 1, meu = r.filter(e => Math.sign(e.cx - this.cx) === lado); return meu.length ? meu : r; } // primeiro as do lado dele
    return b.length ? b : L.filter(e => e.isBoss);
  }
  botDodge(bot, p, H, jump) {
    const C = this.C, vai = d => H(d > 0 ? 'right' : 'left'), dash = d => { if (S.abilities.dash && p.dashCD === 0 && !p.dashT && p.airDash && p.kbT === 0) { vai(d); bot.c.hit.add('dash'); return true; } return false; };
    const pes = PH.chao() - (p.y + p.h);
    if (this.st === 'morte') { const d = VE.meio() - p.cx; if (Math.abs(d) > 96) vai(d); else if (Math.abs(d) < 60 && this.passo === 0) vai(-d || 1); return true; } // assiste à árvore nascer
    // espinhos do broto que estourou: sai do círculo
    for (const z of Game.projectiles) if (z.kind === 'veEspinhos' && z.t < C.brotos.estouro + 6 && Math.abs(p.cx - z.x) < C.brotos.raio + 10) {
      if (!z.d) { z.d = p.cx < z.x ? -1 : 1; if ((z.d < 0 ? p.cx - PH.esq() : PH.dir() - p.cx) < C.brotos.raio + 14) z.d = -z.d; }
      vai(z.d); return true;
    }
    if (!this.erra) {
      // Pisotão: pula quando a raiz que vai sair embaixo dele está para espetar
      let quando = null, sob = false;
      for (const z of Game.projectiles) if (z.kind === 'veEspeto' && Math.abs(z.x - p.cx) < 8 + p.w / 2 + 3) { if (z.ativa()) sob = true; if (z.t < 0 && (quando === null || -z.t < quando)) quando = -z.t; }
      if (quando !== null && quando < 26 || sob) {
        if (p.onGround && quando !== null && quando <= 7) jump(22);
        else if (!p.onGround && sob && p.vy > 1 && pes < 42 && S.abilities.double && p.canDouble) { bot.c.hit.add('jump'); H('jump'); bot.jumpT = 14; }
        return true;
      }
      // Investida: atravessa com o dash, ou pula na hora certa
      if ((this.st === 'raspa' || this.st === 'investida') && Math.sign(p.cx - this.cx) === this.facing) {
        const gap = Math.abs(p.cx - this.cx) - (this.w + p.w) / 2, v = Math.abs(this.vx);
        if (this.st === 'raspa') { if (gap < 40 && this.t < C.t.investida - 10) { const room = this.facing > 0 ? PH.dir() - p.cx : p.cx - PH.esq(); if (room > 30) { vai(this.facing); return true; } } return false; }
        if (pes < 44 && gap < 16 && p.onGround && dash(-this.facing)) return true;
        if (p.onGround && pes < 20 && gap < v * 10 + 8 && !(S.abilities.dash && p.dashCD === 0)) jump(24);
        else if (!p.onGround && gap < 30 && pes < 46 && p.vy > -1) { if (S.abilities.double && p.canDouble) { bot.c.hit.add('jump'); H('jump'); bot.jumpT = 16; } else if (gap < 14) dash(-this.facing); }
        if (gap < v * 26) return true;
      }
    }
    if (this.st === 'banho' && this.fase === 2) {
      const vivas = this.raizes.filter(r => !r.dead), lado = Math.sign(p.cx - this.cx) || 1, d = p.cx - VE.meio();
      // as que faltam estão do outro lado: atravessa a luz de uma vez só, sem parar dentro dela
      if (this.cruza || (vivas.length && !vivas.some(r => Math.sign(r.cx - this.cx) === lado))) {
        if (!this.cruza) this.cruza = -lado;
        if (d * this.cruza > 48) this.cruza = 0;
        else { vai(this.cruza); if (Math.abs(d) < 46) dash(this.cruza); return true; }
      }
      if (Math.abs(d) < 44) { vai(lado); return true; }
    } else this.cruza = 0;
    return false;
  }
}

const VE = {
  meio() { return World.w * T / 2; },
  // quadro da prancha do corpo com os pés em (x, y); branco = força do clarão ao levar dano
  quadro(c, l, q, x, y, face, a, branco) {
    if (!VE_IMG.pronta()) return;
    const k = VEADO_CONFIG.escala, N = 288, px = Math.round(x * 4) / 4, py = Math.round(y * 4) / 4;
    c.save(); c.globalAlpha *= a; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.translate(px, py); if (face < 0) c.scale(-1, 1);
    c.drawImage(VE_IMG.corpo, q * N, l * N, N, N, -N / 2 * k, -VE_PE[l] * k, N * k, N * k);
    if (branco) {
      const id = l * 6 + q; let o = VE_IMG._br[id];
      if (!o) { o = VE_IMG._br[id] = document.createElement('canvas'); o.width = o.height = N; const g = o.getContext('2d'); g.drawImage(VE_IMG.corpo, q * N, l * N, N, N, 0, 0, N, N); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); }
      c.globalAlpha *= branco; c.drawImage(o, -N / 2 * k, -VE_PE[l] * k, N * k, N * k);
    }
    c.restore();
  },
  // pólen dourado da fase 3: tinge a arena sem esconder ninguém
  polen(c, f, e) {
    const a = e.st === 'morte' ? .3 : 1;
    c.save(); c.fillStyle = `rgba(255,200,80,${.1 * a})`; c.fillRect(0, 0, VIEW_W, VIEW_H);
    for (let i = 0; i < 6; i++) { const W = VIEW_W + 200, x = ((f * (.2 + i * .06) + i * 137) % W) - 100, y = VIEW_H * (.3 + (i * .17) % .5) + Math.sin(f * .02 + i) * 8; veFx(c, 3, i % 2 ? 4 : 5, x, y, .9, .75 * a); }
    c.restore();
  },
};

// ---------- entrada no painel Bosses e arena ----------
CHEFES_TESTE.veado = { cfg: VEADO_CONFIG, desc: 'Chefe da Clareira Musgosa (teste). Pisotão de Raízes, Investida de Galhos e o Banho de Luz, que cura até você quebrar as raízes.' };
ROOMS.arena_veado = {
  name: 'Arena · Coração da Clareira', arena: true, boss: 'veado', level: VEADO_CONFIG.nivel,
  theme: { ...ROOMS.clareira.theme },
  doors: {},
  map: ROOMS.arena_phantom.map.map((l, i) => i === 15 ? row('##', ['.', 6], 'P', ['.', 24], 'K', ['.', 16], '##') : l),
};
if (typeof Scenery !== 'undefined' && Scenery.ROOM_STYLE) Scenery.ROOM_STYLE.arena_veado = Scenery.ROOM_STYLE.clareira;
// o fundo é o da Clareira Musgosa de verdade, em qualquer dificuldade de hunt
{
  const chave = RefArt.bgKey;
  RefArt.bgKey = function (id) { return id === 'arena_veado' ? (this.img.bgN_p1 && this.img.bgN_p2 && this.img.bgN_p3 ? 'N' : '') : chave.call(this, id); };
}
