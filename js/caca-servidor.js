'use strict';
// ============================================================
//  Caçada do servidor (pedido do Sato, 2026-12-27; valendo no jogo desde a versão 2026-12-27-19). Com a conta conectada, o Gold,
//  o XP e os itens das hunts vêm do servidor: ele mede o tempo na hunt, calcula o ganho e manda a agenda dos próximos itens
//  (funções relogio_* no banco). O jogo paga isso nas mortes: cada monstro derrotado entrega uma parte do que o tempo já rendeu,
//  e na hora marcada o próximo monstro solta o item. Velocidade e hora do aparelho não mudam o ganho.
//  Sem conta, ou sem resposta do servidor, a hunt paga como antes (tudo no navegador).
//  O Gold já vem com os bônus, na carteira do servidor (js/ouro.js): o que os monstros soltam aqui é uma estimativa. O XP ainda soma os bônus no jogo.
//  S.sv guarda o que já foi pago, para nada ser pago duas vezes: { marca, gold, xp, dour, tem: [números dos itens já entregues] }
// ============================================================
const CacaServidor = {
  RENOVA: 1800, sessao: null, r: null, pend: [], quer: '', firme: 0, fora: 0, tick: 0, ocupado: false, espera: 0, caiuRede: false,
  jogo: { m: 0, s: 0 }, token: '', volta: false,
  numero() { return crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)); },
  // em que hunt está agora; vazio = fora de hunt
  onde() { return Nuvem.logado && Game.mode !== 'title' && Game.mode !== 'pause' && World.room && !Game.pvp && !Game.arena && HUNTS.includes(World.id) ? [Nuvem.uid, SLOT, World.id, Game.huntD()].join('|') : ''; },
  passou() { return this.r ? (performance.now() - this.r.t0) / 1000 : 0; },
  // o servidor está pagando esta hunt
  ativo() { return !!this.r && this.r.k === this.onde() && this.passou() < this.r.dura; },
  justo() { const i = S.adminInf || {}; return (S.speed || 1) === 1 && !i.hp && !i.ess && !(i.tf >= 0); },
  sv() { if (!S.sv || typeof S.sv !== 'object' || !Array.isArray(S.sv.tem)) S.sv = { marca: '', gold: 0, xp: 0, dour: 0, tem: [] }; return S.sv; },

  async rpc(fn, a) {
    const { data, error, status } = await Nuvem.cliente.rpc(fn, a);
    if (error) { const e = new Error(error.message); e.recusou = status >= 400 && status < 500 && ![401, 404, 408, 429].includes(status); throw e; }
    Nuvem.cliente.auth.getSession().then(s => { this.token = s.data.session ? s.data.session.access_token : ''; }).catch(() => { });
    return data;
  },
  segundo() {
    const k = this.onde(), t = performance.now(), dt = Math.min(65, (t - this.tick) / 1000); this.tick = t; // minimizado, o navegador chama só 1 vez por minuto
    if (this.espera > 0) this.espera--;
    if (k) {
      this.fora = 0; if (k !== this.quer) { this.quer = k; this.firme = 0; this.espera = 0; }
      if (this.r && this.r.k === k && this.justo()) this.jogo.s += dt;
      // espera 2 s na mesma área antes de avisar, para quem só está passando não gerar pedidos
      if (++this.firme >= 2 && Ouro.livre() && !this.ocupado && !this.espera && (!this.r || this.r.k !== k || this.passou() > this.RENOVA)) this.cacar(k);
    } else if (this.r && ++this.fora >= 15 && !Ouro.ocupado && !this.ocupado && !this.espera) this.parar(S.auto && (Game.mode === 'title' || Game.mode === 'pause'));
  },
  // itens do servidor que não estão mais com o personagem (vendidos, descartados)
  sairam() { const g = Gear.ensure(), com = new Set([...Object.values(g.equip), ...g.bag].filter(i => i && i.sv).map(i => i.sv)); return this.sv().tem.filter(n => !com.has(n)); },
  async cacar(k) {
    const [uid, slot, sala, dif] = k.split('|'), meu = this.r && this.r.slot === slot && this.r.uid === uid, j = meu ? { ...this.jogo } : { m: 0, s: 0 }, fora = Ouro.vale() ? [] : this.sairam().slice(0, 1000); // com a carteira, a venda é que tira o item de lá
    this.ocupado = true;
    try {
      const d = await this.rpc('relogio_cacar', { p_slot: slot, p_sala: sala, p_dif: +dif, p_sessao: this.sessao || (this.sessao = this.numero()), p_mortes: j.m, p_segundos: Math.round(j.s), p_fora: fora });
      if (Nuvem.uid !== uid || SLOT !== slot || Game.mode === 'title') return; // trocou de conta ou de personagem enquanto esperava
      const v = this.sv(); v.tem = v.tem.filter(n => !fora.includes(n));
      const novo = !meu; if (novo) this.jogo = { m: 0, s: 0 }; else { this.jogo.m -= j.m; this.jogo.s -= j.s; }
      const resto = this.acerta(d.ganho); this.aplica(d, k, novo);
      if (Ouro.vale()) { resto.gold = 0; if (d.saldo != null) Ouro.saldo(d.saldo); }
      this.credita(resto, d.ganho, novo); Mercado.sync();
      if (this.caiuRede) { this.caiuRede = false; UI.toast('Conexão de volta', 'info'); }
    } catch (e) {
      this.espera = e.recusou ? 60 : 30;
      if (e.recusou) console.warn('Caçada recusada:', e.message);
      else if (this.r && !this.caiuRede) { this.caiuRede = true; UI.toast('Sem conexão. Reconectando...', 'warn'); }
    } finally { this.ocupado = false; }
  },
  // o que o servidor pagou e o jogo ainda não tinha entregado nas mortes
  acerta(g) {
    const v = this.sv(), igual = g && g.marca === v.marca;
    return g ? { gold: Math.max(0, g.gold - (igual ? v.gold : 0)), xp: Math.max(0, g.xp - (igual ? v.xp : 0)), dour: Math.max(0, g.dourados - (igual ? v.dour : 0)) } : { gold: 0, xp: 0, dour: 0 };
  },
  aplica(d, k, novo) {
    const [uid, slot] = k.split('|'), v = this.sv(), tem = new Set(v.tem);
    this.pend = d.mochila.filter(i => !tem.has(i.id)).reverse(); // já é do personagem e ainda não apareceu: cai no próximo monstro
    v.marca = d.marca; v.gold = v.xp = v.dour = 0;
    this.r = { k, uid, slot, t0: performance.now(), goldMin: d.gold_min, xpMin: d.xp_min, goldMob: d.gold_mob, dura: d.dura, agenda: d.agenda, elites: d.elites, sobraG: 0, sobraX: 0, pagoS: 0 };
  },
  // muito tempo fora: mostra o resumo e entrega tudo. Pouco: entra no pote e sai nas próximas mortes
  credita(o, g, novo) {
    const fora = g ? g.fechado + (novo ? g.segundos : 0) : 0;
    if (fora < 60) { if (this.r) { this.r.sobraG += o.gold; this.r.sobraX += o.xp; } if (o.dour) gainGold(o.dour); return writeSave(); }
    const ou = Ouro.vale(), f = ou ? g.ouro_fora || 0 : Math.floor(o.gold * Stats.fragMult()), x = Math.floor(o.xp * Stats.xpMult()), lv0 = S.level, n = this.pend.length;
    for (const i of this.pend.splice(0)) this.entrega(i);
    if (!ou) S.frags += f; S.stats.fragsEarned += f; if (o.dour) gainGold(o.dour); gainXP(x, true); Game.player.hp = Stats.maxHp(); writeSave();
    const h = Math.floor(fora / 3600), m = Math.floor(fora / 60) % 60;
    if (Game.mode !== 'play') return;
    Game.mode = 'popup';
    UI.popup({ sub: 'Enquanto você esteve fora', icon: '🌙', title: `${h ? h + 'h ' : ''}${m}min caçando em ${huntName(S.hunt, S.huntD || 0)}`,
      desc: `+◆ ${fmt(f)} Gold\n+${fmt(x)} XP${n ? `\n${n} ${n === 1 ? 'item' : 'itens'}` : ''}${S.level > lv0 ? `\nNível ${lv0} → ${S.level}` : ''}` });
  },
  async parar(fechou) {
    const r = this.r, j = this.jogo; this.ocupado = true;
    try { await this.rpc('relogio_parar', { p_slot: r.slot, p_sessao: this.sessao, p_fechou: fechou, p_mortes: j.m, p_segundos: Math.round(j.s) }); if (!fechou && SLOT === r.slot && Game.mode !== 'title') this.sv().marca = ''; this.zera(); }
    catch (e) { if (e.recusou) this.zera(); else this.espera = 30; }
    finally { this.ocupado = false; }
  },
  zera() { this.r = null; this.quer = ''; this.firme = 0; this.pend = []; this.jogo = { m: 0, s: 0 }; },
  // fechou o jogo: avisa num pedido que o navegador termina de mandar sozinho. Se não chegar, a agenda acaba em até 35 minutos
  fechando() {
    const r = this.r, c = Nuvem.cliente; if (!r || !c || !this.token) return;
    try {
      fetch(c.supabaseUrl + '/rest/v1/rpc/relogio_parar', { method: 'POST', keepalive: true, headers: { apikey: c.supabaseKey, Authorization: 'Bearer ' + this.token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_slot: r.slot, p_sessao: this.sessao, p_fechou: !!S.auto, p_mortes: this.jogo.m, p_segundos: Math.round(this.jogo.s) }) }).catch(() => { });
    } catch (e) { }
    this.zera();
  },

  // ---------- mortes ----------
  // só monstro comum de hunt; chefe, invocado e filhote pagam como sempre
  conta(e) { return !e.minion && !e.isBoss && !e.invocado && this.ativo(); },
  // antes da morte: troca o prêmio do monstro pela metade do que o tempo já rendeu e ainda não saiu. No ritmo normal dá o mesmo que ele valia
  paga(e) {
    const r = this.r, v = this.sv(), t = Math.min(this.passou(), r.dura), dt = (t - r.pagoS) / 60; r.pagoS = t;
    r.sobraG += dt * r.goldMin; r.sobraX += dt * r.xpMin;
    let g = r.sobraG / 2; const x = r.sobraX / 2; r.sobraG -= g; r.sobraX -= x;
    if (e.rare && e.svRaro) { g += r.goldMob * (e.rare === 'ouro' ? 2 : 4); v.dour += RARE_TYPES[e.rare].gold; }
    e.loot = Math.max(1, Math.round(g)); e.xp = Math.max(1, Math.round(x)); v.gold += g; v.xp += x;
    if (this.justo()) this.jogo.m++;
  },
  // o item da vez: o que ficou para trás, o da criatura rara, ou o próximo que já está na hora
  solta(e) {
    const t = this.passou(), a = this.pend.length ? null : e.svRaro ? e.svRaro : this.r.agenda.find(x => !x.caiu && x.em <= t && (!x.esp || t > x.em + 90));
    const it = a ? a.item : this.pend.shift(); if (!it) return;
    if (a) a.caiu = true; this.entrega(it, e);
  },
  entrega(i, e) {
    const v = this.sv(), g = Gear.ensure(); if (v.tem.includes(i.id)) return;
    v.tem.push(i.id); const it = { ...Mercado.peca2(i), id: g.seq++, sv: i.id }; delete it.up; delete it.spent; if (!it.cls) delete it.cls;
    it.name = ITENS_ARTE.nome(it); Gear.give(it, e || {});
  },
  // criatura rara: quem decide é o servidor. Está na hora de uma, o próximo monstro a nascer é ela
  raro() { const t = this.passou(), a = this.r.agenda.find(x => x.esp && !x.caiu && !x.nasceu && x.em <= t); if (!a) return null; a.nasceu = true; this.aRara = a; return a.esp === 1 ? 'ouro' : 'celeste'; },
};
(() => {
  const kill = Enemy.prototype.kill, onKill = Gear.onKill, rara = rollRare, off = Game.applyOffline, nasce = Game.spawnEnemy;
  Enemy.prototype.kill = function () { if (!this.dead && CacaServidor.conta(this)) { this.svPago = true; CacaServidor.paga(this); } else if (!this.dead && !this.isBoss && Ouro.vale()) this.loot = 0; return kill.apply(this, arguments); };
  Gear.onKill = function (e) { return e.svPago ? CacaServidor.solta(e) : onKill.call(this, e); };
  rollRare = function () { return CacaServidor.ativo() ? CacaServidor.raro() : rara(); };
  Game.spawnEnemy = function (sp) { CacaServidor.aRara = null; const r = nasce.apply(this, arguments); if (CacaServidor.aRara && sp.e && sp.e.rare) sp.e.svRaro = CacaServidor.aRara; return r; };
  // tempo fora: quem já caça pelo servidor recebe a conta dele quando a conexão responder
  Game.applyOffline = function (s) { if (Nuvem.logado && ((S.sv && S.sv.marca) || Ouro.vale())) return; return off.call(this, s); };
  setInterval(() => CacaServidor.segundo(), 1000);
  addEventListener('pagehide', () => CacaServidor.fechando());
  Store.del('db_cacada_fila'); Store.del('db_cacada_tela'); // do período de teste separado
})();
