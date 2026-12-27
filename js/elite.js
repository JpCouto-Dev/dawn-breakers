'use strict';
// ============================================================
//  Elite marcado, em teste (pedido do Sato, 2026-12-27): o primeiro bônus de jogar na mão. O servidor marca a hora (relogio_elite,
//  js/caca-servidor.js); aqui ele aparece longe do personagem por 40 s. O AUTO ignora: enquanto o AUTO joga, o Elite fica parado,
//  não bate e não apanha. Só aparece para quem marcou a opção na janela da caçada no servidor.
//  O prêmio é só do servidor: no jogo, o Elite não dá Gold, XP nem itens.
// ============================================================
const Elite = {
  e: null, a: null, k: '', fim: 0, feitos: new Set(), envia: null, hud: null, n: 0,
  CLASSE: { c: Crawler, f: Flyer, s: Hopper, v: Wasp, g: Golem },
  resta() { return Math.max(0, (this.fim - performance.now()) / 1000); },
  // a cada segundo: vê se chegou a hora de um, ou se o de agora acabou
  segundo() {
    const C = CacaServidor, r = C.r;
    if (this.a && (this.k !== C.onde() || !C.naTela())) this.some();
    else if (this.a && !this.resta()) { UI.toast('O Elite foi embora', 'warn'); this.some(); }
    else if (this.a && !Game.enemies.includes(this.e) && !this.e.dead) Game.enemies.push(this.e); // a sala recarregou (renasceu)
    if (this.envia) this.manda();
    if (!this.a && r && r.k === C.onde() && C.naTela() && Game.mode === 'play' && Game.player.state === 'normal') {
      const t = C.passou(), a = (r.elites || []).find(x => x.em <= t && x.em + x.dura - 5 > t && !this.feitos.has(r.slot + x.n)); // com menos de 5 s não vale a pena
      if (a) this.nasce(a, r, a.em + a.dura - t);
    }
    this.pinta();
  },
  nasce(a, r, s) {
    this.feitos.add(r.slot + a.n);
    const p = Game.player, L = Game.spawners.filter(x => this.CLASSE[x.ch]).sort((x, y) => Math.abs(y.tx * T - p.x) - Math.abs(x.tx * T - p.x)), sp = L[0]; if (!sp) return;
    const tier = World.room.tier || 1, hd = Game.huntD(), e = new this.CLASSE[sp.ch](sp.tx, sp.ty, tier);
    if (hd) { e.hp = Math.round(e.maxHp * hpTier(tier + HUNTS.length * hd) / hpTier(tier)); e.contactDmg = HUNT_DIFFS[hd].dmg; e.hd = hd; const id = MOBS_SATO.id(e.kind, hd); if (id) MOBS_SATO.veste(e, id); }
    // vida: 6 vezes a do monstro da área, mas sempre entre 14 e 24 golpes do personagem, para caber nos 40 s
    const g = Stats.dmg() * Stats.golpe(); e.hp = e.maxHp = Math.round(Math.min(g * 24, Math.max(g * 14, e.hp * 6)));
    e.invocado = true; e.elite = true; e.noBar = true; e.xp = e.loot = 0; e.home = { x: e.x, y: e.y };
    const hurt = e.hurt, update = e.update, draw = e.draw, kill = e.kill;
    e.hurt = function () { if (!Bot.controlling()) return hurt.apply(this, arguments); };
    e.update = function () { this.untargetable = this.noContact = Bot.controlling(); if (!this.untargetable) return update.apply(this, arguments); if (this.flash) this.flash--; };
    e.draw = function (c, X, Y, f) { Elite.desenha(c, this, X, Y, f, draw); };
    e.kill = function () { if (this.dead) return; kill.apply(this, arguments); Elite.venceu(); };
    e.untargetable = e.noContact = Bot.controlling();
    this.e = e; this.a = a; this.k = r.k; this.slot = r.slot; this.fim = performance.now() + s * 1000; Game.enemies.push(e);
    FX.burst(e.cx, e.cy, 30, ['#ff4a4a', '#ffd23a', '#ffffff'], { speed: 3, life: 40, glow: true }); Sfx.play('relic');
    UI.toast(Bot.controlling() ? 'Elite marcado! Assuma o controle para lutar: o AUTO não ataca ele' : 'Elite marcado! Siga a seta e derrote ele', 'gold', '#ff7a6a');
  },
  desenha(c, e, X, Y, f, draw) {
    const x = X + e.w / 2, y = Y + e.h, k = 1.6;
    c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y - 9, 2, x, y - 9, 30 + Math.sin(f * .1) * 3);
    g.addColorStop(0, 'rgba(255,50,40,.95)'); g.addColorStop(1, 'rgba(255,60,50,0)'); c.fillStyle = g; c.fillRect(x - 34, y - 43, 68, 68); c.restore();
    c.save(); c.translate(x, y); c.scale(k, k); c.translate(-x, -y); draw.call(e, c, X, Y, f); c.restore();
    const L = 34, by = Math.round(y - e.h * k - 16); c.fillStyle = '#140a08'; c.fillRect(x - L / 2 - 1, by - 1, L + 2, 5); c.fillStyle = '#ff5a48'; c.fillRect(x - L / 2, by, L * Math.max(0, e.hp / e.maxHp), 3);
    c.font = '700 8px "Segoe UI", sans-serif'; c.textAlign = 'center'; c.lineWidth = 2; c.strokeStyle = '#140a08'; c.strokeText('ELITE', x, by - 4); c.fillStyle = '#ffd23a'; c.fillText('ELITE', x, by - 4); c.textAlign = 'left';
  },
  some() {
    if (this.e && !this.e.dead) { this.e.dead = true; Game.enemies = Game.enemies.filter(x => x !== this.e); FX.burst(this.e.cx, this.e.cy, 16, ['#ff4a4a', '#5a2020'], { speed: 2, life: 25 }); }
    this.e = this.a = null; this.pinta();
  },
  venceu() {
    FX.burst(this.e.cx, this.e.cy, 40, ['#ff4a4a', '#ffd23a', '#ffffff'], { speed: 3.5, life: 45, glow: true }); Game.shake = 6; Sfx.play('relic');
    this.envia = { n: this.a.n, k: this.k, slot: this.slot, ate: performance.now() + 120000, espera: 0 }; this.e = this.a = null; this.pinta(); this.manda();
  },
  // avisa o servidor. Sem internet, tenta de novo por 2 minutos
  async manda() {
    const v = this.envia, C = CacaServidor; if (!v || C.ocupado) return;
    if (performance.now() > v.ate || !C.r || C.r.slot !== v.slot) { this.envia = null; return UI.toast('O servidor não respondeu a tempo: este Elite não contou', 'warn'); }
    if (v.espera > 0) return void v.espera--;
    C.ocupado = true; const r = C.r, j = { ...C.jogo };
    try {
      const d = await C.rpc('relogio_elite', { p_slot: v.slot, p_sessao: C.sessao, p_elite: v.n, p_mortes: j.m, p_segundos: Math.round(j.s) });
      this.envia = null; if (C.r !== r) return;
      const b = d.elite; C.aplica(d, r.k, j, b.caiu.map(i => i.id)); this.n++;
      UI.toast(`Elite derrotado! No servidor: +${fmt(b.gold)} Gold, +${fmt(b.xp)} XP${b.itens ? `, ${b.itens} ${b.itens === 1 ? 'item' : 'itens'}` : ''}`, 'gold');
      for (const i of b.caiu) C.mostra(i, { cx: Game.player.cx, y: Game.player.y });
    } catch (e) { if (e.recusou) { this.envia = null; UI.toast('O servidor não aceitou: ' + e.message, 'warn'); } else v.espera = 5; }
    finally { C.ocupado = false; }
    if (C.box) C.pinta();
  },
  // aviso no alto da tela, com a direção e o tempo
  pinta() {
    if (!this.a) { if (this.hud) this.hud.hidden = true; return; }
    if (!this.hud) { this.hud = document.createElement('div'); this.hud.id = 'elite-hud'; $('stage').appendChild(this.hud); }
    const p = Game.player, dx = this.e.cx - p.cx, dy = this.e.cy - p.cy, seta = Math.abs(dx) < 40 ? (dy < -30 ? '↑' : dy > 30 ? '↓' : '●') : dx < 0 ? '←' : '→';
    const q = canvas.getBoundingClientRect(), o = $('stage').getBoundingClientRect(); // dentro da moldura do jogo, em qualquer tamanho
    const nv = $('navbar').getBoundingClientRect(), y = q.top + 8; // na tela cheia, desce para não ficar atrás da barra do Perfil
    this.hud.style.top = Math.max(6, (nv.height && nv.top < y + 38 && nv.bottom > y ? nv.bottom + 6 : y) - o.top) + 'px'; this.hud.style.left = q.left - o.left + q.width / 2 + 'px';
    this.hud.hidden = false; this.hud.innerHTML = `<b>${seta}</b> Elite <span>${Math.ceil(this.resta())} s</span>${Bot.controlling() ? '<small>assuma o controle</small>' : ''}`;
  },
};
setInterval(() => Elite.segundo(), 500);
