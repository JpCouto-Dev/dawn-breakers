'use strict';
// ============================================================
//  Mercado entre jogadores, em teste (pedido do Sato, 2026-12-27). Abre em ADMIN > Recursos.
//  - Com conta: online. Um jogador anuncia e outro compra, em Gold ou Rubi. Saldo e itens são os do servidor
//    (funções mercado_* em supabase/migrations), que hoje vêm de um kit de teste.
//  - Sem conta: demonstração, com vendedores inventados, guardada neste navegador (db_mercado_teste3).
//  Nos dois casos não lê nem muda o Gold e os itens do personagem: eles ainda ficam no navegador.
// ============================================================
const Mercado = {
  KEY: 'db_mercado_teste3', TAXA: 10, GOLD: 1000000, RUBI: 500, MIN: 2,
  MOEDA: { gold: { nome: 'Gold', ic: 'frag' }, rubi: { nome: 'Rubis', ic: 'ruby' } },
  VEND: ['Vendedor A', 'Vendedor B', 'Vendedor C', 'Vendedor D', 'Vendedor E'],
  ABAS: [['comprar', 'Comprar'], ['vender', 'Vender'], ['meus', 'Meus anúncios'], ['hist', 'Histórico']],
  box: null, aba: 'comprar', f: null, sel: null, conf: null, _t: 0, _n: 0, on: false, ultima: null,

  // ---------- dados de teste ----------
  // cria a peça sem gastar o número de série dos itens do personagem
  peca(t, r) { const g = Gear.ensure(), q = g.seq, it = Gear.make(t, r); g.seq = q; it.id = 'm' + Math.random().toString(36).slice(2, 10); return it; },
  novo() {
    const rar = () => Gear.rollRarity(0, 2), t = () => 1 + Math.floor(Math.random() * 13), d = { gold: this.GOLD, rubi: this.RUBI, bag: [], an: [], hist: [] };
    for (let i = 0; i < 48; i++) { const it = this.peca(t(), rar()); const m = i % 3 ? 'gold' : 'rubi'; d.an.push({ id: it.id, it, m, preco: Math.max(this.MIN, this.arred(this.ref(it, m) * (.6 + Math.random() * .9))), vend: this.VEND[i % this.VEND.length] }); }
    for (let i = 0; i < 8; i++) d.bag.push(this.peca(t(), rar()));
    return d;
  },
  ler() {
    if (this.d) return this.d;
    try { const d = JSON.parse(Store.get(this.KEY)); if (d && Array.isArray(d.an) && Array.isArray(d.bag) && Array.isArray(d.hist) && Number.isFinite(d.gold) && Number.isFinite(d.rubi)) this.d = d; } catch (e) { }
    if (!this.d) { this.d = this.novo(); this.grava(); }
    return this.d;
  },
  grava() { Store.set(this.KEY, JSON.stringify(this.d)); },
  arred(n) { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1)); return Math.max(1, Math.round(n / p) * p); },
  // preço de referência. Gold: 5 vezes o que o jogo paga pela peça. Rubi: número inventado só para o teste
  ref(it, m = 'gold') { return Math.max(this.MIN, m === 'rubi' ? Math.round([2, 5, 12, 40, 120][it.r] * (1 + it.t / 13)) : this.arred(Gear.sellValue(it) * 5)); },
  valor(p, m) { return `${fmtTudo(p)} ${m === 'rubi' ? (p === 1 ? 'Rubi' : 'Rubis') : 'de Gold'}`; },
  taxa(p) { return Math.ceil(p * this.TAXA / 100); },
  anota(tx) { this.d.hist.unshift({ em: Date.now(), tx }); this.d.hist.length = Math.min(40, this.d.hist.length); },

  // ---------- online (com conta) ----------
  peca2(i) { const [main, ...aff] = i.atributos; return { id: i.id, slot: i.peca, cls: i.classe || undefined, r: i.r, t: i.t, main, aff, up: i.forja, spent: i.gasto, name: (GEAR_SLOTS[i.peca] || GEAR_FUTURO[i.peca]).name }; },
  async rpc(fn, args) {
    const { data, error } = await Nuvem.cliente.rpc(fn, { p_slot: SLOT, ...args });
    if (error) throw new Error(/fetch|network/i.test(error.message) ? 'Sem conexão com o servidor' : error.message);
    return data;
  },
  // traz tudo do servidor; quieto = atualização automática, que não reclama nem apaga o preço que está sendo escrito
  async busca(quieto) {
    const cx = this.box; let j;
    try { j = await this.rpc('mercado_abrir'); } catch (e) { if (this.box === cx && !quieto) { this.falhou = true; this.diz(e.message, 1); this.pinta(); } return; }
    if (this.box !== cx || !cx) return;
    const antes = this.ultima, v = j.vendas.filter(x => x.vendi);
    this.d = {
      gold: j.gold, rubi: j.rubi, bag: j.itens.filter(i => GEAR_SLOTS[i.peca]).map(i => this.peca2(i)),
      an: j.anuncios.filter(a => GEAR_SLOTS[a.item.peca]).map(a => ({ id: a.id, it: this.peca2(a.item), m: a.moeda, preco: a.preco, vend: a.vend, meu: a.meu, minha: a.minha, em: 1 })),
      hist: j.vendas.map(x => { const n = Gear.title(this.peca2(x.item)); return { em: x.em, tx: x.vendi ? `Vendeu ${n}: recebeu ${this.valor(x.preco - x.taxa, x.moeda)} (taxa ${fmtTudo(x.taxa)})` : `Comprou ${n} por ${this.valor(x.preco, x.moeda)}` }; }),
    };
    this.falhou = this.carrega = false; this.ultima = v.length ? v[0].id : 0;
    if (antes !== null && this.ultima > antes) { this.diz(`Vendido: ${Gear.title(this.peca2(v[0].item))}`); Sfx.play('coin'); }
    if (quieto && this.aba === 'vender' && this.sel) this.saldo(); else this.pinta();
  },
  async faz(fn, args, ok) {
    if (this.ocupado) return; this.ocupado = true; this.diz('Enviando...');
    let deu = false; try { await this.rpc(fn, args); deu = true; this.diz(ok); } catch (e) { this.diz(e.message, 1); }
    this.ocupado = false;
    if (!this.box) return; if (deu && fn === 'mercado_anunciar') { this.sel = null; this.aba = 'meus'; }
    await this.busca(!deu);
  },

  // ---------- ações ----------
  compra(id) {
    const d = this.d, i = d.an.findIndex(a => a.id === id && !a.meu), a = d.an[i]; if (!a) return;
    if (this.on) return this.faz('mercado_comprar', { p_anuncio: id, p_moeda: a.m, p_preco: a.preco }, `${Gear.title(a.it)} foi para a sua mochila de teste`);
    if (d[a.m] < a.preco) return this.diz(`${this.MOEDA[a.m].nome} de teste insuficiente${a.m === 'rubi' ? 's' : ''}`, 1);
    d[a.m] -= a.preco; d.an.splice(i, 1); d.bag.push(a.it);
    this.anota(`Comprou ${Gear.title(a.it)} por ${this.valor(a.preco, a.m)}`); this.grava(); this.diz(`${Gear.title(a.it)} foi para a sua mochila de teste`);
  },
  anuncia() {
    const d = this.d, i = d.bag.findIndex(x => x.id === this.sel), it = d.bag[i], p = Math.floor(+this.box.querySelector('#mk-preco').value), m = this.moeda; if (!it) return;
    if (!(p >= this.MIN && p <= 1e12)) return this.diz(`Escreva um preço a partir de ${this.MIN}`, 1);
    if (this.on) return this.faz('mercado_anunciar', { p_item: it.id, p_moeda: m, p_preco: p }, 'Anúncio criado. Os outros jogadores já podem comprar');
    d.bag.splice(i, 1);
    // comprador de mentira: aparece entre 15 e 45 s se o preço for até o dobro da referência
    d.an.push({ id: it.id, it, m, preco: p, meu: 1, em: p <= this.ref(it, m) * 2 ? Date.now() + 15000 + Math.random() * 30000 : 0 });
    this.sel = null; this.anota(`Anunciou ${Gear.title(it)} por ${this.valor(p, m)}`); this.grava(); this.aba = 'meus'; this.diz('Anúncio criado');
  },
  cancela(id) {
    const d = this.d, i = d.an.findIndex(a => a.id === id && a.meu); if (i < 0) return;
    if (this.on) return this.faz('mercado_cancelar', { p_anuncio: id }, 'O item voltou para a mochila de teste');
    const [a] = d.an.splice(i, 1); d.bag.push(a.it); this.anota(`Cancelou o anúncio de ${Gear.title(a.it)}`); this.grava(); this.diz('O item voltou para a mochila de teste');
  },
  // compradores de mentira; true = vendeu algo
  vendas() {
    if (this.on) return false;
    const d = this.d, v = d.an.filter(a => a.meu && a.em && a.em <= Date.now()); if (!v.length) return false;
    for (const a of v) { const g = a.preco - this.taxa(a.preco); d[a.m] += g; d.an.splice(d.an.indexOf(a), 1); this.anota(`Vendeu ${Gear.title(a.it)}: recebeu ${this.valor(g, a.m)} (taxa ${fmtTudo(a.preco - g)})`); }
    this.grava(); this.diz(v.length > 1 ? `${v.length} itens vendidos` : `Vendido: ${Gear.title(v[0].it)}`); return true;
  },

  // ---------- janela ----------
  abre() {
    if (Game.mode !== 'play') return UI.toast('Entre no jogo primeiro', 'warn');
    this.fecha(); this.on = Nuvem.logado; this.d = null; this.ultima = null; this.falhou = this.ocupado = false; this.carrega = this.on;
    if (this.on) this.d = { gold: 0, rubi: 0, bag: [], an: [], hist: [] }; else this.ler();
    this.aba = 'comprar'; this.sel = this.conf = null; this.moeda = 'gold'; this.f = { q: '', m: '', cls: '', slot: '', r: '', ord: 'preco' };
    const op = L => L.map(([v, n]) => `<option value="${v}">${n}</option>`).join(''), o = this.box = document.createElement('div'); o.id = 'mercado'; o.className = 'overlay';
    o.innerHTML = `<div class="rk-box mk-box" role="dialog" aria-modal="true" aria-label="Mercado" tabindex="-1">
      <header><h2>Mercado</h2><span class="lj-teste">${this.on ? 'TESTE online: saldo e itens de teste' : 'DEMONSTRAÇÃO: entre na conta para negociar'}</span><div class="mk-gold">${Object.entries(this.MOEDA).map(([k, m]) => `${Inv.ic(m.ic)}<div><small>${m.nome} de teste</small><b id="mk-${k}"></b></div>`).join('')}</div><button class="tc-btn" data-m="x" aria-label="Fechar">✕</button></header>
      <nav>${this.ABAS.map(([k, n]) => `<button class="lj-btn" data-m="aba" data-v="${k}">${n}</button>`).join('')}</nav>
      <div class="mk-filtros"><input data-f="q" type="search" placeholder="Buscar item..." aria-label="Buscar item">
        <select data-f="m" aria-label="Moeda">${op([['', 'Rubi e Gold'], ['rubi', 'Só em Rubi'], ['gold', 'Só em Gold']])}</select>
        <select data-f="cls" aria-label="Classe">${op([['', 'Todas as classes'], ['minha', 'Só o que eu posso usar'], ...Object.entries(CLASSES).map(([k, c]) => [k, 'Arma: ' + c.name])])}</select>
        <select data-f="slot" aria-label="Peça">${op([['', 'Todas as peças'], ...Object.entries(GEAR_SLOTS).map(([k, s]) => [k, s.name])])}</select>
        <select data-f="r" aria-label="Raridade">${op([['', 'Todas as raridades'], ...RARITIES.map((r, i) => [i, r.name])])}</select>
        <select data-f="ord" aria-label="Ordem">${op([['preco', 'Menor preço'], ['caro', 'Maior preço'], ['forte', 'Mais forte'], ['nivel', 'Maior tier']])}</select></div>
      <div class="mk-lista"></div>
      <footer><span id="mk-msg" role="status"></span>${this.on ? '<button class="tc-btn" data-m="atualiza">Atualizar</button>' : '<button class="tc-btn" data-m="zera">Recomeçar o teste</button>'}</footer></div>`;
    o.addEventListener('click', e => { if (e.target === o) return this.fecha(); const b = e.target.closest('[data-m]'); if (b) this.age(b.dataset.m, b.dataset.v); });
    o.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); this.fecha(); } });
    o.addEventListener('input', e => { if (e.target.dataset.f) { this.f[e.target.dataset.f] = e.target.value; this.conf = null; this.lista(); } else if (e.target.id === 'mk-preco') this.liquido(); });
    document.getElementById('stage').appendChild(o); o.firstChild.focus({ preventScroll: true });
    this._t = setInterval(() => { if (this.on) { if (++this._n % 8 === 0 && !this.ocupado && !document.hidden) this.busca(true); return; } if (this.vendas()) { if (this.aba === 'vender') this.saldo(); else this.pinta(); } }, 1000);
    this.pinta(); if (this.on) this.busca();
  },
  fecha() { clearInterval(this._t); if (this.box) { this.box.remove(); this.box = null; } },
  diz(t, ruim) { const m = this.box && this.box.querySelector('#mk-msg'); if (m) { m.textContent = t; m.classList.toggle('ruim', !!ruim); } },
  age(a, v) {
    Sfx.play('ui');
    if (a === 'x') return this.fecha();
    if (this.ocupado) return;
    if (a === 'atualiza') { this.diz(''); return this.busca(); }
    if (a === 'aba') { this.aba = v; this.sel = null; this.diz(''); }
    if (a === 'sel') this.sel = v;
    if (a === 'moeda') this.moeda = v;
    if (a === 'anuncia') this.anuncia();
    // comprar, cancelar e recomeçar pedem um segundo clique
    if (a === 'compra' || a === 'cancela' || a === 'zera') {
      const k = a + (v || '');
      if (this.conf !== k) { this.conf = k; if (a === 'zera') this.diz('Clique de novo para apagar os dados deste teste', 1); return this.pinta(); }
      if (a === 'zera') { this.d = this.novo(); this.grava(); this.sel = null; this.diz('Teste recomeçado'); } else this[a](v);
    }
    this.conf = null; this.pinta();
  },
  saldo() { for (const k in this.MOEDA) this.box.querySelector('#mk-' + k).textContent = fmt(this.d[k]); },
  pinta() {
    if (!this.box) return; this.saldo();
    this.box.querySelectorAll('nav button').forEach(b => { const on = b.dataset.v === this.aba; b.classList.toggle('verde', on); b.setAttribute('aria-pressed', on); });
    this.box.querySelector('.mk-filtros').classList.toggle('hidden', this.aba !== 'comprar'); this.lista();
  },
  item(it) {
    const c = RARITIES[it.r], ok = Gear.serve(it), bom = ok && Gear.score(it) > Gear.score(Gear.ensure().equip[it.slot]);
    return `<div class="mk-ic" style="--rc:${c.color}">${Inv.ic(ITENS_ARTE.gear(it))}</div><div class="mk-nm"><b style="color:${c.color}">${Gear.title(it)}</b>${bom ? ' <em>melhor que o seu</em>' : ''}
      <small>${c.name} · ${GEAR_SLOTS[it.slot].name}${it.cls ? ` · <span class="${ok ? '' : 'nao'}">${CLASSES[it.cls].name}</span>` : ''} · Tier ${it.t}</small>
      <small>${Object.entries(Gear.stats(it)).map(([k, v]) => GEAR_STATS[k].fmt(v)).join(' · ')}</small></div>`;
  },
  preco(a) { return `<div class="mk-pr ${a.m}" title="${this.valor(a.preco, a.m)}">${Inv.ic(this.MOEDA[a.m].ic)}<b>${fmt(a.preco)}</b></div>`; },
  lista() {
    const el = this.box.querySelector('.mk-lista'), d = this.d, vazio = t => `<p class="mk-vazio">${t}</p>`;
    if (this.carrega) { el.innerHTML = vazio(this.falhou ? 'Não deu para abrir o Mercado. Clique em Atualizar.' : 'Carregando...'); return; }
    if (this.aba === 'comprar') {
      const f = this.f, q = f.q.trim().toLowerCase();
      const L = d.an.filter(a => !a.meu && (!f.m || a.m === f.m) && (!q || Gear.title(a.it).toLowerCase().includes(q)) && (!f.cls || (f.cls === 'minha' ? Gear.serve(a.it) : a.it.cls === f.cls)) && (!f.slot || a.it.slot === f.slot) && (f.r === '' || a.it.r === +f.r));
      // por preço, as moedas não se misturam: primeiro os anúncios em Rubi, depois os em Gold
      const mo = (a, b) => (a.m === 'rubi' ? 0 : 1) - (b.m === 'rubi' ? 0 : 1);
      L.sort({ preco: (a, b) => mo(a, b) || a.preco - b.preco, caro: (a, b) => mo(a, b) || b.preco - a.preco, forte: (a, b) => Gear.score(b.it) - Gear.score(a.it), nivel: (a, b) => b.it.t - a.it.t }[f.ord]);
      el.innerHTML = L.map(a => { const c = this.conf === 'compra' + a.id, tem = d[a.m] >= a.preco && !a.minha; return `<div class="mk-li">${this.item(a.it)}<small class="mk-vd">${Notas.esc(a.vend)}</small>${this.preco(a)}<button class="lj-btn ${c ? 'verde' : ''}" data-m="compra" data-v="${a.id}" ${tem ? '' : 'disabled'}>${a.minha ? 'Sua conta' : !tem ? 'Sem saldo' : c ? 'Confirmar' : 'Comprar'}</button></div>`; }).join('') || vazio(this.on && !d.an.some(a => !a.meu) ? 'Ninguém está vendendo nada agora. Anuncie um item na aba Vender.' : 'Nenhum anúncio com esses filtros.');
    } else if (this.aba === 'vender') {
      const it = d.bag.find(x => x.id === this.sel);
      el.innerHTML = (it ? `<div class="mk-venda"><div class="mk-li">${this.item(it)}</div><div class="mk-moeda"><small>Receber em</small>${Object.entries(this.MOEDA).map(([k, m]) => `<button class="lj-btn ${k === this.moeda ? 'verde' : ''}" data-m="moeda" data-v="${k}" aria-pressed="${k === this.moeda}">${Inv.ic(m.ic)}${m.nome}</button>`).join('')}</div><label>Preço em ${this.MOEDA[this.moeda].nome} <input id="mk-preco" type="number" min="${this.MIN}" max="1000000000000" value="${this.ref(it, this.moeda)}"></label><span id="mk-liq"></span><button class="lj-btn verde" data-m="anuncia">Anunciar</button></div>` : '') +
        (d.bag.map(x => `<div class="mk-li">${this.item(x)}<button class="lj-btn" data-m="sel" data-v="${x.id}" ${x === it ? 'disabled' : ''}>${x === it ? 'Escolhido' : 'Vender'}</button></div>`).join('') || vazio('Sua mochila de teste está vazia. Compre algo na aba Comprar.'));
      if (it) this.liquido();
    } else if (this.aba === 'meus') {
      el.innerHTML = d.an.filter(a => a.meu).map(a => { const c = this.conf === 'cancela' + a.id; return `<div class="mk-li">${this.item(a.it)}<small class="mk-vd">${a.em ? 'À venda' : 'Caro demais: ninguém compra'}</small>${this.preco(a)}<button class="lj-btn" data-m="cancela" data-v="${a.id}">${c ? 'Confirmar' : 'Cancelar'}</button></div>`; }).join('') || vazio('Você não tem anúncios. Use a aba Vender.');
    } else el.innerHTML = d.hist.map(h => `<div class="mk-h"><small>${new Date(h.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small> ${h.tx}</div>`).join('') || vazio('Nada comprado nem vendido ainda.');
  },
  liquido() {
    const p = Math.floor(+this.box.querySelector('#mk-preco').value) || 0, t = this.taxa(p);
    this.box.querySelector('#mk-liq').innerHTML = p >= this.MIN ? `Taxa de ${this.TAXA}%: ${fmtTudo(t)}<br><b>Você recebe ${this.valor(p - t, this.moeda)}</b>` : `Preço a partir de ${this.MIN}`;
  },
  build() {
    const pg = document.querySelector('#p-admin [data-page="rec"]'); if (!pg) return;
    const f = document.createElement('fieldset'); f.innerHTML = '<legend>Mercado (teste)</legend><div class="ad-row"><button class="ad-btn gold">Abrir o Mercado</button></div><div class="ad-note">Com a conta conectada, dá para vender e comprar de outros jogadores, com saldo e itens de teste. Não mexe no seu personagem.</div>';
    f.querySelector('button').addEventListener('click', e => { e.currentTarget.blur(); this.abre(); }); pg.prepend(f);
  },
};
Mercado.build();
