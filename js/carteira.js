'use strict';
// ============================================================
//  Carteira de Gold no servidor, etapas 1 a 5 (ok do Sato, 2026-12-27): janela "Carteira (teste)" no ADMIN, com saldo de mentira.
//  Não lê nem muda o Gold do personagem (S.frags) nem o save. Serve para provar a base: creditar, debitar, repetir o mesmo pedido
//  e gastar sem saldo (funções carteira_teste* no banco). Etapa 2: Status e poções com o preço calculado no servidor.
//  Etapa 3: Forja, venda, Auto Venda, mochila cheia e item de chefe, com itens de mentira que nascem no servidor.
//  Etapa 4: ganhos (hunt, Elite, tempo fora, chefe, tarefa, desafio, caixas, morte e eco) com os bônus, e a comparação com o jogo de verdade.
//  Etapa 5: Mercado de mentira, com o servidor conferindo o saldo de quem compra. O Mercado do jogo (js/mercado.js) não muda.
//  Cada pedido leva um número único, guardado neste navegador até a resposta chegar. Se ela se perder, vai de novo com o mesmo número.
// ============================================================
const Carteira = {
  ENTRA: ['chefe', 'tarefa', 'hunt', 'venda', 'admin'], SAI: ['forja', 'status', 'poção', 'mercado compra', 'admin'],
  box: null, d: null, ocupado: false, provas: [], ultimo: null, cai: false,
  chave() { return 'db_carteira_pedido_' + Nuvem.uid + '_' + SLOT; },
  aba: 'base', precos: null, m: null, g: null, k5: null, cmp: null,
  lote(...itens) { return { p_pedido: CacaServidor.numero(), p_itens: itens }; }, // cada um: { tipo: 'status' | 'poção', id, n }
  novo(origem, valor) { return { p_pedido: CacaServidor.numero(), p_origem: origem, p_valor: valor }; },
  async rpc(fn, a) {
    const { data, error } = await Nuvem.cliente.rpc(fn, { p_slot: this.slot, ...a });
    if (error) throw new Error(/fetch|network/i.test(error.message) ? 'Sem conexão' : error.message);
    return data;
  },
  // guarda o pedido, manda e só esquece quando souber o que aconteceu com ele
  async manda(p) {
    const k = this.k, { fn, ...a } = p; Store.set(k, JSON.stringify(p)); this.ultimo = p;
    let r; try { r = await this.rpc(fn || (p.p_itens ? 'carteira_teste_lote' : 'carteira_teste'), a); } catch (e) { if (e.message !== 'Sem conexão') Store.del(k); throw e; }
    if (this.cai) { this.cai = false; throw new Error('Sem conexão'); } // simulação: o servidor fez, mas a resposta não chegou
    Store.del(k); return r;
  },
  // sobrou um pedido sem resposta: manda de novo com o mesmo número
  async pendente() { let p = null; try { p = JSON.parse(Store.get(this.k) || 'null'); } catch (e) { } if (!p) return null; const r = await this.manda(p); return { ...r, valor: p.p_valor }; },
  async ve() { this.d = await this.rpc('carteira_teste_ver'); if (this.aba === 'itens') this.m = await this.rpc('carteira_teste_mochila'); if (this.aba === 'ganhos') this.g = await this.rpc('carteira_teste_ganhos'); if (this.aba === 'mercado') { this.k5 = await this.rpc('carteira_teste_mercado'); this.m = await this.rpc('carteira_teste_mochila'); } return this.d.saldo; },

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

  // ---------- etapa 2: Status e poções ----------
  custo(a, n) { return Math.floor(a.base * Math.pow(a.mult, n)); }, // a mesma conta de Stats.attrCost, para n pontos já comprados
  // o que o jogo faria: compra até n pontos com o Gold que tem
  comoJogo(id, tem, n, gold) { const a = ATTRS.find(x => x.id === id); let f = 0, c = 0; while (f < n && (a.max === undefined || tem + f < a.max) && c + this.custo(a, tem + f) <= gold) { c += this.custo(a, tem + f); f++; } return { feito: f, custo: c }; },
  async lePrecos() { return this.precos || (this.precos = await this.rpc2('carteira_teste_precos')); },
  async rpc2(fn) { const { data, error } = await Nuvem.cliente.rpc(fn); if (error) throw new Error(error.message); return data; },
  async provaStatus() {
    const L = this.provas = [], v = n => fmtTudo(n), ok = (nome, certo, tx) => { L.push({ nome, certo, tx }); this.pinta(); };
    const falha = async f => { try { await f(); return ''; } catch (e) { return e.message; } }, igual = (r, j) => r.feito === j.feito && r.custo === j.custo;
    const antes = JSON.stringify(S.attr);
    await this.rpc('carteira_teste_zerar'); const P = await this.lePrecos(); let n = 0, dif = [];
    for (const a of ATTRS) { const T = P.status[a.id] || []; T.forEach((c, i) => { n++; if (c !== this.custo(a, i)) dif.push(`${a.name} ${i + 1}`); }); if (a.max !== undefined ? T.length !== a.max : this.custo(a, T.length) <= 9e15) dif.push(`${a.name}: máximo`); }
    for (const p of POTIONS) { n++; if (P['poção'][p.id] !== p.cost) dif.push(p.name); }
    ok('Preços iguais aos do jogo, ponto a ponto', !dif.length, dif.length ? `diferentes: ${dif.slice(0, 5).join(', ')}` : `${n} preços conferidos, nenhum diferente`);
    await this.manda(this.novo('admin', 50000)); let j = this.comoJogo('for', 0, 10, 50000), p = this.lote({ tipo: 'status', id: 'for', n: 10 }), r = await this.manda(p);
    ok('Comprar 10 pontos de Força', igual(r.itens[0], j) && r.pontos.for === 10, `servidor cobrou ${v(r.itens[0].custo)}, o jogo cobraria ${v(j.custo)}`);
    let s = r.saldo; r = await this.manda(p); await this.ve(); ok('Repetir a mesma compra', r.repetido && this.d.saldo === s && this.d.pontos.for === 10, `continua com 10 pontos e saldo ${v(s)}`);
    this.cai = true; const m = await falha(() => this.manda(this.lote({ tipo: 'status', id: 'pre', n: 5 }))), rec = await this.pendente(); await this.ve(); j = this.comoJogo('pre', 0, 5, s);
    ok('Internet cair na compra de 5 de Precisão', m === 'Sem conexão' && rec.repetido && this.d.pontos.pre === 5 && this.d.saldo === s - j.custo, `cobrou 1 vez e entregou os 5 pontos`);
    s = this.d.saldo; j = this.comoJogo('agi', 0, 50, s); r = await this.manda(this.lote({ tipo: 'status', id: 'agi', n: 50 })); ok(`Pedir 50 de Agilidade tendo ${v(s)}`, igual(r.itens[0], j), `comprou ${r.itens[0].feito}, só o que cabia. O jogo faria igual`);
    await this.manda(this.novo('admin', 1000000000)); s = (await this.ve()); const tem = this.d.pontos.agi || 0; j = this.comoJogo('agi', tem, 50, s); r = await this.manda(this.lote({ tipo: 'status', id: 'agi', n: 50 })); ok('Passar do máximo de Agilidade (11)', r.pontos.agi === 11 && igual(r.itens[0], j), `parou em ${r.pontos.agi} e cobrou só esses`);
    s = r.saldo; j = this.comoJogo('vit', 0, 2, s); r = await this.manda(this.lote({ tipo: 'poção', id: 'vida', n: 30 }, { tipo: 'poção', id: 'essencia', n: 20 }, { tipo: 'status', id: 'vit', n: 2 }));
    ok('Lista com 30 poções de Vida, 20 de Mana e 2 de Vitalidade', r.saldo === s - 50 - j.custo && r.pontos.vit === 2, `tudo num pedido só: ${v(s)} → ${v(r.saldo)}`);
    s = r.saldo; let e = await falha(() => this.manda(this.lote({ tipo: 'poção', id: 'vida', n: 5 }, { tipo: 'status', id: 'inventado', n: 1 }))); await this.ve(); ok('Lista com um atributo inventado', e === 'Atributo desconhecido' && this.d.saldo === s, 'recusada inteira: nem as poções foram cobradas');
    r = await this.manda(this.lote({ tipo: 'status', id: 'esp', n: 1, custo: 0 })); ok('Tentar mandar preço zero junto', r.itens[0].custo === this.custo(ATTRS.find(a => a.id === 'esp'), 0), `o servidor ignorou e cobrou ${v(r.itens[0].custo)}`);
    await this.ve(); ok('Soma do registro igual ao saldo', +this.d.soma === this.d.saldo, `${v(+this.d.soma)} = ${v(this.d.saldo)}`);
    if (!S.attrAuto) ok('Status do seu personagem não mudou', antes === JSON.stringify(S.attr), 'os pontos do jogo são os mesmos de antes das provas'); // com a compra automática ligada, o próprio jogo pode mudar
  },

  // ---------- etapa 3: itens ----------
  caem(n, tier) { return { fn: 'carteira_teste_caem', p_pedido: CacaServidor.numero(), p_n: n, p_tier: tier }; },
  venci(...desafios) { return { fn: 'carteira_teste_venci', p_pedido: CacaServidor.numero(), p_desafios: desafios }; },
  // o item do servidor no formato do jogo, para usar as contas do próprio jogo (js/gear.js)
  doJogo(i) { return { ...Mercado.peca2(i), num: i.num }; },
  // a Forja do jogo: sobe até n níveis com o Gold que tem
  forjaJogo(it, n, gold) { const x = { ...it }; let f = 0, c = 0; while (f < n && !Gear.upMaxed(x) && c + Gear.upCost(x) <= gold) { const p = Gear.upCost(x); c += p; x.up = (x.up || 0) + 1; x.spent = (x.spent || 0) + p; f++; } return { feito: f, custo: c, it: x }; },
  // a mochila do jogo (Gear.give): Auto Venda e, passando de 200, sai o pior. Favorito fica
  mochilaJogo(bag, novos, auto, favs) {
    let v = 0; const B = bag.slice(), nota = i => Gear.score(i) + i.r * 1000;
    for (const it of novos) {
      if (it.r <= auto) { v += Gear.sellValue(it); continue; }
      if (B.length >= GEAR_BAG_MAX) { let w = it; for (const b of B) if (!favs.includes(b.num) && nota(b) < nota(w)) w = b; v += Gear.sellValue(w); if (w === it) continue; B.splice(B.indexOf(w), 1); }
      B.push(it);
    }
    return { v, nums: B.map(i => i.num) };
  },
  async provaItens() {
    const L = this.provas = [], v = n => fmtTudo(n), ok = (nome, certo, tx) => { L.push({ nome, certo, tx }); this.pinta(); };
    const falha = async f => { try { await f(); return ''; } catch (e) { return e.message; } }, bolsa = async () => { await this.ve(); return this.m.itens.map(i => this.doJogo(i)); };
    const minha = () => { const g = Gear.ensure(); return JSON.stringify([...Object.values(g.equip), ...g.bag].filter(Boolean).map(i => [i.id, i.up || 0])); }, antes = minha();
    await this.rpc('carteira_teste_zerar'); const P = await this.lePrecos(); let n = 0, dif = 0;
    for (const p of P.item) { const it = { t: p.tier, r: p.raridade, up: 0 }; n++; if (Gear.baseValue(it) !== p.valor || p.custos.length !== FORGE_MAX[it.r]) dif++; for (const c of p.custos) { n++; if (Gear.upCost(it) !== c) dif++; it.up++; } }
    for (const c of P.chefe) { n++; const b = BOSSES[c.chefe]; if (!b || b.hp !== c.vida || Math.max(1, Math.min(13, Math.round(b.level / 4) + 1)) !== c.tier) dif++; }
    for (const x of P.dificuldade) { n++; const b = BOSS_DIFFS[x.dif]; if (b.hp !== +x.vida || b.gear[0] !== x.minima || b.gear[1] !== x.sorte) dif++; }
    ok('Venda, Forja e chefes iguais aos do jogo', !dif && P.chefe.length === Object.keys(BOSSES).length, `${n} valores conferidos, ${dif || 'nenhum'} diferente`);
    const q = this.caem(40, 9); let r = await this.manda(q), B = await bolsa();
    ok('40 itens nascem no servidor', B.length === 40 && r.itens.every(i => Gear.sellValue(this.doJogo(i)) === i.valor && i.atributos.length === 1 + RARITIES[i.r].affixes), 'peça, raridade, bônus e preço de venda batem com o jogo');
    r = await this.manda(q); B = await bolsa(); ok('Repetir o mesmo pedido', r.repetido && B.length === 40, 'continua com 40 itens, nenhum duplicado');
    await this.manda(this.novo('admin', 60000)); let s = await this.ve(), it = B.slice().sort((a, b) => b.r - a.r)[0], j = this.forjaJogo(it, 12, s); r = await this.manda(this.lote({ tipo: 'forja', id: it.num, n: 12 }));
    ok(`Forjar com ${v(s)} de Gold`, r.itens[0].feito === j.feito && r.itens[0].custo === j.custo && r.saldo === s - j.custo, `chegou a +${r.itens[0].item.forja} e cobrou ${v(r.itens[0].custo)}, igual ao jogo`);
    await this.manda(this.novo('admin', 1000000)); s = await this.ve(); const it2 = B.find(x => x !== it), c1 = Gear.upCost(it2); this.cai = true; let e = await falha(() => this.manda(this.lote({ tipo: 'forja', id: it2.num, n: 1 }))), rec = await this.pendente(); await this.ve();
    ok('Internet cair no meio da Forja', e === 'Sem conexão' && rec.repetido && this.d.saldo === s - c1 && this.m.itens.find(i => i.num === it2.num).forja === 1, 'cobrou 1 vez e subiu 1 nível');
    s = this.d.saldo; r = await this.manda(this.lote({ tipo: 'venda', ids: [it.num] })); ok('Vender o item forjado', r.saldo - s === Gear.sellValue(j.it), `recebeu ${v(r.saldo - s)}: o valor do item mais metade da Forja`);
    e = await falha(() => this.manda(this.lote({ tipo: 'venda', ids: [it.num] }))); const e2 = await falha(() => this.manda(this.lote({ tipo: 'venda', ids: [123] }))); ok('Vender de novo, ou vender item inventado', /não está mais/.test(e) && /não está mais/.test(e2) && await this.ve() === r.saldo, `recusado: "${e}"`);
    await this.manda(this.lote({ tipo: 'favorito', id: it2.num, sim: true })); e = await falha(() => this.manda(this.lote({ tipo: 'venda', ids: [it2.num] }))); ok('Vender um favorito', /favorito/.test(e), `recusado: "${e}"`);
    B = (await bolsa()); s = this.d.saldo; const tres = B.filter(x => x.num !== it2.num).slice(0, 3); r = await this.manda(this.lote({ tipo: 'venda', ids: tres.map(x => x.num) })); ok('Vender 3 de uma vez', r.saldo - s === tres.reduce((a, x) => a + Gear.sellValue(x), 0), `recebeu ${v(r.saldo - s)} num pedido só`);
    await this.manda(this.lote({ tipo: 'auto venda', ate: 1 })); B = await bolsa(); s = this.d.saldo; r = await this.manda(this.caem(60, 9)); j = this.mochilaJogo(B, r.itens.map(i => this.doJogo(i)), 1, [it2.num]); B = await bolsa();
    ok('Auto Venda até Rara, com 60 itens caindo', r.saldo - s === j.v && JSON.stringify(B.map(x => x.num)) === JSON.stringify(j.nums), `vendeu ${r.auto} por ${v(r.valor)} e guardou ${60 - r.auto}, igual ao jogo`);
    await this.manda(this.lote({ tipo: 'auto venda', ate: -1 })); B = await bolsa(); s = this.d.saldo; r = await this.manda(this.caem(200, 9)); j = this.mochilaJogo(B, r.itens.map(i => this.doJogo(i)), -1, [it2.num]); B = await bolsa();
    ok('Mochila cheia', B.length === GEAR_BAG_MAX && r.saldo - s === j.v && B.some(x => x.num === it2.num), `parou em ${B.length}, vendeu os ${r.cheia} piores por ${v(r.valor)}, igual ao jogo, e o favorito ficou`);
    e = await falha(() => this.manda(this.venci())); ok('Dizer "venci" sem ter lutado', e === 'Nenhuma luta aberta', `recusado: "${e}"`);
    await this.rpc('carteira_teste_zerar'); const luta = (c, d, nv) => this.rpc('carteira_teste_chefe', { p_chefe: c, p_dif: d, p_nivel: nv });
    e = await falha(() => luta('tarasca', 0, 1)); ok('Nível 1, sem itens, contra a Tarasca', /^Força insuficiente/.test(e), `recusado: "${e}"`);
    const a = await luta('guardiao', 0, 6); e = await falha(() => this.manda(this.venci())); ok('Vencer o Guardião na hora', /rápida demais/.test(e), `recusado: precisa de pelo menos ${a.minimo} segundos`);
    await new Promise(f => setTimeout(f, a.minimo * 1000 + 300)); const vi = this.venci(); r = await this.manda(vi); const r2 = await this.manda(vi); await this.ve();
    ok('Vencer no tempo certo', r.itens.length === 1 && r.itens[0].r >= 2 && r.itens[0].t === 3 && r2.repetido && this.m.itens.length === 1, `depois de ${v(r.segundos)} s, ganhou 1 item ${RARITIES[r.itens[0].r].name}. Repetido, não deu outro`);
    e = await falha(() => luta('guardiao', 0, 6)); ok('Mesmo chefe na mesma semana', /esta semana/.test(e), `recusado: "${e}"`);
    await this.ve(); ok('Soma do registro igual ao saldo', +this.d.soma === this.d.saldo, `${v(+this.d.soma)} = ${v(this.d.saldo)}`);
    if (antes === minha() || !S.auto) ok('Seus itens de verdade não mudaram', antes === minha(), 'a mochila do jogo é a mesma de antes das provas'); // caçando no AUTO, o próprio jogo pode mudar
  },

  // ---------- etapa 4: ganhos ----------
  hunt(sala, dif, nivel, espelho = null) { return this.rpc('carteira_teste_hunt', { p_sala: sala, p_dif: dif, p_nivel: nivel, p_espelho: espelho }); },
  adianta(seg) { return this.rpc('carteira_teste_adiantar', { p_segundos: seg }); },
  acao(tipo, id) { return this.manda(this.lote(id === undefined ? { tipo } : { tipo, id })); },
  // o bônus de Gold que o próprio jogo calcularia com estes pontos e itens (troca o personagem só durante a conta)
  bonusJogo(attr, itens, items) { const real = S; try { S = { ...real, attr, items, gear: { ...real.gear, equip: Object.fromEntries(itens.map(i => [i.slot, i])) } }; return { mult: Stats.fragMult(), sorte: Math.min(1, Stats.luck()) }; } finally { S = real; } },
  // Gold médio de um monstro da área, pelos monstros que o jogo põe no mapa
  monstroJogo(sala) { const L = ROOMS[sala].map.join('').split('').filter(c => Elite.CLASSE[c]).map(c => new Elite.CLASSE[c](1, 1, ROOMS[sala].tier).loot); return { n: L.length, media: L.reduce((a, b) => a + b, 0) / L.length }; },
  async provaGanhos() {
    const L = this.provas = [], v = n => fmtTudo(n), ok = (nome, certo, tx) => { L.push({ nome, certo, tx }); this.pinta(); }, perto = (a, b, e = 1e-6) => Math.abs(a - b) <= Math.abs(b) * e + 1.01;
    const falha = async f => { try { await f(); return ''; } catch (e) { return e.message; } };
    this.cmp = null; await this.rpc('carteira_teste_zerar'); this.precos = null; const P = await this.lePrecos(); let dif = 0, e;
    for (const c of P.chefe) if (BOSSES[c.chefe].frags !== c.gold || CHALLENGE_TIME[c.chefe] !== c.rapido) dif++;
    for (const d of P.dificuldade) if (BOSS_DIFFS[d.dif].reward !== d.premio) dif++;
    ok('Prêmios de chefe iguais aos do jogo', !dif, `${P.chefe.length} chefes e ${P.dificuldade.length} dificuldades conferidos`);
    await this.manda(this.novo('admin', 1000000)); await this.manda(this.lote({ tipo: 'status', id: 'frt', n: 10 })); await this.manda(this.caem(200, 9));
    const M = await this.rpc('carteira_teste_mochila'), tem = (i, k) => i.atributos.some(a => a.k === k), veste = []; for (const k of ['frag', 'luck']) { const i = M.itens.find(i => i.peca !== 'arma' && tem(i, k) && !veste.some(x => x.peca === i.peca)); if (i) veste.push(i); }
    for (const i of veste) await this.acao('vestir', i.num); await this.ve(); let g = this.g, j = this.bonusJogo({ frt: 10 }, veste.map(i => this.doJogo(i)), {});
    ok('Bônus de Gold e Sorte com Fortuna 10 e itens vestidos', perto(g.mult * 1e6, j.mult * 1e6, 1e-9) && perto(g.sorte * 1e6, j.sorte * 1e6, 1e-9), `servidor x${g.mult.toFixed(2)} e ${Math.round(g.sorte * 100)}% de Sorte, igual ao jogo`);
    e = await falha(() => this.manda(this.lote({ tipo: 'venda', ids: [veste[0].num] }))); ok('Vender item vestido', /não está mais/.test(e), `recusado: "${e}"`);
    e = await falha(() => this.hunt('trono', 0, 10)); ok('Caçar no Trono com nível 10', /Nível insuficiente/.test(e), `recusado: "${e}"`);
    await this.hunt('covil', 0, 60); let mj = this.monstroJogo('covil'), min = 9 * mj.n * 1.1 * mj.media, r = await this.adianta(1800), base = min * 30 * g.mult * (1 + g.sorte), raro = r.raras * mj.media * g.mult * (1 + g.sorte);
    ok('30 minutos no Covil', r.gold >= base + raro * 2 - 2 && r.gold <= base + raro * 4 + min, `${v(r.gold)} de Gold, com bônus, Sorte na média e ${r.raras} raras. Pela conta do jogo: ${v(base)} mais as raras`);
    r = (await this.hunt('covil', 0, 60)).ganho; ok('Pedir o ganho de novo em seguida', r.gold < min * g.mult * (1 + g.sorte), `só pagou os segundos que passaram: ${v(r.gold)}`);
    r = await this.adianta(8 * 3600); ok('8 horas com o jogo fechado', perto(r.fora, r.fechado / 60 * min / 2 * g.mult, 1e-3), `${v(r.fora)}: metade do ritmo e sem Sorte, como no jogo`);
    r = await this.adianta(30 * 3600); ok('30 horas com o jogo fechado', r.fechado === 43200, 'pagou só 12 horas, o limite do jogo');
    let cx = 0; for (let i = 0; i < 4; i++) { await this.hunt('copa', 0, 60); cx += +(await this.adianta(1800)).caixas; } const cj = 5 * Math.round(5 * tierMul(ROOMS.copa.tier, 1.7)); ok('Caixas na média, 2 horas na Copa', Math.abs(cx - cj) < 1, `pagou ${v(Math.round(cx))} na primeira hora e parou: o mesmo que as 5 caixas valem`);
    await this.hunt(null, 0, 1); await this.hunt('covil', 0, 60); e = await falha(() => this.acao('elite')); await this.ve(); await this.adianta(Math.ceil(this.g.hunt.elite_falta) + 3); r = await this.acao('elite'); const e2 = await falha(() => this.acao('elite'));
    ok('Elite', e === 'Nenhum Elite agora' && e2 === e && r.itens[0].custo < 0, `na hora certa pagou ${v(-r.itens[0].custo)}. Antes da hora e repetido: recusado`);
    let s = await this.ve(); r = await this.acao('morte'); await this.ve(); const eco = this.g.eco.gold; ok('Morrer', eco >= s && this.d.saldo < min * 3, `os ${v(eco)} foram para o eco`);
    await this.hunt('trilha', 0, 60); e = await falha(() => this.acao('eco')); await this.hunt('covil', 0, 60); s = await this.ve(); this.cai = true; await falha(() => this.acao('eco')); r = await this.pendente(); const e3 = await falha(() => this.acao('eco'));
    ok('Recuperar o eco, com a internet caindo', /outra área/.test(e) && r.repetido && r.saldo >= s + eco && r.saldo < s + eco + min * 3 && e3 === 'Nenhum eco para recuperar', 'voltou 1 vez só. Em outra área ou repetido: recusado');
    await this.rpc('carteira_teste_zerar'); await this.hunt('trono', 0, 60); e = await falha(() => this.acao('tarefa', 0)); const eb = await falha(() => this.acao('baú')); ok('Pedir tarefa e baú sem ter caçado', /não concluída/.test(e) && /3 tarefas/.test(eb), `recusado: "${e}"`);
    for (let i = 0; i < 12; i++) { await this.adianta(2000); await this.hunt(i < 6 ? 'trono' : 'pantano', 0, 60); } await this.ve(); const T = this.g.dia.tarefas, pg = []; for (let i = 0; i < 3; i++) if (T[i].feito >= T[i].meta) pg.push(-(await this.acao('tarefa', i)).itens[0].custo);
    e = await falha(() => this.acao('tarefa', T.findIndex(x => x.feito >= x.meta))); ok('Tarefas depois de caçar', pg.length > 0 && pg.every(x => x === T[0].premio) && /já foi paga/.test(e), `${pg.length} de 3 concluídas, ${v(pg[0] || 0)} cada. Repetida: "${e}"`);
    if (pg.length === 3) { r = await this.acao('baú'); e = await falha(() => this.acao('baú')); ok('Baú do dia', -r.itens[0].custo === this.g.dia.bau && /já foi aberto/.test(e), `pagou ${v(-r.itens[0].custo)}, uma vez`); }
    await this.hunt(null, 0, 1); const luta = d => this.rpc('carteira_teste_chefe', { p_chefe: 'guardiao', p_dif: d, p_nivel: 60 }), espera = a => new Promise(f => setTimeout(f, a.minimo * 1000 + 300));
    s = await this.ve(); await espera(await luta(0)); r = await this.manda(this.venci('fast', 'nohit')); const B = BOSSES.guardiao, K = CHALLENGE_KINDS, d1 = Math.round(B.frags * K.fast.frags) + Math.round(B.frags * K.nohit.frags);
    ok('Prêmio do Guardião com 2 desafios', r.premio === B.frags && r.desafios.reduce((a, x) => a + x.gold, 0) === d1 && r.saldo === s + B.frags + d1 + r.valor, `${v(r.premio)} do chefe e ${v(d1)} dos desafios`);
    await espera(await luta(1)); r = await this.manda(this.venci('fast', 'nohit')); ok('Os mesmos desafios no Difícil', r.premio === B.frags * BOSS_DIFFS[1].reward && !r.desafios.length, `chefe pagou ${v(r.premio)} e os desafios não pagaram de novo`);
    await this.ve(); ok('Soma do registro igual ao saldo', +this.d.soma === this.d.saldo, `${v(+this.d.soma)} = ${v(this.d.saldo)}`);
  },
  // comparação com o jogo de verdade: o servidor caça de mentira na mesma hunt, com os seus bônus, enquanto o jogo soma o Gold que você recolhe
  meuBonus() { return { frt: Stats.attr('frt'), frag: Gear.sum('frag'), luck: Gear.sum('luck'), po: !!S.items.po, escama: !!S.items.escama }; },
  async compara() {
    const k = CacaServidor.onde();
    if (!this.cmp) {
      if (!k || !CacaServidor.ativo()) throw new Error('Entre numa hunt, espere uns segundos e tente de novo');
      const [, , sala, dif] = k.split('|'), b = this.meuBonus(); await this.hunt(null, 0, 1); await this.hunt(sala, +dif, S.level, b);
      this.cmp = { k, b: JSON.stringify(b), t0: performance.now(), jogo: 0, saiu: false }; return 'Comparação começou. Feche esta janela, cace de 10 a 30 minutos nesta hunt e volte aqui';
    }
    const c = this.cmp, m = (performance.now() - c.t0) / 60000; if (m < 1) throw new Error('Cace pelo menos 1 minuto antes de ver');
    this.cmp = null; const jogo = c.jogo, r = await this.hunt(null, 0, 1), sv = r.total;
    if (c.saiu || c.k !== k) throw new Error('Você saiu da hunt durante a comparação. Comece de novo');
    if (c.b !== JSON.stringify(this.meuBonus())) throw new Error('O seu Status ou os seus itens mudaram no meio. Comece de novo');
    if (m > 34) throw new Error('Passou de 34 minutos. Comece de novo');
    const p = sv ? (jogo / sv - 1) * 100 : 0; this.provas = [{ nome: `Comparação de ${m.toFixed(1).replace('.', ',')} minutos`, certo: Math.abs(p) <= 15, tx: `Jogo: ${fmtTudo(jogo)}. Servidor: ${fmtTudo(sv)}. Diferença: ${p.toFixed(1).replace('.', ',')}%. Até 15% é normal: raras e Sorte mudam de uma vez para outra` }]; return 'Comparação pronta';
  },

  // ---------- etapa 5: Mercado ----------
  compra(a) { return { fn: 'carteira_teste_comprar', p_pedido: CacaServidor.numero(), p_anuncio: a.id, p_moeda: a.moeda, p_preco: a.preco }; },
  robo(faz, a = {}) { return this.rpc('carteira_teste_robo', { p_faz: faz, p_anuncio: a.id || null, p_moeda: a.moeda || 'gold', p_preco: a.preco || 1000 }); },
  async provaMercado() {
    const L = this.provas = [], v = n => fmtTudo(n), ok = (nome, certo, tx) => { L.push({ nome, certo, tx }); this.pinta(); }, falha = async f => { try { await f(); return ''; } catch (e) { return e.message; } };
    const peca = i => JSON.stringify([i.peca, i.classe, i.r, i.t, i.atributos, i.forja, i.gasto]), tem = n => this.m.itens.find(i => i.num === n), an = id => this.k5.anuncios.find(a => a.id === id);
    const deMentira = async (preco, moeda = 'gold') => { const { anuncio } = await this.robo('anuncia', { preco, moeda }); await this.ve(); return an(anuncio); };
    const anuncia = async (i, preco, moeda = 'gold') => { const r = await this.manda(this.lote({ tipo: 'anunciar', id: i.num, moeda, preco })); await this.ve(); return an(r.itens[0].anuncio); };
    this.cmp = null; await this.rpc('carteira_teste_zerar'); await this.manda(this.novo('admin', 5000));
    let a = await deMentira(6000), e = await falha(() => this.manda(this.compra(a))); await this.ve(); ok('Comprar por 6.000 tendo 5.000', e === 'Gold insuficiente' && this.d.saldo === 5000 && !!an(a.id) && !this.m.itens.length, `recusado: "${e}". O item continua à venda`);
    a = await deMentira(1000); let p = this.compra(a), r = await this.manda(p); await this.ve(); ok('Comprar por 1.000', this.d.saldo === 4000 && peca(tem(r.num)) === peca(a.item) && !an(a.id), 'saldo 5.000 → 4.000, e a peça chegou igual à do anúncio');
    r = await this.manda(p); await this.ve(); ok('Repetir a mesma compra', r.repetido && this.d.saldo === 4000 && this.m.itens.length === 1, 'não cobrou nem entregou de novo');
    a = await deMentira(500); this.cai = true; e = await falha(() => this.manda(this.compra(a))); r = await this.pendente(); await this.ve(); ok('Internet cair na compra', e === 'Sem conexão' && r.repetido && this.d.saldo === 3500 && this.m.itens.length === 2, 'cobrou 1 vez e entregou 1 item');
    a = await deMentira(500); const duas = await Promise.all([1, 2].map(() => falha(() => { const { fn, ...x } = this.compra(a); return this.rpc(fn, x); }))); await this.ve(); ok('Duas abas comprando o mesmo item', duas.filter(x => !x).length === 1 && duas.some(x => /já foi vendido/.test(x)) && this.d.saldo === 3000 && this.m.itens.length === 3, 'uma levou, a outra foi recusada sem pagar');
    a = await deMentira(2000); e = await falha(() => this.manda(this.compra({ ...a, preco: 2 }))); ok('Mandar um preço menor que o do anúncio', /preço mudou/.test(e) && await this.ve() === 3000, `recusado: "${e}"`);
    const it = this.m.itens[0], up = Gear.upCost(this.doJogo(it)), so = await this.ve(); await this.manda(this.novo('admin', up)); r = await this.manda(this.lote({ tipo: 'forja', id: it.num, n: 1 })); await this.ve(); const f1 = tem(it.num); ok('Forjar o item comprado', this.d.saldo === so && f1.forja === 1 && f1.valor === Gear.sellValue(this.doJogo(f1)), 'custo e valor iguais aos do jogo');
    a = await anuncia(f1, 1005); e = await falha(() => this.manda(this.lote({ tipo: 'venda', ids: [f1.num] }))); const e1 = await falha(() => this.manda(this.compra(a))); ok('Item anunciado', !tem(f1.num) && a.meu && /não está mais/.test(e) && /própria conta/.test(e1), 'saiu da mochila. Não dá para vender em outro lugar nem comprar de si mesmo');
    let s = await this.ve(); r = await this.robo('compra', a); await this.ve(); const tx = Mercado.taxa(1005); ok('Alguém compra o seu item por 1.005', this.d.saldo === s + 1005 - tx && r.taxa === tx, `você recebeu ${v(1005 - tx)} na hora. Taxa de ${v(tx)}, igual ao jogo`);
    e = await falha(() => this.manda(this.lote({ tipo: 'retirar', id: a.id }))); ok('Retirar um anúncio já vendido', /já foi vendido/.test(e), `recusado: "${e}"`);
    const i2 = this.m.itens[0]; a = await anuncia(i2, 900); await this.manda(this.lote({ tipo: 'retirar', id: a.id })); await this.ve(); ok('Retirar um anúncio', peca(tem(i2.num)) === peca(i2) && !an(a.id), 'o mesmo item voltou para a mochila');
    s = await this.ve(); a = await deMentira(30, 'rubi'); await this.manda(this.compra(a)); await this.ve(); const rb = this.k5.rubi; a = await deMentira(600, 'rubi'); e = await falha(() => this.manda(this.compra(a))); await this.ve(); ok('Comprar em Rubi', rb === 470 && e === 'Rubis insuficientes' && this.k5.rubi === 470 && this.d.saldo === s, `500 → 470 Rubis, sem mexer no Gold. Por 600: "${e}"`);
    const i3 = this.m.itens[0]; await this.manda(this.lote({ tipo: 'favorito', id: i3.num, sim: true })); e = await falha(() => anuncia(i3, 50)); ok('Anunciar um favorito', /favorito/.test(e), `recusado: "${e}"`);
    await this.manda(this.caem(200, 9)); a = await deMentira(10); s = await this.ve(); e = await falha(() => this.manda(this.compra(a))); ok('Comprar com a mochila cheia', e === 'Mochila cheia' && await this.ve() === s, `recusado: "${e}". Nada foi cobrado`);
    await this.ve(); ok('Soma do registro igual ao saldo', +this.d.soma === this.d.saldo, `${v(+this.d.soma)} = ${v(this.d.saldo)}`);
  },

  // ---------- janela ----------
  abre() {
    if (Game.mode === 'title' || !SLOT) return UI.toast('Entre no jogo primeiro', 'warn');
    if (!Nuvem.logado) return UI.toast('Entre na sua conta para usar a carteira de teste', 'warn');
    this.fecha(); this.slot = SLOT; this.k = this.chave(); this.d = null; this.provas = []; this.ultimo = null; this.cai = this.ocupado = false;
    const o = this.box = document.createElement('div'), op = L => L.map(x => `<option>${x}</option>`).join(''); o.id = 'carteira'; o.className = 'overlay';
    o.innerHTML = `<div class="rk-box mk-box" role="dialog" aria-modal="true" aria-label="Carteira (teste)" tabindex="-1">
      <header><h2>Carteira (teste)</h2><span class="lj-teste">Saldo de mentira: não mexe no seu Gold</span><div class="mk-gold">${Inv.ic('frag')}<div><small>Saldo no servidor</small><b id="ct-saldo">...</b></div></div><button class="tc-btn" data-c="x" aria-label="Fechar">✕</button></header>
      <nav><button class="lj-btn" data-c="base">1. Base</button><button class="lj-btn" data-c="status">2. Status e poções</button><button class="lj-btn" data-c="itens">3. Itens</button><button class="lj-btn" data-c="ganhos">4. Ganhos</button><button class="lj-btn" data-c="mercado">5. Mercado</button></nav>
      <div class="ct-linha" data-aba="base"><label>Valor <input id="ct-valor" type="number" min="1" max="1000000000000" value="1000"></label>
        <span><select id="ct-entra" aria-label="Origem do crédito">${op(this.ENTRA)}</select><button class="lj-btn" data-c="credita">Creditar</button></span>
        <span><select id="ct-sai" aria-label="Destino do débito">${op(this.SAI)}</select><button class="lj-btn" data-c="debita">Debitar</button></span></div>
      <div class="ct-linha" data-aba="base"><button class="lj-btn" data-c="repete">Repetir o último pedido</button><button class="lj-btn" data-c="demais">Gastar mais do que tenho</button><button class="lj-btn" data-c="queda">Debitar e cair a internet</button><button class="lj-btn verde" data-c="provas">Rodar todas as provas</button></div>
      <div class="ct-linha" data-aba="status"><button class="lj-btn" data-c="dar">Dar 1 milhão de mentira</button><button class="lj-btn" data-c="pvida">10 poções de Vida</button><button class="lj-btn" data-c="pmana">10 poções de Mana</button><button class="lj-btn verde" data-c="provas2">Rodar todas as provas</button></div>
      <div class="ct-linha" data-aba="itens"><button class="lj-btn" data-c="dar">Dar 1 milhão de mentira</button><button class="lj-btn" data-c="caem">Cair 10 itens</button><button class="lj-btn" data-c="enche">Cair 200 itens</button><label>Auto Venda <select id="ct-auto"><option value="-1">Guardar tudo</option>${RARITIES.map((r, i) => `<option value="${i}">Até ${r.name}</option>`).join('')}</select></label><button class="lj-btn verde" data-c="provas3">Rodar todas as provas</button></div>
      <div class="ct-linha" data-aba="itens"><select id="ct-chefe" aria-label="Chefe">${Object.keys(BOSSES).map(k => `<option value="${k}">${BOSSES[k].name}</option>`).join('')}</select><select id="ct-dif" aria-label="Dificuldade">${BOSS_DIFFS.map((d, i) => `<option value="${i}">${d.name}</option>`).join('')}</select><button class="lj-btn" data-c="luta">Começar a luta</button><button class="lj-btn" data-c="venci">Venci</button></div>
      <div class="ct-linha" data-aba="ganhos"><select id="ct-hunt" aria-label="Hunt">${HUNTS.map(k => `<option value="${k}">${ROOMS[k].name}</option>`).join('')}</select><button class="lj-btn" data-c="entra">Entrar na hunt</button><button class="lj-btn" data-c="passa">Passar 30 min</button><button class="lj-btn" data-c="fora">Passar 8 h fora</button><button class="lj-btn verde" data-c="provas4">Rodar todas as provas</button></div>
      <div class="ct-linha" data-aba="ganhos"><button class="lj-btn" data-c="elite">Derrotar Elite</button><button class="lj-btn" data-c="morte">Morrer</button><button class="lj-btn" data-c="eco">Pegar o eco</button><button class="lj-btn" data-c="compara">Comparar com o meu jogo</button></div>
      <div class="ct-linha" data-aba="mercado"><button class="lj-btn" data-c="dar">Dar 1 milhão de mentira</button><button class="lj-btn" data-c="caem">Cair 10 itens</button><button class="lj-btn" data-c="robo">Criar anúncio de mentira</button><button class="lj-btn verde" data-c="provas5">Rodar todas as provas</button></div>
      <div class="ct-linha" data-aba="mercado"><label>Preço para anunciar <input id="ct-preco" type="number" min="2" max="1000000000000" value="1000"></label><select id="ct-moeda" aria-label="Moeda"><option value="gold">Gold</option><option value="rubi">Rubi</option></select></div>
      <div class="mk-lista"></div>
      <footer><span id="mk-msg" role="status"></span><button class="tc-btn" data-c="zera">Zerar o teste</button></footer></div>`;
    o.addEventListener('click', e => { if (e.target === o) return this.fecha(); const b = e.target.closest('[data-c]'); if (b) this.age(b.dataset.c, b.dataset.v); });
    o.querySelector('#ct-auto').addEventListener('change', e => { const ate = +e.target.value; this.faz(async () => { await this.manda(this.lote({ tipo: 'auto venda', ate })); return 'Auto Venda salva no servidor'; }); });
    o.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); this.fecha(); } });
    document.getElementById('stage').appendChild(o); o.firstChild.focus({ preventScroll: true }); this.pinta();
    this.faz(async () => { const r = await this.pendente(); if (this.aba === 'status') await this.lePrecos(); return r ? `Um pedido estava sem resposta. ${r.repetido ? 'O servidor já tinha feito, não repetiu' : 'Foi feito agora'}` : ''; });
  },
  fecha() { if (this.box) { this.box.remove(); this.box = null; } },
  diz(t, ruim) { const m = this.box && this.box.querySelector('#mk-msg'); if (m) { m.textContent = t; m.classList.toggle('ruim', !!ruim); } },
  async faz(f) {
    if (this.ocupado) return; const cx = this.box; this.ocupado = true; this.pinta(); this.diz('Enviando...'); let t = '', ruim = false;
    try { t = await f() || ''; } catch (e) { t = e.message; ruim = true; }
    try { await this.ve(); } catch (e) { t = t || e.message; ruim = true; }
    this.ocupado = false; if (this.box === cx && cx) { this.pinta(); this.diz(t, ruim); }
  },
  age(a, id) {
    Sfx.play('ui'); if (a === 'x') return this.fecha(); if (this.ocupado) return;
    if (a === 'base' || a === 'status' || a === 'itens' || a === 'ganhos' || a === 'mercado') { this.aba = a; this.provas = []; this.pinta(); return this.faz(async () => { if (a === 'status') await this.lePrecos(); return ''; }); }
    const compra = (...L) => this.faz(async () => { const r = await this.manda(this.lote(...L)), i = r.itens[0]; if (!i.feito) throw new Error('Gold insuficiente ou já no máximo'); return `Comprou ${i.feito} por ${fmtTudo(i.custo)}. Saldo: ${fmtTudo(r.saldo)}`; });
    if (a === 'mais1' || a === 'mais10') return compra({ tipo: 'status', id, n: a === 'mais1' ? 1 : 10 });
    if (a === 'pvida' || a === 'pmana') return compra({ tipo: 'poção', id: a === 'pvida' ? 'vida' : 'essencia', n: 10 });
    const cai = n => this.faz(async () => { const r = await this.manda(this.caem(n, 9)); return `Caíram ${n} itens${r.valor ? `. Vendidos ${r.auto + r.cheia} por ${fmtTudo(r.valor)}` : ''}`; });
    if (a === 'caem' || a === 'enche') return cai(a === 'caem' ? 10 : 200);
    if (a === 'forja') return this.faz(async () => { const r = await this.manda(this.lote({ tipo: 'forja', id: +id, n: 1 })), i = r.itens[0]; if (!i.feito) throw new Error('Gold insuficiente ou já no máximo'); return `Forjou para +${i.item.forja} por ${fmtTudo(i.custo)}`; });
    if (a === 'vende') return this.faz(async () => { const r = await this.manda(this.lote({ tipo: 'venda', ids: [+id] })); return `Vendeu por ${fmtTudo(-r.itens[0].custo)}`; });
    if (a === 'fav') return this.faz(async () => { const sim = !this.m.favoritos.includes(+id); await this.manda(this.lote({ tipo: 'favorito', id: +id, sim })); return sim ? 'Marcado como favorito' : 'Não é mais favorito'; });
    if (a === 'luta') return this.faz(async () => { const r = await this.rpc('carteira_teste_chefe', { p_chefe: this.box.querySelector('#ct-chefe').value, p_dif: +this.box.querySelector('#ct-dif').value, p_nivel: S.level }); return `Luta aberta. Vida: ${fmtTudo(r.vida)}. Tempo mínimo para a sua força: ${r.minimo} s`; });
    if (a === 'venci') return this.faz(async () => { const r = await this.manda(this.venci()), i = r.itens[0]; return `Vitória aceita com ${String(r.segundos).replace('.', ',')} s. Ganhou ${ITENS_ARTE.nome(this.doJogo(i))} (${RARITIES[i.r].name})`; });
    if (a === 'entra') return this.faz(async () => { this.cmp = null; const h = this.box.querySelector('#ct-hunt').value; await this.hunt(h, 0, S.level); return `Caçando em ${ROOMS[h].name}, de mentira`; });
    if (a === 'passa' || a === 'fora') return this.faz(async () => { const g = await this.adianta(a === 'passa' ? 1800 : 8 * 3600); return `Hunt: ${fmtTudo(g.gold)}${g.fora ? `. Tempo fora: ${fmtTudo(g.fora)}` : ''}. Itens: ${g.itens}`; });
    if (['elite', 'morte', 'eco', 'tarefa', 'baú'].includes(a)) return this.faz(async () => { const r = await this.acao(a, id === undefined ? undefined : +id), c = r.itens[0].custo; return a === 'morte' ? `${fmtTudo(c)} foram para o eco` : `Entrou ${fmtTudo(-c)}`; });
    if (a === 'vestir' || a === 'tirar') return this.faz(async () => { await this.acao(a, +id); return a === 'vestir' ? 'Vestido' : 'Voltou para a mochila'; });
    if (a === 'compara') return this.faz(() => this.compara());
    if (a === 'robo') return this.faz(async () => { await this.robo('anuncia', { preco: 1000 }); return 'Um vendedor de mentira anunciou um item por 1.000 de Gold'; });
    if (['compra5', 'retira5', 'robo5'].includes(a)) { const x = this.k5.anuncios.find(q => q.id === id); return this.faz(async () => { if (a === 'compra5') { await this.manda(this.compra(x)); return `Comprou por ${Mercado.valor(x.preco, x.moeda)}`; } if (a === 'retira5') { await this.manda(this.lote({ tipo: 'retirar', id })); return 'O item voltou para a mochila de teste'; } const r = await this.robo('compra', x); return `Vendido. Você recebeu ${Mercado.valor(r.preco - r.taxa, r.moeda)}`; }); }
    if (a === 'anuncia5') { const preco = Math.floor(+this.box.querySelector('#ct-preco').value), moeda = this.box.querySelector('#ct-moeda').value; if (!(preco >= 2 && preco <= 1e12)) return this.diz('Escreva um preço a partir de 2', 1); return this.faz(async () => { await this.manda(this.lote({ tipo: 'anunciar', id: +id, moeda, preco })); return `Anunciado por ${Mercado.valor(preco, moeda)}`; }); }
    if (a === 'dar') return this.faz(async () => { await this.manda(this.novo('admin', 1000000)); return 'Entrou 1 milhão de mentira'; });
    const q = i => this.box.querySelector(i).value, n = Math.floor(+q('#ct-valor')), v = x => fmtTudo(x), feito = r => `Saldo: ${v(r.saldo)}`;
    if (['credita', 'debita', 'queda'].includes(a) && !(n >= 1 && n <= 1e12)) return this.diz('Escreva um valor a partir de 1', 1);
    if (a === 'credita') this.faz(async () => `Creditou ${v(n)}. ${feito(await this.manda(this.novo(q('#ct-entra'), n)))}`);
    if (a === 'debita') this.faz(async () => `Debitou ${v(n)}. ${feito(await this.manda(this.novo(q('#ct-sai'), -n)))}`);
    if (a === 'repete') { if (!this.ultimo) return this.diz('Faça um crédito ou débito antes', 1); this.faz(async () => { const r = await this.manda(this.ultimo); return r.repetido ? 'Mesmo número: o servidor não fez de novo' : `Da primeira vez não tinha sido feito. Agora foi. ${feito(r)}`; }); }
    if (a === 'demais') this.faz(async () => { await this.manda(this.novo('forja', -(this.d.saldo + 1))); return 'ERRO: aceitou gastar sem saldo'; });
    if (a === 'queda') this.faz(async () => { this.cai = true; try { await this.manda(this.novo(q('#ct-sai'), -n)); } catch (e) { this.cai = false; if (e.message !== 'Sem conexão') throw e; } const r = await this.pendente(); return `A resposta se perdeu e o jogo mandou de novo. ${r.repetido ? 'Cobrou só 1 vez' : 'Foi feito agora'}. ${feito(await this.ve().then(saldo => ({ saldo })))}`; });
    if (a === 'provas' || a === 'provas2' || ['provas3', 'provas4', 'provas5'].includes(a)) this.faz(async () => { await (a === 'provas' ? this.prova() : a === 'provas2' ? this.provaStatus() : a === 'provas3' ? this.provaItens() : a === 'provas4' ? this.provaGanhos() : this.provaMercado()); const c = this.provas.filter(p => p.certo).length; return `${c} de ${this.provas.length} provas certas`; });
    if (a === 'zera') this.faz(async () => { await this.rpc('carteira_teste_zerar'); Store.del(this.k); this.provas = []; this.ultimo = this.cmp = null; return 'Teste zerado'; });
  },
  pinta() {
    if (!this.box) return; const d = this.d, v = n => (n > 0 ? '+' : '') + fmtTudo(n);
    this.box.querySelector('#ct-saldo').textContent = d ? fmtTudo(d.saldo) : '...'; this.box.querySelectorAll('button:not([data-c="x"])').forEach(b => { b.disabled = this.ocupado; });
    this.box.querySelectorAll('[data-aba]').forEach(e => { e.hidden = e.dataset.aba !== this.aba; }); this.box.querySelectorAll('nav button').forEach(b => { const on = b.dataset.c === this.aba; b.classList.toggle('verde', on); b.setAttribute('aria-pressed', on); });
    this.box.querySelector('[data-c="compara"]').textContent = this.cmp ? 'Ver a comparação' : 'Comparar com o meu jogo';
    if (this.m) this.box.querySelector('#ct-auto').value = this.m.auto;
    this.box.querySelector('.mk-lista').innerHTML = this.provas.map(p => `<div class="mk-h ct-p ${p.certo ? '' : 'nao'}"><b>${p.certo ? '✔' : '✘'} ${p.nome}</b><small>${p.tx}</small></div>`).join('') +
      (this.aba === 'status' && d && this.precos ? this.tabela() : '') + (this.aba === 'itens' && this.m ? this.mochila() : '') + (this.aba === 'ganhos' && this.g ? this.ganhos() : '') + (this.aba === 'mercado' && this.k5 ? this.mercado() : '') + (d && d.movimentos.length ? `<h3 class="ct-t">Registro de movimentos</h3>` + d.movimentos.map(m => `<div class="mk-h ct-m"><small>${new Date(m.em).toLocaleTimeString('pt-BR')}</small><span>${m.motivo}${m.vezes > 1 ? ` <small>(${m.vezes} juntos nesta hora)</small>` : ''}</span><b class="${m.gold < 0 ? 'sai' : ''}">${v(m.gold)}</b><span>saldo ${fmtTudo(m.saldo)}</span></div>`).join('') : '<p class="mk-vazio">Nenhum movimento ainda. Credite um valor ou clique em Rodar todas as provas.</p>');
  },
  // cada atributo: pontos no servidor, preço do próximo no servidor e na conta do jogo
  tabela() {
    return `<div class="ct-s ct-h"><span>Atributo</span><span>Pontos</span><span>Preço no servidor</span><span>Preço no jogo</span><span></span></div>` + ATTRS.map(a => {
      const n = this.d.pontos[a.id] || 0, s = this.precos.status[a.id][n], j = a.max !== undefined && n >= a.max ? undefined : this.custo(a, n), dis = s === undefined || s > this.d.saldo || this.ocupado ? 'disabled' : '';
      return `<div class="ct-s"><b>${a.name}</b><span>${n}${a.max !== undefined ? ' / ' + a.max : ''}</span><span>${s === undefined ? 'máximo' : fmtTudo(s)}</span><span class="${s === j ? 'ok' : 'nao'}">${j === undefined ? 'máximo' : fmtTudo(j)} ${s === j ? '✔' : '✘'}</span><span><button class="lj-btn" data-c="mais1" data-v="${a.id}" ${dis}>+1</button><button class="lj-btn" data-c="mais10" data-v="${a.id}" ${dis}>+10</button></span></div>`;
    }).join('');
  },
  // os últimos itens da mochila de mentira, com o preço do servidor e o do jogo
  mochila() {
    const L = this.m.itens, dis = this.ocupado ? 'disabled' : ''; if (!L.length) return '<p class="mk-vazio">Mochila de teste vazia. Clique em Cair 10 itens.</p>';
    return `<h3 class="ct-t">Mochila de teste: ${L.length} / ${GEAR_BAG_MAX}${L.length > 30 ? ' (os 30 últimos)' : ''}</h3><div class="ct-s ct-i ct-h"><span>Item</span><span>Venda no servidor</span><span>Venda no jogo</span><span>Próxima Forja</span><span></span></div>` + L.slice(-30).reverse().map(i => {
      const it = this.doJogo(i), j = Gear.sellValue(it), max = Gear.upMaxed(it), fav = this.m.favoritos.includes(i.num);
      return `<div class="ct-s ct-i"><b style="color:${RARITIES[i.r].color}">${ITENS_ARTE.nome(it)}${i.forja ? ` +${i.forja}` : ''}</b><span>${fmtTudo(i.valor)}</span><span class="${i.valor === j ? 'ok' : 'nao'}">${fmtTudo(j)} ${i.valor === j ? '✔' : '✘'}</span><span>${max ? 'máximo' : fmtTudo(Gear.upCost(it))}</span><span><button class="lj-btn" data-c="forja" data-v="${i.num}" ${max ? 'disabled' : dis}>Forjar</button><button class="lj-btn" data-c="vende" data-v="${i.num}" ${dis}>Vender</button><button class="lj-btn" data-c="vestir" data-v="${i.num}" ${i.classe && i.classe !== CLS ? 'disabled' : dis}>Vestir</button><button class="lj-btn" data-c="fav" data-v="${i.num}" aria-label="Favorito" aria-pressed="${fav}" ${dis}>${fav ? '★' : '☆'}</button></span></div>`;
    }).join('');
  },
  // bônus, hunt, eco, tarefas de hoje e itens vestidos, tudo como o servidor vê
  ganhos() {
    const g = this.g, h = g.hunt, dis = this.ocupado ? 'disabled' : '', n1 = x => x.toFixed(2).replace('.', ','), linha = (a, b, c = '') => `<div class="ct-s ct-g"><b>${a}</b><span>${b}</span><span>${c}</span></div>`;
    const nome = t => DAILY_POOL[t.tipo].txt(t.meta, t.alvo ? ['crawler', 'flyer', 'hopper', 'wasp', 'golem'][t.alvo - 1] : undefined);
    return linha('Bônus de Gold', `x${n1(g.mult)} e ${Math.round(g.sorte * 100)}% de Sorte`) + linha('Hunt', h ? `${huntName(h.sala, h.dif)}: ${fmtTudo(h.gold_min)} por minuto` : 'parado') + linha('Eco', g.eco ? `${fmtTudo(g.eco.gold)} em ${ROOMS[g.eco.sala].name}` : 'nenhum') +
      g.dia.tarefas.map((t, i) => linha(nome(t), `${fmtTudo(t.feito)} / ${fmtTudo(t.meta)}. Prêmio: ${fmtTudo(t.premio)}`, t.pago ? 'recebida' : `<button class="lj-btn" data-c="tarefa" data-v="${i}" ${dis}>Receber</button>`)).join('') +
      linha('Baú do dia', `Prêmio: ${fmtTudo(g.dia.bau)}`, g.dia.bau_pago ? 'aberto' : `<button class="lj-btn" data-c="baú" ${dis}>Abrir</button>`) +
      g.vestidos.map(i => linha(`Vestido: ${ITENS_ARTE.nome(this.doJogo(i))}`, RARITIES[i.r].name, `<button class="lj-btn" data-c="tirar" data-v="${i.num}" ${dis}>Tirar</button>`)).join('');
  },
  // anúncios de mentira de todo mundo, os meus itens e as últimas vendas
  mercado() {
    const k = this.k5, dis = this.ocupado ? 'disabled' : '', nome = i => `<b style="color:${RARITIES[i.r].color}">${ITENS_ARTE.nome(this.doJogo(i))}${i.forja ? ` +${i.forja}` : ''}</b>`, bt = (c, n, id, off) => `<button class="lj-btn" data-c="${c}" data-v="${id}" ${off ? 'disabled' : dis}>${n}</button>`;
    const linha = (a, b, c) => `<div class="ct-s ct-k">${a}<span>${b}</span><span>${c}</span></div>`, L = this.m ? this.m.itens.filter(i => !this.m.favoritos.includes(i.num)).slice(-15).reverse() : [];
    return `<h3 class="ct-t">Anúncios (Rubis de mentira: ${fmtTudo(k.rubi)})</h3>` + (k.anuncios.map(a => linha(nome(a.item), `${Mercado.valor(a.preco, a.moeda)}. ${a.meu ? 'Seu anúncio' : a.vend}`, a.meu ? bt('retira5', 'Retirar', a.id) + bt('robo5', 'Simular venda', a.id) : bt('compra5', 'Comprar', a.id, a.minha))).join('') || '<p class="mk-vazio">Nenhum anúncio. Clique em Criar anúncio de mentira.</p>') +
      (L.length ? '<h3 class="ct-t">Sua mochila de teste (os últimos 15)</h3>' + L.map(i => linha(nome(i), RARITIES[i.r].name, bt('anuncia5', 'Anunciar', i.num))).join('') : '') +
      (k.vendas.length ? '<h3 class="ct-t">Últimas compras e vendas</h3>' + k.vendas.map(x => linha(nome(x.item), x.vendi ? `Vendeu: recebeu ${Mercado.valor(x.preco - x.taxa, x.moeda)} (taxa ${fmtTudo(x.taxa)})` : `Comprou por ${Mercado.valor(x.preco, x.moeda)}`, '')).join('') : '');
  },
  build() {
    const pega = Coin.prototype.collect; Coin.prototype.collect = function () { const c = Carteira.cmp; if (c && !this.gold) { if (CacaServidor.onde() === c.k) c.jogo += this.value; else c.saiu = true; } return pega.apply(this, arguments); };
    const pg = document.querySelector('#p-admin [data-page="rec"]'); if (!pg) return;
    const f = document.createElement('fieldset'); f.innerHTML = '<legend>Carteira (teste)</legend><div class="ad-row"><button class="ad-btn gold">Abrir a carteira de teste</button></div><div class="ad-note">Etapas 1 a 5 do Gold no servidor, com saldo de mentira. Não mexe no seu personagem.</div>';
    f.querySelector('button').addEventListener('click', e => { e.currentTarget.blur(); this.abre(); }); pg.prepend(f);
  },
};
Carteira.build();
