'use strict';
// ============================================================
//  Equipamentos: armas, armaduras, escudos, capas, elmos, calças, botas, luvas e amuletos
//  5 raridades; cada uma multiplica o atributo principal e
//  traz mais atributos bônus. O nível do item segue o tier da área.
// ============================================================

const RARITIES = [
  { id: 'comum', name: 'Comum', color: '#b8b0a0', mult: 1.0, affixes: 0, chance: 60 },
  { id: 'rara', name: 'Rara', color: '#4aa8ff', mult: 1.4, affixes: 1, chance: 28 },
  { id: 'super', name: 'Super Rara', color: '#b06aff', mult: 1.9, affixes: 2, chance: 9 },
  { id: 'ultra', name: 'Ultra Rara', color: '#ff8a2a', mult: 2.6, affixes: 3, chance: 2.6 },
  { id: 'lenda', name: 'Lendária', color: '#ffd23a', mult: 3.6, affixes: 4, chance: 0.4 },
];

// atributos que os itens podem dar (v: valor base para tier t e multiplicador de raridade R)
const GEAR_STATS = {
  dmg: { name: 'Dano', fmt: v => `+${v} de dano`, v: (t, R) => Math.max(1, Math.round((1 + t * 1.1) * R)), w: 1 },
  hp: { name: 'Vida', fmt: v => `+${fmt(v * HP_UNIT)} de vida`, v: (t, R) => Math.max(1, Math.round((.5 + t * .22) * R * .55)), w: 5 },
  block: { name: 'Bloqueio', fmt: v => `${v}% de chance de bloquear`, v: (t, R) => Math.round((2 + t * .5) * R), w: 1.5 },
  xp: { name: 'Experiência', fmt: v => `+${v}% de XP`, v: (t, R) => Math.round((2 + t * .8) * R), w: .8 },
  crit: { name: 'Crítico', fmt: v => `+${v}% de crítico`, v: (t, R) => Math.round((1 + t * .25) * R), w: 1.5 },
  frag: { name: 'Gold', fmt: v => `+${v}% de Gold`, v: (t, R) => Math.round((2 + t * .9) * R), w: .6 },
  soul: { name: 'Mana', fmt: v => `+${v}% de Mana por golpe`, v: (t, R) => Math.round((3 + t * .8) * R), w: .4 },
  heal: { name: 'Cura', fmt: v => `cura ${v}% mais rápida`, v: (t, R) => Math.round((2 + t * .5) * R), w: .5 },
  luck: { name: 'Sorte', fmt: v => `+${v}% de Gold em dobro`, v: (t, R) => Math.round((1 + t * .3) * R), w: 1 },
  // pedidos do Sato (2026-12-27), sem teto para não travar tiers futuros: força das habilidades Q e E, dano do golpe
  // comum e Defesa em pontos (a redução sai de Stats.defesa e nunca chega a 100%)
  hab: { name: 'Habilidade', fmt: v => `+${v}% de força nas habilidades`, v: (t, R) => Math.round((2 + t * .8) * R), w: 1 },
  golpe: { name: 'Golpe', fmt: v => `+${v}% de dano no golpe comum`, v: (t, R) => Math.round((2 + t * .8) * R), w: 1 },
  def: { name: 'Defesa', fmt: v => `+${v} de defesa`, v: (t, R) => Math.round((2 + t * .85) * R), w: 1.15 },
};
// bônus extras não repetem o atributo principal; o dano bônus vale metade
const AFFIX_POOL = ['dmg', 'hp', 'block', 'xp', 'crit', 'frag', 'luck', 'hab']; // 'heal' saiu com a cura por Mana; 'soul' saiu com o ganho de Mana por golpe

