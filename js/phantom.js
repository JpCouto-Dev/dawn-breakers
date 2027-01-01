'use strict';
// ============================================================
//  Phantom (Teste): chefe de teste pedido pelo Sato em 2026-12-20.
//  Corpo: prancha "Serafim do Eclipse" do Sato (img/bosses/serafim.webp; 3 etapas visuais).
//  Não é chefe semanal: entra numa linha própria do painel Bosses, não usa entrada da semana,
//  não dá recompensa e não grava nada no save. Para tirar: PHANTOM_CONFIG.mostrar = false.
//  Tempos em quadros (o jogo roda a 60 passos fixos por segundo, então não dependem da taxa de quadros).
//  Dano em "dano-base de chefe": 1 = o golpe comum dos chefes semanais (Game.hurtPlayer aplica bloqueio,
//  defesa, invulnerabilidade e o nível da luta, igual aos outros chefes).
// ============================================================
const PHANTOM_CONFIG = {
  mostrar: true,                 // aparece no painel Bosses
  nome: 'Phantom (Teste)',
  arena: 'arena_phantom',
  nivel: 30,                     // nível da luta: o mesmo do Rei Grilo, usado como referência
  hp: 60000,                     // +300% (pedido do Sato em 2026-12-21); antes 15.000, a vida do Rei Grilo (Nv 30) no Fácil
  w: 20, h: 40,                  // caixa do corpo (colisão), independente do desenho
  escala: .4,                    // tamanho do desenho (px do jogo por px da prancha guardada)
  dano: { contato: 2.8, vapor: 1.6, normal: 4, pesado: 8 },   // +300% (antes .7 / .4 / 1 / 2)
  etapas: { lightfall: .70, fase2: .35 },
  stagger: { pct: .15, dur: 96, recarga: 240 },
  // pedido do Sato em 2026-12-21: o AUTO vencia sem esforço
  auto: { erro: .30 },           // chance de o AUTO não desviar de um ataque inteiro (só o AUTO; o manual não muda)
  variacao: .25,                 // o golpe sai até 25% antes ou depois do tempo de aviso normal (não vale para o Último Ato)
  combo: { chance: .5, pausa: 8 }, // chance de emendar outro ataque logo depois de um, e a pausa curta entre os dois
  smoke: { recarga: 300, chance: .45 },
  t: {
    flurry: 15, pin: 21, aereo: 21, cortes: 33, lightfall: 39, final: 60,  // preparação de cada ataque
    pensa: [8, 18], recupera: 24, pousoLF: 40, pousoSerie: 22, reacao: [15, 27],  // reação do AUTO: 0,25 a 0,45 s (antes 0,18 a 0,30 s)
  },
  vel: { corrida: 2.6, retreat: 5, pin: 6.5, dashPin: 7, pinAereo: 7, dashAereo: 8, investida: 6.5 },
  final: { cura: .10, exausto: 120 },
};

// quadros da prancha: [x, y, largura, altura, x do centro do corpo, y dos pés]
const PH_QUADROS = {
  'idle_0':[0,0,110,142,55,140],
  'idle_1':[110,0,110,142,53,140],
  'idle_2':[220,0,107,121,63,118],
  'idle_3':[327,0,180,122,72,119],
  'dash_0':[507,0,173,100,73,97],
  'dash_1':[680,0,227,101,123,97],
  'dash_2':[907,0,185,101,78,99],
  'dash_3':[1092,0,170,105,77,102],
  'crescente_0':[1262,0,166,105,108,102],
  'crescente_1':[1428,0,193,103,80,101],
  'crescente_2':[1621,0,199,114,83,111],
  'crescente_3':[1820,0,197,106,81,103],
  'crescente_4':[0,142,150,118,64,115],
  'aerea_0':[150,142,175,98,77,95],
  'aerea_1':[325,142,142,127,81,123],
  'aerea_2':[467,142,212,103,106,95],
  'aerea_3':[679,142,182,81,78,77],
  'aparar_0':[861,142,159,116,70,113],
  'aparar_1':[1020,142,154,115,67,113],
  'aparar_2':[1174,142,158,110,58,107],
  'aparar_3':[1332,142,173,117,90,114],
  'trans12_0':[1505,142,94,104,58,101],
  'trans12_1':[1599,142,112,113,61,111],
  'trans12_2':[1711,142,114,116,66,114],
  'trans12_3':[1825,142,132,122,75,119],
  'trans12_4':[0,269,174,127,92,125],
  'voo_0':[174,269,149,133,89,129],
  'voo_1':[323,269,143,125,74,122],
  'voo_2':[466,269,166,135,88,132],
  'voo_3':[632,269,174,134,92,131],
  'tele_0':[806,269,127,110,69,92],
  'tele_1':[933,269,125,109,62,1],
  'tele_2':[1058,269,117,108,65,1],
  'tele_3':[1175,269,181,106,79,101],
  'chuva_0':[1356,269,159,125,83,122],
  'chuva_1':[1515,269,165,112,67,109],
  'chuva_2':[1680,269,194,121,86,105],
  'chuva_3':[1874,269,174,111,84,108],
  'chuva_4':[0,404,168,113,74,110],
  'meteoro_0':[168,404,147,122,80,119],
  'meteoro_1':[315,404,139,133,84,108],
  'meteoro_2':[454,404,189,118,78,110],
  'meteoro_3':[643,404,197,130,100,120],
  'meteoro_4':[840,404,150,119,80,111],
  'quebra_0':[990,404,157,109,93,106],
  'quebra_1':[1147,404,146,115,78,112],
  'quebra_2':[1293,404,109,89,61,86],
  'quebra_3':[1402,404,118,105,62,101],
  'trans23_0':[1520,404,95,113,52,111],
  'trans23_1':[1615,404,113,107,59,104],
  'trans23_2':[1728,404,119,121,66,119],
  'trans23_3':[1847,404,134,128,73,126],
  'trans23_4':[0,537,174,141,95,138],
  'eclipse_0':[174,537,163,142,89,139],
  'eclipse_1':[337,537,167,142,90,139],
  'eclipse_2':[504,537,165,142,88,138],
  'eclipse_3':[669,537,175,141,93,138],
  'dimensional_0':[844,537,177,115,85,111],
  'dimensional_1':[1021,537,164,115,130,89],
  'dimensional_2':[1185,537,197,116,98,113],
  'dimensional_3':[1382,537,185,119,98,113],
  'dimensional_4':[1567,537,184,112,88,109],
  'erupcao_0':[1751,537,151,124,72,121],
  'erupcao_1':[0,679,152,116,53,98],
  'erupcao_2':[152,679,195,107,81,95],
  'erupcao_3':[347,679,196,125,124,115],
  'erupcao_4':[543,679,184,122,90,111],
  'choque_0':[727,679,172,119,61,116],
  'choque_1':[899,679,155,116,60,114],
  'choque_2':[1054,679,186,130,93,128],
  'choque_3':[1240,679,144,121,96,119],
  'critico_0':[1384,679,142,124,91,120],
  'critico_1':[1526,679,145,124,90,122],
  'critico_2':[1671,679,140,129,74,126],
  'derrota_0':[1811,679,192,110,95,108],
  'derrota_1':[0,809,152,112,64,107],
  'derrota_2':[152,809,115,100,67,97],
  'derrota_3':[267,809,136,116,66,113],
  'derrota_4':[403,809,156,110,105,108],
};

