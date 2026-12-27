// ============================================================
//  Janela Status (pedido do Sato em 2026-12-19): Sua build · Atributos · Comparativo.
//  Só mostra e compra: custo, teto e efeito vêm de ATTRS (js/rooms.js) e Stats (js/game.js), sem conta nova.
//  A tela é montada uma vez e depois só os textos mudam, para um clique nunca se perder no redesenho.
// ============================================================
const Status = {
  sel: 'for', // atributo no comparativo
  qtd: 1,     // 1, ou 5 = até +5
  trava: 0,   // até quando o Confirmar ignora cliques depois de uma compra (clique duplo)
  aviso: '',
  MAIS: 5,
  ICONE: { for: 'arm', agi: 'swirl', pre: 'target', vit: 'heart', esp: 'spark', frt: 'clover', sab: 'bookblue' },

  // os 7 valores do rodapé antigo e os que vieram com as peças novas
  BUILD: [
    ['Dano', () => Stats.dmg(), v => fmt(v)],
    ['Crítico', () => Stats.crit(), v => (v * 100).toFixed(1).replace('.', ',') + '%'],
    ['Bloqueio', () => Stats.block(), v => (v * 100).toFixed(0) + '%'],
    ['Recarga', () => Stats.atkCD(), v => fmt(v)],
    ['Vida', () => Stats.maxHp(), v => fmt(v)],
    ['Gold', () => Stats.fragMult(), v => 'x' + v.toFixed(2).replace('.', ',')],
    ['XP', () => Stats.xpMult(), v => 'x' + v.toFixed(2).replace('.', ',')],
    ['Golpe comum', () => Stats.golpe(), v => 'x' + v.toFixed(2).replace('.', ',')],
    ['Defesa', () => Stats.defesa(), v => '-' + (v * 100).toFixed(1).replace('.', ',') + '% de dano'],
    ['Habilidades', () => Skills.forca(), v => 'x' + v.toFixed(2).replace('.', ',')],
  ],
  // valor real que cada atributo muda: linha do BUILD, como escrever a diferença
  EFEITO: {
    for: [0, d => `${fmt(d)} de dano`], agi: [3, d => `${fmt(d)} de recarga`], pre: [1, d => (d * 100).toFixed(1).replace('.', ',') + '% de crítico'],
    vit: [4, d => `${fmt(d)} de vida`], frt: [5, d => d.toFixed(2).replace('.', ',') + ' em Gold'], sab: [6, d => d.toFixed(2).replace('.', ',') + ' em XP'],
    esp: [9, d => (d * 100).toFixed(0) + '% de força nas habilidades'],
  },

  // ---------- contas ----------
  // nível guardado no save. Dado estragado vira erro na tela, nunca um zero disfarçado
  nivel(id) {
    const v = S.attr ? S.attr[id] : undefined;
    if (v === undefined) return 0;
    return Number.isInteger(v) && v >= 0 ? v : null;
  },
  // roda fn como se o atributo estivesse no nível v (as fórmulas são as do jogo)
  como(id, v, fn) {
    const tinha = id in S.attr, era = S.attr[id];
    S.attr[id] = v;
    try { return fn(); } finally { if (tinha) S.attr[id] = era; else delete S.attr[id]; }
  },
  // compra que o comparativo mostra: n pontos, respeitando teto e saldo (no mínimo 1, para mostrar quanto falta)
  plano(id = this.sel, qtd = this.qtd) {
    const a = ATTRS.find(x => x.id === id), de = this.nivel(id);
    if (de === null) return { a, erro: true };
    let n = 0, custo = 0;
    while (n < qtd && !(a.max !== undefined && de + n >= a.max)) {
      const c = this.como(id, de + n, () => Stats.attrCost(a));
      if (!Number.isFinite(c)) return { a, erro: true };
      if (n && custo + c > S.frags) break;
      custo += c; n++;
    }
    return { a, de, n, custo, maximo: !n, falta: Math.max(0, custo - S.frags) };
  },

  // ---------- montagem ----------
  ic(n) { return Inv.ic(n); },
  init() {
    const P = $('p-status'); if (!P) return;
    $('st-los').innerHTML = this.ic('frag');
    $('st-build').innerHTML = this.BUILD.map(([n], i) => `<div><dt>${n}</dt><dd data-b="${i}"></dd></div>`).join('');
    $('status-list').innerHTML = ATTRS.map(a => `<div class="st-card" data-sel="${a.id}" tabindex="0" role="group" aria-label="${a.name}">
      <span class="st-ic">${this.ic(this.ICONE[a.id])}</span>
      <div class="st-tx"><b>${a.name}</b> <span class="st-nv"></span><small>${a.desc}</small><div class="st-ef"><span></span>${a.max !== undefined ? '<i class="st-bar"><i></i></i>' : ''}</div></div>
      <button class="st-buy" data-attr="${a.id}" title="Shift+clique: até +5">${this.ic('frag')}<span></span></button></div>`).join('');
    $('st-comp').innerHTML = `<div class="st-ct"><span class="st-ic" id="st-cic"></span><b id="st-cn"></b><span id="st-cv"></span></div>
      <div class="st-q" role="group" aria-label="Quantidade"><button data-q="1">+1</button><button data-q="5">até +5</button></div>
      <div id="st-cd"><div class="st-ln"><span id="st-an"></span><b id="st-a"></b></div><i class="st-bar g"><i id="st-ab"></i></i>
        <div class="st-ln"><span id="st-dn"></span><b id="st-d"></b></div><i class="st-bar g v"><i id="st-db"></i></i><div class="st-dif" id="st-dif"></div></div>
      <p class="st-nota" id="st-nota"></p>
      <div id="st-cc"><div class="st-ln">${this.ic('frag')}<span>Custo</span><b id="st-custo"></b></div><div class="st-ln">${this.ic('frag')}<span id="st-sn"></span><b id="st-saldo"></b></div></div>
      <p class="st-msg" id="st-msg" role="status"></p>
      <button class="st-ok" id="st-ok" data-ok>Confirmar compra</button><button class="st-no" data-no>Cancelar</button>`;
    P.addEventListener('click', e => {
      const t = e.target.closest('[data-attr],[data-q],[data-ok],[data-no],[data-sel]'); if (!t || t.disabled) return;
      const d = t.dataset;
      if (d.attr) { if (this.nivel(d.attr) !== null) { addAttr(d.attr, e.shiftKey ? this.MAIS : 1); writeSave(); this.aviso = ''; } }
      else if ('ok' in d) this.confirma(e.detail > 1);
      else if ('no' in d) { this.qtd = 1; this.aviso = 'Nada foi comprado.'; Sfx.play('ui'); }
      else if (d.q) { this.qtd = +d.q; this.aviso = ''; Sfx.play('ui'); }
      else { this.escolhe(d.sel, e.shiftKey ? this.MAIS : 1); return; }
      this.render(); UI.renderStatus();
    });
    // teclado: Enter e Espaço acionam o que está em foco, sem abrir o chat nem pular
    P.addEventListener('keydown', e => {
      if (e.key === 'Tab') return e.stopPropagation();
      if (e.target === P || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.stopPropagation();
      if (e.repeat) return e.preventDefault(); // segurar Enter não compra de novo
      if (e.target.dataset.sel) { e.preventDefault(); this.escolhe(e.target.dataset.sel, e.shiftKey ? this.MAIS : 1); }
    });
    addEventListener('resize', () => setTimeout(() => this.coloca(), 60));
  },
  escolhe(id, qtd) {
    this.sel = id; this.qtd = qtd; this.aviso = ''; Sfx.play('ui'); this.render();
    if ($('p-status').offsetWidth <= 700) $('st-comp').scrollIntoView({ block: 'nearest' }); // colunas empilhadas: mostra o comparativo
  },

  // ---------- compra pelo comparativo ----------
  confirma(duplo) {
    if (duplo || performance.now() < this.trava) return;
    const m = this.mostrado, p = this.plano();
    // vale só o que estava escrito na tela: se o automático comprou no meio do caminho, não cobra
    if (!m || p.erro || p.a.id !== m.id || p.de !== m.de || p.n !== m.n || p.custo !== m.custo) { this.aviso = 'Os valores mudaram. Nada foi cobrado: confira e confirme de novo.'; Sfx.play('ui'); return; }
    if (!p.n || p.falta) { this.aviso = 'Gold insuficiente. Nada foi cobrado.'; return; }
    if (!addAttr(m.id, m.n)) { this.aviso = 'A compra não foi feita. Nada foi cobrado.'; return; }
    writeSave();
    this.trava = performance.now() + 600; this.aviso = `${p.a.name} +${m.n} por ${fmt(m.custo)} Gold.`;
    setTimeout(() => this.render(), 620);
  },

  // ---------- desenho ----------
  render() {
    if (!UI.visible('p-status')) return;
    const P = $('p-status'), put = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    put($('st-points'), Number.isFinite(S.frags) ? fmt(S.frags) : 'Erro no saldo');
    $('attrauto').checked = !!S.attrAuto;
    let can = 0;
    for (const a of ATTRS) {
      const c = P.querySelector(`[data-sel="${a.id}"]`), p = this.plano(a.id, 1), b = c.querySelector('.st-buy'), ok = !p.erro && !p.maximo && !p.falta;
      if (ok) can++;
      c.classList.toggle('sel', a.id === this.sel);
      put(c.querySelector('.st-nv'), p.erro ? 'Erro' : p.de + (a.max !== undefined ? '/' + a.max : ''));
      const ef = c.querySelector('.st-ef > span'); put(ef, p.erro ? 'Erro: nível inválido no save' : a.semEfeito || a.eff(p.de));
      ef.className = p.erro ? 'ruim' : a.semEfeito ? 'sem' : '';
      const bar = c.querySelector('.st-bar > i'); if (bar) bar.style.width = (p.erro ? 0 : Math.min(100, p.de / a.max * 100)) + '%';
      b.disabled = !ok; b.classList.toggle('max', !!p.maximo); put(b.querySelector('span'), p.erro ? 'Erro' : p.maximo ? 'Máximo' : fmt(p.custo));
    }
    put($('st-can'), `${can} ${can === 1 ? 'compra acessível' : 'compras acessíveis'}`); $('st-can').classList.toggle('zero', !can);
    for (const [i, [, f, t]] of this.BUILD.entries()) put(P.querySelector(`[data-b="${i}"]`), this.valor(f, t));
    this.comparativo(put);
  },
  valor(f, t) { const v = f(); return Number.isFinite(v) ? t(v) : 'Sem dados ainda'; },
  comparativo(put) {
    const p = this.plano(), a = p.a, ok = $('st-ok'), ef = this.EFEITO[a.id], vis = (id, v) => $(id).classList.toggle('hidden', !v);
    if (this._ic !== a.id) { this._ic = a.id; $('st-cic').innerHTML = this.ic(this.ICONE[a.id]); }
    put($('st-cn'), a.name);
    put($('st-cv'), p.erro ? 'Erro' : p.maximo ? String(p.de) : `${p.de} → ${p.de + p.n}`);
    for (const b of $('st-comp').querySelectorAll('[data-q]')) { const on = +b.dataset.q === this.qtd; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.disabled = !!(p.erro || p.maximo); }
    const compra = !p.erro && !p.maximo; let nota = '';
    vis('st-cc', compra); vis('st-cd', compra && !a.semEfeito);
    if (p.erro) nota = 'O nível deste atributo está inválido no save. A compra fica bloqueada.';
    else if (p.maximo) nota = 'Este atributo já está no máximo.';
    else if (a.semEfeito) nota = a.semEfeito + '. Comprar este atributo não muda nada no personagem hoje.';
    else {
      const [nome, f, t] = this.BUILD[ef[0]], x = f(), y = this.como(a.id, p.de + p.n, f);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        const d = y - x, m = Math.max(x, y) || 1;
        put($('st-a'), t(x)); put($('st-d'), t(y));
        $('st-ab').style.width = x / m * 100 + '%'; $('st-db').style.width = y / m * 100 + '%';
        put($('st-dif'), Math.abs(d) < 1e-9 ? 'Sem mudança: já está no limite do jogo' : (d > 0 ? '+' : '-') + ef[1](Math.abs(d)));
        put($('st-an'), nome + ' antes'); put($('st-dn'), nome + ' depois');
        if (a.id === 'agi') nota = 'Recarga menor = golpes mais rápidos';
        if (a.id === 'esp') { const c = v => [Skills.def(), Skills.def2()].filter(Boolean).map((k, i) => `${'QE'[i]} ${this.como('esp', v, () => Skills.custo(k))}`).join(' e '); nota = `Custo de Mana: ${c(p.de)} → ${c(p.de + p.n)}`; }
        if (a.id === 'frt') { const l = v => Math.round(this.como('frt', v, () => Stats.luck()) * 100); nota = `Chance de virem em dobro: ${l(p.de)}% → ${l(p.de + p.n)}%`; }
      } else { vis('st-cd', false); nota = 'Sem dados ainda'; }
    }
    put($('st-nota'), nota);
    if (compra) { put($('st-custo'), fmt(p.custo)); put($('st-sn'), p.falta ? 'Faltam' : 'Saldo depois'); put($('st-saldo'), fmt(p.falta || S.frags - p.custo)); $('st-saldo').classList.toggle('ruim', !!p.falta); }
    const travado = performance.now() < this.trava;
    put(ok, travado ? 'Comprado!' : p.maximo ? 'Máximo' : 'Confirmar compra');
    ok.disabled = travado || !compra || p.falta > 0;
    put($('st-msg'), compra && p.falta && !travado ? 'Gold insuficiente.' : this.aviso);
    this.mostrado = compra ? { id: a.id, de: p.de, n: p.n, custo: p.custo } : null;
  },

  // ---------- lugar na tela ----------
  abriu() { this.qtd = 1; this.aviso = ''; this.render(); this.coloca(); },
  // no meio, embaixo da barra de atalhos, e sem passar do fim da tela
  coloca(p = $('p-status')) { // a janela Hunts usa a mesma conta
    if (!p || p.classList.contains('hidden')) return;
    if (document.body.classList.contains('small')) { p.style.maxHeight = ''; return; }
    const st = $('stage').getBoundingClientRect(), nav = $('navbar'), b = nav.offsetTop + nav.offsetHeight + 8, esc = parseFloat(p.style.scale) || 1;
    if (!(UI.layout[p.id] || {}).pos) {
      p.style.right = 'auto'; p.style.transform = p.style.translate = 'none'; p.style.transformOrigin = 'top left';
      p.style.left = Math.max(4, (st.width - p.offsetWidth * esc) / 2) + 'px';
      p.style.maxHeight = 'none';
      p.style.top = (b < st.height / 2 && b + p.offsetHeight * esc + 8 <= st.height ? b : 8) + 'px'; // tela baixa: sobe por cima da barra de atalhos
    }
    p.classList.toggle('sobre', !(UI.layout[p.id] || {}).pos && parseFloat(p.style.top) < b); // por cima da barra de atalhos, não embaixo dela
    p.style.maxHeight = Math.max(240, (st.height - parseFloat(p.style.top) - 8) / esc) + 'px';
  },
};
