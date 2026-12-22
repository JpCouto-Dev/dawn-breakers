'use strict';
// ============================================================
//  Vigia da Lanterna Partida (Teste): 2º chefe de teste, pedido pelo Sato em 2026-12-21.
//  Arte: as 3 pranchas que o Sato fez no Gemini com o modelo de chefe (img/bosses/vigia.webp); refeitas em 2026-12-22 no estilo do herói.
//  Luta própria, feita para essas animações: estocada, golpe pesado em arco, arremesso da lança
//  (fica sem arma até buscá-la), mergulho com poeira no chão, investida, teleporte em fumaça,
//  rugido em 50% (fase 2), atordoado e derrota.
//  Como o Phantom: linha própria no painel Bosses, sem recompensa, sem limite semanal e sem save.
//  Para tirar: VIGIA_CONFIG.mostrar = false. Tempos em quadros (60 por segundo).
//  Dano em "dano-base de chefe", passando pelo Game.hurtPlayer (bloqueio, defesa e invulnerabilidade normais).
// ============================================================
const VIGIA_CONFIG = {
  mostrar: true,
  nome: 'Vigia da Lanterna Partida (Teste)',
  arena: 'arena_vigia',
  nivel: 30,
  // 2026-12-22: mais difícil (pedido do Sato, "luta muito fácil"): vida +25%, dano +25%, preparações ~18% mais curtas,
  // mais combos, menos pausa entre ataques e menos tempo sem arma; aguenta mais dano antes de cambalear.
  hp: 75000,
  w: 48, h: 96,                  // caixa do corpo (colisão), independente do desenho
  escala: .6,                    // tamanho do desenho (px do jogo por px da imagem guardada): ~2,5x a altura do herói (pedido do Sato)
  dano: { contato: 3.5, normal: 5, pesado: 10, lanca: 5, poeira: 5 },
  fase2: .50,                    // rugido e fase 2
  stagger: { pct: .20, dur: 84, recarga: 300 },
  auto: { erro: .50 },           // chance de o AUTO não desviar de um ataque inteiro (era .30; Sato pediu o AUTO com dificuldade)
  variacao: .25,                 // o golpe sai até 25% antes ou depois do aviso normal
  combo: { chance: .7, pausa: 6 },
  t: {
    estocada: 18, pesado: 27, arremesso: 20, mergulho: 18,   // preparação de cada ataque
    pensa: [5, 14], recupera: 18, semArma: 48, semArma2: 12, reacao: [18, 30], lancaCada: 420,   // reacao = atraso do AUTO para ler o aviso (quadros)
  },
  rapido2: .8,                   // na fase 2 as preparações ficam 20% mais curtas
  vel: { corrida: 2.6, investida: 8, lanca: 8.5, mergulho: 8.5, poeira: 3.6 },
};

const VG_QUADROS = {"parado_0":[0,0,150,209,82,207],"parado_1":[150,0,149,208,82,206],"parado_2":[299,0,152,208,83,206],"parado_3":[451,0,149,209,82,207],"parado_4":[600,0,150,208,82,206],"parado_5":[750,0,151,209,84,207],"correr_0":[901,0,212,181,101,180],"correr_1":[1113,0,210,173,98,171],"correr_2":[1323,0,217,175,103,172],"correr_3":[1540,0,211,180,98,178],"correr_4":[1751,0,207,179,95,178],"correr_5":[0,209,210,182,99,179],"correr_6":[210,209,213,180,102,178],"correr_7":[423,209,211,180,100,179],"virar_0":[634,209,186,181,102,179],"virar_1":[820,209,186,179,104,177],"virar_2":[1006,209,186,183,103,180],"pulo_prep_0":[1192,209,196,183,98,181],"pulo_prep_1":[1388,209,201,169,98,167],"pulo_prep_2":[1589,209,201,144,96,142],"subindo_0":[1790,209,185,196,88,194],"subindo_1":[0,405,193,214,91,212],"caindo_0":[193,405,178,195,100,195],"caindo_1":[371,405,180,184,100,182],"pouso_0":[551,405,203,142,100,141],"pouso_1":[754,405,201,161,98,159],"pouso_2":[955,405,198,188,96,185],"esquiva_0":[1153,405,210,183,104,181],"esquiva_1":[1363,405,191,170,96,164],"esquiva_2":[1554,405,224,159,108,158],"esquiva_3":[1778,405,203,171,88,169],"leve_prep_0":[0,619,192,173,107,170],"leve_prep_1":[192,619,186,172,102,170],"leve_prep_2":[378,619,180,166,99,164],"leve_prep_3":[558,619,178,181,96,179],"leve_0":[736,619,216,162,106,162],"leve_1":[952,619,220,161,107,162],"leve_2":[1172,619,203,170,95,168],"leve_3":[1375,619,196,170,89,168],"leve_4":[1571,619,199,170,85,168],"pesado_prep_0":[1770,619,192,169,99,167],"pesado_prep_1":[0,800,214,170,95,168],"pesado_prep_2":[214,800,206,171,86,169],"pesado_prep_3":[420,800,209,175,87,174],"pesado_prep_4":[629,800,200,208,88,207],"pesado_prep_5":[829,800,204,216,86,216],"pesado_0":[1033,800,211,195,100,195],"pesado_1":[1244,800,198,162,96,162],"pesado_2":[1442,800,190,161,86,160],"pesado_3":[1632,800,197,170,89,168],"pesado_4":[1829,800,194,173,86,171],"pesado_5":[0,1016,196,171,85,169],"arremesso_0":[196,1016,211,172,103,170],"arremesso_1":[407,1016,196,173,103,171],"arremesso_2":[603,1016,199,171,104,169],"arremesso_3":[802,1016,196,208,105,206],"arremesso_4":[998,1016,244,166,106,167],"arremesso_5":[1242,1016,179,163,108,163],"pegar_0":[1421,1016,166,202,87,200],"pegar_1":[1587,1016,193,175,83,173],"pegar_2":[1780,1016,195,178,92,176],"pegar_3":[0,1224,195,171,90,169],"aereo_0":[195,1224,173,214,105,210],"aereo_1":[368,1224,197,183,96,181],"aereo_2":[565,1224,182,172,85,183],"aereo_3":[747,1224,196,156,93,176],"aereo_4":[943,1224,200,186,100,180],"impacto_0":[1143,1224,189,176,99,173],"impacto_1":[1332,1224,209,154,103,158],"impacto_2":[1541,1224,180,183,84,181],"impacto_3":[1721,1224,198,171,86,170],"cai_0":[0,1438,185,197,95,195],"cai_1":[185,1438,196,175,105,168],"cai_2":[381,1438,199,122,97,121],"chao_0":[580,1438,199,121,97,117],"chao_1":[779,1438,201,132,99,129],"chao_2":[980,1438,198,138,97,136],"chao_3":[1178,1438,200,156,99,156],"chao_4":[1378,1438,149,203,80,202],"chao_5":[1527,1438,150,203,82,201],"rugido_0":[1677,1438,193,167,92,165],"rugido_1":[1870,1438,163,158,86,156],"rugido_2":[0,1641,189,193,91,187],"rugido_3":[189,1641,212,222,106,215],"rugido_4":[401,1641,186,203,92,201],"rugido_5":[587,1641,151,202,82,200],"tele_0":[738,1641,164,202,83,200],"tele_1":[902,1641,151,186,73,185],"tele_2":[1053,1641,154,200,80,199],"tele_3":[1207,1641,134,147,71,172],"tele_4":[1341,1641,178,174,87,181],"tele_5":[1519,1641,172,204,84,200],"tele_6":[1691,1641,166,205,79,200],"tele_7":[1857,1641,152,206,83,201],"derrota_0":[0,1863,166,189,97,179],"derrota_1":[166,1863,181,153,95,145],"derrota_2":[347,1863,187,127,98,125],"derrota_3":[534,1863,183,92,95,90],"derrota_4":[717,1863,179,86,93,85],"derrota_5":[896,1863,183,74,92,73],"fx_dash_0":[1079,1863,193,94,97,108],"fx_dash_1":[1272,1863,196,115,99,115],"fx_dash_2":[1468,1863,188,119,92,116],"fx_dash_3":[1656,1863,186,117,90,115],"fx_impacto_0":[1842,1863,123,120,61,119],"fx_impacto_1":[0,2052,186,122,91,117],"fx_impacto_2":[186,2052,214,131,106,123],"fx_impacto_3":[400,2052,196,114,97,112],"fx_impacto_4":[596,2052,187,76,93,77],"fx_lanca_0":[783,2052,198,52,96,113],"fx_lanca_1":[981,2052,196,37,93,106],"fx_lanca_2":[1177,2052,129,159,55,155],"fx_lanca_3":[1306,2052,106,159,48,156],"fx_lanca_4":[1412,2052,100,158,49,156]};

