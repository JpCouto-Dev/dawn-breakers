'use strict';
// ============================================================
//  Caçada pelo relógio do servidor, em teste (pedido do Sato, 2026-12-27). O jogo só avisa em que hunt o personagem está.
//  O servidor mede o tempo, calcula Gold, XP e itens, e manda a agenda dos próximos itens (funções relogio_* no banco).
//  Chegou a hora de um item, o próximo monstro derrotado solta ele na tela. Velocidade e hora do aparelho não mudam nada.
//  O save, o Gold e os itens do personagem não mudam: os dois lados andam juntos, para comparar.
//  Fala com o servidor ao entrar na hunt, ao trocar de área, ao vender e a cada 30 minutos.
// ============================================================
const CacaServidor = {
  RENOVA: 1800, TELA: 'db_cacada_tela', sessao: null, r: null, pend: [], caiu: [], quer: '', firme: 0, fora: 0, tick: 0, ocupado: false, espera: 0, falha: '',
  jogo: { m: 0, s: 0 }, soma: { m: 0, s: 0 }, box: null, d: null, token: '',
  numero() { return crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)); },
  // em que hunt está agora; vazio = fora de hunt
  onde() { return Nuvem.logado && Game.mode !== 'title' && Game.mode !== 'pause' && World.room && !Game.pvp && !Game.arena && HUNTS.includes(World.id) ? [Nuvem.uid, SLOT, World.id, Game.huntD()].join('|') : ''; },
  passou() { return this.r ? (performance.now() - this.r.t0) / 1000 : 0; },
  // a comparação de ritmo só vale em velocidade 1x e sem vida, Mana ou transformação fixa do ADMIN
  justo() { const i = S.adminInf || {}; return (S.speed || 1) === 1 && !i.hp && !i.ess && !(i.tf >= 0); },
  naTela() { return Store.get(this.TELA) === '1'; },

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
      this.fora = 0; if (k !== this.quer) { this.quer = k; this.firme = 0; if (this.falha) { this.falha = ''; this.espera = 0; } }
      if (this.r && this.r.k === k && this.justo()) this.jogo.s += dt;
      // espera 3 s na mesma área antes de avisar, para quem só está passando não gerar pedidos
      if (++this.firme >= 3 && !this.ocupado && !this.espera && (!this.r || this.r.k !== k || this.passou() > this.RENOVA)) this.cacar(k);
    } else if (this.r && ++this.fora >= 15 && !this.ocupado && !this.espera) this.parar(Game.mode === 'title' || Game.mode === 'pause');
    if (this.box) this.relogio();
  },
  async cacar(k) {
    const [uid, slot, sala, dif] = k.split('|'), j = this.r && this.r.slot === slot && this.r.uid === uid ? { ...this.jogo } : { m: 0, s: 0 };
    this.ocupado = true;
    try {
      const d = await this.rpc('relogio_cacar', { p_slot: slot, p_sala: sala, p_dif: +dif, p_sessao: this.sessao || (this.sessao = this.numero()), p_mortes: j.m, p_segundos: Math.round(j.s) });
      if (Nuvem.uid !== uid) return; // trocou de conta enquanto esperava
      this.aplica(d, k, j);
    } catch (e) { this.falha = e.recusou ? 'O servidor não aceitou: ' + e.message : 'Sem resposta do servidor. Tentando de novo em 30 s.'; this.espera = e.recusou ? 300 : 30; }
    finally { this.ocupado = false; }
    if (this.box) this.pinta();
  },
  // agenda nova do servidor. j: o que já foi contado e enviado; mostrados: itens que não precisam cair de novo
  aplica(d, k, j, mostrados = []) {
    const [uid, slot] = k.split('|'), v = this.r, meu = v && v.slot === slot && v.uid === uid, na = new Set(d.mochila.map(i => i.id));
    // item que já era hora de cair e ainda não apareceu: cai no próximo monstro
    if (meu) { this.pend.push(...v.agenda.filter(a => !a.caiu && na.has(a.item.id) && !mostrados.includes(a.item.id)).map(a => a.item)); this.soma.m += j.m; this.soma.s += j.s; this.jogo.m -= j.m; this.jogo.s -= j.s; }
    else { this.pend = []; this.soma = { m: 0, s: 0 }; this.jogo = { m: 0, s: 0 }; }
    this.caiu = []; this.r = { k, uid, slot, t0: performance.now(), ritmo: d.ritmo, goldMin: d.gold_min, xpMin: d.xp_min, dura: d.dura, agenda: d.agenda, elites: d.elites }; this.d = d; this.falha = '';
  },
  async parar(fechou) {
    const r = this.r, j = this.jogo; this.ocupado = true;
    try { await this.rpc('relogio_parar', { p_slot: r.slot, p_sessao: this.sessao, p_fechou: fechou, p_mortes: j.m, p_segundos: Math.round(j.s) }); this.zera(); }
    catch (e) { if (e.recusou) this.zera(); else this.espera = 30; }
    finally { this.ocupado = false; }
    if (this.box) this.busca();
  },
  zera() { this.r = null; this.quer = ''; this.firme = 0; this.pend = []; this.caiu = []; this.jogo = { m: 0, s: 0 }; this.soma = { m: 0, s: 0 }; },
  // fechou o jogo: avisa num pedido que o navegador termina de mandar sozinho. Se não chegar, a agenda acaba em até 35 minutos
  fechando() {
    const r = this.r, c = Nuvem.cliente; if (!r || !c || !this.token) return;
    try {
      fetch(c.supabaseUrl + '/rest/v1/rpc/relogio_parar', { method: 'POST', keepalive: true, headers: { apikey: c.supabaseKey, Authorization: 'Bearer ' + this.token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_slot: r.slot, p_sessao: this.sessao, p_fechou: true, p_mortes: this.jogo.m, p_segundos: Math.round(this.jogo.s) }) }).catch(() => { });
    } catch (e) { }
    this.zera();
  },

  // ---------- itens ----------
  morte(e) {
    if (e.minion || e.isBoss || e.invocado || !this.r || this.r.k !== this.onde()) return;
    if (this.justo()) this.jogo.m++;
    const t = this.passou(), a = this.r.agenda.find(x => !x.caiu && x.em <= t), it = this.pend.shift() || (a && a.item); if (!it) return;
    if (a && a.item === it) { a.caiu = true; this.caiu.unshift(it); }
    this.mostra(it, e);
    if (this.box) this.pinta();
  },
  mostra(it, e) {
    if (!this.naTela()) return;
    const p = Mercado.peca2(it), R = RARITIES[p.r];
    FX.num(e.cx, e.y - 44, 'SERVIDOR: ' + R.name.toUpperCase() + '!', R.color);
    UI.toast(`${GEAR_SLOTS[p.slot].icon} Teste do servidor: ${ITENS_ARTE.nome(p)} · ${R.name}`, p.r >= 3 ? 'gold' : 'info', R.color);
  },
  async item(id, mercado) {
    if (this.ocupado) return; this.ocupado = true; const b = this.box, slot = SLOT;
    try {
      const d = await this.rpc('relogio_item', { p_slot: slot, p_item: id, p_mercado: mercado }); if (this.box !== b || SLOT !== slot) return;
      this.recebe(d); this.caiu = this.caiu.filter(i => i.id !== id); this.diz(mercado ? 'O item foi para o Mercado de teste, na aba Vender' : 'Item vendido no servidor');
    } catch (e) { this.diz(e.recusou ? e.message : 'Sem resposta do servidor. Tente de novo.', 1); }
    finally { this.ocupado = false; }
    if (this.box) this.pinta();
  },
  // o servidor pagou o que passou: o que aparece ao vivo volta a contar daqui
  recebe(d) { this.d = d; if (this.r) this.r.pago = this.passou(); },

  // ---------- janela de teste (ADMIN > Recursos) ----------
  abre() {
    if (Game.mode !== 'play') return UI.toast('Entre no jogo primeiro', 'warn');
    if (!Nuvem.logado) return UI.toast('Entre na sua conta para usar a caçada no servidor', 'warn');
    this.sai(); if (!this.r || this.r.slot !== SLOT) this.d = null; const o = this.box = document.createElement('div'); o.id = 'cacada-sv'; o.className = 'overlay';
    o.innerHTML = `<div class="rk-box mk-box" role="dialog" aria-modal="true" aria-label="Caçada no servidor" tabindex="-1">
      <header><h2>Caçada no servidor</h2><span class="lj-teste">TESTE: não muda o seu personagem</span><button class="tc-btn cs-x" aria-label="Fechar">✕</button></header>
      <div class="cs-cx"></div><div class="cs-rel" role="status"></div><div class="mk-lista"></div>
      <footer><label class="cs-op"><input type="checkbox" ${this.naTela() ? 'checked' : ''}> Mostrar na tela os itens do servidor e o Elite marcado</label><span class="cs-nota">Gold e XP ainda sem os bônus do personagem.</span></footer></div>`;
    o.addEventListener('click', e => {
      if (e.target === o || e.target.closest('.cs-x')) return this.sai();
      const b = e.target.closest('[data-it]'); if (b) this.item(b.dataset.it, b.dataset.a === 'mk');
    });
    o.querySelector('input').addEventListener('change', e => Store.set(this.TELA, e.target.checked ? '1' : '0'));
    o.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); this.sai(); } });
    $('stage').appendChild(o); o.firstElementChild.focus(); this.pinta(); if (!this.d) this.busca();
  },
  sai() { if (this.box) this.box.remove(); this.box = null; },
  async busca() {
    const b = this.box, slot = SLOT; if (!b) return;
    try { const d = await this.rpc('relogio_ver', { p_slot: slot }); if (this.box !== b || SLOT !== slot || this.r) return; this.d = d; }
    catch (e) { this.falha = 'Não deu para ler o servidor: ' + e.message; }
    if (this.box === b) this.pinta();
  },
  diz(t, ruim) { this.aviso = { t, ruim, ate: performance.now() + 5000 }; if (this.box) this.relogio(); },
  meu() { return this.r && this.r.slot === SLOT ? this.r : null; },
  relogio() {
    const el = this.box && this.box.querySelector('.cs-rel'), r = this.meu(); if (!el) return;
    const a = this.aviso && this.aviso.ate > performance.now() ? this.aviso : null, s = Math.floor(this.passou()), mm = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
    el.textContent = a ? a.t : this.falha || (r ? `Caçando em ${huntName(r.k.split('|')[2], +r.k.split('|')[3])} há ${mm(s)} no relógio do servidor` : this.onde() ? 'Entrando na hunt...' : 'Parado: o relógio só conta dentro de uma hunt.');
    el.classList.toggle('ruim', !!(a ? a.ruim : this.falha));
    const cx = this.box.querySelector('.cs-cx'), d = this.d; if (!d) return;
    const min = r ? Math.min(r.dura, this.passou()) / 60 - (r.pago || 0) / 60 : 0, xp = d.xp + min * (r ? r.xpMin : 0);
    const n = Math.min(GEAR_BAG_MAX, d.itens + this.caiu.filter(i => !d.mochila.some(m => m.id === i.id)).length);
    cx.innerHTML = [['Nível', d.nivel, `${fmt(Math.floor(Math.min(xp, d.falta)))} / ${fmt(d.falta)} XP`], ['Gold', fmt(Math.floor(d.gold + min * (r ? r.goldMin : 0))), r ? `+${fmt(Math.round(r.goldMin))} por minuto` : ''], ['Dourados', fmt(d.dourados), 'das criaturas raras'], ['Mochila', `${n} / ${GEAR_BAG_MAX}`, 'equipamentos']]
      .map(([a, b, c]) => `<div><small>${a}</small><b>${b}</b><small>${c}</small></div>`).join('');
  },
  pinta() {
    if (!this.box) return; this.relogio();
    const d = this.d, r = this.meu(), el = this.box.querySelector('.mk-lista');
    if (!d) { el.innerHTML = `<p class="mk-vazio">${this.falha ? '' : 'Carregando...'}</p>`; return; }
    const s = this.soma.s + this.jogo.s, m = this.soma.m + this.jogo.m, y = el.scrollTop, vistos = new Set(this.pend.map(i => i.id));
    const L = [...this.caiu.filter(i => !d.mochila.some(x => x.id === i.id)), ...d.mochila.filter(i => !vistos.has(i.id))];
    el.innerHTML = `<table class="cs-tab"><tr><th>Monstros por minuto</th><th>No jogo</th><th>No servidor</th></tr><tr><td>Nesta caçada</td><td>${s >= 60 ? (m * 60 / s).toFixed(1).replace('.', ',') : 'medindo...'}</td><td>${r ? r.ritmo.toFixed(1).replace('.', ',') : '-'}</td></tr></table>
      <p class="cs-nota">Elite marcado: aparece a cada 4 a 6 minutos e fica 40 s. Só dá para derrotar na mão, e vale até +15% de Gold, XP e chance de item. Derrotados agora: ${Elite.n}.</p>
      <h3 class="cs-h">Itens do servidor</h3>${L.map(i => `<div class="mk-li">${Mercado.item(Mercado.peca2(i))}<div class="cs-bt"><button class="lj-btn" data-it="${i.id}" data-a="v">Vender</button><button class="lj-btn verde" data-it="${i.id}" data-a="mk">Levar ao Mercado</button></div></div>`).join('') || '<p class="mk-vazio">Nenhum ainda. Cai, em média, 1 item a cada 67 monstros.</p>'}`;
    el.scrollTop = y;
  },
};
(() => {
  Store.del('db_cacada_fila'); // fila do modelo anterior
  const kill = Enemy.prototype.kill;
  Enemy.prototype.kill = function () { CacaServidor.morte(this); return kill.apply(this, arguments); };
  setInterval(() => CacaServidor.segundo(), 1000);
  addEventListener('pagehide', () => CacaServidor.fechando());
  const pg = document.querySelector('#p-admin [data-page="rec"]'); if (!pg) return;
  const f = document.createElement('fieldset'); f.innerHTML = '<legend>Caçada no servidor (teste)</legend><div class="ad-row"><button class="ad-btn gold">Ver a caçada no servidor</button></div><div class="ad-note">Com a conta conectada, o servidor conta o tempo na hunt e guarda Gold, XP e itens lá. Não mexe no seu personagem.</div>';
  f.querySelector('button').addEventListener('click', e => { e.currentTarget.blur(); CacaServidor.abre(); }); pg.prepend(f);
})();