// animações por etapa visual (0 = O Duelo, 1 = Asas de Brasa, 2 = Eclipse Desperto).
// Onde a etapa não tem pose própria, usa a mais próxima (pedido do Sato: nada redesenhado)
const PH_ANIM = {
  idle: [['idle_0', 'idle_1'], ['voo_0', 'voo_1', 'voo_2', 'voo_3'], ['eclipse_0', 'eclipse_1', 'eclipse_2', 'eclipse_3']],
  corre: [['idle_2', 'idle_3'], ['voo_2', 'voo_3'], ['eclipse_1', 'eclipse_3']],
  recua: [['dash_0'], ['tele_3'], ['dimensional_4']],
  sobe: [['aerea_1'], ['voo_0'], ['eclipse_2']],
  cai: [['aerea_0'], ['voo_3'], ['eclipse_3']],
  pousa: [['aerea_3'], ['meteoro_4'], ['dimensional_4']],
  flurryPrep: [['dash_0'], ['tele_3'], ['dimensional_4']],
  flurry: [['dash_2', 'dash_3']],
  pinPrep: [['aerea_1'], ['chuva_0'], ['erupcao_0']],
  semArma: [['idle_2'], ['trans12_3'], ['trans23_2']],     // longpin no ar: pose sem a arma na mão
  pega: [['dash_3'], ['chuva_4'], ['choque_1']],
  cortesPrep: [['aparar_0', 'aparar_1'], ['aparar_0', 'aparar_1'], ['choque_0', 'choque_1']],
  cortes: [['crescente_1', 'crescente_3', 'crescente_1'], ['chuva_1', 'crescente_3', 'chuva_1'], ['dimensional_2', 'choque_2', 'dimensional_2']],
  recupera: [['crescente_4'], ['chuva_4'], ['dimensional_4']],
  lfSobe: [['aerea_1'], ['voo_0'], ['erupcao_0']],
  lfCai: [['aerea_2'], ['meteoro_1'], ['erupcao_1']],
  lfPouso: [['aerea_3'], ['meteoro_2'], ['erupcao_2']],
  lfEfeito: [[], ['meteoro_3'], ['erupcao_3']],          // explosão no chão (sem o chefe no quadro)
  stagger: [['quebra_2', 'quebra_3'], ['quebra_2', 'quebra_3'], ['derrota_1']],
  trans12: [['trans12_0', 'trans12_1', 'trans12_2', 'trans12_3', 'trans12_4']],
  trans23: [['trans23_0', 'trans23_1', 'trans23_2', 'trans23_3', 'trans23_4']],
  fumaca: [['tele_0', 'tele_1', 'tele_2'], ['tele_0', 'tele_1', 'tele_2'], ['dimensional_1']],
  finalAviso: [['dash_0'], ['tele_3'], ['dimensional_4']],
  finalCorre: [['dash_1']],
  exausto: [['quebra_2', 'quebra_3'], ['quebra_2', 'quebra_3'], ['derrota_1']],
  morte: [['derrota_0', 'derrota_1', 'derrota_2', 'derrota_3', 'derrota_4']],
};

const PH_IMG = new Image();
PH_IMG.src = 'img/bosses/serafim.webp?v=1';
PH_IMG.onerror = () => { PH_IMG.falhou = true; console.error('Phantom: img/bosses/serafim.webp não carregou'); };

// estados em que nada interrompe (transição, série de quedas, sequência final)
const PH_TRAVADO = new Set(['trans23', 'lfCai', 'finalPrep', 'finalAviso', 'finalCorre', 'finalExausto', 'morte']);
// preparação de cada ataque (tempo que varia) e os estados que começam um ataque (onde o AUTO sorteia se vai errar)
const PH_PREP = { flurryPrep: 'flurry', pinPrep: 'pin', apPausa: 'aereo', cortesPrep: 'cortes', lfMarca: 'lightfall' };
const PH_INICIO = new Set(['flurryPrep', 'pinPrep', 'apPulo', 'cortesPrep', 'lfSobe', 'smokeOut', 'finalPrep']);
const PH_FINAL = new Set(['finalPrep', 'finalAviso', 'finalCorre', 'finalExausto', 'morte']);