// animações: [quadros, ms por quadro]
const VG_ANIM = {
  parado: [['parado_0', 'parado_1', 'parado_2', 'parado_3', 'parado_4', 'parado_5'], 120],
  correr: [['correr_0', 'correr_1', 'correr_2', 'correr_3', 'correr_4', 'correr_5', 'correr_6', 'correr_7'], 80],
  virar: [['virar_1'], 100],
  puloPrep: [['pulo_prep_0', 'pulo_prep_1', 'pulo_prep_2'], 60],
  sobe: [['subindo_0', 'subindo_1'], 90],
  cai: [['caindo_0', 'caindo_1'], 90],
  pouso: [['pouso_0', 'pouso_1', 'pouso_2'], 70],
  investida: [['esquiva_1', 'esquiva_2'], 60],
  investidaFim: [['esquiva_3'], 100],
  levePrep: [['leve_prep_0', 'leve_prep_1', 'leve_prep_2', 'leve_prep_3'], 70],
  leve: [['leve_0', 'leve_1', 'leve_2', 'leve_3', 'leve_4'], 50],
  pesadoPrep: [['pesado_prep_0', 'pesado_prep_1', 'pesado_prep_2', 'pesado_prep_3', 'pesado_prep_4', 'pesado_prep_5'], 90],
  pesado: [['pesado_0', 'pesado_1', 'pesado_2', 'pesado_3', 'pesado_4', 'pesado_5'], 50],
  arremesso: [['arremesso_0', 'arremesso_1', 'arremesso_2', 'arremesso_3', 'arremesso_4', 'arremesso_5'], 70],
  semArma: [['pegar_0'], 100],
  pegar: [['pegar_1', 'pegar_2', 'pegar_3'], 80],
  aereoPrep: [['aereo_0', 'aereo_1', 'aereo_2'], 70],
  mergulho: [['aereo_3', 'aereo_4'], 70],
  impacto: [['impacto_0', 'impacto_1', 'impacto_2', 'impacto_3'], 70],
  tonto: [['cai_0', 'cai_1', 'cai_2'], 80],
  chao: [['chao_0', 'chao_1'], 240],
  levanta: [['chao_2', 'chao_3', 'chao_4', 'chao_5'], 120],
  rugido: [['rugido_0', 'rugido_1', 'rugido_2', 'rugido_3', 'rugido_4', 'rugido_5'], 110],
  some: [['tele_0', 'tele_1', 'tele_2', 'tele_3'], 60],
  volta: [['tele_4', 'tele_5', 'tele_6', 'tele_7'], 60],
  derrota: [['derrota_0', 'derrota_1', 'derrota_2', 'derrota_3', 'derrota_4', 'derrota_5'], 120],
};

const VG_IMG = new Image();
VG_IMG.src = 'img/bosses/vigia.webp?v=3';
VG_IMG.onerror = () => { VG_IMG.falhou = true; console.error('Vigia: img/bosses/vigia.webp não carregou'); };

