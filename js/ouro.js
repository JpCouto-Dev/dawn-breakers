'use strict';
// ============================================================
//  Gold no servidor (pedido do Sato, 2026-12-30). Com a conta conectada, quem guarda o Gold, os pontos de Status e o nível da Forja é o
//  servidor (função "ouro" no banco). S.frags é o saldo mostrado: muda na hora e é corrigido a cada resposta.
//  O jogo conta o que fez (comprou, forjou, vendeu, venceu o chefe...) e o servidor calcula o valor. O Gold das hunts vem do relógio
//  (js/caca-servidor.js); entre uma resposta e outra, o que os monstros soltam é uma estimativa.
//  S.ouro = { ok: já está no servidor, q: [ações ainda não confirmadas: { a: ação com número único, d: efeito no saldo, f: já foi enviada, ate: espera do Desfazer }] }
//  Sem conta nada disto vale: o Gold é o do save, como antes.
// ============================================================
const Ouro = {
  s: null, uid: '', sig: '', ocupado: false, tentou: false, ult: -1e9, espera: 0, forca: false, desde: 0,
  dados() { if (!S.ouro || typeof S.ouro !== 'object' || !Array.isArray(S.ouro.q)) S.ouro = { ok: false, q: [] }; return S.ouro; },
  conta() { return typeof Nuvem !== 'undefined' && Nuvem.logado && !!SLOT; },
  vale() { return this.conta() && this.dados().ok; },                     // o saldo deste personagem é o do servidor
  aberto() { return this.s === S && this.uid === Nuvem.uid; },
  livre() { return !this.ocupado && (this.aberto() || this.tentou); },    // a caçada só começa depois de abrir a carteira (ou de não conseguir)
  ref(it) { return it.sv ? 's' + it.sv : it.mk ? 'm' + it.mk : 'v' + it.id; },

  // ---------- ações ----------
  // d: quanto o saldo muda aqui na tela (quem chama já mudou o S.frags)
  faz(a, d = 0, ate = 0) {
    if (!this.conta()) return null;
    const q = this.dados().q, u = q[q.length - 1]; this.desde = performance.now();
    if (u && !u.f && !u.ate && !ate && u.a.tipo === a.tipo && u.a.id === a.id) { // junta com a anterior
      if (['status', 'forja', 'poção'].includes(a.tipo)) { u.a.n += a.n; u.d += d; return u; }
      if (['venda', 'fora'].includes(a.tipo) && u.a.ids.length < 500) { u.a.ids.push(...a.ids); u.d += d; return u; }
    }
    if (!this.dados().ok && q.length > 300) q.splice(0, 100); // sem o servidor desde o começo: o save já tem o efeito delas
    const x = { a: { u: CacaServidor.numero(), ...a }, d }; if (ate) x.ate = Date.now() + ate; q.push(x); return x;
  },
  vende(L, d, ate) { return L.length ? this.faz({ tipo: 'venda', ids: L.map(it => this.ref(it)) }, d, ate) : null; },
  fora(L) { if (L.length) this.faz({ tipo: 'fora', ids: L.map(it => this.ref(it)) }); },
  desfaz(x) { const q = this.dados().q, i = q.indexOf(x); if (i < 0 || x.f) return false; q.splice(i, 1); return true; },

  // ---------- com o servidor ----------
  // saldo do servidor + o que ainda não chegou lá
  saldo(v) { for (const x of this.dados().q) v = x.a.tipo === 'morte' ? 0 : Math.max(0, v + x.d); S.frags = v; UI.dirty = true; },
  async envia() {
    if (this.ocupado || CacaServidor.ocupado || !this.conta() || Game.mode === 'title') return false;
    const s = S, slot = SLOT, uid = Nuvem.uid, D = this.dados(), abre = !this.aberto(); let antes = null;
    this.ocupado = true; this.ult = performance.now();
    try {
      if (abre) { // o servidor traz o personagem do save que está na nuvem: manda o de agora primeiro
        this.sig = ''; writeSave(); antes = new Set(D.q.map(x => x.a.u));
        if (!D.ok && await Nuvem.sobe(slot) !== true) throw new Error('o save não subiu'); // sem isso, o servidor guardaria um save antigo
      }
      const v = Object.values(Gear.ensure().equip).filter(Boolean).map(it => this.ref(it)).sort(), sig = v.join();
      const L = D.q.slice(0, 190), h = Date.now(), seg = L.findIndex(x => x.ate > h); if (seg >= 0) L.length = seg;
      const acoes = L.map(x => x.a); if (sig !== this.sig) acoes.unshift({ u: CacaServidor.numero(), tipo: 'vestidos', ids: v });
      for (const x of L) x.f = true; if (L.length) writeSave();
      const r = await CacaServidor.rpc('ouro', { p_slot: slot, p_acoes: acoes });
      if (S !== s || SLOT !== slot || Nuvem.uid !== uid) return false;    // trocou de personagem: as ações ficam no save dele e vão de novo com o mesmo número
      this.recebe(r, antes); this.s = S; this.uid = uid; this.sig = r.novo ? '' : sig; this.espera = 0; return true;
    } catch (e) { this.espera = e.recusou ? 60 : 15; console.warn('Gold:', e.message); return false; }
    finally { this.ocupado = false; this.tentou = true; }
  },
  recebe(r, antes) {
    const D = this.dados(), g = Gear.ensure(), feitas = new Map(r.feitas.map(x => [x.u, x])), novos = [];
    if (r.novo) { // acabou de vir do save, que já tinha o efeito das ações de antes
      D.q = D.q.filter(x => !antes.has(x.a.u)); const f = CacaServidor.sairam(); if (f.length) this.faz({ tipo: 'fora', ids: f.map(n => 's' + n) });
    }
    D.ok = true; let erro = '';
    for (const x of D.q) {
      const y = feitas.get(x.a.u); if (!y) continue;
      if (y.erro) { erro = y.erro; console.warn('Gold recusado:', x.a.tipo, y.erro); }
      if (x.a.tipo === 'poção' && y.feito < x.a.n) S.potions[x.a.id] = Math.max(0, (S.potions[x.a.id] || 0) - (x.a.n - y.feito));
      if (x.a.ids && !y.erro) { const foi = new Set(x.a.ids), v = CacaServidor.sv(), m = Mercado.mk(); v.tem = v.tem.filter(n => !foi.has('s' + n)); m.tem = m.tem.filter(n => !foi.has('m' + n)); }
      if (y.item && !CacaServidor.sv().tem.includes(y.item.id)) novos.push(y.item);
    }
    D.q = D.q.filter(x => !feitas.has(x.a.u));
    // Status e Forja: vale o do servidor, mais o que ainda está a caminho
    const hp = Stats.maxHp(), at = { ...r.pontos }, indo = new Set();
    for (const x of D.q) { if (x.a.tipo === 'status') at[x.a.id] = (at[x.a.id] || 0) + x.a.n; if (x.a.tipo === 'forja') indo.add(x.a.id); }
    S.attr = { ...S.attr, ...at };
    for (const it of [...Object.values(g.equip), ...g.bag]) { const f = it && r.forjas[this.ref(it)]; if (f && !indo.has(this.ref(it))) { it.up = f[0]; it.spent = f[1]; } }
    if (Stats.maxHp() < hp) Game.player.hp = Math.min(Game.player.hp, Stats.maxHp());
    if (!D.q.some(x => x.a.tipo === 'morte' || x.a.tipo === 'eco') && S.echo) {
      if (r.eco && r.eco.sala === S.echo.room) S.echo.frags = r.eco.gold; else { S.echo = null; Game.props = Game.props.filter(o => o.type !== 'echo'); }
    }
    this.saldo(r.saldo); for (const i of novos) CacaServidor.entrega(i, null);
    if (erro) UI.toast(erro, 'warn');
    writeSave(); UI.full = UI.dirty = true;
  },
  // manda tudo o que falta antes de usar o Mercado. true = o servidor está em dia
  async descarrega() {
    if (!this.conta()) return false; if (AutoVenda._undo) AutoVenda.tiraAviso(); for (const x of this.dados().q) delete x.ate;
    for (let i = 0; i < 40; i++) { if (this.vale() && this.aberto() && !this.ocupado && !this.dados().q.length) return true; if (!this.ocupado && !CacaServidor.ocupado && !await this.envia()) return false; await new Promise(r => setTimeout(r, 100)); }
    return false;
  },
  pede() { this.forca = true; },
  segundo() {
    if (!this.conta() || Game.mode === 'title') { this.s = null; this.tentou = false; return; }
    if (this.s && this.s !== S) { this.s = null; this.tentou = false; this.espera = 0; }
    if (this.espera > 0) return void this.espera--;
    const t = performance.now(), q = this.dados().q, passou = t - this.ult, quieto = document.hidden;
    const quer = !this.aberto() || this.forca || (passou > 12000 && ((q.length && t - this.desde > 1500) || this.mudou())) || (passou > 300000 && !quieto && CacaServidor.ativo());
    if (quer && !this.ocupado && !CacaServidor.ocupado) { this.forca = false; this.envia(); }
  },
  mudou() { return this.sig !== Object.values(Gear.ensure().equip).filter(Boolean).map(it => this.ref(it)).sort().join(); },
};
setInterval(() => Ouro.segundo(), 1000);
addEventListener('visibilitychange', () => { if (document.hidden && Ouro.conta() && Game.mode !== 'title' && Ouro.dados().q.length) Ouro.envia(); });