// ---------- efeitos da luta (Game.projectiles, mas o dano é do chefe: o jogo não os usa para acertar) ----------
class PhColuna { // coluna de vapor
  constructor(cx, w, o = {}) { Object.assign(this, { kind: 'phColuna', ph: true, harmless: true, under: !!o.fundo, cx, w, x: cx - w / 2, y: 0, h: 0, t: 0, dur: o.dur || 120, cai: o.cai || 0, dano: !!o.dano, ticks: 0, fundo: !!o.fundo, dead: false, f0: Game.frame }); }
  topo() { return this.cai ? Math.min(1, this.t / this.cai) : 1; }
  box() { const ch = PH.chao(); return { x: this.x + 3, y: ch - (ch - 2 * T) * this.topo(), w: this.w - 6, h: (ch - 2 * T) * this.topo() }; }
  update() { if (++this.t > this.dur) this.dead = true; }
  draw(c, X, Y, f) {
    const ch = PH.chao(), alto = (ch - 2 * T) * this.topo(), cy = Game.cam.y, a = Math.min(1, this.t / 12, (this.dur - this.t) / 20) * (this.fundo ? .55 : .8);
    const x = this.x - Game.cam.x, y0 = ch - cy - alto, g = c.createLinearGradient(x, 0, x + this.w, 0);
    g.addColorStop(0, 'rgba(235,230,245,0)'); g.addColorStop(.5, `rgba(240,236,250,${a})`); g.addColorStop(1, 'rgba(235,230,245,0)');
    c.fillStyle = g; c.fillRect(x, y0, this.w, alto);
    for (let i = 0; i < 4; i++) { const yy = y0 + ((f * 1.3 + i * 37) % Math.max(1, alto)); c.fillStyle = `rgba(255,255,255,${a * .35})`; c.fillRect(x + this.w * (.25 + .5 * ((i * 53) % 10) / 10), yy, 2, 6); }
  }
}
class PhMarca { // coluna branca do Lightfall: fica fixa onde o jogador estava
  constructor(cx) { Object.assign(this, { kind: 'phMarca', ph: true, harmless: true, under: true, cx, w: 40, x: cx - 20, y: 0, h: 0, t: 0, dead: false, f0: Game.frame, r: PH.reacao() }); }
  box() { return { x: this.x + 2, y: 0, w: this.w - 4, h: PH.chao() }; }
  update() { this.t++; }
  draw(c, X, Y, f) {
    const x = this.x - Game.cam.x, ch = PH.chao() - Game.cam.y, a = Math.min(.32, this.t / 30) * (.85 + Math.sin(f * .3) * .15);
    const g = c.createLinearGradient(x, 0, x + this.w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(x, -Game.cam.y, this.w, ch + Game.cam.y);
    c.fillStyle = `rgba(255,255,255,${Math.min(.9, a * 2.6)})`; c.fillRect(x + 1, ch - 1, this.w - 2, 1);
    const sx = x + this.w / 2, sy = ch - 16, r = 4 + Math.sin(f * .4) * 1.5; // faísca no centro
    c.save(); c.fillStyle = '#ffffff'; Liso.estrela(c, sx, sy, r + 1.5, 1.2); Liso.poe(c, Liso.ponto('#ffffff'), sx, sy, 10, 10); c.restore();
  }
}
class PhPin { // longpin arremessado: não persegue ninguém
  constructor(x, y, vx, vy, max) { Object.assign(this, { kind: 'phPin', ph: true, harmless: true, x, y, vx, vy, max, dist: 0, parado: false, motivo: '', w: 6, h: 6, dead: false, t: 0, ang: Math.atan2(vy, vx) }); }
  ponta() { return { x: this.x + Math.cos(this.ang) * 11, y: this.y + Math.sin(this.ang) * 11 }; }
  box() { const p = this.ponta(); return { x: Math.min(this.x, p.x) - 3, y: Math.min(this.y, p.y) - 3, w: Math.abs(p.x - this.x) + 6, h: Math.abs(p.y - this.y) + 6 }; }
  update() {
    this.t++;
    if (this.parado) return;
    const s = Math.hypot(this.vx, this.vy);
    for (let i = 0; i < 2; i++) {
      this.x += this.vx / 2; this.y += this.vy / 2; this.dist += s / 2;
      const p = this.ponta(), tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
      if (World.isSolid(tx, ty) || p.y >= PH.chao()) { this.parado = true; const ay = Math.floor((p.y - this.vy / 2) / T); this.motivo = p.y < PH.chao() && World.isSolid(tx, ay) ? 'parede' : 'chao'; /* de lado = parede, de cima = chão */ FX.burst(p.x, p.y, 8, ['#e8d0a0', '#a07a40'], { speed: 1.6, life: 18 }); Sfx.play('land'); break; }
      if (this.dist >= this.max) { this.parado = true; this.motivo = 'ar'; break; }
    }
    if (this.t % 2 === 0) FX.parts.push({ x: this.x, y: this.y, vx: 0, vy: 0, life: 8, max: 8, size: 1, color: '#f0d8a0', grav: 0, drag: 1 });
  }
  draw(c, X, Y) {
    const x = this.x - Game.cam.x, y = this.y - Game.cam.y, L = 22, a = this.ang, ca = Math.cos(a), sa = Math.sin(a);
    c.save(); c.translate(x, y); c.rotate(a);
    c.lineCap = 'round'; c.strokeStyle = '#2a1810'; c.lineWidth = 2; c.beginPath(); c.moveTo(-L + 5, 0); c.lineTo(5, 0); c.stroke(); // cabo escuro
    c.strokeStyle = '#8a6a3a'; c.lineWidth = .8; c.beginPath(); c.moveTo(-L + 5, -.3); c.lineTo(5, -.3); c.stroke();
    c.fillStyle = '#e8c890'; c.beginPath(); c.moveTo(3, 1.8); c.quadraticCurveTo(3.4, -2.4, 7, -2.2); c.quadraticCurveTo(11, -1.8, 13.5, -.4); c.quadraticCurveTo(8, .6, 3, 1.8); c.fill(); // lâmina curva
    c.strokeStyle = '#fff4d8'; c.lineWidth = .6; c.beginPath(); c.moveTo(5, -1.5); c.quadraticCurveTo(9, -1.9, 13, -.5); c.stroke();
    c.restore(); void ca; void sa;
  }
}

// ---------- o chefe ----------
class Phantom extends Enemy {
  constructor(tx, ty) {
    const C = PHANTOM_CONFIG;
    super(PH.esq() + 32, (ty + 1) * T - C.h, C.w, C.h, C.hp, 'phantom');
    Object.assign(this, {
      isBoss: true, teste: true, def: { name: C.nome, level: C.nivel }, colors: ['#c8a060', '#7a2020', '#b07aff', '#ffffff'], contactDmg: C.dano.contato,
      st: 'entrada', t: 0, facing: 1, vs: 0, alpha: 0, voa: false, fantasma: false, oculto: false,
      lf: false, f2: false, smoke: false, nevoa: false, pendF2: false, pendVis: false, pendStg: false,
      acc: 0, stgCD: 0, smokeCD: 0, serie: 0, uso: 0, usados: new Set(), ultimo: '', plano: null, finalN: 0,
      rastro: [], colado: false, tele: null, marca: null, pin: null, coluna: null, aviso: 0,
    });
  }
  get C() { return PHANTOM_CONFIG; }
  quadro() {
    const A = PH_ANIM[this.anim] || PH_ANIM.idle, L = A[Math.min(this.vs, A.length - 1)] || A[0];
    if (!L || !L.length) return null;
    return L[Math.min(L.length - 1, this.fixo != null ? this.fixo : Math.floor(this.t / (this.ritmo || 8)) % L.length)];
  }
  pose(anim, ritmo = 8, fixo = null) { this.anim = anim; this.ritmo = ritmo; this.fixo = fixo; }
  set(st) {
    this.st = st; this.t = 0; this.fixo = null;
    const C = this.C, base = PH_PREP[st];
    if (base) this.prepT = Math.max(6, Math.round(C.t[base] * (1 + (Math.random() * 2 - 1) * C.variacao)));
    if (PH_INICIO.has(st)) this.erraAuto = Math.random() < C.auto.erro;
  }
  face() { const d = Game.player.cx - this.cx; if (Math.abs(d) > 4) this.facing = d < 0 ? -1 : 1; }
  avisa(k) { this.tele = { k, f0: Game.frame, r: PH.reacao() }; }
  frente(alc, cima = 6, baixo = 0) { return { x: this.facing > 0 ? this.x + this.w - 2 : this.x - alc + 2, y: this.y - cima, w: alc, h: this.h + cima - baixo }; }
  corpo() { return { x: this.x + 2, y: this.y + 12, w: this.w - 4, h: this.h - 12 }; }
  intangivel() { return this.st === 'entrada' || this.oculto || this.st === 'smokeOut' || this.st === 'smokeIn' || this.st === 'lfSobe' || this.st === 'morte'; }
  // acerta o jogador no máximo uma vez por "tag" (um uso de ataque); a invulnerabilidade do jogo vale sempre
  golpe(box, mult, tag) {
    const p = Game.player;
    if (p.state !== 'normal' || p.inv > 0 || (tag && this.usados.has(tag))) return false;
    if (!overlap(insetBox(p, 1), box)) return false;
    Game.hurtPlayer(box.x + box.w / 2, mult);
    if (p.inv > 0 || p.state === 'dead') { if (tag) this.usados.add(tag); return true; }
    return false;
  }
  limpa() { Game.projectiles = Game.projectiles.filter(z => !z.ph); this.pin = null; this.marca = null; this.coluna = null; this.voa = false; this.fantasma = false; this.oculto = false; this.alpha = 1; }

  // ---------- dano recebido ----------
  hurt(d) {
    if (this.dead || this.intangivel()) return;
    this.flash = 6;
    if (PH_FINAL.has(this.st)) return;               // vida travada em 1 durante o Último Ato
    if (this.hp - d <= 0) { this.iniciaFinal(); return; }
    this.hp -= d; this.acc += d;
    const fr = this.hp / this.maxHp, C = this.C;
    if (!this.f2 && fr <= C.etapas.fase2) { this.f2 = this.lf = true; this.pendVis = false; if (PH_TRAVADO.has(this.st) || this.serie) this.pendF2 = true; else this.fase2(); }
    else if (!this.lf && fr <= C.etapas.lightfall) { this.lf = true; this.pendVis = true; }
    if (this.acc >= C.stagger.pct * this.maxHp && this.stgCD <= 0) {
      if (PH_TRAVADO.has(this.st) || this.serie || this.st === 'trans12') this.pendStg = true; else this.cambaleia();
    }
  }
  cambaleia() { this.pendStg = false; this.limpa(); this.acc = 0; this.vx = 0; this.set('stagger'); FX.burst(this.cx, this.y, 14, ['#ffffff', '#ffe0a0'], { speed: 2, life: 26 }); }
  fase2() {
    this.pendF2 = false; this.limpa(); this.vx = 0;
    this.set('trans23'); Sfx.play('roar'); Game.shake = 12;
    UI.toast(`${this.C.nome} desperta o Eclipse!`, 'warn');
  }
  iniciaFinal() {
    this.hp = 1; this.limpa(); this.pendF2 = this.pendVis = this.pendStg = false; this.serie = 0;
    this.lf = this.f2 = true; this.vs = 2; this.finalN++;
    this.set('finalPrep'); Game.shake = 8; Sfx.play('roar');
  }