const VG_PREP = { levePrep: 'estocada', pesadoPrep: 'pesado', arremessoPrep: 'arremesso', mergulhoPrep: 'mergulho' };
const VG_INICIO = new Set(['levePrep', 'pesadoPrep', 'arremessoPrep', 'puloPrep', 'investidaPrep', 'some']);
const VG_TRAVADO = new Set(['rugido', 'derrota', 'mergulho', 'some', 'volta']);

const VG = {
  _br: {},
  desenha(c, nome, X, Y, e, face, branco, k = VIGIA_CONFIG.escala) {
    const q = VG_QUADROS[nome]; if (!q) return;
    const [sx, sy, sw, sh, ax, fy] = q;
    let img = VG_IMG, ox = sx, oy = sy;
    if (branco) { img = this._br[nome] || (this._br[nome] = this.branco(q)); ox = oy = 0; }
    const px = Math.round((X + e.w / 2) * 4) / 4, py = Math.round((Y + e.h) * 4) / 4;
    c.save(); c.translate(px, py); if (face < 0) c.scale(-1, 1);
    c.drawImage(img, ox, oy, sw, sh, -ax * k, -fy * k, sw * k, sh * k);
    c.restore();
  },
  branco(q) {
    const [sx, sy, sw, sh] = q, o = document.createElement('canvas'); o.width = sw; o.height = sh;
    const g = o.getContext('2d'); g.drawImage(VG_IMG, sx, sy, sw, sh, 0, 0, sw, sh);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, sw, sh);
    return o;
  },
  reacao() { const r = VIGIA_CONFIG.t.reacao; return r[0] + Math.floor(Math.random() * (r[1] - r[0] + 1)); },
};

// ---------- efeitos (Game.projectiles, harmless: o dano é aplicado pelo chefe) ----------
class VgEfeito { // animação solta: rastro do dash, impacto no chão
  constructor(x, y, anim, face, o = {}) { Object.assign(this, { kind: 'vgEfeito', ph: true, harmless: true, under: !!o.fundo, x, y, w: 0, h: 0, anim, face, t: 0, ms: o.ms || 60, n: o.n, dead: false, k: o.k || VIGIA_CONFIG.escala }); }
  update() { if (++this.t >= this.n * this.ms / 1000 * 60) this.dead = true; }
  draw(c) {
    const i = Math.min(this.n - 1, Math.floor(this.t / (this.ms / 1000 * 60)));
    VG.desenha(c, this.anim + '_' + i, this.x - Game.cam.x, this.y - Game.cam.y, { w: 0, h: 0 }, this.face, false, this.k);
  }
}
class VgLanca { // a lança arremessada: voa reto e crava na parede ou no chão
  constructor(x, y, vx, vy) { Object.assign(this, { kind: 'vgLanca', ph: true, harmless: true, x, y, vx, vy, w: 6, h: 6, t: 0, parada: false, onde: '', dead: false, ang: Math.atan2(vy, vx), tremeT: 0 }); }
  ponta() { return { x: this.x + Math.cos(this.ang) * 36, y: this.y + Math.sin(this.ang) * 36 }; }
  box() { const p = this.ponta(); return { x: Math.min(this.x, p.x) - 5, y: Math.min(this.y, p.y) - 5, w: Math.abs(p.x - this.x) + 10, h: Math.abs(p.y - this.y) + 10 }; }
  update() {
    this.t++; if (this.tremeT > 0) this.tremeT--;
    if (this.parada) return;
    for (let i = 0; i < 3; i++) {
      this.x += this.vx / 3; this.y += this.vy / 3;
      const p = this.ponta(), tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
      if (World.isSolid(tx, ty) || p.y >= PH.chao()) {
        this.parada = true; this.tremeT = 30;
        const ay = Math.floor((p.y - this.vy / 3) / T);
        this.onde = p.y < PH.chao() && World.isSolid(tx, ay) ? 'parede' : 'chao';
        if (this.onde === 'chao') { this.y = PH.chao() - Math.sin(this.ang) * 36 + 2; }
        FX.burst(p.x, p.y, 12, ['#ffb347', '#e8d0a0', '#8a6a3a'], { speed: 1.8, life: 20 }); Sfx.play('land'); Game.shake = 3;
        break;
      }
      if (this.x < PH.esq() - 40 || this.x > PH.dir() + 40) { this.parada = true; this.onde = 'parede'; break; }
    }
  }
  // lança reta (já girada): a ponta do desenho na ponta da caixa e a haste na linha do voo
  reta(c, nome, k) { const q = VG_QUADROS[nome]; VG.desenha(c, nome, 36 - (q[2] - q[4]) * k, (q[5] - q[3] / 2) * k, { w: 0, h: 0 }, 1, false, k); }
  draw(c, X, Y, f) {
    const x = this.x - Game.cam.x, y = this.y - Game.cam.y, k = VIGIA_CONFIG.escala * .9;
    if (!this.parada) { // voando: quadro com o rastro, girado na direção do voo
      c.save(); c.translate(x, y); c.rotate(this.ang); this.reta(c, 'fx_lanca_' + (Math.floor(this.t / 4) % 2), k); c.restore();
      return;
    }
    const tr = this.tremeT > 0 ? Math.sin(this.tremeT * 1.7) * this.tremeT / 15 : 0;
    if (this.onde === 'chao') { // cravada no chão: quadros da lança cravada
      const i = this.t < 8 ? 2 : this.t < 16 ? 3 : 4;
      VG.desenha(c, 'fx_lanca_' + i, x - 9 + tr, PH.chao() - Game.cam.y + 2, { w: 0, h: 0 }, Math.cos(this.ang) < 0 ? -1 : 1, false, k);
    } else { // cravada na parede: a lança reta, metida na pedra
      c.save(); c.translate(x, y + tr); c.rotate(this.ang); this.reta(c, 'fx_lanca_1', k); c.restore();
    }
  }
}
class VgPoeira { // onda de poeira do mergulho: corre rente ao chão para os dois lados
  constructor(x, dir) { Object.assign(this, { kind: 'vgPoeira', ph: true, harmless: true, x, y: PH.chao() - 10, w: 26, h: 10, vx: dir * VIGIA_CONFIG.vel.poeira, t: 0, dead: false, dur: 34 }); }
  box() { return { x: this.x - 13, y: PH.chao() - 10, w: 26, h: 10 }; }
  update() { this.x += this.vx; if (++this.t > this.dur || this.x < PH.esq() || this.x > PH.dir()) this.dead = true; if (this.t % 3 === 0) FX.parts.push({ x: this.x, y: PH.chao() - 2, vx: -this.vx * .2, vy: -.6 - Math.random() * .6, life: 22, max: 22, size: 2, color: Math.random() < .5 ? '#d8c8a8' : '#a89878', grav: .02, drag: .96 }); }
  draw(c) {
    const a = Math.min(1, (this.dur - this.t) / 10);
    c.save(); c.globalAlpha = a; VG.desenha(c, 'fx_impacto_3', this.x - Game.cam.x, PH.chao() - Game.cam.y + 1, { w: 0, h: 0 }, this.vx < 0 ? -1 : 1, false, VIGIA_CONFIG.escala * .3); c.restore();
  }
}

