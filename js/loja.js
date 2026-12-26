'use strict';
// ============================================================
//  Janela da Loja (pedido do Sato em 2026-12-19). Só apresentação: textos e preços vêm de js/loja-catalogo.js,
//  saldos, VIP, posse e compras de js/loja-servico.js, suprimentos da lógica que o jogo já tinha.
//  A estrutura é refeita só quando algo importante muda (chave()); os números correm no lugar (vivo()).
// ============================================================
const Loja = {
  CATS: [['destaques', 'Destaques', 'star'], ['vip', 'VIP', 'crown'], ['outfits', 'Outfits', 'shirt'], ['suprimentos', 'Suprimentos', 'potion']],
  tab: 'destaques', classe: 'todas', foco: '', dlg: null, qtd: {}, _chave: '', _raf: 0, _volta: null, _monte: {},

  // ---------- ajudas ----------
  el(id) { return document.getElementById(id); },
  ic(nome, k = 2) { const b = Icons.build(nome); return `<img class="pxi" src="${b.src}" alt="" draggable="false" style="width:${b.w * k}px;height:${b.h * k}px">`; },
  data(t) { return new Date(t).toLocaleDateString('pt-BR'); },
  rubi(n) { return `${this.ic('ruby', 1.5)} ${fmt(n)} Rubis`; },
  // monte de rubis lapidados, desenhado em pixel (n pedras). Sempre o mesmo desenho para o mesmo n
  monte(n) {
    if (this._monte[n]) return this._monte[n];
    const W = 72, H = 56, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); let s = n * 7919 + 13; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.fillStyle = 'rgba(0,0,0,.45)';
    for (let y = -3; y <= 3; y++) { const w = Math.round((14 + n * 1.3) * Math.sqrt(1 - y * y / 12)); g.fillRect(W / 2 - w, H - 5 + y, w * 2, 1); }
    const tons = ['#4a0d16', '#6b141e', '#8c2029', '#ab3038', '#c74a4c', '#de8078'], N = 7, VOLTA = Math.PI * 2;
    const dentro = (Q, x, y) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][1] > y) !== (Q[j][1] > y) && x < (Q[j][0] - Q[i][0]) * (y - Q[i][1]) / (Q[j][1] - Q[i][1]) + Q[i][0]) c = !c; return c; };
    // pedra: contorno irregular, mesa clara no meio e facetas em volta; a luz vem de cima e da esquerda
    const pedra = (cx, cy, r) => {
      const giro = R() * .8, P = Array.from({ length: N }, (_, i) => { const a = giro + i * VOLTA / N, k = r * (.86 + R() * .24); return [cx + Math.cos(a) * k * .9, cy + Math.sin(a) * k]; });
      const tx = cx - r * .12, ty = cy - r * .18, mesa = P.map(([x, y]) => [tx + (x - cx) * .5, ty + (y - cy) * .5]);
      const fora = P.map(([x, y]) => [x + Math.sign(x - cx) * 1.1, y + Math.sign(y - cy) * 1.1]);
      for (let y = Math.floor(cy - r - 3); y <= cy + r + 3; y++) for (let x = Math.floor(cx - r - 3); x <= cx + r + 3; x++) {
        const px = x + .5, py = y + .5; let cor = '#1c070b';
        if (!dentro(fora, px, py)) continue;
        if (dentro(P, px, py)) {
          if (dentro(mesa, px, py)) cor = tons[px - tx + py - ty < -r * .25 ? 5 : 4];
          else {
            const f = Math.floor(((Math.atan2(py - ty, px - tx) - giro + VOLTA * 2) % VOLTA) / (VOLTA / N)), m = giro + (f + .5) * VOLTA / N;
            cor = tons[Math.max(0, Math.min(4, Math.round(1.8 - Math.sin(m) * 1.5 - Math.cos(m))))];
          }
        }
        g.fillStyle = cor; g.fillRect(x, y, 1, 1);
      }
    };
    const filas = []; let resta = n, base = Math.ceil((Math.sqrt(8 * n + 1) - 1) / 2);
    while (resta > 0) { const q = Math.min(resta, Math.max(1, base--)); filas.push(q); resta -= q; }
    const r = n < 4 ? 10 : n < 9 ? 8.6 : 7.6;
    for (let f = filas.length - 1; f >= 0; f--) for (let i = 0; i < filas[f]; i++) pedra(W / 2 + (i - (filas[f] - 1) / 2) * r * 1.6 + (R() - .5) * 2, H - 9 - f * r * 1.15 + (R() - .5) * 2, r * (.86 + R() * .24));
    if (n > 4) { g.fillStyle = '#f3d9a0'; for (const [x, y] of [[W / 2 + 17, 12], [W / 2 - 20, 22]]) { g.fillRect(x, y - 2, 1, 5); g.fillRect(x - 2, y, 5, 1); } }
    return (this._monte[n] = cv.toDataURL());
  },

  // ---------- estado da conta, de uma fonte só ----------
  est() { return LojaServico.estado(); },
  posse(s) { return Skins.key(CLS, S.outfit) === s.id ? 'equipada' : LojaServico.tem(s.id) ? 'possuida' : 'bloqueada'; },
  classes() { return [CLS, ...Object.keys(CLASSES).filter(c => c !== CLS)]; },
  chave() {
    return JSON.stringify([this.tab, this.classe, CLS, SLOT, S.outfit || '', this.est(), LojaServico.emTeste(), SKINS.map(s => [LojaServico.tem(s.id), (Skins.est[s.id] || {}).st === 'erro'])]);
  },

  // ---------- abrir, fechar, tamanho ----------
  monta() {
    const p = this.el('p-loja');
    this.el('lj-cats').innerHTML = this.CATS.map(([k, n, i]) => `<button data-a="tab" data-v="${k}" data-k="cat-${k}">${this.ic(i, 1.8)}<span>${n}</span></button>`).join('');
    p.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) this.age(b.dataset.a, b.dataset.v, b); });
    p.addEventListener('keydown', e => {
      const t = e.target, campo = t.tagName === 'INPUT' && t.type === 'number';
      if (e.key === 'Tab') return e.stopPropagation();
      if (t === p) return; // foco na janela, sem botão escolhido: as teclas continuam do jogo
      if (campo) { if (e.key === 'Escape' || e.key === 'Enter') t.blur(); return e.stopPropagation(); }
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.stopPropagation(); // não pula nem abre o chat
      if (t.dataset.a && t.tagName !== 'BUTTON') { e.preventDefault(); if (!e.repeat) this.age(t.dataset.a, t.dataset.v, t); }
      else if (e.repeat) e.preventDefault();
    });
    p.addEventListener('input', e => { const id = e.target.dataset.qtd; if (id) { this.qtd[id] = Math.max(1, Math.min(LOJA.SUP_MAX, Math.floor(+e.target.value || 1))); this.vivo(); } });
    p.addEventListener('focusout', e => { if (e.target.dataset.qtd) setTimeout(() => this.vivo(), 0); });
    p.addEventListener('change', e => {
      if (e.target.id !== 'autoammo') return;
      S.autoAmmo = e.target.checked; if (S.autoAmmo && S.ammo < 40) Cls.autoAmmo(); writeSave(); UI.full = UI.dirty = true;
    });
    // prévia correndo: um cartão por vez (mouse, foco do teclado ou toque)
    const cartao = e => { const c = e.target.closest && e.target.closest('[data-skin]'); return c ? c.dataset.skin : ''; };
    p.addEventListener('pointerover', e => { const id = cartao(e); if (id !== this.foco && (id || e.pointerType === 'mouse')) this.focar(id); });
    p.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this.focar(''); });
    p.addEventListener('focusin', e => { const id = cartao(e); if (id && id !== this.foco) this.focar(id); });
    p.addEventListener('error', e => { const f = e.target.closest && e.target.closest('.lj-foto'); if (f && e.target.tagName === 'IMG') f.classList.add('falhou'); }, true);
    addEventListener('resize', () => setTimeout(() => this.coloca(), 60)); // depois de a tela decidir se é de celular
    addEventListener('storage', e => { if (e.key === Conta.KEY) this.vivo(); });
    setTimeout(() => { for (const { tx, r } of LojaServico.retomar()) this.avisa(tx, r, true); }, 0);
  },
  abriu() {
    this.dlg = null; this.pintaDlg(); this.foco = ''; this._chave = '';
    const a = document.activeElement, teclado = a && a.dataset && a.dataset.panel === 'p-loja';
    this.coloca(); this.vivo();
    if (teclado) this.el('lj-cats').querySelector('.on').focus();
  },
  // centralizada, logo abaixo da barra de atalhos e sem sair da tela
  coloca() {
    const p = this.el('p-loja'); if (p.classList.contains('hidden')) return;
    if (document.body.classList.contains('small')) { p.style.height = ''; return; }
    const H = this.el('stage').clientHeight, nav = this.el('navbar');
    const L = UI.layout['p-loja'] || {}, W = this.el('stage').clientWidth;
    let top = parseFloat(p.style.top) || 0;
    // tela baixa: sobe por cima da barra de atalhos, para caber sem rolagem
    if (!L.pos) { const b = nav.offsetTop + nav.offsetHeight + 8; top = b < H / 2 && H - b - 8 >= this.MIN_H ? b : 8; }
    else top = Math.max(0, Math.min(top, H - this.MIN_H - 8));
    p.style.width = L.w ? Math.max(Math.min(this.MIN_W, W - 8), Math.min(L.w, W - 8)) + 'px' : '';
    if (L.pos) p.style.left = Math.max(0, Math.min(parseFloat(p.style.left) || 0, W - p.offsetWidth)) + 'px';
    p.classList.toggle('sobre', !L.pos && top < nav.offsetTop + nav.offsetHeight); // por cima da barra de atalhos, não embaixo dela
    p.style.top = top + 'px'; p.style.height = Math.min(L.h || 900, H - top - 8) + 'px';
    this.ajusta();
  },
  // sem rolagem (pedido do Sato, 2026-12-19): usa o desenho mais folgado que couber (normal, a1, a2 ou a3).
  // Nenhum nível deixa texto menor que 12px. Em tela estreita (celular) a lista continua rolando
  MIN_W: 920, MIN_H: 600,
  ajusta(de = 0) {
    const p = this.el('p-loja'), a = this.el('lj-area'), fixo = document.body.classList.contains('small') || p.offsetWidth <= 900;
    for (let n = fixo ? 0 : de; n <= 3; n++) {
      for (const i of [1, 2, 3]) p.classList.toggle('a' + i, !fixo && n >= i);
      this.nivel = n; if (fixo || a.scrollHeight <= a.clientHeight + 1) return;
    }
  },
  // cantinho de ajustar o tamanho: muda largura e altura, e o conteúdo se arruma. Duplo clique volta ao normal
  puxador(p) {
    const h = document.createElement('div'); h.className = 'rz'; h.title = 'Arraste para ajustar o tamanho · duplo clique volta ao normal'; p.appendChild(h);
    h.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); UI.anchorTopLeft(p);
      const st = this.el('stage'), w0 = p.offsetWidth, h0 = p.offsetHeight, x0 = e.clientX, y0 = e.clientY, l = parseFloat(p.style.left), t = parseFloat(p.style.top);
      const lim = (v, min, max) => Math.round(Math.max(Math.min(min, max), Math.min(v, max)));
      let mexeu = false; p.classList.add('dragging'); h.setPointerCapture(e.pointerId);
      const mv = ev => {
        mexeu = true;
        p.style.width = lim(w0 + ev.clientX - x0, this.MIN_W, st.clientWidth - l - 4) + 'px'; p.style.height = lim(h0 + ev.clientY - y0, this.MIN_H, st.clientHeight - t - 4) + 'px';
        this.ajusta();
      };
      const up = () => {
        h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
        p.classList.remove('dragging');
        if (mexeu) UI.saveLayout(p, { pos: `left:${p.style.left};top:${p.style.top}`, w: p.offsetWidth, h: p.offsetHeight });
      };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
    h.addEventListener('dblclick', e => {
      e.stopPropagation(); UI.saveLayout(p, { pos: '', w: 0, h: 0 });
      p.style.cssText = p.dataset.pos; this.coloca();
    });
  },
  // Esc: fecha o detalhe ou a confirmação antes da janela. true = tratou
  volta() {
    if (!this.dlg) return false;
    if (LojaServico.ocupado) return true; // compra em andamento: espera a resposta
    const de = this.dlg.de; // a confirmação aberta a partir do detalhe volta para ele
    if (de) { this.dlg = de; this.pintaDlg(true); } else this.fechaDlg();
    return true;
  },
  vai(tab) {
    this.tab = tab; this.foco = ''; this._chave = ''; this.vivo(); this.el('lj-area').scrollTop = 0;
    this.el('lj-cats').querySelector('.on').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  },

  // ---------- ações dos botões ----------
  age(a, v, b) {
    if (a === 'comprasup') return this.compraSup(v, b.dataset.q);
    if (a === 'usa') { usePotion(v); return this.vivo(); }
    Sfx.play('ui');
    if (a === 'tab') { if (this.dlg) { this._volta = 'cat-' + v; this.fechaDlg(); } this.vai(v); }
    else if (a === 'classe') { this.classe = v; this.vivo(); }
    else if (a === 'q') { this.qtd[v] = b.dataset.q === 'max' ? 'max' : +b.dataset.q; this.vivo(); }
    else if (a === 'ver') this.abreDlg({ t: 'outfit', id: v, acao: false });
    else if (a === 'experimenta') { this.dlg.acao = !this.dlg.acao; this.dlg.t0 = 0; this.pintaDlg(); }
    else if (a === 'equipa') this.equipa(v);
    else if (a === 'recarrega') { const D = this.dlg, ida = Skins.carrega(v); this.pintaDlg(); ida.then(() => { if (this.dlg === D) this.pintaDlg(); }); }
    else if (a === 'foto') { const f = b.closest('.lj-foto'), im = f.querySelector('img'); f.classList.remove('falhou'); im.src = Skins.get(v).mini + '?r=' + Date.now(); }
    else if (a === 'saldo') { this._chave = ''; this.vivo(); if (!this.est().ok) UI.toast('Loja: o saldo continua indisponível. Tente de novo daqui a pouco.', 'warn'); }
    else if (a === 'compra') { const [tipo, item] = v.split(':'); this.abreDlg({ t: 'confirma', tx: LojaServico.nova(tipo, item), de: this.dlg && this.dlg.t === 'outfit' ? this.dlg : null }); }
    else if (a === 'addrubi') this.addRubi();
    else if (a === 'gerencia') this.abreDlg({ t: 'vip' });
    else if (a === 'confirma') this.confirma();
    else if (a === 'fecha') this.volta();
  },

  // ---------- adicionar Rubi: página de fora do jogo ----------
  addRubi() {
    if (LojaServico.ocupado) return;
    if (LOJA.paginaRubis) window.open(LOJA.paginaRubis, '_blank', 'noopener');
    else this.abreDlg({ t: 'rubi', de: this.dlg && this.dlg.t !== 'rubi' ? this.dlg : null });
  },
  d_rubi() {
    return `<h3>Adicionar Rubi</h3><img class="lj-monte" src="${this.monte(8)}" alt="" draggable="false"><p>A página para adicionar Rubi ainda não está pronta. Em breve!</p>
      <div class="lj-bts"><button class="lj-btn verde" data-a="fecha" data-k="fecha">Entendi</button></div>`;
  },

  // ---------- compra ----------
  compraSup(id, q) {
    const n = q ? +q : this.quanto(LOJA.sup(id));
    if (!LOJA.compraSup(id, n)) UI.toast('Fragmentos insuficientes', 'warn');
    UI.dirty = UI.full = true; if (UI.visible('p-inv')) Inv.render(true);
    this.vivo();
  },
  quanto(s) { const q = this.qtd[s.id] || 1; return q === 'max' ? Math.max(1, Math.min(LOJA.SUP_MAX, Math.floor(S.frags / s.preco))) : q; },
  MOTIVO: {
    indisponivel: 'Ainda não disponível. Nada foi cobrado.', falha: 'A compra não foi concluída e nada foi cobrado. Tente de novo.',
    saldo: 'Rubis insuficientes. Nada foi descontado.', possuida: 'Você já tem este outfit. Nada foi descontado.', vip_ativo: 'Você já tem o VIP ativo. Nada foi cobrado.',
    teste_usado: 'O teste grátis já foi usado nesta conta.', preco: 'O preço deste outfit está indisponível. Nada foi descontado.', ocupado: 'Já há uma compra em andamento.',
  },
  async confirma() {
    const D = this.dlg; if (!D || D.t !== 'confirma' || LojaServico.ocupado) return;
    const tx = D.tx; D.msg = '';
    const ida = LojaServico.comprar(tx); this.pintaDlg();
    const r = await ida;
    if (r.ok) {
      this.avisa(tx, r);
      if (this.dlg === D) { if (D.de) { this.dlg = D.de; this.pintaDlg(true); } else this.fechaDlg(); }
    } else if (this.dlg === D) { D.msg = this.MOTIVO[r.motivo] || this.MOTIVO.falha; D.fim = r.motivo !== 'falha' && r.motivo !== 'ocupado'; this.pintaDlg(); }
    else this.avisa(tx, r);
    this.vivo(); Skins.render(); UI.dirty = UI.full = true;
  },
  avisa(tx, r, depois) {
    if (r.ok) Sfx.play('buy');
    const i = this.item(tx), vip = { cancelar: 'Renovação do VIP cancelada', reativar: 'Renovação do VIP reativada', gratis: 'Teste grátis do VIP ativado' }[tx.item] || 'VIP da Aurora ativado';
    const feito = tx.tipo === 'rubis' ? `+${fmt(i.qtd)} Rubis` : tx.tipo === 'vip' ? vip : `Outfit liberado: ${i.nome}`;
    UI.toast(r.ok ? (depois ? 'Compra que ficou pela metade concluída: ' : '') + feito : 'Loja: ' + (this.MOTIVO[r.motivo] || this.MOTIVO.falha), r.ok ? 'gold' : 'warn');
  },
  item(tx) { return tx.tipo === 'rubis' ? LOJA.rubis.find(p => p.id === tx.item) : tx.tipo === 'outfit' ? Skins.get(tx.item) : LOJA.vip; },
  async equipa(id) {
    Skins.sel = id; await Skins.equipa(id);
    if (S.outfit === id) UI.toast(`Outfit equipado: ${Skins.get(id).nome}`, 'gold');
    this.vivo();
  },

  // ---------- desenho ----------
  // chamada pela interface do jogo algumas vezes por segundo
  vivo() {
    if (!UI.visible('p-loja')) return;
    const k = this.chave(), p = this.el('p-loja'), area = this.el('lj-area');
    if (k !== this._chave) {
      this._chave = k; const y = area.scrollTop, f = document.activeElement, fk = f && area.contains(f) && f.dataset.k;
      this.el('lj-teste').classList.toggle('hidden', !LojaServico.emTeste());
      this.el('lj-cats').querySelectorAll('button').forEach(b => { const on = b.dataset.v === this.tab; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
      this.saldos(); area.innerHTML = this['t_' + this.tab](); this.ajusta(); area.scrollTop = y;
      const n = fk && area.querySelector(`[data-k="${fk}"]`); if (n) n.focus({ preventScroll: true });
      if (this.foco) this.focar(this.foco);
      if (this.dlg && !LojaServico.ocupado) this.pintaDlg();
    }
    const poe = (q, t, r = p) => { for (const n of r.querySelectorAll(q)) if (n.textContent !== t) n.textContent = t; };
    poe('[data-n="frags"]', fmt(S.frags)); poe('[data-n="gold"]', fmt(S.gold || 0));
    for (const c of area.querySelectorAll('[data-sup]')) {
      const s = LOJA.sup(c.dataset.sup), rapido = !!c.dataset.rapido, q = rapido ? 1 : this.quanto(s), tot = s.preco * q, falta = tot - S.frags, b = c.querySelector('[data-a="comprasup"]');
      poe('[data-n="tem"]', fmt(s.tem), c); poe('[data-n="preco"]', fmt(s.preco), c);
      if (!b) continue;
      b.disabled = falta > 0;
      poe('[data-n="falta"]', falta > 0 ? `Faltam ${fmt(falta)} Fragmentos` : '', c);
      if (rapido) continue;
      poe('[data-n="total"]', fmt(tot), c); poe('[data-n="recebe"]', '+' + fmt(q * s.por), c);
      for (const x of c.querySelectorAll('[data-a="q"]')) x.classList.toggle('on', x.dataset.q === String(this.qtd[s.id] || 1));
      const inp = c.querySelector('[data-qtd]'); if (document.activeElement !== inp && inp.value !== String(q)) inp.value = q;
      const u = c.querySelector('[data-a="usa"]');
      if (u) { const cd = potionCD(s.id), t = cd ? (cd / 60).toFixed(1).replace('.', ',') + ' s' : 'Usar'; u.disabled = !s.tem || cd > 0; if (u.textContent !== t) u.textContent = t; }
    }
    if (this.nivel < 3 && area.scrollHeight > area.clientHeight + 1) this.ajusta(this.nivel); // ex.: apareceu "Faltam X Fragmentos"
  },
  saldos() {
    const e = this.est(), c = (i, n, v) => `<div class="lj-saldo">${this.ic(i, i === 'ruby' ? 1.9 : 2.2)}<div><small>${n}</small>${v}</div></div>`;
    this.el('lj-saldos').innerHTML = c('frag', 'Fragmentos', '<b data-n="frags"></b>') + c('gold', 'Frag. Dourados', '<b data-n="gold"></b>') +
      c('ruby', 'Rubis', e.ok ? `<b>${fmt(e.rubis)}</b>` : '<button class="lj-link" data-a="saldo" data-k="saldo">Indisponível · tentar de novo</button>')
      .replace(/<\/div>$/, '<button class="lj-mais" data-a="addrubi" data-k="addrubi" title="Adicionar Rubi" aria-label="Adicionar Rubi">+<span> Adicionar</span></button></div>');
  },
  sec(ic, nome, extra = '') { return `<h3 class="lj-sec">${this.ic(ic, 1.7)}<span>${nome}</span>${extra}</h3>`; },
  logoVip() { return `${this.ic('crown', 2.6)}<h2>VIP <i>da</i> <em>Aurora</em></h2>`; },

  t_destaques() {
    const V = LOJA.vip, st = (this.est().vip || {}).st, out = this.classes().map(c => SKINS.find(s => s.cls === c)).filter(Boolean).slice(0, 3);
    return `<div class="lj-banner" data-a="tab" data-v="vip" data-k="banner" tabindex="0" role="group" aria-label="VIP da Aurora">
        <div class="lj-bt">${this.logoVip()}<ul>${V.curtos.map(([i, t]) => `<li>${this.ic(i, 1.5)}${t}</li>`).join('')}</ul></div>
        <div class="lj-bp"><b>${this.ic('ruby', 2)} ${V.mensal} Rubis<small>/mês</small></b><button class="lj-btn verde" data-a="tab" data-v="vip" data-k="banner-b">${st === 'ativo' || st === 'cancelado' ? 'Ver meu VIP' : 'Assinar VIP'}</button></div></div>
      ${this.sec('shirt', 'Outfits')}${out.length ? `<div class="lj-grade g3">${out.map(s => this.cOutfit(s)).join('')}</div>` : '<div class="lj-vazio">Nenhum outfit cadastrado ainda.</div>'}
      ${this.sec('potion', 'Suprimentos')}<div class="lj-faixa">${LOJA.suprimentos.map(c => {
        const s = LOJA.sup(c.id);
        return `<div class="lj-rap ${s.usa ? '' : 'fora'}" data-sup="${s.id}" data-rapido="1">${this.ic(s.icone, 2.4)}<div><b>${s.nome}</b><span>${this.ic('frag', 1.2)}<i data-n="preco"></i>${s.por > 1 ? ` por ${s.por}` : ''}</span>
          ${s.usa ? '<small>Você tem <i data-n="tem"></i></small><small class="lj-falta" data-n="falta"></small>' : `<small>${s.so}</small>`}</div>
          ${s.usa ? `<button class="lj-btn verde mais" data-a="comprasup" data-v="${s.id}" data-q="1" data-k="rap-${s.id}" aria-label="Comprar ${s.por} de ${s.nome}">+</button>` : ''}</div>`;
      }).join('')}</div>`;
  },
  textoPreco(s, st) { const p = LOJA.precoOutfit(s); return st === 'bloqueada' ? (p ? this.rubi(p) : 'Preço indisponível') : st === 'equipada' ? 'Equipada' : 'Possuída'; },
  cOutfit(s) {
    const st = this.posse(s);
    return `<div class="lj-card of ${st}" data-a="ver" data-v="${s.id}" data-skin="${s.id}" data-k="of-${s.id}" tabindex="0" role="group" aria-label="${s.nome}, ${CLASSES[s.cls].name}">
      ${st === 'equipada' ? '<span class="lj-fita">Equipada</span>' : ''}
      <div class="lj-foto"><img src="${Loader.fixo(s.mini)}" alt="" draggable="false"><canvas width="520" height="360"></canvas><span class="lj-aviso"></span><button class="lj-link" data-a="foto" data-v="${s.id}">Imagem não carregou · tentar de novo</button></div>
      <b>${s.nome}</b><small>${CLASSES[s.cls].name}</small>
      <span class="lj-preco">${this.textoPreco(s, st)}${st === 'bloqueada' ? this.ic('lock', 1.2) : ''}</span>
      <button class="lj-btn" data-a="ver" data-v="${s.id}" data-k="of-${s.id}-b">Ver</button></div>`;
  },
  t_outfits() {
    const L = this.classes().filter(c => this.classe === 'todas' || c === this.classe).flatMap(c => SKINS.filter(s => s.cls === c));
    return `${this.sec('shirt', 'Outfits')}<div class="lj-filtros">${[['todas', 'Todas'], ...Object.keys(CLASSES).map(c => [c, CLASSES[c].name])].map(([k, n]) => `<button class="${k === this.classe ? 'on' : ''}" aria-pressed="${k === this.classe}" data-a="classe" data-v="${k}" data-k="cl-${k}">${n}</button>`).join('')}</div>
      ${L.length ? `<div class="lj-grade g3 todos">${L.map(s => this.cOutfit(s)).join('')}</div>` : `<div class="lj-vazio">${this.classe === 'todas' ? 'Nenhum outfit cadastrado ainda.' : `Ainda não há outfits de ${CLASSES[this.classe].name}.`}</div>`}`;
  },
  t_vip() {
    const V = LOJA.vip, e = this.est(), v = e.vip || {}, st = v.st, ate = v.fim ? this.data(v.fim) : '';
    const txt = !e.ok ? ['Estado indisponível', 'Não foi possível ler a sua conta agora.'] : {
      sem: ['Sem VIP', 'Você ainda não assina o VIP da Aurora.'], teste: ['Em teste', `Teste grátis até ${ate}.`], ativo: ['VIP ativo', `${v.plano === 'anual' ? 'Plano anual' : 'Plano mensal'} · vence em ${ate}.`],
      cancelado: ['Cancelado', `Renovação cancelada. O VIP vale até ${ate}.`], vencido: ['Vencido', `Seu VIP venceu em ${ate}.`] }[st];
    const b = (item, t, cor = '') => `<button class="lj-btn ${cor}" data-a="compra" data-v="vip:${item}" data-k="vip-${item}">${t}</button>`;
    const tem = st === 'ativo' || st === 'cancelado';
    return `<div class="lj-banner parado"><div class="lj-bt">${this.logoVip()}</div>
        <div class="lj-estado ${st || 'erro'}"><b>${txt[0]}</b><span>${txt[1]}</span>${!e.ok ? '<button class="lj-btn" data-a="saldo" data-k="vip-saldo">Tentar de novo</button>' : tem ? '<button class="lj-btn verde" data-a="gerencia" data-k="vip-ger">Gerenciar assinatura</button>' : ''}</div></div>
      ${!e.ok || tem ? '' : `<div class="lj-grade g3 planos">
        <div class="lj-card plano"><small>Plano mensal</small><b>${this.ic('ruby', 1.8)} ${V.mensal} Rubis/mês</b><span>${e.promo ? `primeiro mês por ${V.promo} Rubis` : 'renova todo mês'}</span>${b('mensal', 'Assinar VIP', 'verde')}</div>
        <div class="lj-card plano"><small>Plano anual</small><b>${this.ic('ruby', 1.8)} ${V.anual} Rubis</b><span>por ano</span>${b('anual', 'Assinar anual')}</div>
        <div class="lj-card plano"><small>Teste grátis</small><b>${V.diasTeste} dias</b><span>uma vez por conta</span>${st === 'teste' ? '<button class="lj-btn" disabled>Em andamento</button>' : e.gratis ? b('gratis', 'Testar grátis') : '<button class="lj-btn" disabled>Já usado</button>'}</div></div>`}
      ${this.sec('crown', 'Benefícios', '<i class="lj-breve">Em breve: ainda não funcionam no jogo</i>')}<ul class="lj-ben">${V.beneficios.map(([i, t]) => `<li>${this.ic(i, 1.7)}<span>${t}</span></li>`).join('')}</ul>
      ${this.sec('watch', 'Quando o VIP vence')}<p class="lj-txt">${V.vencimento}</p>`;
  },
  t_suprimentos() {
    return `${this.sec('potion', 'Suprimentos')}<div class="lj-grade g2">${LOJA.suprimentos.map(c => {
      const s = LOJA.sup(c.id);
      return `<div class="lj-sup ${s.usa ? '' : 'fora'}" data-sup="${s.id}"><div class="lj-st">${this.ic(s.icone, 3)}<div><b>${s.nome}</b><p>${s.desc}</p>
          <span>${s.usa ? 'Você tem <i data-n="tem"></i> · ' : ''}${this.ic('frag', 1.2)}<i data-n="preco"></i> ${s.por > 1 ? `por pacote de ${s.por}` : 'cada'}</span></div>
          ${s.pocao ? `<button class="lj-btn" data-a="usa" data-v="${s.id}" data-k="usa-${s.id}">Usar</button>` : ''}</div>
        ${s.usa ? `<div class="lj-q">${[1, 10, 100, 'max'].map(q => `<button data-a="q" data-v="${s.id}" data-q="${q}" data-k="q-${s.id}-${q}">${q === 'max' ? 'Máx.' : q}</button>`).join('')}<label>${s.por > 1 ? 'Pacotes' : 'Quantidade'} <input type="number" min="1" max="${LOJA.SUP_MAX}" step="1" inputmode="numeric" data-qtd="${s.id}" data-k="n-${s.id}" value="1"></label></div>
        <div class="lj-tot"><span>Total: ${this.ic('frag', 1.2)}<b data-n="total"></b><small>Recebe <i data-n="recebe"></i></small><small class="lj-falta" data-n="falta"></small></span><button class="lj-btn verde" data-a="comprasup" data-v="${s.id}" data-k="buy-${s.id}">Comprar</button></div>`
        : `<div class="lj-nao">${s.so}. ${CLASSES[CLS].name} não precisa.</div>`}
        ${s.usa && !s.pocao ? `<label class="check"><input type="checkbox" id="autoammo" ${S.autoAmmo ? 'checked' : ''}> Comprar automaticamente quando estiver acabando</label>` : ''}</div>`;
    }).join('')}</div><p class="lj-txt">O preço das flechas e cargas acompanha a melhor área liberada. A compra automática das poções fica no painel Automação.</p>`;
  },

  // ---------- detalhe e confirmação ----------
  abreDlg(d) {
    if (!this.dlg) { const f = document.activeElement; this._volta = f && f.dataset && f.dataset.k; }
    this.focar(''); this.dlg = d;
    if (d.t === 'outfit') Skins.carrega(d.id).then(() => { if (this.dlg === d) this.pintaDlg(); });
    this.pintaDlg(true);
  },
  fechaDlg() {
    this.dlg = null; this.pintaDlg();
    const n = this._volta && this.el('p-loja').querySelector(`[data-k="${this._volta}"]`); this._volta = null; if (n) n.focus({ preventScroll: true });
  },
  pintaDlg(novo) {
    const box = this.el('lj-dlg'), D = this.dlg, f = document.activeElement, dentro = f && box.contains(f), fk = dentro && f.dataset.k;
    box.classList.toggle('hidden', !D); this.el('lj-area').inert = this.el('lj-cats').inert = !!D;
    if (!D) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="lj-cx ${D.t}" role="dialog" aria-modal="true" tabindex="-1">${this['d_' + D.t](D)}</div>`;
    const n = (fk && box.querySelector(`[data-k="${fk}"]:not(:disabled)`)) || ((novo || dentro) && box.firstElementChild); // o foco vai para a caixa, não para o botão: um Espaço apertado jogando não confirma nada
    if (n) n.focus({ preventScroll: true });
    if (D.t === 'outfit') this.anima();
  },
  d_outfit(D) {
    const s = Skins.get(D.id), st = this.posse(s), e = Skins.est[s.id] || {};
    return `<h3>${s.nome}</h3><div class="lj-foto"><canvas id="lj-cv" width="700" height="520"></canvas><span class="lj-aviso">${e.st === 'ok' ? '' : e.st === 'erro' ? `<button class="lj-btn" data-a="recarrega" data-v="${s.id}" data-k="rec">A prévia não carregou · tentar de novo</button>` : 'Carregando prévia...'}</span></div>
      <p>${CLASSES[s.cls].name} · ${RARITIES[s.rar].name}${s.formas ? ' · muda com a aura' : ''}</p>
      <p class="lj-preco">${this.textoPreco(s, st)}</p>
      <div class="lj-bts"><button class="lj-btn" data-a="fecha" data-k="fecha">Voltar</button>
        ${st !== 'equipada' ? `<button class="lj-btn" data-a="experimenta" data-k="exp" ${e.st === 'ok' ? '' : 'disabled'}>${D.acao ? 'Ver correndo' : 'Experimentar'}</button>` : ''}
        ${st === 'bloqueada' ? `<button class="lj-btn verde" data-a="compra" data-v="outfit:${s.id}" data-k="comprar" ${LOJA.precoOutfit(s) ? '' : 'disabled'}>Comprar</button>` : ''}
        ${st === 'possuida' ? `<button class="lj-btn verde" data-a="equipa" data-v="${s.id}" data-k="equipar" ${s.cls === CLS ? '' : 'disabled'}>${s.cls === CLS ? 'Equipar' : 'Só para ' + CLASSES[s.cls].name}</button>` : ''}</div>
      ${D.acao ? '<p class="lj-nota">É só uma prévia: o outfit equipado não muda.</p>' : ''}`;
  },
  d_confirma(D) {
    const { tx } = D, i = this.item(tx), e = this.est(), V = LOJA.vip, vai = LojaServico.ocupado === tx.id, l = (a, b, c = '') => `<div class="${c}"><span>${a}</span><b>${b}</b></div>`;
    let L = '', falta = 0, sim = 'Confirmar compra', tit = 'Confirmar compra';
    // linhas de preço e saldo em Rubis, iguais para outfit e VIP
    const conta = p => { falta = e.ok ? Math.max(0, p - e.rubis) : 0; return l('Preço', this.rubi(p)) + (e.ok ? l('Saldo atual', this.rubi(e.rubis)) + (falta ? l('Faltam', this.rubi(falta), 'ruim') : l('Saldo depois', this.rubi(e.rubis - p))) : ''); };
    if (tx.tipo === 'outfit') {
      L = l('Outfit', `${i.nome} (${CLASSES[i.cls].name})`) + conta(LOJA.precoOutfit(i));
    } else if (tx.item === 'cancelar') { tit = sim = 'Cancelar renovação'; L = l('VIP da Aurora', e.ok && e.vip.fim ? `continua até ${this.data(e.vip.fim)}` : ''); }
    else if (tx.item === 'reativar') { tit = 'Reativar renovação'; sim = 'Reativar'; L = l('VIP da Aurora', 'volta a renovar no vencimento'); }
    else if (tx.item === 'gratis') { tit = 'Teste grátis'; sim = 'Começar teste'; L = l('VIP da Aurora', `${V.diasTeste} dias grátis`) + l('Limite', 'uma vez por conta') + l('Benefícios', 'em breve no jogo'); }
    else L = l('Item', `VIP da Aurora, plano ${tx.item}`) + conta(LOJA.precoVip(tx.item, e.promo)) + l('Renovação', tx.item === 'anual' ? `${V.anual} Rubis por ano` : `${V.mensal} Rubis por mês`) + l('Benefícios', 'em breve no jogo');
    const semSaldo = !e.ok && !vai, msg = D.msg || (semSaldo ? 'Seu saldo está indisponível agora. Nada foi cobrado.' : falta ? 'Rubis insuficientes. Nada foi descontado.' : '');
    return `<h3>${tit}</h3>${LojaServico.emTeste() ? '<p class="lj-nota">Modo de teste: nenhum dinheiro de verdade é usado.</p>' : ''}<div class="lj-linhas">${L}</div>${msg ? `<p class="lj-msg" role="alert">${msg}</p>` : ''}
      <div class="lj-bts"><button class="lj-btn" data-a="fecha" data-k="fecha" ${vai ? 'disabled' : ''}>${D.fim ? 'Entendi' : 'Voltar'}</button>
        ${falta ? '<button class="lj-btn verde" data-a="addrubi" data-k="irrubis">Adicionar Rubi</button>' : D.fim ? '' : semSaldo ? '<button class="lj-btn verde" data-a="saldo" data-k="denovo">Tentar de novo</button>'
          : `<button class="lj-btn verde" data-a="confirma" data-k="sim" ${vai ? 'disabled' : ''}>${vai ? 'Processando...' : D.msg ? 'Tentar de novo' : sim}</button>`}</div>`;
  },
  d_vip() {
    const v = this.est().vip || {}, at = v.st === 'ativo', l = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`;
    return `<h3>Gerenciar assinatura</h3><div class="lj-linhas">${l('Plano', v.plano === 'anual' ? 'Anual' : 'Mensal')}${l('Situação', at ? 'Ativo' : 'Renovação cancelada')}${l(at ? 'Vence em' : 'Vale até', v.fim ? this.data(v.fim) : '-')}</div>
      <div class="lj-bts"><button class="lj-btn" data-a="fecha" data-k="fecha">Voltar</button><button class="lj-btn ${at ? '' : 'verde'}" data-a="compra" data-v="vip:${at ? 'cancelar' : 'reativar'}" data-k="vip-mud">${at ? 'Cancelar renovação' : 'Reativar renovação'}</button></div>`;
  },

  // ---------- prévia animada: só a que está em foco ----------
  focar(id) {
    this.foco = id; clearTimeout(this._tf);
    const cartao = k => this.el('lj-area').querySelector(`[data-skin="${k}"]`);
    this.el('lj-area').querySelectorAll('[data-skin]').forEach(c => { if (c.dataset.skin !== id) { c.classList.remove('corre'); c.querySelector('.lj-aviso').textContent = ''; } });
    if (!id) return;
    if ((Skins.est[id] || {}).st === 'ok') return this.anima();
    // espera um instante: só passar o mouse por cima não baixa a prancha
    this._tf = setTimeout(() => {
      const av = t => { const c = this.foco === id && cartao(id); if (c) c.querySelector('.lj-aviso').textContent = t; };
      av('Carregando prévia...');
      Skins.carrega(id).then(ok => { av(ok ? '' : 'A prévia não carregou. Abra em Ver para tentar de novo.'); if (ok && this.foco === id) this.anima(); });
    }, 180);
  },
  anima() { if (!this._raf) this._raf = requestAnimationFrame(t => this.quadro(t)); },
  quadro(t) {
    this._raf = 0; if (!UI.visible('p-loja')) return;
    const D = this.dlg, det = D && D.t === 'outfit', id = det ? D.id : D ? '' : this.foco; if (!id) return;
    const F = (Skins.est[id] || {}).F, c = det ? null : this.el('lj-area').querySelector(`[data-skin="${id}"]`), cv = det ? this.el('lj-cv') : c && c.querySelector('canvas');
    if (!F || !cv) return;
    if (c) c.classList.add('corre');
    this.anima();
    let a = 'run', i = Math.floor(t / 1000 * 60 * RUN / 8);
    if (det && D.acao) { // Experimentar: parado, correndo, golpe, pulo
      if (!D.t0) D.t0 = t;
      const seq = [['idle', 130, 1], ['run', 66, 2], ['atk0', 75, 1], ['idle', 130, .5], ['atk0', 75, 1], ['jump', 90, 1], ['fall', 90, 1]].filter(q => F[q[0]] && F[q[0]].length).map(([k, ms, v]) => [k, ms, Math.max(1, Math.round(F[k].length * v))]);
      let r = (t - D.t0) % seq.reduce((s, q) => s + q[1] * q[2], 0);
      for (const [k, ms, n] of seq) { if (r < ms * n) { a = k; i = Math.floor(r / ms); break; } r -= ms * n; }
    }
    const q = F[a][Math.max(0, i) % F[a].length], g = cv.getContext('2d'), W = cv.width, H = cv.height, k = H * (det && D.acao ? .0068 : .0086) * (F.tam || 1), x = W / 2, y = H * .9;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x, y + 2, H * .22, H * .03, 0, 0, Math.PI * 2); g.fill();
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(q.cv, x - q.ax * k, y - q.ay * k, q.w * k, q.h * k);
  },
};
Loja.monta();
