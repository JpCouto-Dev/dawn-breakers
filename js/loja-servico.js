'use strict';
// ============================================================
//  Serviço de compra da Loja: ÚNICA porta para Rubis, VIP e posse de outfit pago.
//  A janela (js/loja.js) só pede por aqui e mostra o resultado; ela nunca credita nem libera nada.
//
//  >>> TROCAR QUANDO O SERVIDOR DE PAGAMENTO EXISTIR <<<
//  Escreva um provedor com as mesmas funções (estado, comprar, retomar) chamando o servidor e devolva ele em
//  provedor(). Quem confirma pagamento, credita, ativa e registra a transação passa a ser o servidor.
//
//  Hoje há dois provedores:
//   - LojaDesligada: o normal. 0 Rubis, sem VIP, toda compra responde "indisponivel" e nada muda.
//   - LojaTeste: só com o modo de teste do painel ADMIN. Dinheiro de mentira, guardado neste navegador.
//
//  Cada tentativa tem um id próprio (tx.id). Repetir o mesmo id nunca cobra nem credita duas vezes.
// ============================================================

// resposta de comprar(): { ok: true } ou { ok: false, motivo, falta? }
// motivos: indisponivel, falha, saldo, possuida, vip_ativo, teste_usado, preco, ocupado
const LojaDesligada = {
  estado: () => ({ ok: true, rubis: 0, vip: { st: 'sem' }, promo: true, gratis: true }),
  comprar: async () => ({ ok: false, motivo: 'indisponivel' }),
  retomar: () => [],
};

const LojaTeste = {
  ESPERA: 700, // demora de mentira, para dar para testar clique duplo e recarregar no meio
  vip(t) {
    const v = t.vip; if (!v) return { st: 'sem' };
    return { st: Date.now() >= v.fim ? 'vencido' : v.plano === 'gratis' ? 'teste' : v.cancelado ? 'cancelado' : 'ativo', fim: v.fim, plano: v.plano };
  },
  estado() {
    const d = Conta.ler();
    if (Conta.erro || d.teste.falha === 'saldo') return { ok: false };
    return { ok: true, rubis: d.teste.rubis, vip: this.vip(d.teste), promo: !d.teste.promoUsada, gratis: !d.teste.testeUsado };
  },
  // motivo para recusar, ou null
  recusa(d, tx) {
    const t = d.teste, st = this.vip(t).st;
    if (tx.tipo === 'rubis') return LOJA.rubis.some(p => p.id === tx.item) ? null : { motivo: 'falha' };
    if (tx.tipo === 'outfit') {
      const s = SKINS.find(x => x.id === tx.item), preco = s && LOJA.precoOutfit(s);
      if (!s) return { motivo: 'falha' };
      if (d.outfits.includes(s.id)) return { motivo: 'possuida' };
      if (!preco) return { motivo: 'preco' };
      return t.rubis < preco ? { motivo: 'saldo', falta: preco - t.rubis } : null;
    }
    if (tx.tipo === 'vip') {
      if (tx.item === 'cancelar') return st === 'ativo' ? null : { motivo: 'falha' };
      if (tx.item === 'reativar') return st === 'cancelado' ? null : { motivo: 'falha' };
      if (st === 'ativo' || st === 'cancelado') return { motivo: 'vip_ativo' };
      if (tx.item === 'gratis') return t.testeUsado ? { motivo: 'teste_usado' } : st === 'teste' ? { motivo: 'vip_ativo' } : null;
      if (tx.item !== 'mensal' && tx.item !== 'anual') return { motivo: 'falha' };
      const preco = LOJA.precoVip(tx.item, !t.promoUsada);
      return t.rubis < preco ? { motivo: 'saldo', falta: preco - t.rubis } : null;
    }
    return { motivo: 'falha' };
  },
  aplica(d, tx) {
    const t = d.teste;
    if (tx.tipo === 'rubis') t.rubis += LOJA.rubis.find(p => p.id === tx.item).qtd;
    else if (tx.tipo === 'outfit') { t.rubis -= LOJA.precoOutfit(SKINS.find(x => x.id === tx.item)); d.outfits.push(tx.item); }
    else if (tx.item === 'cancelar') t.vip.cancelado = true;
    else if (tx.item === 'reativar') t.vip.cancelado = false;
    else {
      const de = new Date(this.vip(t).st === 'teste' ? t.vip.fim : Date.now()); // assinou no teste: conta a partir do fim dele
      if (tx.item === 'gratis') { de.setDate(de.getDate() + LOJA.vip.diasTeste); t.testeUsado = true; }
      else { t.rubis -= LOJA.precoVip(tx.item, !t.promoUsada); de.setMonth(de.getMonth() + (tx.item === 'anual' ? 12 : 1)); if (tx.item === 'mensal') t.promoUsada = true; }
      t.vip = { plano: tx.item, fim: de.getTime(), cancelado: false };
    }
  },
  async comprar(tx) {
    const d = Conta.ler();
    if (Conta.erro) return { ok: false, motivo: 'falha' };
    if (d.teste.tx[tx.id]) return { ok: true };
    const r = this.recusa(d, tx); if (r) return { ok: false, ...r };
    if (d.teste.falha === 'compra') { await new Promise(f => setTimeout(f, this.ESPERA)); return { ok: false, motivo: 'falha' }; }
    d.teste.pend[tx.id] = { tipo: tx.tipo, item: tx.item, em: Date.now() };
    if (!Conta.gravar(d)) return { ok: false, motivo: 'falha' };
    await new Promise(f => setTimeout(f, this.ESPERA));
    return this.conclui(tx.id);
  },
  // debita, libera e registra numa gravação só; id já registrado não faz nada
  conclui(id) {
    const d = Conta.ler(), t = d.teste;
    if (Conta.erro) return { ok: false, motivo: 'falha' };
    if (t.tx[id]) return { ok: true };
    const p = t.pend[id]; if (!p) return { ok: false, motivo: 'falha' };
    delete t.pend[id];
    const r = this.recusa(d, p); if (r) { Conta.gravar(d); return { ok: false, ...r }; }
    this.aplica(d, p);
    t.tx[id] = p;
    return Conta.gravar(d) ? { ok: true } : { ok: false, motivo: 'falha' };
  },
  // página recarregada no meio de uma compra: termina cada uma, uma vez só
  retomar() { const d = Conta.ler(); return Conta.erro ? [] : Object.entries(d.teste.pend).map(([id, p]) => ({ tx: { id, ...p }, r: this.conclui(id) })); },
};