// ---------- o chefe ----------
class Vigia extends Enemy {
  constructor(tx, ty) {
    const C = VIGIA_CONFIG;
    super(PH.dir() - 120, (ty + 1) * T - C.h, C.w, C.h, C.hp, 'vigia');
    Object.assign(this, {
      isBoss: true, teste: true, def: { name: C.nome, level: C.nivel }, colors: ['#5a4630', '#3d4a5c', '#ffb347', '#ffffff'], contactDmg: C.dano.contato,
      st: 'entrada', t: 0, facing: -1, alpha: 0, voa: false, oculto: false, armado: true, f2: false, pendF2: false, pendStg: false,
      dropping: true /* grande demais para as plataformas: passa por elas */, acc: 0, stgCD: 0, uso: 0, usados: new Set(), ultimo: '', plano: null, lanca: null, alvo: null, combo: false, emenda: null,
    });
  }
  get C() { return VIGIA_CONFIG; }
  pose(anim, fixo = null) { this.anim = anim; this.fixo = fixo; }
  quadro() {
    const A = VG_ANIM[this.anim] || VG_ANIM.parado, L = A[0], passo = A[1] / 1000 * 60;
    return L[Math.min(L.length - 1, this.fixo != null ? this.fixo : Math.floor(this.t / passo) % L.length)];
  }
  // quadro dentro de uma animação que dura "dur" passos (para casar o desenho com o tempo do ataque)
  frac(anim, dur) { const n = VG_ANIM[anim][0].length; this.pose(anim, Math.min(n - 1, Math.floor(this.t / Math.max(1, dur) * n))); }
  set(st) {
    this.st = st; this.t = 0; this.fixo = null;
    const C = this.C, base = VG_PREP[st];
    if (base) this.prepT = Math.max(8, Math.round(C.t[base] * (this.f2 ? C.rapido2 : 1) * (1 + (Math.random() * 2 - 1) * C.variacao)));
    if (VG_INICIO.has(st)) this.erraAuto = Math.random() < C.auto.erro;
  }
  face() { const d = Game.player.cx - this.cx; if (Math.abs(d) > 4) { const f = d < 0 ? -1 : 1; if (f !== this.facing) { this.facing = f; this.virT = 6; } } }
  avisa(k) { this.tele = { k, f0: Game.frame, r: VG.reacao() }; }
  frente(alc, cima = 0, atras = 0) { return { x: this.facing > 0 ? this.x + this.w - 8 - atras : this.x - alc + 8, y: this.y - cima, w: alc + atras, h: this.h + cima }; }
  corpo() { return { x: this.x + 6, y: this.y + 22, w: this.w - 12, h: this.h - 22 }; }
  // a investida vem baixa, com a lança na frente: dá para passar por cima (pulo no tempo certo ou pulo duplo)
  baixo() { const c = this.corpo(), alto = 46; return { x: c.x, y: PH.chao() - alto, w: c.w, h: alto }; }
  intangivel() { return this.st === 'entrada' || this.oculto || this.st === 'derrota'; }
  golpe(box, mult, tag) {
    const p = Game.player;
    if (p.state !== 'normal' || p.inv > 0 || (tag && this.usados.has(tag))) return false;
    if (!overlap(insetBox(p, 1), box)) return false;
    Game.hurtPlayer(box.x + box.w / 2, mult);
    if (p.inv > 0 || p.state === 'dead') { if (tag) this.usados.add(tag); return true; }
    return false;
  }
  limpa() { Game.projectiles = Game.projectiles.filter(z => !z.ph); this.lanca = null; this.alvo = null; this.voa = false; this.oculto = false; this.alpha = 1; }

  // ---------- dano recebido ----------
  hurt(d) {
    if (this.dead || this.intangivel() || this.imune) return;
    this.flash = 6;
    if (this.hp - d <= 0) { this.hp = 0; this.limpa(); this.armado = true; this.vx = 0; this.set('derrota'); this.untargetable = this.noContact = true; Sfx.play('kill'); Game.shake = 8; return; }
    this.hp -= d; this.acc += d;
    if (!this.f2 && this.hp / this.maxHp <= this.C.fase2) { this.f2 = true; if (VG_TRAVADO.has(this.st) || !this.onGround) this.pendF2 = true; else this.rugir(); }
    if (this.acc >= this.C.stagger.pct * this.maxHp && this.stgCD <= 0) { if (VG_TRAVADO.has(this.st) || !this.onGround || this.st === 'tonto') this.pendStg = true; else this.cambaleia(); }
  }
  cambaleia() { this.pendStg = false; this.acc = 0; this.vx = 0; this.voa = false; this.set('tonto'); FX.burst(this.cx, this.y, 14, ['#ffffff', '#ffb347'], { speed: 2, life: 26 }); }
  rugir() { this.pendF2 = false; this.vx = 0; this.set('rugido'); Sfx.play('roar'); Game.shake = 12; UI.toast(`${this.C.nome}: a lanterna arde!`, 'warn'); }

