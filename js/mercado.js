'use strict';
// ============================================================
//  Mercado entre jogadores (pedido do Sato, 2026-12-27; valendo desde a versão 2026-12-27-20). Botão na barra de cima; precisa de conta.
//  Um jogador anuncia um item da mochila e outro compra, em Gold ou Rubi (funções mercado_* no banco).
//  - Só dá para vender item que veio do servidor: o que caiu em hunt com a conta conectada (it.sv) ou foi comprado aqui (it.mk).
//  - Gold: carteira do personagem, no servidor (js/ouro.js): sai de quem compra e entra em quem vende na mesma operação. Rubi: carteira da conta.
//  - Anéis (2026-12-27): os sorteados pelo servidor (r.sv, js/rings.js) e os comprados aqui (r.mk).
//  S.mk guarda o que já foi acertado com o servidor: { tem: [itens comprados que estão comigo], pg: [vendas já pagas ou recebidas],
//  an: [anéis do servidor comigo], fora: [anéis descartados], tg: gasto em transformações, tgS: tg já avisado, cob: invocações já descontadas }
// ============================================================
const Mercado = {
  TAXA: 10, MIN: 2,
  MOEDA: { gold: { nome: 'Gold', ic: 'frag' }, rubi: { nome: 'Rubis', ic: 'ruby' } },
  ABAS: [['comprar', 'Comprar'], ['vender', 'Vender'], ['meus', 'Meus anúncios'], ['hist', 'Histórico']],
  box: null, aba: 'comprar', f: null, sel: null, conf: null, _t: 0, _n: 0,

  arred(n) { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1)); return Math.max(1, Math.round(n / p) * p); },
  // preço de referência. Gold: 5 vezes o que o jogo paga pela peça. Rubi: número provisório
  ref(it, m = 'gold') { if (it.slot === 'anel') return (m === 'rubi' ? [2, 6, 25, 120] : [20000, 60000, 250000, 1500000])[it.r]; return Math.max(this.MIN, m === 'rubi' ? Math.round([2, 5, 12, 40, 120][it.r] * (1 + it.t / 13)) : this.arred(Gear.sellValue(it) * 5)); },
  valor(p, m) { return `${fmtTudo(p)} ${m === 'rubi' ? (p === 1 ? 'Rubi' : 'Rubis') : 'de Gold'}`; },
  taxa(p) { return Math.ceil(p * this.TAXA / 100); },

  // ---------- online (com conta) ----------
  tipo(p) { return p === 'anel' || !!GEAR_SLOTS[p]; },
  nome(it) { return it.slot === 'anel' ? Rings.name(it) : Gear.title(it); },
  rar(it) { return it.slot === 'anel' ? RING_RARITIES[it.r] : RARITIES[it.r]; },
  nivel(it) { return it.slot === 'anel' ? [0, 1, 3, 4][it.r] : it.r; }, // posição em RARITIES, para o filtro
  nota(it) { return it.slot === 'anel' ? 10 + it.r * 20 : Gear.score(it); },
  peca2(i) { if (i.peca === 'anel') return { id: i.id, slot: 'anel', el: i.el, r: i.r, t: 0 }; const [main, ...aff] = i.atributos; return { id: i.id, slot: i.peca, cls: i.classe || undefined, r: i.r, t: i.t, main, aff, up: i.forja, spent: i.gasto, name: (GEAR_SLOTS[i.peca] || GEAR_FUTURO[i.peca]).name }; },
  async rpc(fn, args) {
    const { data, error } = await Nuvem.cliente.rpc(fn, { p_slot: SLOT, ...args });
    if (error) throw new Error(/fetch|network/i.test(error.message) ? 'Sem conexão com o servidor' : error.message);
    return data;
  },
  // busca no servidor só o que mudou desde a última vez (consumo menor, 2026-12-27). soMeu = sem a lista de anúncios dos outros
  c: null,
  async puxa(soMeu) {
    const k = Nuvem.uid + '|' + SLOT, c = this.c && this.c.k === k ? this.c : this.c = { k, n: null, marca: null, meu: null, an: new Map() };
    const j = await this.rpc('mercado_ver', { p_desde: soMeu ? -1 : c.n, p_marca: c.marca });
    if (!soMeu) { if (j.todos) c.an.clear(); for (const id of j.sairam) c.an.delete(id); for (const a of j.anuncios) c.an.set(a.id, a); c.n = j.n; }
    if (j.meu) { c.meu = j.meu; c.marca = j.marca; }
    return { ...c.meu, anuncios: [...c.meu.anuncios, ...c.an.values()], mudou: !!(j.meu || j.todos || j.sairam.length || j.anuncios.length) };
  },
  mk() { if (!S.mk || typeof S.mk !== 'object' || !Array.isArray(S.mk.tem) || !Array.isArray(S.mk.pg)) S.mk = { tem: [], pg: [] }; const m = S.mk; for (const k of ['an', 'fora']) if (!Array.isArray(m[k])) m[k] = []; for (const k of ['tg', 'tgS', 'cob']) m[k] = +m[k] || 0; return m; },
  // acerta o personagem com o que o servidor diz: entrega o que é dele, cobra as compras e soma as vendas. Repetir não muda nada
  acerta(j) {
    const m = this.mk(), g = Gear.ensure(), todos = () => [...Object.values(g.equip), ...g.bag].filter(Boolean), igual = i => JSON.stringify([i.peca, i.r, i.t, i.atributos]);
    // anunciado: não está mais na mochila (a resposta pode ter se perdido no caminho)
    const RG = Rings.ensure();
    for (const a of j.anuncios) if (a.meu && a.item.peca === 'anel') { const q = [a.item.id, a.item.num]; m.tem = m.tem.filter(n => n !== q[0]); m.an = m.an.filter(n => !q.includes(n)); RG.list = RG.list.filter(r => { const fora = r.mk === q[0] || (r.sv && r.sv === q[1]); if (fora && RG.eq === r.id) RG.eq = null; return !fora; }); }
    for (const a of j.anuncios) if (a.meu && a.item.peca !== 'anel') { m.tem = m.tem.filter(n => n !== a.item.id); const k = igual(a.item), x = g.bag.findIndex(i => i.mk === a.item.id || (i.sv && JSON.stringify([i.slot, i.r, i.t, [i.main, ...i.aff]]) === k)); if (x >= 0) g.bag.splice(x, 1); }
    const saiu = m.tem.filter(n => j.itens.some(i => i.id === n && i.peca !== 'anel') && !todos().some(i => i.mk === n));
    for (const i of j.itens) {
      if (m.tem.includes(i.id) || !this.tipo(i.peca)) continue;
      const v = j.vendas.find(x => !x.vendi && x.item.id === i.id && !m.pg.includes(x.id));
      if (v) { m.pg.push(v.id); if (v.moeda === 'gold' && !Ouro.vale()) S.frags = Math.max(0, S.frags - v.preco); }
      if (i.peca === 'anel') { m.tem.push(i.id); m.an.push(i.id); RG.list.push({ id: RG.seq++, el: i.el, r: i.r, mk: i.id }); continue; }
      const it = { ...this.peca2(i), id: g.seq++, mk: i.id }; if (!it.cls) delete it.cls; if (!it.up) { delete it.up; delete it.spent; } it.name = ITENS_ARTE.nome(it);
      m.tem.push(i.id); g.bag.push(it);
    }
    let ouro = 0; for (const v of j.receber) if (!m.pg.includes(v.id)) { m.pg.push(v.id); ouro += v.gold; }
    if (ouro) { if (Ouro.vale()) Ouro.pede(); else S.frags += ouro; UI.toast(`Venda no Mercado: +◆ ${fmt(ouro)} Gold`, 'gold'); Sfx.play('coin'); }
    m.pg = m.pg.slice(-200); m.tem = m.tem.filter(n => !saiu.includes(n)); writeSave(); UI.full = UI.dirty = true;
    if (j.receber.length) this.rpc('mercado_recebi', { p_vendas: j.receber.map(v => v.id) }).catch(() => { });
    if (saiu.length && Ouro.vale()) m.tem.push(...saiu); // a venda ainda vai chegar lá (js/ouro.js)
    else if (saiu.length) this.rpc('mercado_sairam', { p_itens: saiu }).catch(() => { m.tem.push(...saiu); });
  },
  // ao entrar na hunt e a cada renovação da caçada (js/caca-servidor.js): recebe as vendas sem precisar abrir o Mercado
  async sync() { const s = SLOT; if (this.box || this.ocupado) return; try { const j = await this.puxa(true); if (SLOT === s && Game.mode !== 'title' && !this.box) this.acerta(j); await Rings.sync(); } catch (e) { console.warn('Mercado:', e.message); } },
  // itens da mochila que podem ser anunciados
  vendaveis() { const fav = Inv.favs(); return Gear.ensure().bag.filter(i => (i.sv || i.mk) && GEAR_SLOTS[i.slot] && !fav['g:' + i.id]).reverse().concat(this.aneis().filter(x => !fav['ring:' + x.anel.id])); },
  aneis() { const R = Rings.ensure(); return R.list.filter(r => (r.sv || r.mk) && r.id !== R.eq).map(r => ({ id: 'r' + r.id, slot: 'anel', el: r.el, r: r.r, t: 0, anel: r })).sort((a, b) => b.r - a.r); },
  // traz tudo do servidor; quieto = atualização automática, que não reclama nem apaga o preço que está sendo escrito
  async busca(quieto) {
    const cx = this.box, s = SLOT; let j;
    try { j = await this.puxa(); } catch (e) { if (this.box === cx && !quieto) { this.falhou = true; this.diz(e.message, 1); this.pinta(); } return; }
    if (this.box !== cx || !cx || SLOT !== s) return;
    if (quieto && !j.mudou && !this.carrega) return;
    this.acerta(j);
    this.d = {
      rubi: j.rubi, bag: this.vendaveis(),
      an: j.anuncios.filter(a => this.tipo(a.item.peca)).map(a => ({ id: a.id, it: this.peca2(a.item), m: a.moeda, preco: a.preco, vend: a.vend, meu: a.meu, minha: a.minha })),
      hist: j.vendas.map(x => { const n = this.nome(this.peca2(x.item)); return { em: x.em, tx: x.vendi ? `Vendeu ${n}: recebeu ${this.valor(x.preco - x.taxa, x.moeda)} (taxa ${fmtTudo(x.taxa)})` : `Comprou ${n} por ${this.valor(x.preco, x.moeda)}` }; }),
    };
    this.falhou = this.carrega = false;
    if (quieto && this.aba === 'vender' && this.sel) this.saldo(); else this.pinta();
  },
  async faz(fn, args, ok) {
    if (this.ocupado) return; this.ocupado = true; this.diz('Enviando...');
    let deu = false; try { if (!await Ouro.descarrega()) throw new Error('Sem conexão com o servidor. Tente de novo'); await this.rpc(fn, args); deu = true; Ouro.pede(); this.diz(ok); } catch (e) { this.diz(e.message, 1); }
    this.ocupado = false;
    if (deu && fn === 'mercado_anunciar') { this.sel = null; this.aba = 'meus'; }
    if (!this.box) return this.sync();
    await this.busca(!deu);
  },

  // ---------- ações ----------
  compra(id) {
    const a = this.d.an.find(x => x.id === id && !x.meu); if (!a) return;
    if (a.it.slot === 'anel') { if (Rings.ensure().list.length >= RING_MAX) return this.diz(`Bolsa de anéis cheia (${RING_MAX}). Desfaça ou venda alguns.`, 1); }
    else if (Gear.ensure().bag.length >= GEAR_BAG_MAX) return this.diz('Sua mochila está cheia. Venda algo antes.', 1);
    if (this.tenho(a.m) < a.preco) return this.diz(`${this.MOEDA[a.m].nome} insuficiente${a.m === 'rubi' ? 's' : ''}`, 1);
    this.faz('mercado_comprar', { p_anuncio: id, p_moeda: a.m, p_preco: a.preco }, `${this.nome(a.it)} foi para a sua mochila`);
  },
  anuncia() {
    const it = this.escolhido(), p = Math.floor(+this.box.querySelector('#mk-preco').value); if (!it) return;
    if (!(p >= this.MIN && p <= 1e12)) return this.diz(`Escreva um preço a partir de ${this.MIN}`, 1);
    this.faz('mercado_anunciar', { p_item: String(it.anel ? it.anel.mk || 'a' + it.anel.sv : it.mk || it.sv), p_moeda: this.moeda, p_preco: p, p_forja: it.up || 0, p_gasto: Math.round(it.spent || 0) }, 'Anúncio criado. Os outros jogadores já podem comprar');
  },
  cancela(id) { this.faz('mercado_cancelar', { p_anuncio: id }, 'O item voltou para a sua mochila'); },
  tenho(m) { return m === 'rubi' ? this.d.rubi : S.frags; },
  escolhido() { return [...Gear.ensure().bag, ...this.aneis()].find(x => String(x.id) === this.sel); },

  // ---------- janela ----------
  abre() {
    if (Game.mode !== 'play') return UI.toast('Entre no jogo primeiro', 'warn');
    if (!Nuvem.logado) return UI.toast('Entre na sua conta, na tela inicial, para usar o Mercado', 'warn');
    this.fecha(); this.falhou = this.ocupado = false; this.carrega = true; this.d = { rubi: 0, bag: [], an: [], hist: [] };
    this.aba = 'comprar'; this.sel = this.conf = null; this.moeda = 'gold'; this.f = { q: '', m: '', cls: '', slot: '', r: '', ord: 'preco' };
    const op = L => L.map(([v, n]) => `<option value="${v}">${n}</option>`).join(''), o = this.box = document.createElement('div'); o.id = 'mercado'; o.className = 'overlay';
    o.innerHTML = `<div class="rk-box mk-box" role="dialog" aria-modal="true" aria-label="Mercado" tabindex="-1">
      <header><h2>Mercado</h2><div class="mk-gold">${Object.entries(this.MOEDA).map(([k, m]) => `${Inv.ic(m.ic)}<div><small>${m.nome}</small><b id="mk-${k}"></b></div>`).join('')}</div><button class="tc-btn" data-m="x" aria-label="Fechar">✕</button></header>
      <nav>${this.ABAS.map(([k, n]) => `<button class="lj-btn" data-m="aba" data-v="${k}">${n}</button>`).join('')}</nav>
      <div class="mk-filtros"><input data-f="q" type="search" placeholder="Buscar item..." aria-label="Buscar item">
        <select data-f="m" aria-label="Moeda">${op([['', 'Rubi e Gold'], ['rubi', 'Só em Rubi'], ['gold', 'Só em Gold']])}</select>
        <select data-f="cls" aria-label="Classe">${op([['', 'Todas as classes'], ['minha', 'Só o que eu posso usar'], ...Object.entries(CLASSES).map(([k, c]) => [k, 'Arma: ' + c.name])])}</select>
        <select data-f="slot" aria-label="Peça">${op([['', 'Todas as peças'], ...Object.entries(GEAR_SLOTS).map(([k, s]) => [k, s.name]), ['anel', 'Anel']])}</select>
        <select data-f="r" aria-label="Raridade">${op([['', 'Todas as raridades'], ...RARITIES.map((r, i) => [i, r.name])])}</select>
        <select data-f="ord" aria-label="Ordem">${op([['preco', 'Menor preço'], ['caro', 'Maior preço'], ['forte', 'Mais forte'], ['nivel', 'Maior tier']])}</select></div>
      <div class="mk-lista"></div>
      <footer><span id="mk-msg" role="status"></span><button class="tc-btn" data-m="atualiza">Atualizar</button></footer></div>`;
    o.addEventListener('click', e => { if (e.target === o) return this.fecha(); const b = e.target.closest('[data-m]'); if (b) this.age(b.dataset.m, b.dataset.v); });
    o.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); this.fecha(); } });
    o.addEventListener('input', e => { if (e.target.dataset.f) { this.f[e.target.dataset.f] = e.target.value; this.conf = null; this.lista(); } else if (e.target.id === 'mk-preco') this.liquido(); });
    document.getElementById('stage').appendChild(o); o.firstChild.focus({ preventScroll: true });
    this._t = setInterval(() => { this.saldo(); if (++this._n % 15 === 0 && !this.ocupado && !document.hidden) this.busca(true); }, 1000);
    this.pinta(); this.busca();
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
    // comprar e cancelar pedem um segundo clique
    if (a === 'compra' || a === 'cancela') { const k = a + v; if (this.conf !== k) { this.conf = k; return this.pinta(); } this[a](v); }
    this.conf = null; this.pinta();
  },
  saldo() { for (const k in this.MOEDA) this.box.querySelector('#mk-' + k).textContent = fmt(this.tenho(k)); },
  pinta() {
    if (!this.box) return; this.saldo();
    this.box.querySelectorAll('nav button').forEach(b => { const on = b.dataset.v === this.aba; b.classList.toggle('verde', on); b.setAttribute('aria-pressed', on); });
    this.box.querySelector('.mk-filtros').classList.toggle('hidden', this.aba !== 'comprar'); this.lista();
  },
  item(it) {
    if (it.slot === 'anel') { const c = RING_RARITIES[it.r], eq = Rings.equipped(); return `<div class="mk-ic" style="--rc:${c.color}">${Inv.ic(ITENS_ARTE.ring(it))}</div><div class="mk-nm"><b style="color:${c.color}">${Rings.name(it)}</b>${!eq || it.r > eq.r ? ' <em>melhor que o seu</em>' : ''}
      <small>${c.name} · Anel · ${RING_ELEMENTS[it.el].name} · +${Math.round(c.dmg * 100)}% de dano</small><small>${Rings.desc(it)}</small></div>`; }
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
      const L = d.an.filter(a => !a.meu && (!f.m || a.m === f.m) && (!q || this.nome(a.it).toLowerCase().includes(q)) && (!f.cls || (f.cls === 'minha' ? a.it.slot === 'anel' || Gear.serve(a.it) : a.it.cls === f.cls)) && (!f.slot || a.it.slot === f.slot) && (f.r === '' || this.nivel(a.it) === +f.r));
      // por preço, as moedas não se misturam: primeiro os anúncios em Rubi, depois os em Gold
      const mo = (a, b) => (a.m === 'rubi' ? 0 : 1) - (b.m === 'rubi' ? 0 : 1);
      L.sort({ preco: (a, b) => mo(a, b) || a.preco - b.preco, caro: (a, b) => mo(a, b) || b.preco - a.preco, forte: (a, b) => this.nota(b.it) - this.nota(a.it), nivel: (a, b) => b.it.t - a.it.t }[f.ord]);
      el.innerHTML = L.map(a => { const c = this.conf === 'compra' + a.id, tem = this.tenho(a.m) >= a.preco && !a.minha; return `<div class="mk-li">${this.item(a.it)}<small class="mk-vd">${Notas.esc(a.vend)}</small>${this.preco(a)}<button class="lj-btn ${c ? 'verde' : ''}" data-m="compra" data-v="${a.id}" ${tem ? '' : 'disabled'}>${a.minha ? 'Sua conta' : !tem ? 'Sem saldo' : c ? 'Confirmar' : 'Comprar'}</button></div>`; }).join('') || vazio(!d.an.some(a => !a.meu) ? 'Ninguém está vendendo nada agora. Anuncie um item na aba Vender.' : 'Nenhum anúncio com esses filtros.');
    } else if (this.aba === 'vender') {
      const it = this.escolhido(); d.bag = this.vendaveis();
      el.innerHTML = (it ? `<div class="mk-venda"><div class="mk-li">${this.item(it)}</div><div class="mk-moeda"><small>Receber em</small>${Object.entries(this.MOEDA).map(([k, m]) => `<button class="lj-btn ${k === this.moeda ? 'verde' : ''}" data-m="moeda" data-v="${k}" aria-pressed="${k === this.moeda}">${Inv.ic(m.ic)}${m.nome}</button>`).join('')}</div><label>Preço em ${this.MOEDA[this.moeda].nome} <input id="mk-preco" type="number" min="${this.MIN}" max="1000000000000" value="${this.ref(it, this.moeda)}"></label><span id="mk-liq"></span><button class="lj-btn verde" data-m="anuncia">Anunciar</button></div>` : '') +
        (d.bag.map(x => `<div class="mk-li">${this.item(x)}<button class="lj-btn" data-m="sel" data-v="${x.id}" ${x === it ? 'disabled' : ''}>${x === it ? 'Escolhido' : 'Vender'}</button></div>`).join('') || vazio('Nada para vender ainda. Dá para vender o que cair nas hunts a partir de agora, com a conta conectada, os anéis invocados com Fragmentos Dourados das hunts e o que você comprar aqui. Favoritos e itens equipados não aparecem.'));
      if (it) this.liquido();
    } else if (this.aba === 'meus') {
      el.innerHTML = d.an.filter(a => a.meu).map(a => { const c = this.conf === 'cancela' + a.id; return `<div class="mk-li">${this.item(a.it)}<small class="mk-vd">À venda</small>${this.preco(a)}<button class="lj-btn" data-m="cancela" data-v="${a.id}">${c ? 'Confirmar' : 'Cancelar'}</button></div>`; }).join('') || vazio('Você não tem anúncios. Use a aba Vender.');
    } else el.innerHTML = d.hist.map(h => `<div class="mk-h"><small>${new Date(h.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small> ${h.tx}</div>`).join('') || vazio('Nada comprado nem vendido ainda.');
  },
  liquido() {
    const p = Math.floor(+this.box.querySelector('#mk-preco').value) || 0, t = this.taxa(p);
    this.box.querySelector('#mk-liq').innerHTML = p >= this.MIN ? `Taxa de ${this.TAXA}%: ${fmtTudo(t)}<br><b>Você recebe ${this.valor(p - t, this.moeda)}</b>` : `Preço a partir de ${this.MIN}`;
  },
  build() { const b = document.getElementById('nav-mercado'); if (b) b.addEventListener('click', () => { Sfx.play('ui'); b.blur(); this.abre(); }); },
};
Mercado.build();
Store.del('db_mercado_teste3'); // da demonstração
