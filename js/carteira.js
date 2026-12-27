'use strict';
// ============================================================
//  Carteira de Gold no servidor, etapa 1 (ok do Sato, 2026-12-27): janela "Carteira (teste)" no ADMIN, com saldo de mentira.
//  Não lê nem muda o Gold do personagem (S.frags) nem o save. Serve para provar a base: creditar, debitar, repetir o mesmo pedido
//  e gastar sem saldo (funções carteira_teste* no banco).
//  Cada pedido leva um número único, guardado neste navegador até a resposta chegar. Se ela se perder, vai de novo com o mesmo número.
// ============================================================
const Carteira = {
  ENTRA: ['chefe', 'tarefa', 'hunt', 'venda', 'admin'], SAI: ['forja', 'status', 'poção', 'mercado compra', 'admin'],
  box: null, d: null, ocupado: false, provas: [], ultimo: null, cai: false,
  chave() { return 'db_carteira_pedido_' + Nuvem.uid + '_' + SLOT; },
  novo(origem, valor) { return { p_pedido: CacaServidor.numero(), p_origem: origem, p_valor: valor }; },
  async rpc(fn, a) {
    const { data, error } = await Nuvem.cliente.rpc(fn, { p_slot: this.slot, ...a });
    if (error) throw new Error(/fetch|network/i.test(error.message) ? 'Sem conexão' : error.message);
    return data;
  },
  // guarda o pedido, manda e só esquece quando souber o que aconteceu com ele
  async manda(p) {
    const k = this.k; Store.set(k, JSON.stringify(p)); this.ultimo = p;
    let r; try { r = await this.rpc('carteira_teste', p); } catch (e) { if (e.message !== 'Sem conexão') Store.del(k); throw e; }
    if (this.cai) { this.cai = false; throw new Error('Sem conexão'); } // simulação: o servidor fez, mas a resposta não chegou
    Store.del(k); return r;
  },
  // sobrou um pedido sem resposta: manda de novo com o mesmo número
  async pendente() { let p = null; try { p = JSON.parse(Store.get(this.k) || 'null'); } catch (e) { } if (!p) return null; const r = await this.manda(p); return { ...r, valor: p.p_valor }; },
  async ve() { this.d = await this.rpc('carteira_teste_ver'); return this.d.saldo; },

  // ---------- provas ----------
  async prova() {
    const L = this.provas = [], v = n => fmtTudo(n), ok = (nome, certo, tx) => { L.push({ nome, certo, tx }); this.pinta(); };
    const falha = async f => { try { await f(); return ''; } catch (e) { return e.message; } };
    const s0 = await this.ve();
    let r = await this.manda(this.novo('chefe', 1000)); ok('Creditar 1.000', r.saldo === s0 + 1000, `${v(s0)} → ${v(r.saldo)}`);
    const deb = this.novo('forja', -300); r = await this.manda(deb); ok('Debitar 300', r.saldo === s0 + 700, `${v(s0 + 1000)} → ${v(r.saldo)}`);
    r = await this.manda(deb); let s = await this.ve(); ok('Repetir o mesmo pedido de 300', r.repetido && s === s0 + 700, `o servidor reconheceu o número e o saldo continua ${v(s)}`);
    const dez = this.novo('tarefa', 50), R = await Promise.all(Array.from({ length: 10 }, () => this.rpc('carteira_teste', dez))); s = await this.ve();
    ok('Mandar o mesmo crédito de 50 dez vezes ao mesmo tempo', s === s0 + 750 && R.filter(x => !x.repetido).length === 1, `entrou só 1 vez: ${v(s0 + 700)} → ${v(s)}`);
    this.cai = true; const m = await falha(() => this.manda(this.novo('forja', -100))), rec = await this.pendente(); s = await this.ve();
    ok('Internet cair depois de gastar 100', m === 'Sem conexão' && rec.repetido && s === s0 + 650, `mandou de novo com o mesmo número e cobrou 1 vez: ${v(s)}`);
    let e = await falha(() => this.manda(this.novo('forja', -(s + 1)))); let s2 = await this.ve(); ok(`Gastar ${v(s + 1)} tendo ${v(s)}`, e === 'Gold insuficiente' && s2 === s, `recusado: "${e}". Saldo continua ${v(s2)}`);
    e = await falha(() => this.rpc('carteira_teste', { ...deb, p_valor: -1 })); s2 = await this.ve(); ok('Usar um número antigo para outro valor', /já foi usado/.test(e) && s2 === s, `recusado: "${e}"`);
    const met = Math.floor(s / 2) + 1, duas = await Promise.all([1, 2].map(() => falha(() => this.rpc('carteira_teste', this.novo('forja', -met))))); s2 = await this.ve();
    ok(`Duas abas gastando ${v(met)} juntas, tendo ${v(s)}`, duas.filter(x => x === '').length === 1 && duas.includes('Gold insuficiente') && s2 === s - met, `uma passou, a outra foi recusada. Saldo: ${v(s2)}`);
    ok('Soma do registro igual ao saldo', +this.d.soma === this.d.saldo, `${v(+this.d.soma)} = ${v(this.d.saldo)}`);
  },

  // ---------- janela ----------
  abre() {
    if (Game.mode === 'title' || !SLOT) return UI.toast('Entre no jogo primeiro', 'warn');
    if (!Nuvem.logado) return UI.toast('Entre na sua conta para usar a carteira de teste', 'warn');
    this.fecha(); this.slot = SLOT; this.k = this.chave(); this.d = null; this.provas = []; this.ultimo = null; this.cai = this.ocupado = false;
    const o = this.box = document.createElement('div'), op = L => L.map(x => `<option>${x}</option>`).join(''); o.id = 'carteira'; o.className = 'overlay';
    o.innerHTML = `<div class="rk-box mk-box" role="dialog" aria-modal="true" aria-label="Carteira (teste)" tabindex="-1">
      <header><h2>Carteira (teste)</h2><span class="lj-teste">Saldo de mentira: não mexe no seu Gold</span><div class="mk-gold">${Inv.ic('frag')}<div><small>Saldo no servidor</small><b id="ct-saldo">...</b></div></div><button class="tc-btn" data-c="x" aria-label="Fechar">✕</button></header>
      <div class="ct-linha"><label>Valor <input id="ct-valor" type="number" min="1" max="1000000000000" value="1000"></label>
        <span><select id="ct-entra" aria-label="Origem do crédito">${op(this.ENTRA)}</select><button class="lj-btn" data-c="credita">Creditar</button></span>
        <span><select id="ct-sai" aria-label="Destino do débito">${op(this.SAI)}</select><button class="lj-btn" data-c="debita">Debitar</button></span></div>
      <div class="ct-linha"><button class="lj-btn" data-c="repete">Repetir o último pedido</button><button class="lj-btn" data-c="demais">Gastar mais do que tenho</button><button class="lj-btn" data-c="queda">Debitar e cair a internet</button><button class="lj-btn verde" data-c="provas">Rodar todas as provas</button></div>
      <div class="mk-lista"></div>
      <footer><span id="mk-msg" role="status"></span><button class="tc-btn" data-c="zera">Zerar o teste</button></footer></div>`;
    o.addEventListener('click', e => { if (e.target === o) return this.fecha(); const b = e.target.closest('[data-c]'); if (b) this.age(b.dataset.c); });
    o.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); this.fecha(); } });
    document.getElementById('stage').appendChild(o); o.firstChild.focus({ preventScroll: true }); this.pinta();
    this.faz(async () => { const r = await this.pendente(); return r ? `Um pedido estava sem resposta. ${r.repetido ? 'O servidor já tinha feito, não repetiu' : 'Foi feito agora'}` : ''; });
  },
  fecha() { if (this.box) { this.box.remove(); this.box = null; } },
  diz(t, ruim) { const m = this.box && this.box.querySelector('#mk-msg'); if (m) { m.textContent = t; m.classList.toggle('ruim', !!ruim); } },
  async faz(f) {
    if (this.ocupado) return; const cx = this.box; this.ocupado = true; this.pinta(); this.diz('Enviando...'); let t = '', ruim = false;
    try { t = await f() || ''; } catch (e) { t = e.message; ruim = true; }
    try { await this.ve(); } catch (e) { t = t || e.message; ruim = true; }
    this.ocupado = false; if (this.box === cx && cx) { this.pinta(); this.diz(t, ruim); }
  },
  age(a) {
    Sfx.play('ui'); if (a === 'x') return this.fecha(); if (this.ocupado) return;
    const q = i => this.box.querySelector(i).value, n = Math.floor(+q('#ct-valor')), v = x => fmtTudo(x), feito = r => `Saldo: ${v(r.saldo)}`;
    if (['credita', 'debita', 'queda'].includes(a) && !(n >= 1 && n <= 1e12)) return this.diz('Escreva um valor a partir de 1', 1);
    if (a === 'credita') this.faz(async () => `Creditou ${v(n)}. ${feito(await this.manda(this.novo(q('#ct-entra'), n)))}`);
    if (a === 'debita') this.faz(async () => `Debitou ${v(n)}. ${feito(await this.manda(this.novo(q('#ct-sai'), -n)))}`);
    if (a === 'repete') { if (!this.ultimo) return this.diz('Faça um crédito ou débito antes', 1); this.faz(async () => { const r = await this.manda(this.ultimo); return r.repetido ? 'Mesmo número: o servidor não fez de novo' : `Da primeira vez não tinha sido feito. Agora foi. ${feito(r)}`; }); }
    if (a === 'demais') this.faz(async () => { await this.manda(this.novo('forja', -(this.d.saldo + 1))); return 'ERRO: aceitou gastar sem saldo'; });
    if (a === 'queda') this.faz(async () => { this.cai = true; try { await this.manda(this.novo(q('#ct-sai'), -n)); } catch (e) { this.cai = false; if (e.message !== 'Sem conexão') throw e; } const r = await this.pendente(); return `A resposta se perdeu e o jogo mandou de novo. ${r.repetido ? 'Cobrou só 1 vez' : 'Foi feito agora'}. ${feito(await this.ve().then(saldo => ({ saldo })))}`; });
    if (a === 'provas') this.faz(async () => { await this.prova(); const c = this.provas.filter(p => p.certo).length; return `${c} de ${this.provas.length} provas certas`; });
    if (a === 'zera') this.faz(async () => { await this.rpc('carteira_teste_zerar'); Store.del(this.k); this.provas = []; this.ultimo = null; return 'Teste zerado'; });
  },
  pinta() {
    if (!this.box) return; const d = this.d, v = n => (n > 0 ? '+' : '') + fmtTudo(n);
    this.box.querySelector('#ct-saldo').textContent = d ? fmtTudo(d.saldo) : '...'; this.box.querySelectorAll('button:not([data-c="x"])').forEach(b => { b.disabled = this.ocupado; });
    this.box.querySelector('.mk-lista').innerHTML = this.provas.map(p => `<div class="mk-h ct-p ${p.certo ? '' : 'nao'}"><b>${p.certo ? '✔' : '✘'} ${p.nome}</b><small>${p.tx}</small></div>`).join('') +
      (d && d.movimentos.length ? `<h3 class="ct-t">Registro de movimentos</h3>` + d.movimentos.map(m => `<div class="mk-h ct-m"><small>${new Date(m.em).toLocaleTimeString('pt-BR')}</small><span>${m.motivo}${m.vezes > 1 ? ` <small>(${m.vezes} juntos nesta hora)</small>` : ''}</span><b class="${m.gold < 0 ? 'sai' : ''}">${v(m.gold)}</b><span>saldo ${fmtTudo(m.saldo)}</span></div>`).join('') : '<p class="mk-vazio">Nenhum movimento ainda. Credite um valor ou clique em Rodar todas as provas.</p>');
  },
  build() {
    const pg = document.querySelector('#p-admin [data-page="rec"]'); if (!pg) return;
    const f = document.createElement('fieldset'); f.innerHTML = '<legend>Carteira (teste)</legend><div class="ad-row"><button class="ad-btn gold">Abrir a carteira de teste</button></div><div class="ad-note">Etapa 1 do Gold no servidor, com saldo de mentira. Não mexe no seu personagem.</div>';
    f.querySelector('button').addEventListener('click', e => { e.currentTarget.blur(); this.abre(); }); pg.prepend(f);
  },
};
Carteira.build();