  // ---------- decisões ----------
  pensa() {
    const p = Game.player;
    if (this.pendF2) return this.rugir();
    if (this.pendStg && this.stgCD <= 0) return this.cambaleia();
    if (!this.armado) return this.set('semArma');
    const dx = p.cx - this.cx, ad = Math.abs(dx);
    // lança: se faz tempo que não arremessa, arremessa (de perto, antes recua com um pulo)
    if (this.ultimoArremesso === undefined) this.ultimoArremesso = Game.frame;
    if (Game.frame - this.ultimoArremesso > this.C.t.lancaCada) {
      if (ad >= 100 || this.ultimo === 'pulo') return this.comeca('arremesso');
      return this.comeca('pulo');
    }
    let op;
    if (ad < 50) op = ['estocada', 'pulo', this.f2 && 'tele'];
    else if (ad < 110) op = ['estocada', 'pesado', 'mergulho'];
    else if (ad < 200) op = ['investida', 'mergulho', 'arremesso', 'arremesso', 'aproxima'];
    else op = ['arremesso', 'investida', 'mergulho', this.f2 && 'tele'];
    op = op.filter(Boolean);
    if (op.length > 1) op = op.filter(o => o !== this.ultimo);
    this.comeca(op[Math.floor(Math.random() * op.length)]);
  }
  comeca(plano) {
    this.face(); this.vx = 0; this.uso++;
    if (['estocada', 'pesado', 'arremesso', 'mergulho', 'investida', 'tele', 'pulo'].includes(plano)) this.ultimo = plano;
    if ((plano === 'estocada' || plano === 'pesado') && Math.abs(Game.player.cx - this.cx) > (plano === 'pesado' ? 75 : 68)) { this.plano = plano; return this.set('corre'); }
    switch (plano) {
      case 'aproxima': this.plano = Math.random() < .5 ? 'estocada' : 'pesado'; return this.set('corre');
      case 'estocada': this.avisa('estocada'); return this.set('levePrep');
      case 'pesado': this.avisa('pesado'); Sfx.play('slash'); return this.set('pesadoPrep');
      case 'arremesso': this.ultimoArremesso = Game.frame; this.avisa('arremesso'); return this.set('arremessoPrep');
      case 'mergulho': return this.set('puloPrep');
      case 'investida': this.avisa('investida'); return this.set('investidaPrep');
      case 'tele': this.plano = 'atras'; return this.set('some');
      case 'pulo': this.plano = 'recuo'; return this.set('puloPrep');
    }
    this.set('pensa');
  }
  // ataque emendado logo depois de outro
  proximo() {
    const a = this.ultimo;
    if (a === 'estocada') return 'pesado';
    if (a === 'pesado') return this.f2 ? 'tele' : 'investida';
    if (a === 'investida') return 'estocada';
    if (a === 'mergulho') return 'estocada';
    return null;
  }
  recupera(anim, dur) {
    const C = this.C, p = Game.player;
    if (anim) this.pose(anim);
    this.vx *= .8;
    if (this.t === 1) this.emenda = !this.combo && Math.random() < C.combo.chance ? this.proximo() : null;
    if (this.emenda && this.t >= C.combo.pausa && !this.pendF2 && !this.pendStg && p.state !== 'dead') { const e = this.emenda; this.emenda = null; this.combo = true; this.comeca(e); return; }
    if (this.t >= (dur || C.t.recupera)) { this.combo = false; this.set('pensa'); }
  }