  // ---------- decisões ----------
  pensa() {
    const p = Game.player, C = this.C;
    if (this.pendF2) return this.fase2();
    if (this.pendStg && this.stgCD <= 0) return this.cambaleia();
    if (this.pendVis) { this.pendVis = false; this.vx = 0; return this.set('trans12'); }
    const dx = p.cx - this.cx, ad = Math.abs(dx), alto = (this.y + this.h) - (p.y + p.h) > 20;
    if (this.colado && ad < 26) { this.colado = false; this.face(); return Math.random() < .5 ? this.set('recua') : this.pula(); }
    this.colado = false;
    let op;
    if (ad < 56 && !alto) op = ['flurry', 'cortes', 'recuaPin', this.lf && 'lightfall'];
    else if (alto) op = ['aereo', this.lf && 'lightfall'];
    else if (ad >= 120) op = ['pin', 'aproxima', this.lf && 'lightfall'];
    else op = ['aproxima', this.lf && 'lightfall', ad > 90 && 'pin'];
    op = op.filter(Boolean);
    if (op.length > 1) op = op.filter(o => o !== this.ultimo);
    const plano = op[Math.floor(Math.random() * op.length)];
    this.ultimo = plano; this.uso++;
    if (this.smoke && this.smokeCD <= 0 && Math.random() < C.smoke.chance) { this.smokeCD = C.smoke.recarga; this.plano = plano === 'aproxima' ? (Math.random() < .5 ? 'flurry' : 'cortes') : plano === 'recuaPin' ? 'pin' : plano; return this.set('smokeOut'); }
    this.comeca(plano);
  }
  comeca(plano) {
    this.face(); this.vx = 0;
    if (['flurry', 'cortes', 'pin', 'aereo', 'lightfall', 'recuaPin'].includes(plano)) this.ultimo = plano;
    if (plano === 'aproxima' || ((plano === 'flurry' || plano === 'cortes') && Math.abs(Game.player.cx - this.cx) > 52)) { this.plano = plano === 'aproxima' ? (Math.random() < .5 ? 'flurry' : 'cortes') : plano; return this.set('corre'); }
    if (plano === 'flurry') { this.avisa('flurry'); return this.set('flurryPrep'); }
    if (plano === 'cortes') { this.avisa('cortes'); Sfx.play('slash'); return this.set('cortesPrep'); }
    if (plano === 'pin') { this.avisa('pin'); return this.set('pinPrep'); }
    if (plano === 'aereo') { this.vy = -7; this.vx = -this.facing * .8; return this.set('apPulo'); }
    if (plano === 'lightfall') return this.set('lfSobe');
    if (plano === 'recuaPin') { this.depois = 'pin'; return this.set('recua'); }
    this.set('pensa');
  }
  // ataque emendado: Flurry → recua e Pin Rush; Cortes → Lightfall (ou Flurry); Pin Rush → Cortes
  proximo() {
    const ant = this.ultimo;
    if (ant === 'flurry') return 'recuaPin';
    if (ant === 'cortes') return this.lf ? 'lightfall' : 'flurry';
    if (ant === 'pin' || ant === 'recuaPin' || ant === 'aereo') return 'cortes';
    return null;
  }
  pula() { const p = Game.player; this.vy = -6; this.vx = Math.sign(p.cx - this.cx || 1) * 3; this.set('pulo'); }