const LojaServico = {
  ocupado: null, // id da compra em andamento
  emTeste() { return Conta.ler().teste.on; },
  provedor() { return this.emTeste() ? LojaTeste : LojaDesligada; },
  // { ok, rubis, vip: { st: sem|teste|ativo|cancelado|vencido, fim, plano }, promo, gratis }; ok false = saldo indisponível
  estado() { const e = this.provedor().estado(); return Conta.erro ? { ok: false } : e; }, // registro da conta estragado: avisa, não mostra 0
  tem(id) { return Conta.tem(id); },
  nova(tipo, item) {
    const id = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + '-' + [...crypto.getRandomValues(new Uint32Array(3))].map(n => n.toString(36)).join('');
    return { id, tipo, item };
  },
  async comprar(tx) {
    if (this.ocupado) return { ok: false, motivo: 'ocupado' };
    this.ocupado = tx.id;
    try { return await this.provedor().comprar(tx); }
    catch (e) { console.error('Loja:', e); return { ok: false, motivo: 'falha' }; }
    finally { this.ocupado = null; }
  },
  retomar() { return this.provedor().retomar(); },

  // ---------- modo de teste (painel ADMIN) ----------
  muda(f) { const d = Conta.ler(); d.teste.on = true; f(d.teste, d); Conta.gravar(d); },
  testeLiga(on) { const d = Conta.ler(); d.teste.on = on; Conta.gravar(d); },
  testeRubis(n) { this.muda(t => { t.rubis += n; }); },
  testeFalha(f) { this.muda(t => { t.falha = f; }); },
  testeVip(st) {
    const dia = 864e5, agora = Date.now();
    this.muda(t => {
      t.vip = st === 'sem' ? null : { plano: st === 'teste' ? 'gratis' : 'mensal', fim: st === 'vencido' ? agora - dia : agora + (st === 'teste' ? LOJA.vip.diasTeste : 30) * dia, cancelado: st === 'cancelado' };
      if (st === 'sem') t.testeUsado = t.promoUsada = false;
    });
  },
  // apaga Rubis, VIP e registro do teste e tira os outfits comprados com Rubis de teste. Devolve os ids tirados
  testeZera() {
    let fora = [];
    this.muda((t, d) => {
      fora = Object.values(t.tx).filter(x => x.tipo === 'outfit').map(x => x.item);
      d.outfits = d.outfits.filter(id => !fora.includes(id));
      d.teste = Object.assign(Conta.testeNovo(), { on: true });
    });
    return fora;
  },
};