const GEAR_SLOTS = {
  arma: { name: 'Arma', icon: '🗡️', main: 'dmg', bases: ['Agulha', 'Lâmina', 'Ferrão', 'Espada', 'Gládio', 'Foice', 'Montante'] },
  armadura: { name: 'Armadura', icon: '🥋', main: 'hp', bases: ['Gibão', 'Couraça', 'Carapaça', 'Cota', 'Peitoral', 'Armadura', 'Égide'] },
  escudo: { name: 'Escudo', icon: '🛡️', main: 'block', bases: ['Broquel', 'Rodela', 'Escudo', 'Pavês', 'Baluarte', 'Muralha', 'Bastião'] },
  capa: { name: 'Capa', icon: '🧣', main: 'xp', bases: ['Manto', 'Capa', 'Xale', 'Véu', 'Mortalha', 'Asa', 'Sudário'] },
  // pedido do Sato (2026-12-27). peso: estas peças dão metade dos atributos, para nove peças não desequilibrarem o jogo
  elmo: { name: 'Elmo', icon: '🪖', main: 'def', peso: .5, bases: ['Capuz', 'Chapéu', 'Elmo', 'Tiara', 'Capacete', 'Máscara', 'Coroa'] },
  calca: { name: 'Calça', icon: '👖', main: 'hp', peso: .5, bases: ['Calça', 'Calção', 'Perneiras', 'Grevas', 'Saiote', 'Coxotes', 'Calça de Guerra'] },
  bota: { name: 'Bota', icon: '🥾', main: 'hab', peso: .5, bases: ['Botina', 'Bota', 'Coturno', 'Borzeguim', 'Greva', 'Sabatão', 'Escarpe'] },
  luva: { name: 'Luva', icon: '🧤', main: 'golpe', peso: .5, bases: ['Luva', 'Braçadeira', 'Munhequeira', 'Manopla', 'Punho', 'Garra', 'Guante'] },
};
// peças para depois do lançamento (pedido do Sato, 2026-12-27): não caem e o espaço fica "Em breve". Para ligar: passar a
// linha para GEAR_SLOTS, tirar o soon em js/corpo.js, devolver gear.guardado à mochila e pôr a peça no sorteio do servidor
const GEAR_FUTURO = {
  amuleto: { name: 'Amuleto', icon: '📿', main: 'crit', peso: .5, bases: ['Colar', 'Cordão', 'Corrente', 'Pingente', 'Medalhão', 'Talismã', 'Amuleto'] },
};
const GEAR_MATERIALS = ['de Musgo', 'de Raiz', 'de Casco', 'de Pedra', 'de Seiva', 'dos Ventos', 'Celeste', 'de Cristal', 'do Pântano', 'de Âmbar', 'da Cidadela', 'do Vazio', 'do Vazio'];
const LEGEND_TITLES = ['do Guerreiro', 'do Rei Esquecido', 'da Última Luz', 'do Musgo Eterno', 'das Mil Asas'];

const GEAR_BAG_MAX = 200; // equipamentos na mochila (ok do Sato, 2026-12-27; antes era sem limite). Quem já tem mais não perde nada
const GEAR_DROP_CHANCE = 1 / 120; // por inimigo comum derrotado