  // ---------- quadro a quadro ----------
  update() {
    const p = Game.player, C = this.C, D = C.t;
    if (this.flash) this.flash--;
    this.t++;
    if (this.stgCD > 0) this.stgCD--;
    if (this.smokeCD > 0) this.smokeCD--;
    const vivo = p.state !== 'dead';
    switch (this.st) {
      case 'entrada': {
        if (this.t === 1) { World.locked = true; Game.projectiles.push(new PhColuna((PH.esq() + PH.dir()) / 2, (PH.dir() - PH.esq()) * .55, { fundo: true, dur: 170 })); }
        if (this.t === 30) { this.coluna = new PhColuna(this.cx, 36, { dano: true, cai: 16, dur: 110 }); Game.projectiles.push(this.coluna); Sfx.play('door'); }
        if (this.t < 52) { this.voa = true; this.vy = 0; this.alpha = 0; this.y = 2 * T; this.pose('cai'); }
        else { this.voa = false; this.alpha = Math.min(1, (this.t - 52) / 14); this.pose('cai'); }
        if (this.t > 54 && this.onGround) { this.alpha = 1; UI.bossBar(true, C.nome); Sfx.play('land'); Game.shake = 6; this.pose('pousa'); this.set('aterrissa'); }
        break;
      }
      case 'aterrissa': this.pose('pousa'); if (this.t > 22) this.set('pensa'); break;
      case 'pensa':
        this.combo = false;
        if (this.oculto || this.fantasma || this.voa) { this.oculto = this.fantasma = this.voa = false; this.alpha = 1; }
        this.face(); this.vx *= .7; this.pose('idle', this.vs ? 8 : 26);
        if (vivo && this.t > D.pensa[0] + (this.vs ? 0 : (this.uso * 7) % (D.pensa[1] - D.pensa[0]))) this.pensa();
        break;
      case 'corre': {
        this.face(); const ad = Math.abs(p.cx - this.cx);
        this.vx = this.facing * C.vel.corrida; this.pose('corre', 8);
        if (this.vs && this.t % 3 === 0) this.marcaRastro();
        if (ad < 46 || this.t > 80) { this.vx = 0; this.comeca(this.plano); }
        break;
      }
      case 'recua': this.pose('recua'); this.vx = -this.facing * C.vel.retreat * Math.max(0, 1 - this.t / 12); if (this.t % 3 === 0) this.marcaRastro(); if (this.t > 14) { if (this.depois) { const d = this.depois; this.depois = null; this.comeca(d); } else this.set('pensa'); } break;
      case 'pulo': this.pose(this.vy < 0 ? 'sobe' : 'cai'); if (this.onGround && this.t > 4) { this.vx = 0; this.set('aterrissa'); } break;

      // Flurry: três estocadas
      case 'flurryPrep': this.pose('flurryPrep'); if (this.t >= this.prepT) { this.golpeN = 0; this.uso++; this.set('flurry'); } break;
      case 'flurry': {
        const n = Math.floor(this.t / 12), k = this.t % 12;
        if (n >= 3) { this.set('recuperaF'); break; }
        if (k === 0 && n === 2 && Math.sign(p.cx - this.cx) !== this.facing) { this.set('recuperaF'); break; } // passou para trás: sem a terceira
        if (k === 0) Sfx.play('slash');
        this.pose('flurry', 6, k < 6 ? 0 : 1);
        this.vx = k < 4 ? this.facing * 2 : 0;
        if (k >= 2 && k <= 7) this.golpe(this.frente(38, -14), C.dano.normal, 'fl' + this.uso + '_' + n);
        break;
      }
      case 'recuperaF': case 'recuperaP': case 'recuperaC':
        this.vx *= .8; this.pose('recupera');
        if (this.t === 1) this.emenda = !this.combo && Math.random() < C.combo.chance ? this.proximo() : null;
        if (this.emenda && this.t >= C.combo.pausa && !this.pendF2 && !this.pendStg && !this.pendVis && vivo) { const e = this.emenda; this.emenda = null; this.combo = true; this.comeca(e); break; }
        if (this.t >= D.recupera) { this.combo = false; this.colado = Math.abs(p.cx - this.cx) < 26; this.set('pensa'); }
        break;

      // Pin Rush: arremessa no chão e corre atrás do longpin
      case 'pinPrep': this.pose('pinPrep'); if (this.t >= this.prepT) { this.uso++; this.pin = new PhPin(this.cx + this.facing * 10, this.y + this.h - 10, this.facing * C.vel.pin, 0, (PH.dir() - PH.esq()) * .8); Game.projectiles.push(this.pin); Sfx.play('dash'); this.set('pinLanca'); } break;
      case 'pinLanca': this.pose('semArma'); this.pinAcerta(); if (this.t > 8) this.set('pinDash'); break;
      case 'pinDash': {
        this.pose('semArma'); this.vx = this.facing * C.vel.dashPin; if (this.t % 3 === 0) this.marcaRastro();
        this.pinAcerta(); this.golpe(this.corpo(), C.dano.normal, 'pin' + this.uso);
        const pin = this.pin, chegou = !pin || (pin.parado && (this.facing > 0 ? this.x + this.w >= pin.x - 4 : this.x <= pin.x + 4));
        if (chegou || this.hitWall || this.t > 90) {
          const ar = pin && pin.motivo === 'ar';
          if (pin) pin.dead = true; this.pin = null; Sfx.play('hit');
          if (ar) this.set('pinDesliza'); else { this.vx = 0; this.set('recuperaP'); }
        }
        break;
      }
      case 'pinDesliza': this.pose('pega'); this.vx *= .88; this.golpe(this.corpo(), C.dano.normal, 'pin' + this.uso); if (this.t > 14) this.set('recuperaP'); break;

      // Aerial Pin Rush
      case 'apPulo': this.pose('sobe'); if (this.vy >= 0 || this.t > 30) { this.vy = 0; this.vx = 0; this.voa = true; this.avisa('aereo'); this.set('apPausa'); } break;
      case 'apPausa': {
        this.voa = true; this.vy = 0; this.face(); this.pose('pinPrep');
        if (this.t >= this.prepT) {
          this.uso++; const sx = this.cx + this.facing * 8, sy = this.y + 8, dx = p.cx - sx, dy = p.cy - sy, d = Math.hypot(dx, dy) || 1;
          this.pin = new PhPin(sx, sy, dx / d * C.vel.pinAereo, dy / d * C.vel.pinAereo, 420); Game.projectiles.push(this.pin); Sfx.play('dash'); this.set('apLanca');
        }
        break;
      }
      case 'apLanca': this.voa = true; this.vy = 0; this.pose('semArma'); this.pinAcerta(); if (this.t > 8) this.set('apDash'); break;
      case 'apDash': {
        this.voa = true; this.pose('semArma'); if (this.t % 3 === 0) this.marcaRastro();
        this.pinAcerta(); this.golpe(this.corpo(), C.dano.normal, 'pin' + this.uso);
        const pin = this.pin;
        if (pin) { const tx = pin.x - this.cx, ty = pin.y - this.cy, d = Math.hypot(tx, ty) || 1, v = Math.min(C.vel.dashAereo, d); this.vx = tx / d * v; this.vy = ty / d * v; }
        const chegou = !pin || (pin.parado && Math.hypot(pin.x - this.cx, pin.y - this.cy) < 12);
        if (chegou || this.hitWall || this.onGround || this.hitCeil || this.t > 70) {
          if (pin) pin.dead = true; this.pin = null; this.voa = false; this.vx *= .3; this.vy = Math.min(this.vy, 1); Sfx.play('hit'); this.set('apCai');
        }
        break;
      }
      case 'apCai': this.pose('pega'); if (this.onGround) { this.vx = 0; this.set('recuperaP'); } else if (this.t > 120) { this.y = PH.chao() - this.h; } break;

      // Cortes Cruzados: aviso, depois três cortes; a sequência acerta no máximo uma vez
      case 'cortesPrep': this.pose('cortesPrep', 12); if (this.t >= this.prepT) { this.uso++; this.set('cortes'); } break;
      case 'cortes': {
        const n = Math.floor(this.t / 9), k = this.t % 9;
        if (n >= 3) { this.set('recuperaC'); break; }
        if (k === 0) Sfx.play('slash');
        this.pose('cortes', 9, n); this.corteN = n;
        this.vx = k < 3 ? this.facing * 1.2 : 0;
        if (k >= 2 && k <= 7) this.golpe(this.frente(48, 6), C.dano.pesado, 'ct' + this.uso);
        break;
      }

      // Lightfall: sobe, marca, despenca
      case 'lfSobe':
        this.pose('lfSobe'); this.fantasma = this.voa = true; this.vx = 0; this.vy = -9;
        if (this.y + this.h < -10 || this.t > 30) { this.oculto = true; this.vy = 0; this.marca = new PhMarca(PH.prende(p.cx, 20)); Game.projectiles.push(this.marca); Sfx.play('relic'); this.set('lfMarca'); }
        break;
      case 'lfMarca':
        this.oculto = true; this.fantasma = this.voa = true; this.vy = 0;
        if (this.t >= this.prepT) { this.x = this.marca.cx - this.w / 2; this.y = -this.h - 4; this.oculto = false; this.vy = 11; this.set('lfCai'); }
        break;
      case 'lfCai':
        this.pose('lfCai'); this.fantasma = this.voa = true; this.vy = 11;
        if (this.y + this.h >= PH.chao()) {
          this.y = PH.chao() - this.h; this.vy = 0; this.fantasma = this.voa = false;
          const m = this.marca; this.uso++;
          if (m) { this.golpe(m.box(), C.dano.pesado, 'lf' + this.uso); m.dead = true; }
          this.marca = null; this.efeitoT = 22; Game.shake = 10; Sfx.play('slam');
          Game.projectiles.push(new PhColuna(this.cx, 30, { dur: 34 }));
          FX.burst(this.cx, PH.chao() - 2, 26, ['#ffffff', '#e8e0f0', this.vs === 2 ? '#c090ff' : '#ffb060'], { speed: 3, life: 30, angle: -Math.PI / 2, spread: 2.6 });
          this.set('lfPouso');
        }
        break;
      case 'lfPouso':
        this.pose('lfPouso'); this.vx = 0;
        if (this.t >= (this.serie ? D.pousoSerie : D.pousoLF)) {
          if (this.serie > 0 && --this.serie > 0) { this.set('lfSobe'); break; }
          if (this.fimSerie) { this.fimSerie = false; this.nevoa = true; this.smoke = true; UI.toast('A fumaça tomou a arena', 'info'); }
          this.set('pensa');
        }
        break;

      // Smoke Step: some na fumaça e volta noutro ponto válido, sempre com a preparação do ataque
      case 'smokeOut':
        this.vx = 0; this.alpha = Math.max(0, 1 - this.t / 10); this.pose('fumaca', 5);
        if (this.t === 1) FX.burst(this.cx, this.cy, 16, ['#d8d0e8', '#8a7aa8', '#ffffff'], { speed: 1.5, life: 30, grav: -.02 });
        if (this.t >= 12) {
          if (this.plano === 'lightfall') { this.oculto = true; this.y = -this.h - 40; this.marca = new PhMarca(PH.prende(p.cx, 20)); Game.projectiles.push(this.marca); Sfx.play('relic'); this.set('lfMarca'); break; }
          this.teleporta(this.plano); this.set('smokeIn');
        }
        break;
      case 'smokeIn':
        this.alpha = Math.min(1, this.t / 10); this.pose('fumaca', 5); if (this.plano === 'aereo') { this.voa = true; this.vy = 0; }
        if (this.t === 1) FX.burst(this.cx, this.cy, 16, ['#d8d0e8', '#8a7aa8', '#ffffff'], { speed: 1.5, life: 30, grav: -.02 });
        if (this.t >= 12) { this.alpha = 1; this.face(); if (this.plano === 'aereo') { this.avisa('aereo'); this.set('apPausa'); } else this.comeca(this.plano); }
        break;

      case 'stagger': this.vx = 0; this.voa = false; this.pose('stagger', 30); if (this.t >= C.stagger.dur) { this.stgCD = C.stagger.recarga; this.acc = 0; this.set('pensa'); } break;
      case 'trans12': this.vx = 0; this.pose('trans12', 9); if (this.t >= 45) { this.vs = 1; this.set('pensa'); } break;
      case 'trans23': this.vx = 0; this.voa = false; this.pose('trans23', 10); if (this.t >= 70) { this.vs = 2; this.serie = 5; this.fimSerie = true; this.set('lfSobe'); } break;

      // Último Ato
      case 'finalPrep': {
        this.vx = this.vy = 0; this.pose('finalAviso');
        if (this.t === 8) {
          // lados opostos, mas os dois cabem na tela (a câmera segue o jogador)
          const meio = (PH.esq() + PH.dir()) / 2, ladoBoss = p.cx < meio ? 1 : -1, d = Math.max(110, Math.min(VIEW_W * .42, PH.dir() - PH.esq() - 80));
          this.x = meio + ladoBoss * d / 2 - this.w / 2; this.y = PH.chao() - this.h; this.voa = this.fantasma = false;
          p.x = meio - ladoBoss * d / 2 - p.w / 2; p.y = PH.chao() - p.h; p.vx = p.vy = 0; p.kbT = 0; p.dashT = 0; p.dashCD = 0; p.airDash = true; p.canDouble = true;
          this.facing = -ladoBoss; FX.burst(this.cx, this.cy, 20, ['#ffffff', '#c090ff'], { speed: 2, life: 30 });
        }
        if (this.t >= 16) { this.aviso = C.t.final; this.avisa('final'); this.set('finalAviso'); }
        break;
      }
      case 'finalAviso': this.pose('finalAviso'); if (this.t >= C.t.final) { this.uso++; Sfx.play('dash'); this.set('finalCorre'); } break;
      case 'finalCorre': {
        this.pose('finalCorre'); this.vx = this.facing * C.vel.investida; if (this.t % 2 === 0) this.marcaRastro();
        const acertou = this.golpe({ x: this.facing > 0 ? this.x : this.x - 14, y: this.y + 14, w: this.w + 14, h: this.h - 16 }, C.dano.pesado, 'fin' + this.uso);
        if (acertou) { this.hp = Math.min(this.maxHp, 1 + Math.round(this.maxHp * C.final.cura)); this.acc = 0; this.nevoa = this.smoke = true; this.vx = 0; UI.toast(`${C.nome} se recupera!`, 'warn'); this.set('recuperaC'); break; }
        if (this.hitWall || this.t > 140) { this.vx = 0; Game.shake = 6; Sfx.play('slam'); this.set('finalExausto'); }
        break;
      }
      case 'finalExausto': this.vx = 0; this.pose('exausto', 30); if (this.t >= C.final.exausto) { this.set('morte'); Sfx.play('kill'); } break;
      case 'morte':
        this.vx = 0; this.pose('morte', 10);
        if (this.t % 4 === 0) FX.parts.push({ x: this.x + Math.random() * this.w, y: this.y + Math.random() * this.h, vx: (Math.random() - .5) * .6, vy: -.5 - Math.random() * .5, life: 40, max: 40, size: 1, color: Math.random() < .5 ? '#f0e8ff' : '#d8c090', grav: -.01, drag: .99 }); // fios de seda
        if (this.t >= 50) { this.hp = 0; this.kill(); }
        break;
    }
    // corpo
    if (!this.voa) this.vy = Math.min(this.vy + GRAV, MAXFALL);
    if (this.fantasma) { this.x += this.vx; this.y += this.vy; this.onGround = false; this.hitWall = 0; }
    else moveBody(this);
    this.x = Math.max(PH.esq(), Math.min(PH.dir() - this.w, this.x)); // nunca fora da arena
    if (!this.fantasma && this.y + this.h > PH.chao()) { this.y = PH.chao() - this.h; this.vy = 0; this.onGround = true; }
    if (this.efeitoT > 0) this.efeitoT--;
    if (this.aviso > 0) this.aviso--;
    for (const r of this.rastro) r.a -= .04;
    this.rastro = this.rastro.filter(r => r.a > 0);
    // vapor da entrada: no máximo 2 toques
    const col = this.coluna;
    if (col && !col.dead && col.t > col.cai && col.ticks < 2 && this.golpe(col.box(), C.dano.vapor)) col.ticks++;
    if (this.pin && this.pin.dead) this.pin = null;
    this.untargetable = this.intangivel();
    this.noContact = this.untargetable || PH_FINAL.has(this.st) || this.st === 'stagger' || this.st === 'trans23' || this.st === 'trans12' || this.st === 'pinDash' || this.st === 'apDash';
    this.barra();
  }
  pinAcerta() { const pin = this.pin; if (pin && !pin.dead && !pin.parado) this.golpe(pin.box(), this.C.dano.normal, 'pin' + this.uso); }
  marcaRastro() { const q = this.quadro(); if (q) this.rastro.push({ x: this.x, y: this.y, q, face: this.facing, a: .32 }); if (this.rastro.length > 5) this.rastro.shift(); }
  teleporta(plano) {
    const p = Game.player, L = PH.esq() + 24, R = PH.dir() - 24 - this.w, longe = plano === 'pin', ok = [];
    for (let x = L; x <= R; x += 8) {
      const d = Math.abs(x + this.w / 2 - p.cx);
      if (d < 40) continue;                                   // nunca em cima do jogador
      if (longe ? d < 150 : plano === 'aereo' ? d < 60 || d > 170 : d > 80) continue;
      ok.push(x);
    }
    const x = ok.length ? ok[Math.floor(Math.random() * ok.length)] : (p.cx < (L + R) / 2 ? R : L);
    this.x = x; this.y = plano === 'aereo' ? PH.chao() - this.h - 78 : PH.chao() - this.h; this.vx = this.vy = 0;
  }
  kill() {
    if (this.dead) return;
    this.dead = true; this.limpa(); UI.bossBar(false);
    Game.bossDefeated(this);
  }
  // barra de vida com números e as marcas de 70% e 35%
  barra() {
    if (this.st === 'entrada' || this.dead) return;
    PH.barra(this, [this.C.etapas.lightfall, this.C.etapas.fase2]);
  }