  update() {
    const p = Game.player, C = this.C, D = C.t;
    if (this.flash) this.flash--;
    if (this.virT > 0) this.virT--;
    this.t++;
    if (this.stgCD > 0) this.stgCD--;
    const vivo = p.state !== 'dead';
    switch (this.st) {
      case 'entrada':
        if (this.t === 1) { World.locked = true; this.oculto = true; }
        if (this.t === 30) { this.oculto = false; Sfx.play('door'); FX.burst(this.cx, this.cy, 20, ['#3d4a5c', '#8a9ab0', '#ffb347'], { speed: 1.5, life: 34, grav: -.02 }); }
        if (this.t >= 30) { this.frac('volta', 24); this.alpha = Math.min(1, (this.t - 30) / 16); }
        if (this.t >= 56) { this.alpha = 1; UI.bossBar(true, C.nome); this.set('pensa'); }
        break;
      case 'pensa':
        this.combo = false; this.oculto = false; this.voa = false; this.alpha = 1;
        this.face(); this.vx *= .7; this.pose(this.virT > 0 ? 'virar' : this.armado ? 'parado' : 'semArma');
        if (vivo && this.t > D.pensa[0] + (this.uso * 7) % (D.pensa[1] - D.pensa[0])) this.pensa();
        break;
      case 'corre': {
        this.face(); const ad = Math.abs(p.cx - this.cx);
        this.vx = this.facing * C.vel.corrida * (this.f2 ? 1.2 : 1); this.pose(this.virT > 0 ? 'virar' : 'correr');
        if (ad < (this.plano === 'pesado' ? 66 : 58) || this.t > 90 || this.hitWall) { this.vx = 0; this.comeca(this.plano); }
        break;
      }

      // estocada: rápida, alcance médio, na altura do corpo
      case 'levePrep': this.vx = 0; this.frac('levePrep', this.prepT); if (this.t >= this.prepT) { this.uso++; this.set('leve'); Sfx.play('slash'); } break;
      case 'leve': {
        const k = this.t;
        this.pose('leve', Math.min(4, Math.floor(k / 4)));
        this.vx = k < 5 ? this.facing * 2.6 : this.vx * .7;
        if (k >= 1 && k <= 8) this.golpe(this.frente(50, -(this.h - 40)), C.dano.normal, 'le' + this.uso);
        if (k >= 20) this.set('recuperaLeve');
        break;
      }
      case 'recuperaLeve': this.recupera('leve', 14); if (this.st === 'recuperaLeve') this.pose('leve', 4); break;

      // golpe pesado em arco: cobre a frente e o alto (pular por cima não adianta)
      case 'pesadoPrep': this.vx = 0; this.frac('pesadoPrep', this.prepT); if (this.t >= this.prepT) { this.uso++; this.set('pesado'); Sfx.play('slash'); Game.shake = 4; } break;
      case 'pesado': {
        const k = this.t;
        this.pose('pesado', Math.min(5, Math.floor(k / 5)));
        this.vx = k < 4 ? this.facing * 1.5 : 0;
        if (k >= 1 && k <= 9) this.golpe(this.frente(55, 12, 22), C.dano.pesado, 'pe' + this.uso);
        if (k >= 30) this.set('recuperaPesado');
        break;
      }
      case 'recuperaPesado': this.recupera(null, 18); if (this.st === 'recuperaPesado') this.pose('pesado', 5); break;

      // arremesso: a lança voa reta (na fase 2, mirando no jogador) e crava; ele fica sem arma
      case 'arremessoPrep':
        this.vx = 0; this.face(); this.frac('arremesso', this.prepT * 1.5);
        if (this.t >= this.prepT) {
          this.uso++; const sx = this.cx + this.facing * 30;
          // fase 1: reta, na altura das pernas (pular por cima); fase 2: do ombro, mirando nos pés do jogador
          let sy = PH.chao() - 9, vx = this.facing * C.vel.lanca, vy = 0;
          if (this.f2) { sy = this.y + 26; const dx = p.cx - sx, dy = p.y + p.h - 3 - sy, d = Math.hypot(dx, dy) || 1; vx = dx / d * C.vel.lanca; vy = Math.max(-3, dy / d * C.vel.lanca); if (Math.abs(vx) < 2) vx = Math.sign(vx || this.facing) * 2; }
          this.lanca = new VgLanca(sx, sy, vx, vy); Game.projectiles.push(this.lanca); this.armado = false; Sfx.play('dash');
          this.set('arremesso');
        }
        break;
      case 'arremesso': this.pose('arremesso', this.t < 6 ? 4 : 5); this.lancaAcerta(); if (this.t > 14) this.set('semArma'); break;
      case 'semArma': { // sem a lança: brecha para bater; depois some e reaparece junto dela
        this.vx = 0; this.pose('semArma'); this.lancaAcerta();
        const l = this.lanca;
        if (!l) { this.armado = true; this.set('pensa'); break; }
        if (l.parada && this.t >= (this.f2 ? D.semArma2 : D.semArma)) { this.plano = 'lanca'; this.set('some'); }
        break;
      }
      case 'pegar': this.frac('pegar', 18); if (this.t >= 18) { this.armado = true; this.set('pensa'); } break;

      // mergulho: salta, para no ar mirando e desce na diagonal até onde o jogador estava
      case 'puloPrep': this.vx = 0; this.frac('puloPrep', 10); if (this.t >= 10) { if (this.plano === 'recuo') { this.vy = -5; this.vx = -this.facing * 3; this.plano = null; this.set('pulo'); } else { this.vy = -7.5; this.vx = 0; this.set('mergulhoSobe'); } Sfx.play('jump'); } break;
      case 'pulo': this.pose(this.vy < 0 ? 'sobe' : 'cai'); if (this.onGround && this.t > 3) { this.vx = 0; this.set('pouso'); } break;
      case 'pouso': this.frac('pouso', 14); if (this.t >= 14) this.set('pensa'); break;
      case 'mergulhoSobe': this.pose('sobe'); if (this.vy >= -.5 || this.t > 40) { this.vy = 0; this.voa = true; this.avisa('mergulho'); this.alvo = { x: PH.prende(p.cx, 28), f0: Game.frame }; this.set('mergulhoPrep'); } break;
      case 'mergulhoPrep': this.voa = true; this.vy = 0; this.vx = 0; this.face(); this.frac('aereoPrep', this.prepT); if (this.t >= this.prepT) { this.uso++; this.set('mergulho'); Sfx.play('dash'); } break;
      case 'mergulho': {
        this.voa = true; this.pose('mergulho', this.t < 4 ? 0 : 1);
        const tx = this.alvo.x - this.cx, ty = PH.chao() - (this.y + this.h), d = Math.hypot(tx, ty) || 1, v = C.vel.mergulho;
        this.vx = tx / d * v; this.vy = Math.max(2, ty / d * v);
        this.golpe(this.corpo(), C.dano.pesado, 'me' + this.uso);
        if (this.y + this.h >= PH.chao() - 1 || this.t > 80) {
          this.y = PH.chao() - this.h; this.vx = this.vy = 0; this.voa = false; this.alvo = null;
          Game.shake = 9; Sfx.play('slam');
          Game.projectiles.push(new VgEfeito(this.cx, PH.chao() + 2, 'fx_impacto', 1, { n: 5, ms: 60 }));
          Game.projectiles.push(new VgPoeira(this.cx - 24, -1), new VgPoeira(this.cx + 24, 1));
          this.set('impacto');
        }
        break;
      }
      case 'impacto': this.frac('impacto', 32); this.vx = 0; if (this.t >= 32) this.set('recuperaImpacto'); break;
      case 'recuperaImpacto': this.recupera('parado', 10); break;

      // investida com rastro
      case 'investidaPrep': this.vx = 0; this.face(); this.pose('levePrep', 0); if (this.t >= 20) { this.uso++; this.set('investida'); Sfx.play('dash'); } break;
      case 'investida': {
        this.pose('investida', this.t < 6 ? 0 : 1); this.vx = this.facing * C.vel.investida * (this.f2 ? 1.15 : 1);
        if (this.t % 4 === 1) Game.projectiles.push(new VgEfeito(this.cx - this.facing * 40, this.y + this.h, 'fx_dash', this.facing, { n: 4, ms: 50, fundo: true }));
        this.golpe(this.baixo(), C.dano.normal, 'in' + this.uso);
        const ad = Math.abs(p.cx - this.cx), passou = Math.sign(p.cx - this.cx) !== this.facing;
        if (this.hitWall || this.t > 40 || (passou && ad > 60)) { this.set('investidaFim'); }
        break;
      }
      case 'investidaFim': this.pose('investidaFim'); this.vx *= .8; if (this.t >= 12) this.set('recuperaInvestida'); break;
      case 'recuperaInvestida': this.recupera('parado', 14); break;

      // teleporte em fumaça: para trás do jogador ou até a lança cravada
      case 'some':
        this.vx = 0; this.frac('some', 16);
        if (this.t === 1) FX.burst(this.cx, this.cy, 16, ['#3d4a5c', '#8a9ab0', '#ffb347'], { speed: 1.5, life: 30, grav: -.02 });
        if (this.t >= 16) { this.oculto = true; this.teleporta(); this.set('volta'); }
        break;
      case 'volta':
        if (this.t === 6) { this.oculto = false; FX.burst(this.cx, this.cy, 16, ['#3d4a5c', '#8a9ab0', '#ffb347'], { speed: 1.5, life: 30, grav: -.02 }); }
        if (this.t >= 6) this.frac('volta', 16); else this.oculto = true;
        if (this.t >= 22) {
          if (this.plano === 'lanca') { if (this.lanca) this.lanca.dead = true; this.lanca = null; this.set('pegar'); }
          else { this.face(); this.avisa('estocada'); this.set('levePrep'); }
          this.plano = null;
        }
        break;

      case 'tonto': this.vx = 0; this.frac('tonto', 14); if (this.t >= 14) this.set('noChao'); break;
      case 'noChao': this.vx = 0; this.pose('chao'); if (this.t >= C.stagger.dur - 38) this.set('levanta'); break;
      case 'levanta': this.vx = 0; this.frac('levanta', 24); if (this.t >= 24) { this.stgCD = C.stagger.recarga; this.acc = 0; this.set('pensa'); } break;
      case 'rugido':
        this.vx = 0; this.frac('rugido', 66);
        if (this.t === 30) { Game.shake = 10; FX.burst(this.cx, this.cy, 40, ['#ffb347', '#fff0c0'], { speed: 3, life: 40 }); }
        if (this.t >= 66) this.set('pensa');
        break;
      case 'derrota':
        this.vx = 0; this.frac('derrota', 84);
        if (this.t >= 100) { this.alpha = Math.max(0, 1 - (this.t - 100) / 30); }
        if (this.t >= 130) this.kill();
        break;
    }
    // corpo
    if (!this.voa) this.vy = Math.min(this.vy + GRAV, MAXFALL);
    moveBody(this);
    this.x = Math.max(PH.esq(), Math.min(PH.dir() - this.w, this.x));
    if (this.y + this.h > PH.chao()) { this.y = PH.chao() - this.h; this.vy = 0; this.onGround = true; }
    // poeira do mergulho: pular por cima
    for (const z of Game.projectiles) if (z.kind === 'vgPoeira' && !z.dead) this.golpe(z.box(), C.dano.poeira, 'po' + this.uso + (z.vx > 0 ? 'd' : 'e'));
    if (this.lanca && this.lanca.dead) this.lanca = null;
    this.untargetable = this.intangivel();
    this.imune = this.st === 'rugido'; // invulnerável durante o buff (rugido da fase 2), pedido do Sato
    this.noContact = this.untargetable || this.st === 'tonto' || this.st === 'noChao' || this.st === 'levanta' || this.st === 'rugido' || this.st === 'investida' || this.st === 'mergulho';
    if (this.st !== 'entrada' && !this.dead) PH.barra(this, [C.fase2]);
  }
  lancaAcerta() { const l = this.lanca; if (l && !l.dead && !l.parada) this.golpe(l.box(), this.C.dano.lanca, 'la' + this.uso); }
  teleporta() {
    const p = Game.player;
    if (this.plano === 'lanca' && this.lanca) {
      const l = this.lanca, lx = PH.prende(l.onde === 'parede' ? l.x - Math.sign(l.vx || 1) * 40 : l.x, 28);
      this.x = lx - this.w / 2; this.y = PH.chao() - this.h; this.facing = l.vx < 0 ? -1 : 1; // olhando para a lança
      return;
    }
    // atrás do jogador, sempre dentro da arena e a uma distância justa
    const lado = -(p.facing || 1), x1 = p.cx + lado * 70, x2 = p.cx - lado * 70;
    const ok = x => x - this.w / 2 >= PH.esq() + 4 && x + this.w / 2 <= PH.dir() - 4;
    const x = ok(x1) ? x1 : ok(x2) ? x2 : (PH.esq() + PH.dir()) / 2;
    this.x = x - this.w / 2; this.y = PH.chao() - this.h; this.vx = this.vy = 0;
  }
  kill() {
    if (this.dead) return;
    this.dead = true; this.limpa(); UI.bossBar(false);
    Game.bossDefeated(this);
  }