const Gear = {
  ensure() {
    if (!S.gear || typeof S.gear !== 'object') S.gear = {};
    const g = S.gear;
    g.equip = g.equip || {};
    for (const k in GEAR_SLOTS) if (g.equip[k] === undefined) g.equip[k] = null; // saves de antes das peças novas
    g.bag = g.bag || [];
    if (g.autoEquip === undefined) g.autoEquip = true;
    g.seq = g.seq || 1;
    return g;
  },

  // ---------- criação ----------
  rollRarity(minR = 0, luckBoost = 1) {
    // luckBoost > 1 deixa as raridades altas mais prováveis
    const w = RARITIES.map((r, i) => i < minR ? 0 : r.chance * Math.pow(luckBoost, i));
    let x = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) return i; }
    return minR;
  },
  // cls: classe da arma. Sem ela, sorteia entre todas (pedido do Sato, 2026-12-27: cai arma de qualquer classe)
  make(t, r, slot, cls) {
    const g = this.ensure();
    slot = slot || Object.keys(GEAR_SLOTS)[Math.floor(Math.random() * Object.keys(GEAR_SLOTS).length)];
    const def = GEAR_SLOTS[slot], R = RARITIES[r].mult * (def.peso || 1);
    t = Math.max(1, Math.min(13, t));
    const main = { k: def.main, v: Math.max(1, GEAR_STATS[def.main].v(t, R)) };
    const pool = AFFIX_POOL.filter(k => k !== def.main).map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]); // mesma chance para todos, como no servidor
    const aff = pool.slice(0, RARITIES[r].affixes).map(k => {
      let v = GEAR_STATS[k].v(t, R * (.55 + Math.random() * .3));
      if (k === 'hp') v = Math.max(1, Math.round(v * .6));
      return { k, v: Math.max(1, v) };
    });
    const base = def.bases[Math.min(def.bases.length - 1, Math.floor((t - 1) / 2))];
    let name = `${base} ${GEAR_MATERIALS[t - 1]}`;
    if (r === 4) name = `${base} ${LEGEND_TITLES[Math.floor(Math.random() * LEGEND_TITLES.length)]}`;
    const it = { id: g.seq++, slot, r, t, name, main, aff };
    if (slot === 'arma') { const C = Object.keys(CLASSES); it.cls = cls || C[Math.floor(Math.random() * C.length)]; }
    return it;
  },
  // tira do uso as peças de GEAR_FUTURO que já tinham caído; ficam no save, em gear.guardado, para quando voltarem
  guardaFuturo(g) {
    const fora = it => it && GEAR_FUTURO[it.slot], L = [...Object.values(g.equip || {}), ...(g.bag || [])].filter(fora);
    for (const k in GEAR_FUTURO) if (g.equip) delete g.equip[k];
    if (!L.length) return;
    g.bag = (g.bag || []).filter(it => !fora(it)); g.guardado = (g.guardado || []).concat(L);
  },
  // o atributo principal de algumas peças mudou em 2026-12-27: a peça antiga ganha o de hoje, com o valor do tier e da raridade.
  // Se o novo principal já era um bônus dela, o bônus passa a ser o principal antigo, para não repetir
  converte(it) {
    const d = it && GEAR_SLOTS[it.slot]; if (!d || !it.main || it.main.k === d.main) return;
    const era = it.main.k;
    for (const a of it.aff || []) if (a.k === d.main) a.k = era;
    it.main = { k: d.main, v: Math.max(1, GEAR_STATS[d.main].v(it.t, RARITIES[it.r].mult * (d.peso || 1))) };
  },
  // arma só serve na própria classe; armadura, escudo e capa servem em todas (arma antiga sem classe = a do personagem)
  serve(it) { return !it.cls || it.cls === CLS; },

  // ---------- atributos ----------
  // valor de um atributo já com as melhorias da Forja (+12% por nível)
  val(it, v, up = it.up || 0) { return up ? Math.round(v * (1 + FORGE_STEP * up)) : v; },
  stats(it, up) { const o = {}; if (!it) return o; o[it.main.k] = (o[it.main.k] || 0) + this.val(it, it.main.v, up); for (const a of it.aff) o[a.k] = (o[a.k] || 0) + this.val(it, a.v, up); return o; },
  sum(k) {
    const eq = S.gear && S.gear.equip; if (!eq) return 0;
    let s = 0;
    for (const it of Object.values(eq)) if (it) s += this.stats(it)[k] || 0;
    return s;
  },
  title(it) { const n = ITENS_ARTE.nome(it); return it.up ? `${n} +${it.up}` : n; },
  score(it, up) {
    if (!it) return 0;
    let s = 0; const st = this.stats(it, up);
    for (const k in st) s += st[k] * GEAR_STATS[k].w;
    return s;
  },
  baseValue(it) { return Math.round(20 * Math.pow(1.7, it.t - 1) * Math.pow(RARITIES[it.r].mult, 2)); },
  // vender devolve metade dos fragmentos gastos na Forja
  sellValue(it) { return this.baseValue(it) + Math.round((it.spent || 0) / 2); },

  // ---------- forja ----------
  upMax(it) { return FORGE_MAX[it.r]; },
  upMaxed(it) { return (it.up || 0) >= this.upMax(it); },
  upCost(it) { return Math.round(this.baseValue(it) * 1.5 * Math.pow(1.4, it.up || 0)); },
  upgrade(it, auto) {
    if (!it || this.upMaxed(it)) return false;
    const c = this.upCost(it);
    if (S.frags < c) return false;
    const hp0 = Stats.maxHp();
    S.frags -= c; it.spent = (it.spent || 0) + c; it.up = (it.up || 0) + 1; Ouro.faz({ tipo: 'forja', id: Ouro.ref(it), n: 1 }, -c);
    const gain = Stats.maxHp() - hp0, p = Game.player;
    if (gain > 0) p.hp = Math.min(Stats.maxHp(), p.hp + gain);
    if (!auto) { Sfx.play('buy'); writeSave(); }
    if (this.upMaxed(it)) UI.toast(`⚒ ${this.title(it)} chegou ao nível máximo!`, 'gold', RARITIES[it.r].color);
    UI.full = true; UI.dirty = true;
    return true;
  },

  // ---------- inventário ----------
  give(it, src) {
    const g = this.ensure();
    const rr = RARITIES[it.r];
    const better = this.serve(it) && this.score(it) > this.score(g.equip[it.slot]);
    if (g.autoEquip && better) { this.equip(it, true); this.announce(it, src, 'equipado'); return; }
    // a Auto Venda (js/autovenda.js) decide: vender na hora ou guardar na mochila
    if (AutoVenda.drop(it)) return;
    if (g.bag.length >= GEAR_BAG_MAX) {
      // mochila cheia: vende o pior entre o novo e os guardados. Favorito nunca é vendido
      let worst = it, ws = this.score(it) + it.r * 1000; const fav = Inv.favs();
      for (const b of g.bag) { if (fav['g:' + b.id]) continue; const s = this.score(b) + b.r * 1000; if (s < ws) { ws = s; worst = b; } }
      const v = this.sellValue(worst); gainFrags(v, true); Ouro.vende([worst], v);
      UI.toast(`Mochila cheia (${GEAR_BAG_MAX}): vendido ${this.title(worst)} · +◆ ${fmt(v)}`, 'sold', RARITIES[worst.r].color);
      if (worst === it) return;
      g.bag.splice(g.bag.indexOf(worst), 1);
    }
    g.bag.push(it);
    this.announce(it, src);
    UI.full = true; UI.dirty = true;
  },
  announce(it, src, extra) {
    const rr = RARITIES[it.r];
    if (it.r >= 1 || extra) UI.toast(`${GEAR_SLOTS[it.slot].icon} ${ITENS_ARTE.nome(it)} · ${rr.name}${this.serve(it) ? '' : ' · só ' + CLASSES[it.cls].name}${extra ? ' · ' + extra : ''}`, it.r >= 3 ? 'gold' : 'info', rr.color);
    if (src && src.cx !== undefined) FX.num(src.cx, src.y - 30, rr.name.toUpperCase() + '!', rr.color);
    if (it.r >= 3) Sfx.play('relic');
  },
  equip(it, auto) {
    if (!this.serve(it)) { UI.toast(`Só a classe ${CLASSES[it.cls].name} usa esta arma`, 'warn'); return; }
    const g = this.ensure();
    const i = g.bag.indexOf(it); if (i >= 0) g.bag.splice(i, 1);
    const old = g.equip[it.slot];
    g.equip[it.slot] = it;
    if (old) g.bag.push(old); // a peça trocada sempre volta para a mochila
    const p = Game.player; if (p.hp > Stats.maxHp()) p.hp = Stats.maxHp();
    writeSave(); UI.full = true; UI.dirty = true;
  },
  unequip(slot) {
    const g = this.ensure(), it = g.equip[slot];
    if (!it) return;
    if (g.bag.length >= GEAR_BAG_MAX) return UI.toast('Mochila de equipamentos cheia', 'warn');
    g.equip[slot] = null; g.bag.push(it);
    const p = Game.player; if (p.hp > Stats.maxHp()) p.hp = Stats.maxHp();
    writeSave(); UI.full = true; UI.dirty = true;
  },
  sell(it) {
    const g = this.ensure(), i = g.bag.indexOf(it); if (i < 0) return;
    g.bag.splice(i, 1); const v = this.sellValue(it); Ouro.vende([it], v);
    gainFrags(v, true); UI.toast(`Vendido: ${this.title(it)} · +◆ ${fmt(v)}`, 'info');
    writeSave(); UI.full = true; UI.dirty = true;
  },
  // equipa o melhor de cada espaço que estiver na mochila
  equipBest() {
    const g = this.ensure();
    for (const slot of Object.keys(GEAR_SLOTS)) {
      let best = g.equip[slot], bs = this.score(best);
      for (const it of g.bag) if (it.slot === slot && this.serve(it) && this.score(it) > bs) { best = it; bs = this.score(it); }
      if (best && best !== g.equip[slot]) this.equip(best, false);
    }
  },

  // ---------- drops ----------
  tierHere() { return (World.room && World.room.tier) || 1; },
  onKill(e) {
    if (e.minion || e.isBoss || Ouro.vale()) return; // com a conta, os itens vêm do servidor (js/caca-servidor.js)
    if (e.rare) { this.give(this.make(this.tierHere(), this.rollRarity(1, 1.6)), e); return; }
    if (Math.random() < GEAR_DROP_CHANCE) this.give(this.make(this.tierHere(), this.rollRarity()), e);
  },
  onBoss(b) {
    const def = BOSSES[b.kind];
    const t = Math.max(1, Math.min(13, Math.round(def.level / 4) + 1));
    const g = arenaDiff().gear, it = this.make(t, this.rollRarity(g[0], g[1]));
    this.give(it, b);
    return it;
  },
};