  // ---------- desenho ----------
  draw(c, X, Y, f) {
    const cx = Game.cam.x, cy = Game.cam.y;
    if (this.nevoa) PH.nevoa(c, f);
    if (!PH_IMG.complete || PH_IMG.falhou) { c.fillStyle = '#ff3a3a'; c.fillRect(X, Y, this.w, this.h); return; } // erro visível
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    for (const r of this.rastro) { c.globalAlpha = r.a * this.alpha; PH.desenha(c, r.q, r.x - cx, r.y - cy, this, r.face, false); }
    if (this.efeitoT > 0) { const ef = PH_ANIM.lfEfeito[this.vs]; if (ef && ef[0]) { c.globalAlpha = Math.min(1, this.efeitoT / 10); PH.desenha(c, ef[0], X, Y, this, this.facing, false); } }
    if (!this.oculto) {
      const q = this.quadro();
      c.globalAlpha = this.alpha;
      if (q) PH.desenha(c, q, X, Y, this, this.facing, this.flash > 0);
      // brilho na arma: aviso dos Cortes Cruzados e dos arremessos
      if (this.st === 'cortesPrep' || this.st === 'pinPrep' || this.st === 'apPausa') {
        const gx = X + this.w / 2 + this.facing * 18, gy = Y - 6, r = 3 + (f % 10 < 5 ? 2 : 0);
        c.globalAlpha = 1; c.fillStyle = '#fff8e0'; c.fillRect(gx - r, gy, r * 2 + 1, 1); c.fillRect(gx, gy - r, 1, r * 2 + 1);
      }
      // risco dos cortes: só na frente do chefe, alternando a diagonal
      if (this.st === 'cortes' && this.t % 9 >= 2 && this.t % 9 <= 6) {
        const fx = X + (this.facing > 0 ? this.w : 0), up = this.corteN % 2 === 0;
        c.globalAlpha = .85; c.strokeStyle = this.vs === 2 ? '#e0c0ff' : '#ffe0a0'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(fx + this.facing * 4, Y + (up ? this.h : -4)); c.lineTo(fx + this.facing * 40, Y + (up ? -4 : this.h)); c.stroke();
      }
    }
    c.restore();
    if (this.aviso > 0 || this.st === 'finalAviso') { // "Desvie!" no alto da tela
      c.save(); c.font = 'bold 20px Georgia'; c.textAlign = 'center'; c.fillStyle = '#000a'; const ty = Math.round(VIEW_H * .36); c.fillText('Desvie!', VIEW_W / 2 + 1, ty + 1); c.fillStyle = '#ffe9a8'; c.fillText('Desvie!', VIEW_W / 2, ty); c.restore();
    }
  }