  // ---------- desenho ----------
  draw(c, X, Y, f) {
    if (!VG_IMG.complete || VG_IMG.falhou) { c.fillStyle = '#ff3a3a'; c.fillRect(X, Y, this.w, this.h); return; } // erro visível
    // aviso do mergulho: marca no chão onde ele vai cair
    if (this.alvo) {
      const ax = this.alvo.x - Game.cam.x, ay = PH.chao() - Game.cam.y, a = .35 + Math.sin(f * .4) * .15;
      c.fillStyle = `rgba(255,179,71,${a})`; c.fillRect(ax - 34, ay - 2, 68, 2); c.fillRect(ax - 1, ay - 10, 2, 8);
    }
    if (this.oculto) return;
    this.sombra(c);
    const q = this.quadro();
    c.save(); c.globalAlpha = this.alpha; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    if (q) VG.desenha(c, q, X, Y, this, this.facing, this.flash > 0);
    c.restore();
    if (this.st === 'pesadoPrep' || this.st === 'arremessoPrep' || this.st === 'mergulhoPrep') { // brilho na ponta da lança
      const gx = X + this.w / 2 + this.facing * 44, gy = Y - 14, r = 3 + (f % 10 < 5 ? 2 : 0);
      c.fillStyle = '#fff0c0'; c.fillRect(gx - r, gy, r * 2 + 1, 1); c.fillRect(gx, gy - r, 1, r * 2 + 1);
    }
  }

