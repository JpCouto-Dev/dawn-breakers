'use strict';
// ============================================================
//  Elite marcado (pedido do Sato, 2026-12-27): o primeiro bônus de jogar na mão. O servidor marca a hora (relogio_elite,
//  js/caca-servidor.js); aqui ele aparece longe do personagem por 40 s. O AUTO ignora: enquanto o AUTO joga, o Elite fica parado,
//  não bate e não apanha. O prêmio vem na resposta do servidor. Só aparece com a conta conectada.
// ============================================================
const Elite = {
  e: null, a: null, k: '', fim: 0, feitos: new Set(), envia: null, hud: null, n: 0,
  CLASSE: { c: Crawler, f: Flyer, s: Hopper, v: Wasp, g: Golem },
  resta() { return Math.max(0, (this.fim - performance.now()) / 1000); },
  // Elite de teste do ADMIN (pedido do Sato, 2026-12-29): igual ao de verdade, mas o servidor não sabe dele e não dá prêmio. Vale sem conta
  lugar() { return Game.mode !== 'title' && World.room && !Game.pvp && !Game.arena && HUNTS.includes(World.id) ? ['teste', SLOT, World.id, Game.huntD()].join('|') : ''; },
  testa() {
    const k = this.lugar(); if (!k) return 'Vá para uma hunt para invocar o Elite';
    if (Game.player.state !== 'normal') return 'Espere o personagem voltar ao normal';
    if (this.a && !this.a.teste) return 'Já tem um Elite de verdade nesta hunt';
    if (this.a) this.some();
    this.nasce({ n: 'teste', teste: true }, { slot: SLOT, k }, 40);
    return this.a ? '' : 'Esta hunt não tem lugar para o Elite';
  },
  // a cada segundo: vê se chegou a hora de um, ou se o de agora acabou
  segundo() {
    const C = CacaServidor, r = C.r;
    if (this.a && this.k !== (this.a.teste ? this.lugar() : C.onde())) this.some();
    else if (this.a && !this.resta()) { UI.toast('O Elite foi embora', 'warn'); this.some(); }
    else if (this.a && !Game.enemies.includes(this.e) && !this.e.dead) Game.enemies.push(this.e); // a sala recarregou (renasceu)
    if (this.envia) this.manda();
    if ((!this.a || this.a.teste) && r && C.ativo() && Game.mode === 'play' && Game.player.state === 'normal') {
      const t = C.passou(), a = (r.elites || []).find(x => x.em <= t && x.em + x.dura - 5 > t && !this.feitos.has(r.slot + x.n)); // com menos de 5 s não vale a pena
      if (a && this.a) this.some(); // o de verdade tira o de teste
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
    if (this.a.teste) { this.e = this.a = null; this.pinta(); return UI.toast('Elite de teste derrotado (sem prêmio)', 'gold'); }
    this.envia = { n: this.a.n, k: this.k, slot: this.slot, ate: performance.now() + 120000, espera: 0 }; this.e = this.a = null; this.pinta(); this.manda();
  },
  // avisa o servidor. Sem internet, tenta de novo por 2 minutos
  async manda() {
    const v = this.envia, C = CacaServidor; if (!v || C.ocupado || Ouro.ocupado) return;
    if (performance.now() > v.ate || !C.r || C.r.slot !== v.slot) { this.envia = null; return UI.toast('Sem conexão: este Elite não contou', 'warn'); }
    if (v.espera > 0) return void v.espera--;
    C.ocupado = true; const r = C.r, j = { ...C.jogo };
    try {
      const d = await C.rpc('relogio_elite', { p_slot: v.slot, p_sessao: C.sessao, p_elite: v.n, p_mortes: j.m, p_segundos: Math.round(j.s) });
      this.envia = null; if (C.r !== r || SLOT !== v.slot) return;
      const b = d.elite, o = C.acerta(d.ganho); C.jogo.m -= j.m; C.jogo.s -= j.s; C.aplica(d, r.k, false); C.credita(o, null, false);
      const ou = Ouro.vale(), g = ou ? b.ouro : Math.floor(b.gold * Stats.fragMult()), x = Math.floor(b.xp * Stats.xpMult()), meus = new Set(b.caiu.map(i => i.id)), p = Game.player;
      gainFrags(g); if (ou && d.saldo != null) Ouro.saldo(d.saldo); gainXP(x); if (b.dourados) gainGold(b.dourados); this.n++;
      UI.toast(`Elite derrotado! +◆ ${fmt(g)} Gold, +${fmt(x)} XP`, 'gold');
      C.pend = C.pend.filter(i => { if (!meus.has(i.id)) return true; C.entrega(i, p); return false; }); writeSave();
    } catch (e) { if (e.recusou) { this.envia = null; console.warn('Elite recusado:', e.message); } else v.espera = 5; }
    finally { C.ocupado = false; }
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
