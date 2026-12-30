'use strict';
// ============================================================
//  Auto Venda (pedido do Sato em 2026-12-19): o único sistema que decide o destino do loot.
//  Todo loot é recolhido sozinho; a regra de cada tipo diz se ele fica na mochila ou é vendido.
//  Substitui o filtro "Loot automático" e o "Vender sozinho".
//  A regra fica no save do personagem: S.autoVenda.regras[tipo] = raridade máxima a vender
//  (posição em RARITIES; nos anéis, em RING_RARITIES) ou -1 para guardar tudo.
//  Preço: o mesmo da venda manual (Inv.valor → Gear.sellValue / refund do anel).
// ============================================================

const AV_TIPOS = [
  { k: 'equip', nome: 'Equipamentos', curto: 'Equip.', kind: 'gear', rars: () => RARITIES },
  { k: 'anel', nome: 'Anéis', curto: 'Anéis', kind: 'ring', rars: () => RING_RARITIES },
  // nada desses tipos pode ser vendido no jogo: a linha aparece travada em "Guardar tudo"
  { k: 'cons', nome: 'Consumíveis', fixo: true },
  { k: 'mat', nome: 'Materiais', fixo: true },
];
const AV_DESFAZER = 8000; // ms com o botão Desfazer na tela

const AutoVenda = {
  el: null, rasc: null, _lista: null, _undo: null, _erro: false,

  // regras salvas do personagem; quem nunca configurou começa em "Guardar tudo"
  regras() {
    if (!S.autoVenda || typeof S.autoVenda !== 'object') S.autoVenda = { regras: {} };
    if (!S.autoVenda.regras || typeof S.autoVenda.regras !== 'object') S.autoVenda.regras = {};
    const R = S.autoVenda.regras;
    for (const t of AV_TIPOS) if (R[t.k] === undefined) R[t.k] = -1;
    return R;
  },
  // regra de um tipo, conferida: valor estranho no save não vende nada e avisa
  regra(t, R = this.regras()) {
    if (t.fixo) return -1;
    const v = R[t.k];
    if (Number.isInteger(v) && v >= -1 && v < t.rars().length) return v;
    this.erro(`regra de ${t.nome} inválida no save. Nada foi vendido; abra a Auto Venda e salve de novo.`);
    return -1;
  },
  erro(msg) { if (this._erro === msg) return; this._erro = msg; setTimeout(() => { this._erro = false; }, 5000); UI.toast('Auto Venda: ' + msg, 'warn'); },

  // ---------- drops (chamado pelo Gear.give) ----------
  // true = vendido na hora, não entra na mochila
  drop(it) {
    const max = this.regra(AV_TIPOS[0]);
    if (max < 0) return false;
    if (!RARITIES[it.r]) { this.erro(`raridade de "${it.name}" desconhecida. O item foi guardado.`); return false; }
    if (it.r > max) return false;
    const v = Gear.sellValue(it);
    if (!Number.isFinite(v) || v <= 0) { this.erro(`preço de "${it.name}" não encontrado. O item foi guardado.`); return false; }
    gainFrags(v, true); Ouro.vende([it], v);
    UI.toast(`Vendido: ${Gear.title(it)} (${RARITIES[it.r].name}) · +◆ ${fmt(v)}`, it.r ? 'sold' : 'sold comum', it.r ? RARITIES[it.r].color : '');
    return true;
  },

  // ---------- textos ----------
  // resumo do botão da Mochila
  resumo() {
    const R = this.regras(), L = AV_TIPOS.filter(t => !t.fixo && this.regra(t, R) >= 0);
    return !L.length ? 'Guardar tudo' : L.length === 1 ? `${L[0].curto} até ${L[0].rars()[R[L[0].k]].name}` : `${L.length} regras de venda`;
  },
  explica(t, v) {
    if (t.fixo) return 'Não podem ser vendidos: ficam sempre na mochila.';
    const rs = t.rars(), nomes = L => L.map(r => r.name).join(', ').replace(/, ([^,]*)$/, ' e $1');
    if (t.k === 'anel') return (v < 0 ? 'Nenhum anel é vendido.' : `Vende em massa: ${nomes(rs.slice(0, v + 1))}.`) + ' Só vale para os que já estão na mochila.';
    if (v < 0) return 'Todo equipamento que cair vai para a mochila.';
    return `Vendidos ao cair: ${nomes(rs.slice(0, v + 1))}.` + (v < rs.length - 1 ? ` Guardados: ${nomes(rs.slice(v + 1))}.` : '');
  },
  grana(f, g) { return [f || !g ? `◆ ${fmt(f)} Gold` : '', g ? `✦ ${fmt(g)} ${f ? 'Dourados' : 'Frag. Dourados'}` : ''].filter(Boolean).join(' + '); },

  // ---------- itens que já estão na mochila ----------
  // motivo para nunca vender, ou '' se pode
  protecao(e) { return e.eq || e.worn ? 'Equipado' : e.fav ? 'Favorito' : !Inv.sellable(e) ? 'Não pode ser vendido' : ''; },
  // procura na mochila inteira: página, filtro, busca e ordem da grade não contam
  achados(R) {
    const out = [];
    for (const e of Inv.all()) {
      const t = AV_TIPOS.find(x => !x.fixo && x.kind === e.kind); if (!t) continue;
      const max = this.regra(t, R);
      if (max < 0 || e.r > max) continue;
      const v = Inv.valor(e), prot = this.protecao(e);
      if (!t.rars()[e.r] || !Number.isFinite(v.frags) || !Number.isFinite(v.gold) || v.frags + v.gold <= 0) { this.erro(`raridade ou preço de "${e.name}" não encontrado.`); return null; }
      out.push({ e, t, v, prot });
    }
    return out.sort((a, b) => (a.prot ? 1 : 0) - (b.prot ? 1 : 0) || b.v.gold - a.v.gold || b.v.frags - a.v.frags || a.e.key.localeCompare(b.e.key));
  },
  conta() {
    const L = this.rasc.aplicar ? this.achados(this.rasc.regras) : [];
    const pode = (L || []).filter(x => !x.prot), sel = pode.filter(x => !this.rasc.fora.has(x.e.key));
    return { ok: !!L, L: L || [], pode, sel, frags: sel.reduce((a, x) => a + x.v.frags, 0), gold: sel.reduce((a, x) => a + x.v.gold, 0) };
  },

  // ---------- painel (dentro da Mochila) ----------
  bind(el) {
    this.el = el;
    el.addEventListener('change', e => {
      const t = e.target, D = this.rasc; if (!D) return;
      if (t.dataset.avtipo) D.regras[t.dataset.avtipo] = +t.value;
      else if (t.dataset.avaplicar !== undefined) D.aplicar = t.checked;
      else if (t.dataset.avitem) { if (t.checked) D.fora.delete(t.dataset.avitem); else D.fora.add(t.dataset.avitem); }
      else return;
      t.blur(); Sfx.play('ui'); this.atualiza(true);
    });
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-av]'); if (!b || b.disabled || !this.rasc) return;
      const a = b.dataset.av, D = this.rasc;
      Sfx.play('ui');
      if (a === 'cancelar') this.fecha();
      else if (a === 'salvar') { this.salva(); writeSave(); this.fecha(); UI.toast(`Auto Venda salva: ${this.resumo()}`, 'info'); }
      else if (a === 'todos') { D.fora.clear(); this.atualiza(true); }
      else if (a === 'nenhum') { for (const x of this.conta().pode) D.fora.add(x.e.key); this.atualiza(true); }
      else if (a === 'vender') { const c = this.conta(); if (c.ok && c.sel.length) { D.conf = { keys: c.sel.map(x => x.e.key), frags: c.frags, gold: c.gold }; this.atualiza(true); } }
      else if (a === 'voltar') { D.conf = null; this.atualiza(true); }
      else if (a === 'confirmar') this.vende();
    });
  },
  abre() {
    this.rasc = { regras: Object.assign({}, this.regras()), aplicar: false, fora: new Set(), conf: null };
    for (const t of AV_TIPOS) this.rasc.regras[t.k] = this.regra(t, this.rasc.regras);
    const linha = t => `<div class="av-tipo ${t.fixo ? 'fixo' : ''}"><label><b>${t.nome}</b><select data-avtipo="${t.k}" ${t.fixo ? 'disabled' : ''}><option value="-1">Guardar tudo</option>${t.fixo ? '' : t.rars().map((r, i) => `<option value="${i}">Vender até ${r.name}</option>`).join('')}</select></label><small data-avexp="${t.k}"></small></div>`;
    this.el.innerHTML = `<div class="av-h">Auto Venda</div>
      <div class="av-sub">Todo loot é recolhido automaticamente. Escolha o que a Auto Venda faz com cada tipo de item.</div>
      <div class="av-tipos">${AV_TIPOS.map(linha).join('')}</div>
      <div class="av-ap"><label><input type="checkbox" data-avaplicar> Aplicar também aos itens que já estão na mochila</label><span class="av-mk"><button data-av="todos">Marcar todos</button><button data-av="nenhum">Desmarcar todos</button></span></div>
      <div class="av-lista"></div>
      <div class="av-pe"><div class="av-tot"></div><div class="av-btns"><button class="inv-btn" data-av="cancelar">Cancelar</button><button class="inv-btn gold" data-av="salvar">Salvar</button><button class="inv-btn green" data-av="vender">Vender selecionados</button></div></div>
      <div class="av-conf hidden"></div>`;
    for (const s of this.el.querySelectorAll('[data-avtipo]')) s.value = String(this.rasc.regras[s.dataset.avtipo]);
    this._lista = null; Inv.avView = true; this.atualiza(true);
  },
  fecha() { this.rasc = null; this._lista = null; Inv.avView = false; this.el.innerHTML = ''; Inv.render(true); },
  salva() { const R = this.regras(); for (const t of AV_TIPOS) R[t.k] = this.rasc.regras[t.k]; },
  // refaz os textos, a lista e o total; sem force, só quando a mochila mudou (ex.: caiu um item com o painel aberto)
  atualiza(force) {
    const D = this.rasc, el = this.el; if (!D) return;
    const c = this.conta(), q = s => el.querySelector(s);
    const lista = !D.aplicar ? '<div class="av-vazio">Ligue a opção acima para ver e vender os itens que já estão na mochila.</div>'
      : !c.ok ? '<div class="av-vazio erro">Faltou um dado necessário. Nada pode ser vendido agora.</div>'
      : !c.L.length ? '<div class="av-vazio">Nenhum item da mochila seria vendido com esta configuração.</div>'
      : c.L.map(({ e, t, v, prot }) => {
        const on = !prot && !D.fora.has(e.key), r = t.rars()[e.r];
        return `<label class="av-item ${prot ? 'prot' : on ? 'on' : 'off'}"><input type="checkbox" data-avitem="${e.key}" ${on ? 'checked' : ''} ${prot ? 'disabled' : ''}>${Inv.ic(e.icon)}<b>${e.name}${e.qty > 1 ? ` x${fmt(e.qty)}` : ''}</b><span>${e.kind === 'gear' ? GEAR_SLOTS[e.ref.slot].name : 'Anel'}</span><span style="color:${r.color}">${r.name}</span><em>${prot || (v.gold ? `✦ ${fmt(v.gold)}` : `◆ ${fmt(v.frags)}`)}</em></label>`;
      }).join('');
    if (!force && lista === this._lista) return;
    for (const t of AV_TIPOS) q(`[data-avexp="${t.k}"]`).textContent = this.explica(t, D.regras[t.k]);
    if (lista !== this._lista) { const box = q('.av-lista'), y = box.scrollTop; box.innerHTML = lista; box.scrollTop = y; this._lista = lista; }
    q('.av-lista').classList.toggle('desl', !D.aplicar);
    q('.av-tot').innerHTML = `<span>Selecionados: <b>${fmt(c.sel.length)} de ${fmt(c.pode.length)} itens</b></span><span>Você receberá: <b>${this.grana(c.frags, c.gold)}</b></span>`;
    for (const b of el.querySelectorAll('.av-mk button')) b.disabled = !D.aplicar || !c.pode.length;
    q('[data-av="vender"]').disabled = !(D.aplicar && c.ok && c.sel.length && c.frags + c.gold > 0);
    const cf = q('.av-conf'); cf.classList.toggle('hidden', !D.conf);
    cf.innerHTML = D.conf ? `<div><b>Vender ${fmt(D.conf.keys.length)} ${D.conf.keys.length === 1 ? 'item' : 'itens'}?</b><span>Você receberá ${this.grana(D.conf.frags, D.conf.gold)}.</span><div class="av-btns"><button class="inv-btn" data-av="voltar">Voltar</button><button class="inv-btn green" data-av="confirmar">Confirmar venda</button></div></div>` : '';
  },

  // ---------- venda dos marcados ----------
  vende() {
    const D = this.rasc, cf = D && D.conf; if (!cf) return;
    D.conf = null;
    // refaz a conta na mochila inteira: tem de ser exatamente o que foi mostrado na confirmação
    const L = D.aplicar ? this.achados(D.regras) : null, M = new Map((L || []).map(x => [x.e.key, x]));
    const sel = cf.keys.map(k => M.get(k)), certo = sel.every(x => x && !x.prot);
    const frags = certo ? sel.reduce((a, x) => a + x.v.frags, 0) : 0, gold = certo ? sel.reduce((a, x) => a + x.v.gold, 0) : 0;
    if (!certo || !sel.length || frags !== cf.frags || gold !== cf.gold) { UI.toast('A mochila mudou: nada foi vendido. Confira a lista e tente de novo.', 'warn'); return this.atualiza(true); }
    const g = Gear.ensure(), RG = Rings.ensure(), vai = new Set(sel.map(x => x.e.ref));
    const tira = A => A.map((it, i) => [i, it]).filter(([, it]) => vai.has(it)); // guarda o lugar de cada um para o Desfazer
    const un = { slot: SLOT, bag: tira(g.bag), rings: tira(RG.list), frags, gold, n: sel.length };
    if (un.bag.length + un.rings.length !== sel.length) { UI.toast('Auto Venda: item não encontrado na mochila. Nada foi vendido.', 'warn'); return this.atualiza(true); }
    g.bag = g.bag.filter(it => !vai.has(it)); RG.list = RG.list.filter(r => !vai.has(r));
    if (frags) gainFrags(frags, true);
    if (gold) gainGold(gold);
    un.op = Ouro.vende(un.bag.map(x => x[1]), frags, AV_DESFAZER + 500); // só vai para o servidor depois do prazo do Desfazer
    this.salva(); writeSave(); Sfx.play('coin');
    Inv.sel = null; UI.full = true; UI.dirty = true;
    this.fecha(); this.aviso(un);
  },
  // aviso com Desfazer, fora da fila dos avisos comuns (senão um drop no meio da luta o empurraria)
  aviso(un) {
    this.tiraAviso();
    const d = document.createElement('div'); d.id = 'av-undo';
    d.innerHTML = `<span>${fmt(un.n)} ${un.n === 1 ? 'item vendido' : 'itens vendidos'} · +${this.grana(un.frags, un.gold)}</span><button>Desfazer</button>`;
    d.querySelector('button').addEventListener('click', () => this.desfaz());
    $('stage').appendChild(d);
    this._undo = Object.assign(un, { el: d, tm: setTimeout(() => this.tiraAviso(), AV_DESFAZER) });
  },
  tiraAviso() { const u = this._undo; this._undo = null; if (u) { clearTimeout(u.tm); u.el.remove(); } },
  desfaz() {
    const u = this._undo; if (!u) return;
    if (u.slot !== SLOT || Game.mode === 'title') return this.tiraAviso(); // trocou de personagem
    if (S.frags < u.frags || (S.gold || 0) < u.gold) return UI.toast('Não dá para desfazer: parte do valor já foi gasta', 'warn');
    if (u.op && !Ouro.desfaz(u.op)) { this.tiraAviso(); return UI.toast('Não dá para desfazer: a venda já foi concluída', 'warn'); }
    this.tiraAviso(); // daqui em diante não dá para desfazer de novo
    S.frags -= u.frags; S.stats.fragsEarned -= u.frags; Session.frags -= u.frags; Bot.track(-u.frags, 0);
    if (u.gold) { S.gold -= u.gold; S.stats.goldEarned -= u.gold; }
    const volta = (A, L) => { for (const [i, it] of L) A.splice(Math.min(i, A.length), 0, it); };
    volta(Gear.ensure().bag, u.bag); volta(Rings.ensure().list, u.rings);
    writeSave(); Sfx.play('ui'); UI.full = true; UI.dirty = true; Inv.render(true);
    UI.toast(`Venda desfeita: ${fmt(u.n)} ${u.n === 1 ? 'item voltou' : 'itens voltaram'} para a mochila`, 'info');
  },
};