  // sombra no chão (some aos poucos quando ele sobe): sem ela o pé erguido da pose parece flutuar
  sombra(c) {
    const ch = PH.chao(), alto = ch - (this.y + this.h), k = Math.max(0, 1 - alto / 140) * this.alpha;
    if (k <= 0 || this.st === 'derrota' && this.t > 60) return;
    c.save(); c.fillStyle = `rgba(0,0,0,${(.42 * k).toFixed(3)})`;
    c.beginPath(); c.ellipse(Math.round(this.cx - Game.cam.x), Math.round(ch - Game.cam.y) + .5, 30 * (.6 + .4 * k), 2.5 + 2 * k, 0, 0, Math.PI * 2); c.fill(); c.restore();
  }

  // ---------- AUTO: lê os avisos com atraso de reação e às vezes erra ----------
  botDodge(bot, p, H, jump) {
    if (this.erraAuto && this.st !== 'entrada') return false;
    const f = Game.frame, tl = this.tele, ok = tl && f - tl.f0 >= tl.r, ad = Math.abs(this.cx - p.cx);
    const naFrente = Math.sign(p.cx - this.cx) === this.facing;
    const dashPara = d => { if (S.abilities.dash && p.dashCD === 0 && !p.dashT && p.airDash && p.kbT === 0) { H(d > 0 ? 'right' : 'left'); bot.c.hit.add('dash'); } };
    const foge = (de, alc) => { let d = p.cx < de ? -1 : 1; const room = d < 0 ? p.cx - PH.esq() : PH.dir() - p.cx; if (room < 30) d = -d; H(d > 0 ? 'right' : 'left'); if (alc && room > 70) dashPara(d); return 'fuga'; };
    // poeira vindo pelo chão: pula
    for (const z of Game.projectiles) if (z.kind === 'vgPoeira' && !z.dead && Math.sign(z.vx) === Math.sign(p.cx - z.x)) { const g = Math.abs(p.cx - z.x); if (p.onGround && g < 32) jump(18); if (g < 60) return true; }
    // lança voando na direção do jogador: pula (reta) ou sai da linha (mirada)
    const l = this.lanca;
    if (l && !l.dead && !l.parada && Math.sign(l.vx) === Math.sign(p.cx - l.x)) {
      const g = Math.abs(p.cx - l.x);
      if (Math.abs(l.vy) < .5) { if (p.onGround && g < Math.abs(l.vx) * 7 + 8 && Math.abs(l.y - p.cy) < 18) jump(20); return g < 150; }
      return foge(l.x);
    }
    if (this.st === 'entrada' || this.oculto) return false;
    if (!ok) return false;
    // mergulho: sai de baixo da marca
    if ((this.st === 'mergulhoPrep' || this.st === 'mergulho') && this.alvo && Math.abs(p.cx - this.alvo.x) < 60) return foge(this.alvo.x, true);
    // golpe pesado: se afasta (pular não adianta)
    if ((this.st === 'pesadoPrep' || this.st === 'pesado') && naFrente && ad < 110) return foge(this.cx, true);
    // estocada: se afasta ou pula por cima
    if ((this.st === 'levePrep' || this.st === 'leve') && naFrente && ad < 95) {
      const room = Math.sign(p.cx - this.cx) > 0 ? PH.dir() - p.cx : p.cx - PH.esq();
      if (room > 40) return foge(this.cx, true);
      jump(22); return true;
    }
    // investida vindo: pula na hora
    if ((this.st === 'investidaPrep' || this.st === 'investida') && naFrente) {
      const g = ad - (this.w + p.w) / 2;
      if (this.st === 'investida' && p.onGround && g < Math.abs(this.vx) * 13) jump(22); // no alto do pulo quando ele passa; o pulo duplo dá folga
      if (this.st === 'investida' && !p.onGround && p.canDouble && p.vy > -1) bot.c.hit.add('jump'); // pulo duplo por cima
      return ad < 160;
    }
    if (this.st === 'arremessoPrep' && naFrente && ad < 80) { if (this.t >= this.C.t.arremesso - 7) jump(22); return true; }
    return false;
  }
}

// entrada no painel Bosses (usa a entrada de teste genérica de js/phantom.js)
CHEFES_TESTE.vigia = { cfg: VIGIA_CONFIG, desc: 'Chefe de teste: estocada, golpe pesado em arco, arremesso da lança, mergulho com poeira, teleporte em fumaça e rugido em 50%.' };

// arena: a mesma forma do Salão do Eclipse, em ruínas com musgo
ROOMS.arena_vigia = {
  name: 'Arena · Ruínas da Lanterna', arena: true, boss: 'vigia', level: VIGIA_CONFIG.nivel,
  theme: { top: '#0c140e', bot: '#1c2618', tree: '#18221a', far: '#26321e', dark: 0.4 },
  doors: {},
  map: ROOMS.arena_phantom.map.slice(),
};
if (typeof Scenery !== 'undefined' && Scenery.ROOM_STYLE) Scenery.ROOM_STYLE.arena_vigia = 'ruins';