  // ---------- AUTO: lê os avisos depois de um atraso de reação e se mexe de verdade ----------
  botDodge(bot, p, H, jump) {
    if (this.erraAuto && this.st !== 'entrada') return false; // desta vez o AUTO não percebeu o ataque
    const f = Game.frame, tl = this.tele, ok = tl && f - tl.f0 >= tl.r, ad = Math.abs(this.cx - p.cx);
    const naFrente = Math.sign(p.cx - this.cx) === this.facing;
    const foge = (de, mem) => {
      let d = mem && mem.d || (p.cx < de ? -1 : 1);
      const room = d < 0 ? p.cx - PH.esq() : PH.dir() - p.cx;
      if (room < 26) d = -d;
      if (mem) mem.d = d;
      H(d > 0 ? 'right' : 'left'); return true;
    };
    const dashPara = d => { if (S.abilities.dash && p.dashCD === 0 && !p.dashT && p.airDash && p.kbT === 0) { H(d > 0 ? 'right' : 'left'); bot.c.hit.add('dash'); } };
    // vapor da entrada (o próprio vapor é o aviso)
    for (const z of Game.projectiles) if (z.kind === 'phColuna' && z.dano && !z.dead && f - z.f0 >= 12 && Math.abs(p.cx - z.cx) < z.w / 2 + 8) return foge(z.cx, z);
    // Lightfall: sai da coluna e só volta depois do impacto
    const m = this.marca;
    if (m && !m.dead) {
      if (f - m.f0 >= m.r && Math.abs(p.cx - m.cx) < m.w / 2 + 12) return foge(m.cx, m);
      if (Math.abs(p.cx - m.cx) < m.w / 2 + 30) return true;
    }
    if (this.st === 'entrada' || this.oculto) return false;
    // Último Ato: espera e pula a investida; no ar, usa o dash para passar por cima
    if (this.st === 'finalAviso') return true;
    if (this.st === 'finalCorre' && Math.sign(this.vx) === Math.sign(p.cx - this.cx)) {
      if (!ok) return true;
      const gap = ad - (this.w + p.w) / 2;
      if (p.onGround && gap < Math.abs(this.vx) * 8 + 6) jump(22);
      else if (!p.onGround && gap < 16 && p.vy > -2) dashPara(Math.sign(this.cx - p.cx));
      return true;
    }
    if (!ok) return false;
    // Cortes Cruzados e Flurry: sai da frente (ou pula por cima se estiver encurralado)
    if ((this.st === 'cortesPrep' || this.st === 'cortes' || this.st === 'flurryPrep' || this.st === 'flurry') && naFrente && ad < (this.st.startsWith('cortes') ? 76 : 62)) {
      const away = Math.sign(p.cx - this.cx), room = away < 0 ? p.cx - PH.esq() : PH.dir() - p.cx;
      if (room > 40) { H(away > 0 ? 'right' : 'left'); if (room > 70) dashPara(away); return true; }
      H(away > 0 ? 'left' : 'right'); jump(22); if (!p.onGround) dashPara(-away); return true;
    }
    // longpin no chão e o dash atrás dele: pula na hora certa
    if (this.st === 'pinPrep' && naFrente && ad < 70) { if (this.t >= PHANTOM_CONFIG.t.pin - 7) jump(22); /* o AUTO conta pelo tempo normal: com a variação, às vezes erra */ return true; } // de perto: pula antes de o longpin sair
    const pin = this.pin;
    const vem = (x, vx) => Math.sign(vx) === Math.sign(p.cx - x) && Math.abs(vx) > .5;
    if (pin && !pin.dead && !pin.parado && Math.abs(pin.vy) < .5 && vem(pin.x, pin.vx) && Math.abs(pin.y - p.cy) < 16) {
      const gap = Math.abs(p.cx - pin.x);
      if (p.onGround && gap < Math.abs(pin.vx) * 8 + 8) jump(20);
      return gap < 140;
    }
    if (this.st === 'pinDash' && vem(this.cx, this.vx) && ad < 90) { if (p.onGround && ad - (this.w + p.w) / 2 < Math.abs(this.vx) * 8 + 6) jump(20); return true; }
    // arremesso aéreo: corre para não estar onde ele mirou; longpin vindo: sai da linha
    if (this.st === 'apPausa') return foge(this.cx, this);
    if (pin && !pin.dead && !pin.parado && pin.vy > .5) {
      const ix = pin.x + pin.vx * (PH.chao() - pin.y) / pin.vy;
      if (Math.abs(p.cx - ix) < 30) return foge(ix, pin);
    }
    return false;
  }
}

// ---------- utilidades da arena ----------
const PH = {
  esq() { return 2 * T; },
  dir() { return (World.w - 2) * T; },
  chao() { return (World.h - 3) * T; },
  prende(x, m) { return Math.max(this.esq() + m, Math.min(this.dir() - m, x)); },
  reacao() { const r = PHANTOM_CONFIG.t.reacao; return r[0] + Math.floor(Math.random() * (r[1] - r[0] + 1)); },
  // barra do chefe de teste: vida em números e marcas (refeitas quando muda o chefe)
  barra(e, marcas) {
    UI.bossHp(e.hp / e.maxHp);
    const bb = $('bossbar'); if (!bb) return;
    if (bb.dataset.teste !== e.kind) {
      bb.querySelectorAll('.bb-num, .bb-mk').forEach(x => x.remove());
      bb.insertAdjacentHTML('beforeend', '<div class="bb-num"></div>');
      bb.querySelector('.bb-bar').insertAdjacentHTML('beforeend', marcas.map(m => `<i class="bb-mk" style="left:${m * 100}%"></i>`).join(''));
      bb.dataset.teste = e.kind;
    }
    bb.classList.add('phx');
    const t = `${fmt(Math.max(0, e.hp))} / ${fmt(e.maxHp)}`, n = bb.querySelector('.bb-num');
    if (n.textContent !== t) n.textContent = t;
  },
  _br: {},
  // quadro com os pés na base da caixa, virado para onde o chefe olha; "branco" = piscar ao levar dano
  desenha(c, nome, X, Y, e, face, branco) {
    const q = PH_QUADROS[nome]; if (!q) return;
    const k = PHANTOM_CONFIG.escala, [sx, sy, sw, sh, ax, fy] = q;
    let img = PH_IMG, ox = sx, oy = sy;
    if (branco) { img = this._br[nome] || (this._br[nome] = this.branco(q)); ox = oy = 0; }
    const px = Math.round((X + e.w / 2) * 4) / 4, py = Math.round((Y + e.h) * 4) / 4;
    c.save(); c.translate(px, py); if (face < 0) c.scale(-1, 1);
    c.drawImage(img, ox, oy, sw, sh, -ax * k, -fy * k, sw * k, sh * k);
    c.restore();
  },
  branco(q) {
    const [sx, sy, sw, sh] = q, o = document.createElement('canvas'); o.width = sw; o.height = sh;
    const g = o.getContext('2d'); g.drawImage(PH_IMG, sx, sy, sw, sh, 0, 0, sw, sh);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, sw, sh);
    return o;
  },
  // névoa permanente da Fase 2: clara, sem esconder ninguém
  nevoa(c, f) {
    c.save();
    c.fillStyle = 'rgba(200,190,220,.07)'; c.fillRect(0, 0, VIEW_W, VIEW_H);
    for (let i = 0; i < 5; i++) {
      const x = ((f * (.15 + i * .05) + i * 190) % (VIEW_W + 240)) - 120, y = VIEW_H * (.35 + i * .13), r = 90 + i * 10;
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(220,214,235,.10)'); g.addColorStop(1, 'rgba(220,214,235,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.restore();
  },
};

// ---------- entrada no painel Bosses (sem entrada da semana, sem save) ----------
// lista dos chefes de teste (cada módulo põe o seu aqui)
const CHEFES_TESTE = { phantom: { cfg: PHANTOM_CONFIG, desc: 'Chefe de teste: correria, longpin, Cortes Cruzados, Lightfall, Smoke Step e o Último Ato.' } };
const PhantomTeste = {
  entrar(id = 'phantom') {
    const T_ = CHEFES_TESTE[id]; if (!T_) return UI.toast('Chefe de teste não encontrado: ' + id, 'warn');
    const C = T_.cfg;
    const G = Game, p = G.player;
    if (G.arena) return UI.toast('Você já está numa arena', 'warn');
    if (G.pvp) return UI.toast('Termine o duelo PVP primeiro', 'warn');
    if (p.state !== 'normal' && p.state !== 'rest') return;
    G.arena = { id, teste: true, nivel: C.nivel, nome: C.nome, diff: 0, over: false, endT: 0, won: false }; G.walk = null;
    Sfx.play('door');
    G.transition(() => {
      p.state = 'normal'; p.hp = Stats.maxHp();
      G.enterRoom(C.arena, { spawn: true });
      UI.toast(`${C.nome} · luta de teste, sem recompensa`, 'gold');
    });
    UI.dirty = true;
  },
  // vitória: só encerra (nada de fragmentos, XP, item, vitória registrada ou save)
  venceu(b) {
    const a = Game.arena;
    if (a) { a.over = true; a.won = true; a.endT = 260; }
    World.locked = false; UI.bossBar(false);
    Game.hitstop = 10; Game.shake = 6; Game.shakeDecay = .94;
    FX.burst(b.cx, b.cy, 60, ['#f0e8ff', '#d8c090', '#b07aff'], { speed: 3, life: 60 });
    Sfx.play('relic');
    UI.popup({ sub: 'Luta de teste concluída', icon: '⚔️', title: b.C.nome, desc: `Tempo: ${(((a && a.fightT) || 0) / 60).toFixed(1)}s · Dano sofrido: ${fmt((a && a.hurt) || 0)}\nSem recompensa: é só um teste.` });
    Game.mode = 'popup'; UI.dirty = true;
  },
  cards() {
    const a = Game.arena;
    return Object.entries(CHEFES_TESTE).filter(([, t]) => t.cfg.mostrar).map(([id, t]) => this.card(id, t, !!(a && a.teste && a.id === id))).join('');
  },
  card(id, t, inArena) {
    const C = t.cfg;
    return `<div class="bcard teste"><div class="b-icon">⚔️</div><div class="b-info"><b>${C.nome}</b> <span class="lvtag ${S.level >= C.nivel ? 'ok' : ''}">Nv. ${C.nivel}</span>
      <p>${t.desc}</p>
      <small>Sem recompensa e sem limite semanal. Nada é salvo.</small>
      <div class="b-diffs">${inArena ? '<button class="sbtn warn" data-giveup="1">Desistir</button>' : `<button class="sbtn bd d0" data-teste="${id}">Lutar</button>`}</div></div></div>`;
  },
};

// arena: fechada, chão plano e duas plataformas para o jogador subir
ROOMS.arena_phantom = {
  name: 'Arena · Salão do Eclipse', arena: true, boss: 'phantom', level: PHANTOM_CONFIG.nivel,
  theme: { top: '#120a1c', bot: '#2a1430', tree: '#1e1028', far: '#301a3e', dark: 0.45 },
  doors: {},
  map: [
    row(['#', 52]),
    row(['#', 52]),
    row(['#', 8], ['.', 36], ['#', 8]),
    row('####', ['.', 44], '####'),
    row('##', ['.', 48], '##'),
    ...Array(8).fill(row('##', ['.', 48], '##')),
    row('##', ['.', 7], '====', ['.', 26], '====', ['.', 7], '##'),
    row('##', ['.', 48], '##'),
    row('##', ['.', 6], 'K', ['.', 21], 'P', ['.', 19], '##'),
    row(['#', 52]),
    row(['#', 52]),
    row(['#', 52]),
  ],
};
if (typeof Scenery !== 'undefined' && Scenery.ROOM_STYLE) Scenery.ROOM_STYLE.arena_phantom = 'void';

// a barra de chefe dos outros chefes continua sem números nem marcas
(() => { const bar = UI.bossBar.bind(UI); UI.bossBar = (show, name) => { const b = $('bossbar'); if (b) b.classList.remove('phx'); return bar(show, name); }; })();
