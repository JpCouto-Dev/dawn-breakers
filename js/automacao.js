'use strict';
// ============================================================
//  Janela Automação (pedido do Sato em 2026-12-19): Presets · Regras · Prioridades do AUTO · Se morrer 3 vezes.
//  Tudo é salvo no personagem (S), então vai para a nuvem junto e nunca passa de um personagem para outro:
//   S.potAuto.vida / .essencia  limite em uso (0 = desligado); S.potAutoPct guarda a % para quando religar
//   S.autoReturn                "Voltar à hunt ao morrer";  S.potBuy  compra automática
//   S.autoPrio { ordem, off }   ordem e interruptores que o bot segue (js/bot.js)
//   S.morte3                    continuar | voltar | parar
//   S.autoPre { ativo, lista }  os três presets
//  As cinco regras valem também jogando na mão; as prioridades, só com o AUTO.
// ============================================================
const Automacao = {
  PRE: [['farm', 'Farm', 'hunts'], ['boss', 'Boss', 'bosses'], ['seguro', 'Seguro', 'escudo']],
  PRIO: { eco: ['Recuperar o eco', 'ghost'], raro: ['Inimigo raro', ''], perto: ['Inimigo mais próximo', 'sword'], bau: ['Abrir baú', 'chest'] },
  PADRAO: ['eco', 'raro', 'perto', 'bau'],
  M3: [['continuar', 'Continuar'], ['voltar', 'Voltar uma área'], ['parar', 'Parar o AUTO']],
  M3_TXT: {
    continuar: 'Na terceira morte, segue a regra "Voltar à hunt ao morrer".',
    voltar: 'Na terceira morte, caça na área anterior até liberar outra ou você escolher. Com "Voltar à hunt" desligado ou sem poção, renasce na Clareira.',
    parar: 'Na terceira morte, renasce e o AUTO desliga.',
  },
  M3_MIN: 10, // minutos sem morrer para o contador zerar
  POT: { vida: 'Vida', essencia: 'Essência' },

  // ---------- configuração do personagem ----------
  cfg() {
    S.potAuto = S.potAuto || { vida: 0, essencia: 0 };
    if (!S.potAutoPct) S.potAutoPct = { vida: S.potAuto.vida || 50, essencia: S.potAuto.essencia || 50 };
    if (S.autoReturn === undefined) S.autoReturn = true;
    return S.potAuto;
  },
  // personagem entrou no jogo: completa o que falta no save antigo e cria os três presets iguais à configuração de agora
  entrou() {
    this.zera(); this.falta = {}; this.arrasta = null; this.aviso = '';
    this.cfg();
    if (!S.autoPrio) S.autoPrio = { ordem: [...this.PADRAO], off: {} };
    if (!S.morte3) S.morte3 = 'continuar';
    if (!S.autoPre) { const c = JSON.stringify(this.captura()); S.autoPre = { ativo: null, lista: Object.fromEntries(this.PRE.map(([k]) => [k, JSON.parse(c)])) }; }
  },
  on(k) { return k === 'ret' ? S.autoReturn !== false : (this.cfg()[k] || 0) > 0; },
  pct(k) { this.cfg(); return S.potAutoPct[k] || 50; },
  ligadas() { return ['vida', 'essencia', 'ret'].filter(k => this.on(k)).length + POTIONS.filter(p => potBuyOf(p.id).on).length; },
  // dado estragado no save aparece como erro na regra; nunca vira outro valor em silêncio
  ruim(k) { const ok = v => Number.isFinite(v) && v >= 0 && v <= 100; return !ok(this.cfg()[k] || 0) || !ok(this.pct(k)); },
  ruimBuy(k) { const q = potBuyOf(k).qty; return !Number.isInteger(q) || q < 1 || q > POT_QTY_MAX; },
  ruimPrio() { const o = S.autoPrio && S.autoPrio.ordem; return !Array.isArray(o) || o.length !== this.PADRAO.length || this.PADRAO.some(k => !o.includes(k)); },

  // ---------- prioridades (lido pelo bot) ----------
  ordem() { const P = S.autoPrio || {}, off = P.off || {}; return (this.ruimPrio() ? this.PADRAO : P.ordem).filter(k => !off[k]); },
  move(k, para) {
    const o = S.autoPrio.ordem, de = o.indexOf(k); para = Math.max(0, Math.min(o.length - 1, para));
    if (de < 0 || de === para) return false;
    o.splice(de, 1); o.splice(para, 0, k); return true;
  },

  // ---------- presets ----------
  captura() {
    const b = k => ({ on: !!potBuyOf(k).on, qty: potBuyOf(k).qty || 10 }), P = S.autoPrio;
    return {
      vida: { on: this.on('vida'), pct: this.pct('vida') }, essencia: { on: this.on('essencia'), pct: this.pct('essencia') }, ret: this.on('ret'),
      compra: { vida: b('vida'), essencia: b('essencia') },
      ordem: this.ruimPrio() ? [...this.PADRAO] : [...P.ordem], off: this.PADRAO.filter(k => P.off && P.off[k]), morte3: S.morte3,
    };
  },
  aplica(c) {
    S.potAutoPct = { vida: c.vida.pct, essencia: c.essencia.pct };
    S.potAuto = { vida: c.vida.on ? c.vida.pct : 0, essencia: c.essencia.on ? c.essencia.pct : 0 };
    S.autoReturn = c.ret;
    S.potBuy = { vida: { ...c.compra.vida }, essencia: { ...c.compra.essencia } };
    S.autoPrio = { ordem: [...c.ordem], off: Object.fromEntries(c.off.map(k => [k, true])) };
    S.morte3 = c.morte3;
  },
  alterado() { const P = S.autoPre; return !!(P && P.ativo) && JSON.stringify(P.lista[P.ativo]) !== JSON.stringify(this.captura()); },
  nomePre(k) { return (this.PRE.find(x => x[0] === k) || [])[1]; },
  preset(k) {
    const P = S.autoPre, mudou = this.alterado();
    if (P.ativo === k && !mudou) return;
    if (!P.lista[k]) { this.aviso = `Erro: o preset ${this.nomePre(k)} está vazio no save.`; return; }
    // mudanças ainda não salvas só se perdem com o segundo clique
    if (mudou && !UI.sure('pre' + k, `O preset ${this.nomePre(P.ativo)} tem mudanças não salvas, que serão perdidas.`)) return;
    this.aplica(P.lista[k]); P.ativo = k; this.aviso = `Preset ${this.nomePre(k)} aplicado.`;
  },
  salva() {
    const P = S.autoPre; if (!P.ativo) return;
    P.lista[P.ativo] = this.captura(); this.aviso = `Preset ${this.nomePre(P.ativo)} salvo.`;
  },

  // ---------- "Se morrer 3 vezes" ----------
  mortes: { n: 0, onde: '', t: 0 },
  zera() { this.mortes = { n: 0, onde: '', t: 0 }; },
  seguidas() { const m = this.mortes; return m.n && Date.now() - m.t <= this.M3_MIN * 60000 ? m.n : 0; },
  // conta a morte; devolve true na terceira seguida na mesma área (e zera)
  morreu(area, dif) {
    if (!S.auto) return false;
    const onde = huntKey(area, dif), n = (this.mortes.onde === onde ? this.seguidas() : 0) + 1;
    this.mortes = { n, onde, t: Date.now() };
    if (n < 3) return false;
    this.zera(); return true;
  },
  voltaArea(id, d) {
    const i = HUNTS.indexOf(id); if (i < 0) return id;
    const para = HUNTS[Math.max(0, i - 1)];
    S.huntPinned = true; // fica aqui até liberar área nova ou escolher outra na mão
    UI.full = true;
    UI.toast(para === id ? `3 mortes seguidas: não há área antes de ${huntName(id, d)}, o AUTO continua nela` : `3 mortes seguidas: voltando para ${huntName(para, d)}`, 'warn');
    return para;
  },
  paraAuto() {
    S.auto = false; Bot.manualT = 0; Input.virtual = null; UI.dirty = true;
    UI.toast('3 mortes seguidas: o AUTO foi desligado', 'warn'); writeSave();
  },

  // ---------- compra automática sem Fragmentos: avisa uma vez, sem repetir ----------
  falta: {},
  semFrags(pt) {
    const t = this.falta[pt.id], agora = performance.now();
    this.falta[pt.id] = agora; // enquanto continuar faltando (ou faltar de novo em 2 minutos), não repete o aviso
    if (t && agora - t < 120000) return;
    UI.toast(`Sem Fragmentos para comprar ${pt.name}. A compra volta quando você juntar.`, 'warn');
  },

  // ---------- montagem ----------
  ic(n) { return Inv.ic(n); },
  init() {
    if (!Icons.ART.potblue) Icons.ART.potblue = Icons.ART.potion.map(r => r.replace(/R/g, 'C').replace(/r/g, 'c'));
    const P = $('p-auto'), hud = n => `<img src="img/hud/${n}.png?v=1" alt="" draggable="false">`;
    const tog = k => `<button class="au-tog" data-au="tog" data-k="${k}"></button>`;
    const pot = (k, cor) => `<div class="au-card au-row ${cor}" data-r="${k}"><div class="au-tx"><div class="au-top"><b><i class="pa-dot ${cor}"></i>${this.POT[k]}</b>${tog(k)}</div>
      <small class="au-sub"></small><div class="au-sl"><input type="range" min="5" max="95" step="5" data-sl="${k}" aria-label="Usar Poção de ${this.POT[k]} abaixo de"><b></b></div></div>
      <div class="au-pot" title="Poção de ${this.POT[k]} na mochila">${this.ic(k === 'vida' ? 'potion' : 'potblue')}<b></b></div></div>`;
    const buy = (k, cor) => `<div class="au-buy" data-b="${k}"><label><input type="checkbox" data-buy="${k}"><i class="au-ck"></i><i class="pa-dot ${cor}"></i><span>Comprar ${this.POT[k]} quando acabar:</span></label>
      <input type="number" data-qty="${k}" min="1" max="9999" step="1" inputmode="numeric" aria-label="Quantidade de Poção de ${this.POT[k]}"><span class="au-fr">${this.ic('frag')}com Fragmentos</span><small></small></div>`;
    $('au-pb').innerHTML = `<div class="au-col au-esq"><h3>Presets</h3>
        <div class="au-pres">${this.PRE.map(([k, n, i]) => `<button class="au-pre" data-au="pre" data-k="${k}">${hud(i)}<b>${n}</b><span></span></button>`).join('')}</div>
        <button class="au-salva" data-au="salva">Salvar preset atual</button>
        <dl class="au-res"><div><dt>Preset ativo:</dt><dd id="au-pa"></dd></div><div><dt>Regras ligadas:</dt><dd id="au-n"></dd></div></dl>
        <p class="au-msg" id="au-msg" role="status"></p></div>
      <div class="au-col au-meio"><h3>Regras</h3>${pot('vida', 'vida')}${pot('essencia', 'ess')}
        <div class="au-card au-ret"><div class="au-top"><b>Voltar à hunt ao morrer</b>${tog('ret')}</div><small id="au-rt"></small></div>
        <h4>Compra automática</h4><div class="au-card">${buy('vida', 'vida')}${buy('essencia', 'ess')}</div></div>
      <div class="au-col au-dir"><h3>Prioridades do AUTO</h3><small class="au-h">Arraste ou use as setas para mudar a ordem</small>
        <div id="au-prio">${this.PADRAO.map(k => { const [n, i] = this.PRIO[k]; return `<div class="au-p" data-p="${k}"><i class="au-g" aria-hidden="true"></i><b class="au-num"></b>${i ? `<span class="au-pi">${this.ic(i)}</span>` : ''}<span class="au-pn">${n}</span>
          <span class="au-sd"><button data-au="sobe" data-k="${k}" aria-label="Subir ${n}"></button><button data-au="desce" data-k="${k}" aria-label="Descer ${n}"></button></span>
          <label class="au-sw"><input type="checkbox" data-prio="${k}" aria-label="${n}"><i></i></label></div>`; }).join('')}</div>
        <p class="au-al" id="au-al"></p>
        <div class="au-card au-m3"><h4>Se morrer 3 vezes</h4><div role="group" aria-label="Se morrer 3 vezes">${this.M3.map(([k, n]) => `<button data-au="m3" data-k="${k}">${n}</button>`).join('')}</div><small id="au-m3t"></small><small id="au-m3n"></small></div></div>`;

    P.addEventListener('click', e => {
      const b = e.target.closest('[data-au]'); if (!b || b.disabled) return;
      const a = b.dataset.au, k = b.dataset.k;
      if (a === 'auto') return UI.toggleAuto(); // o mesmo botão da barra de atalhos
      this.aviso = '';
      if (a === 'tog') { if (k === 'ret') S.autoReturn = !this.on('ret'); else { const A = this.cfg(); A[k] = A[k] > 0 ? 0 : this.pct(k); } }
      else if (a === 'pre') this.preset(k);
      else if (a === 'salva') this.salva();
      else if (a === 'm3') { S.morte3 = k; this.zera(); }
      else if (a === 'conserta') S.autoPrio = { ordem: [...this.PADRAO], off: {} };
      else if (a === 'sobe' || a === 'desce') this.move(k, S.autoPrio.ordem.indexOf(k) + (a === 'sobe' ? -1 : 1));
      Sfx.play('ui'); writeSave(); this.render();
      if ((a === 'sobe' || a === 'desce') && e.detail === 0) b.focus(); // teclado: o foco segue o item
    });
    P.addEventListener('input', e => {
      const k = e.target.dataset.sl; if (!k) return;
      const v = +e.target.value; this.cfg(); S.potAutoPct[k] = v;
      if (S.potAuto[k] > 0 || !Number.isFinite(S.potAuto[k])) S.potAuto[k] = v; // ligado: a nova % já vale
      this.aviso = ''; this.render();
    });
    P.addEventListener('change', e => {
      const d = e.target.dataset, set = (k, o) => { S.potBuy = Object.assign({}, S.potBuy, { [k]: Object.assign({}, potBuyOf(k), o) }); };
      this.aviso = '';
      if (d.buy) { set(d.buy, { on: e.target.checked }); if (e.target.checked) potionAutoBuy(); }
      else if (d.qty) { const v = Math.max(1, Math.min(POT_QTY_MAX, Math.floor(+e.target.value || 1))); e.target.value = v; set(d.qty, { qty: v }); }
      else if (d.prio) { if (e.target.checked) delete S.autoPrio.off[d.prio]; else S.autoPrio.off[d.prio] = true; }
      else if (!d.sl) return;
      writeSave(); this.render();
    });
    // teclado: o que está em foco responde, sem abrir o chat nem mexer o personagem
    P.addEventListener('keydown', e => {
      if (e.key === 'Escape' || e.target === P) return;
      if (e.key === 'Tab' || e.target.matches('input') || e.key === 'Enter' || e.key === ' ') e.stopPropagation();
      if (e.repeat && e.target.matches('button') && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
      if (e.key === 'Enter' && e.target.matches('input[type=number]')) e.target.blur();
      if (e.key === 'Enter' && e.target.matches('input[type=checkbox]')) e.target.click();
    });
    // arrastar a prioridade (mouse ou dedo) pela alça, pelo número, pelo ícone ou pelo nome
    const L = $('au-prio');
    L.addEventListener('pointerdown', e => {
      const r = e.target.closest('.au-p'); if (!r || e.button || this.ruimPrio() || !e.target.closest('.au-g, .au-num, .au-pi, .au-pn')) return;
      e.preventDefault(); e.stopPropagation(); this.arrasta = r.dataset.p; L.setPointerCapture(e.pointerId); this.render();
    });
    L.addEventListener('pointermove', e => {
      if (!this.arrasta) return;
      const o = S.autoPrio.ordem, i = o.findIndex(k => e.clientY < L.querySelector(`[data-p="${k}"]`).getBoundingClientRect().bottom);
      if (this.move(this.arrasta, i < 0 ? o.length - 1 : i)) { this.aviso = ''; this.render(); }
    });
    const solta = () => { if (!this.arrasta) return; this.arrasta = null; writeSave(); this.render(); };
    L.addEventListener('pointerup', solta); L.addEventListener('pointercancel', solta);
    addEventListener('resize', () => setTimeout(() => this.coloca(), 60));
  },

  // ---------- desenho ----------
  aviso: '', arrasta: null,
  render() {
    const P = $('p-auto'); if (!P || P.classList.contains('hidden') || !S.autoPre) return;
    const q = s => P.querySelector(s), put = (el, t) => { if (el.textContent !== t) el.textContent = t; }, foco = document.activeElement;
    // AUTO: o mesmo estado do botão da barra de atalhos
    const manual = S.auto && Bot.manualT > 0, a = $('au-auto');
    a.classList.toggle('on', S.auto && !manual); a.classList.toggle('wait', manual); a.setAttribute('aria-pressed', !!S.auto);
    put($('au-auto-sub'), !S.auto ? 'Desligado' : manual ? `em ${Math.ceil(Bot.manualT / 60)}s` : 'Ligado');
    for (const k of ['vida', 'essencia', 'ret']) { const b = q(`[data-au="tog"][data-k="${k}"]`), on = this.on(k); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); put(b, on ? 'Ligado' : 'Desligado'); }
    for (const k of ['vida', 'essencia']) {
      const r = q(`[data-r="${k}"]`), p = this.pct(k), sl = q(`[data-sl="${k}"]`), erro = this.ruim(k), n = (S.potions && S.potions[k]) || 0;
      r.classList.toggle('off', !this.on(k)); r.classList.toggle('ruim', erro);
      put(r.querySelector('.au-sub'), erro ? 'Erro: porcentagem inválida no save. Mova o controle para corrigir.' : `usar abaixo de ${p}%`);
      put(r.querySelector('.au-sl b'), erro ? 'Erro' : p + '%');
      if (foco !== sl && +sl.value !== p) sl.value = p;
      sl.style.setProperty('--p', ((p - 5) / 90 * 100) + '%');
      put(r.querySelector('.au-pot b'), fmt(n));
      // compra automática
      const b = q(`[data-b="${k}"]`), ab = potBuyOf(k), pt = POTIONS.find(x => x.id === k), cb = b.querySelector('[data-buy]'), qi = b.querySelector('[data-qty]'), eb = this.ruimBuy(k);
      if (cb.checked !== !!ab.on) cb.checked = !!ab.on;
      if (foco !== qi && qi.value !== String(ab.qty)) qi.value = String(ab.qty);
      const s = b.querySelector('small'), vazio = !!ab.on && !eb && n <= 0 && S.frags < pt.cost;
      s.classList.toggle('ruim', eb || vazio);
      put(s, eb ? 'Erro: quantidade inválida no save. Digite um número de 1 a 9999.' : vazio ? 'Sem Fragmentos agora. A compra volta quando você juntar.'
        : `${fmt(pt.cost)} ${pt.cost === 1 ? 'Fragmento' : 'Fragmentos'} cada, ${fmt(pt.cost * ab.qty)} no total. Se faltar, compra o que der.`);
    }
    put($('au-rt'), 'Só volta enquanto houver Poção de Vida na mochila (morrer não gasta poção); senão renasce na Clareira Musgosa. Com o AUTO e o "Avançar sozinho" ligados, ele sai da Clareira e volta a caçar.');
    // presets
    const A = S.autoPre, mudou = this.alterado(), nome = this.nomePre(A.ativo);
    for (const [k] of this.PRE) {
      const b = q(`[data-au="pre"][data-k="${k}"]`), on = A.ativo === k;
      b.classList.toggle('on', on); b.classList.toggle('mudou', on && mudou); b.setAttribute('aria-pressed', on); put(b.querySelector('span'), on ? (mudou ? 'Alterado' : 'Ativo') : '');
    }
    q('[data-au="salva"]').disabled = !A.ativo || !mudou;
    put($('au-pa'), nome || 'Nenhum'); put($('au-n'), `${this.ligadas()} de 5`);
    put($('au-msg'), this.aviso || (!A.ativo ? 'Escolha um preset para salvar suas mudanças nele.' : mudou ? `${nome} tem mudanças não salvas.` : ''));
    const se = $('au-selo'); put(se, nome ? `Preset ${nome} ${mudou ? 'alterado' : 'ativo'}` : 'Nenhum preset ativo'); se.className = !nome ? 'nada' : mudou ? 'mudou' : '';
    // prioridades
    const err = this.ruimPrio(), ord = err ? this.PADRAO : S.autoPrio.ordem, L = $('au-prio'), off = (S.autoPrio && S.autoPrio.off) || {};
    ord.forEach((k, i) => { const r = L.querySelector(`[data-p="${k}"]`); if (L.children[i] !== r) L.insertBefore(r, L.children[i]); });
    ord.forEach((k, i) => {
      const r = L.children[i], cb = r.querySelector('[data-prio]');
      put(r.querySelector('.au-num'), String(i + 1)); r.classList.toggle('off', !!off[k]); r.classList.toggle('leva', this.arrasta === k);
      if (cb.checked === !!off[k]) cb.checked = !off[k];
      cb.disabled = err; r.querySelector('[data-au="sobe"]').disabled = err || !i; r.querySelector('[data-au="desce"]').disabled = err || i === ord.length - 1;
    });
    const al = $('au-al'), t = err ? 'erro' : ord.every(k => off[k]) ? 'tudo' : off.perto ? 'perto' : 'ok';
    if (al.dataset.t !== t) {
      al.dataset.t = t;
      al.innerHTML = { erro: 'Erro: a ordem salva está inválida. O AUTO usa a ordem padrão. <button data-au="conserta">Restaurar a ordem padrão</button>',
        tudo: 'Sem alvo: confira as prioridades. O AUTO fica na entrada do mapa, junta moedas e ataca quem chegar perto. Chefe ele sempre enfrenta.',
        perto: 'Sem outro alvo, o AUTO fica na entrada do mapa e ataca quem chegar perto. Chefe ele sempre enfrenta.', ok: '' }[t];
    }
    // 3 mortes
    for (const b of P.querySelectorAll('[data-au="m3"]')) { const on = b.dataset.k === S.morte3; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    put($('au-m3t'), this.M3_TXT[S.morte3] || 'Erro: opção inválida no save. Escolha uma das três.');
    put($('au-m3n'), `Mortes seguidas nesta área: ${World.id && this.mortes.onde === huntKey(World.id, Game.huntD()) ? this.seguidas() : 0} de 3`);
  },

  // ---------- lugar na tela (igual à janela Status) ----------
  abriu() { this.aviso = ''; this.render(); this.coloca(); },
  coloca() {
    const p = $('p-auto'); if (!p || p.classList.contains('hidden')) return;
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
Automacao.init();
