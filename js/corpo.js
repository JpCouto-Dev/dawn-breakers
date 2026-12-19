'use strict';
// ============================================================
//  Janela Equipamentos (pedido do Sato em 2026-12-19; antes "Inventário", de 2026-12-14).
//  Mostra só o que está equipado, em volta de um manequim neutro, com o detalhe do slot à direita.
//  A Mochila (js/inventory.js) guarda o resto. Slots que o jogo ainda não tem (Elmo, Amuleto, Calça, Bota)
//  aparecem apagados, "Em breve". Os nomes internos (corpo, p-corpo, tecla 'gear') continuam os antigos.
// ============================================================

// na ordem do teclado; o lugar de cada um na tela está no CSS (.cp-slot.s-...)
const CORPO_SLOTS = {
  amuleto: { n: 'Amuleto', ic: 'amulet', soon: true },
  elmo: { n: 'Elmo', ic: 'helmet', soon: true },
  capa: { n: 'Capa', ic: 'cape', gear: true },
  arma: { n: 'Arma', ic: 'sword', gear: true },
  armadura: { n: 'Armadura', ic: 'armor', gear: true },
  escudo: { n: 'Escudo', ic: 'shield', gear: true },
  calca: { n: 'Calça', ic: 'pants', soon: true },
  bota: { n: 'Bota', ic: 'boot', soon: true },
  anel: { n: 'Anel', ic: 'ring' },
};
const CORPO_TOTAL = ['dmg', 'hp', 'block', 'crit', 'xp', 'frag', 'luck'];

const Corpo = {
  sel: 'arma', _html: null,

  init() {
    const P = $('p-corpo'); if (!P) return;
    $('cp-cena').src = 'img/equip/manequim.png?v=1'; // prancha do Sato (2026-12-19)
    for (const k in CORPO_SLOTS) new Image().src = this.vazio(k); // já deixa carregado
    P.addEventListener('click', e => {
      const t = e.target.closest('[data-cslot],[data-cact]'); if (!t) return;
      if (t.dataset.cslot) this.sel = t.dataset.cslot; // só seleciona
      else this.act(t.dataset.cact);
      Sfx.play('ui'); this.render(true);
    });
    // teclado: Tab anda pela janela; Enter e Espaço acionam o botão em foco, sem abrir o chat nem pular
    P.addEventListener('keydown', e => { if (e.key === 'Tab' || (e.target !== P && (e.key === 'Enter' || e.key === ' '))) e.stopPropagation(); });
    $('cp-auto').addEventListener('change', e => { Gear.ensure().autoEquip = e.target.checked; if (e.target.checked) Gear.equipBest(); writeSave(); UI.full = UI.dirty = true; this.render(true); Inv.render(true); });
    this.initDrag();
  },

  // ---------- arrastar (pedido do usuário em 2026-12-14) ----------
  // Mochila → espaço do corpo: equipa. Espaço do corpo → Mochila: tira.
  // O duplo clique na Mochila continua equipando (js/inventory.js).
  drag: null,
  // o que dá para arrastar a partir de um elemento: { kind: 'gear'|'ring', ref, slot, from: 'bag'|'body' }
  dragInfo(el) {
    const c = el.closest('#inv-grid [data-isel]');
    if (c && !Inv.multi) {
      const e = Inv.all().find(x => x.key === c.dataset.isel);
      if (e && e.kind === 'gear') return { kind: 'gear', ref: e.ref, slot: e.ref.slot, from: 'bag', icon: e.icon, color: e.rc };
      if (e && e.kind === 'ring' && !e.eq) return { kind: 'ring', ref: e.ref, slot: 'anel', from: 'bag', icon: 'ring', over: Icons.GEM[e.ref.el], color: e.rc };
      return null;
    }
    const s = el.closest('#cp-grid [data-cslot]');
    if (s && s.dataset.cslot) {
      const k = s.dataset.cslot, v = this.slot(k);
      if (v.it) return { kind: 'gear', ref: v.it, slot: k, from: 'body', icon: CORPO_SLOTS[k].ic, color: v.color };
      if (v.ring) return { kind: 'ring', ref: v.ring, slot: 'anel', from: 'body', icon: 'ring', over: v.over, color: v.color };
    }
    return null;
  },
  initDrag() {
    document.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const info = this.dragInfo(e.target); if (!info) return;
      this.drag = Object.assign(info, { x: e.clientX, y: e.clientY, on: false, ghost: null });
    });
    document.addEventListener('pointermove', e => {
      const d = this.drag; if (!d) return;
      if (!d.on) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
        d.on = true;
        // abre Equipamentos se estiver fechado, para ter onde soltar
        if (d.from === 'bag' && !UI.visible('p-corpo')) UI.togglePanel('p-corpo');
        const g = d.ghost = document.createElement('div');
        g.className = 'cp-ghost'; g.style.setProperty('--rc', d.color || '#c9a25a');
        g.innerHTML = Inv.ic(d.icon, '', d.over);
        document.body.appendChild(g);
        document.body.classList.add('cp-dragging');
        const t = document.querySelector(`#cp-grid [data-cslot="${d.slot}"]`); if (t && d.from === 'bag') t.classList.add('cp-target');
        if (d.from === 'body') $('p-inv').classList.add('cp-target');
      }
      d.ghost.style.left = e.clientX + 'px'; d.ghost.style.top = e.clientY + 'px';
      e.preventDefault();
    });
    const end = e => {
      const d = this.drag; if (!d) return;
      this.drag = null;
      if (!d.on) return;
      d.ghost.remove(); document.body.classList.remove('cp-dragging');
      document.querySelectorAll('.cp-target').forEach(x => x.classList.remove('cp-target'));
      // o clique que vem depois de soltar não deve escolher/abrir nada
      const stop = ev => { ev.stopPropagation(); ev.preventDefault(); };
      document.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => document.removeEventListener('click', stop, { capture: true }), 0);
      if (e.type === 'pointercancel') return;
      const under = document.elementFromPoint(e.clientX, e.clientY);
      if (d.from === 'bag') {
        const s = under && under.closest('#cp-grid [data-cslot]');
        if (!s) return;
        if (s.dataset.cslot !== d.slot) return UI.toast(`Esse item vai no slot ${CORPO_SLOTS[d.slot].n}`, 'warn');
        if (d.kind === 'gear') Gear.equip(d.ref, false); else Rings.equip(d.ref.id);
        this.sel = d.slot; Sfx.play('buy');
      } else {
        if (!under || !under.closest('#p-inv')) return;
        if (d.kind === 'gear') Gear.unequip(d.slot); else { Rings.ensure().eq = null; writeSave(); }
        Sfx.play('ui');
      }
      UI.full = true; UI.dirty = true; this.render(true); Inv.render(true);
    };
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  },
  act(a) {
    const k = this.sel;
    if (a === 'unequip' && CORPO_SLOTS[k].gear) Gear.unequip(k);
    else if (a === 'unequip' && k === 'anel') { const RG = Rings.ensure(); RG.eq = null; writeSave(); UI.full = true; UI.dirty = true; }
    else if (a === 'bag') this.mochila();
    else if (a === 'invoca') this.mochila('eq:anel');
  },
  // mostra a Mochila em Equipamentos (sem fechar se já estiver aberta); sel = já escolhe, ex.: a invocação de anéis
  mochila(sel) {
    if (Inv.avView) AutoVenda.fecha();
    Inv.multi = false; Inv.pick.clear(); Inv.tab = 'equip'; Inv.page = 0;
    if (sel) { Inv.sel = sel; Inv.q = $('inv-q').value = ''; }
    if (UI.visible('p-inv')) UI.front($('p-inv')); else UI.togglePanel('p-inv');
    Inv.render(true);
    const s = sel && document.querySelector('#inv-detail .inv-sum'); if (s) s.scrollIntoView({ block: 'nearest' });
  },

  // ícone fantasma do slot vazio ou "em breve" (recortes da prancha do Sato)
  vazio(k) { return `img/equip/vazio-${k}.png?v=1`; },
  arte(k, s) { return s.soon || s.empty ? `<img class="cp-fan" src="${this.vazio(k)}" alt="" draggable="false">` : Inv.ic(CORPO_SLOTS[k].ic, '', s.over); },

  // SEM USO desde 2026-12-19 (trocado por img/equip/manequim.png); guardado até o Sato liberar apagar.
  // manequim neutro em pixel: sem rosto, cabelo nem classe, num pedestal com musgo
  cena() {
    const W = 96, H = 150, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), M = W / 2, T = ['#15141a', '#1e1d24', '#292830', '#35343d', '#43424c'];
    const px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
    // pedestal
    let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (const [cy, rx, ry, cor, alto] of [[138, 45, 10, '#2a2724', 0], [132, 39, 9, '#3a3630', 1]]) for (let y = -ry; y <= ry + 3; y++) for (let x = -rx; x <= rx; x++) {
      const topo = x * x / (rx * rx) + y * y / (ry * ry) <= 1, lado = !topo && y > 0 && x * x / (rx * rx) + (y - 3) * (y - 3) / (ry * ry) <= 1;
      if (!topo && !lado) continue;
      const junta = alto && topo && ((y + 40) % 5 === 0 || (x + 60 + ((y + 40) / 5 | 0) * 6) % 13 === 0), musgo = R() < (Math.abs(x) > rx * .6 ? .34 : .07);
      px(M + x, cy + y, lado ? '#1a1815' : musgo ? (R() < .5 ? '#4a5a2c' : '#37451f') : junta ? '#26231f' : cor);
    }
    // corpo: peças arredondadas, luz de cima e da esquerda. [x, y, meia largura em cima, meia largura embaixo, altura]
    const peca = (cx, y0, a, b, h, r = 2) => {
      const on = (x, y) => { const k = y / (h - 1); if (k < 0 || k > 1) return false; let w = a + (b - a) * k; const d = Math.min(y, h - 1 - y); if (d < r) w -= r - d; return Math.abs(x) <= w; };
      for (let y = -1; y <= h; y++) for (let x = -Math.ceil(Math.max(a, b)) - 1; x <= Math.max(a, b) + 1; x++) {
        if (!on(x, y)) { if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) px(Math.round(cx + x), y0 + y, '#08070a'); continue; }
        const w = Math.max(a, b), luz = 2.1 - (x / w) * 1.5 - (y / h) * 1.1 + (y === 0 ? .8 : 0);
        px(Math.round(cx + x), y0 + y, T[Math.max(0, Math.min(4, Math.round(luz)))]);
      }
    };
    for (const l of [-1, 1]) {
      peca(M + l * 9, 124, 6, 8, 8);        // pé
      peca(M + l * 8, 99, 5.5, 5, 27);      // canela
      peca(M + l * 8, 76, 7.5, 6, 25);      // coxa
      peca(M + l * 8, 96, 6, 5, 8);         // joelho
      peca(M + l * 25, 78, 4, 3.5, 9);      // mão
      peca(M + l * 24, 58, 5, 4.2, 21);     // antebraço
      peca(M + l * 22, 38, 5.5, 5, 22);     // braço
    }
    peca(M, 70, 13, 15, 11);                // quadril
    peca(M, 32, 17, 12, 40, 3);             // tronco
    peca(M, 68, 12.5, 13, 4, 1);            // cinto
    for (const l of [-1, 1]) peca(M + l * 19, 32, 7.5, 7, 12, 4); // ombro
    peca(M, 25, 5, 6, 9, 1);                // pescoço
    peca(M, 6, 9.5, 7.5, 22, 5);            // cabeça lisa
    return cv.toDataURL();
  },

  // o que está num espaço: { name, color, icon, over, qty, empty, soon }
  slot(k) {
    const d = CORPO_SLOTS[k], g = Gear.ensure();
    if (d.soon) return { soon: true };
    if (d.gear) { const it = g.equip[k]; return it ? { it, name: Gear.title(it), color: RARITIES[it.r].color, rar: RARITIES[it.r].name } : { empty: true }; }
    if (k === 'anel') { const r = Rings.equipped(); return r ? { ring: r, name: Rings.name(r), color: RING_RARITIES[r.r].color, rar: RING_RARITIES[r.r].name, over: Icons.GEM[r.el], badge: RING_ELEMENTS[r.el].icon } : { empty: true }; }
    return { empty: true };
  },

  cell(k) {
    const d = CORPO_SLOTS[k], s = this.slot(k);
    const tip = s.soon ? `${d.n}: em breve` : s.empty ? `${d.n}: vazio` : `${d.n}: ${s.name} · ${s.rar}`;
    return `<button class="cp-slot s-${k} ${s.soon ? 'soon' : s.empty ? 'vazio' : ''} ${this.sel === k ? 'sel' : ''}" data-cslot="${k}" data-k="${k}" title="${tip}" aria-label="${tip}" aria-pressed="${this.sel === k}">
      <span class="cp-box" style="${s.color ? '--rc:' + s.color : ''}">${this.arte(k, s)}${s.badge ? `<i class="cp-el">${s.badge}</i>` : ''}${s.it && s.it.up ? `<em class="cp-up">+${s.it.up}</em>` : ''}${s.soon ? '<i class="cp-soon">Em breve</i>' : s.empty ? '<i class="cp-soon vz">Vazio</i>' : ''}</span><small>${d.n}</small></button>`;
  },

  detail() {
    const k = this.sel, d = CORPO_SLOTS[k], s = this.slot(k);
    const bt = (a, t, cor = '', ic = '') => `<button class="cp-bt ${cor}" data-cact="${a}" data-k="b-${a}">${ic ? Inv.ic(ic) : ''}<span>${t}</span></button>`;
    const arte = `<div class="cp-arte" style="${s.color ? '--rc:' + s.color : ''}">${this.arte(k, s)}</div>`;
    const invoca = k === 'anel' ? bt('invoca', 'Invocar anéis', 'ouro', 'ring') : '', bag = bt('bag', 'Abrir Mochila', '', 'pack');
    if (s.soon) return `${arte}<div class="cp-dh">${d.n}</div><p class="cp-hint">Este equipamento ainda não está disponível.</p>`;
    if (s.empty) return `${arte}<div class="cp-dh">${d.n}</div><div class="cp-sub">Vazio</div>
      <p class="cp-hint">${k === 'anel' ? 'Invoque um anel com Fragmentos Dourados ou equipe um que já esteja na Mochila.' : `Na Mochila, dê dois cliques num item do tipo ${d.n} ou arraste ele até aqui.`}</p><div class="cp-btns">${invoca}${bag}</div>`;
    const l = (ic, n, v) => `<li>${Inv.ic(ic)}<span>${n}</span><b>${v}</b></li>`;
    let rows, desc = '';
    if (s.it) {
      const it = s.it, st = Gear.stats(it), n = Inv.nota(it);
      rows = Object.entries(st).map(([q, v]) => l(INV_STAT_ICON[q], GEAR_STATS[q].name, q === 'hp' ? '+' + fmt(v * HP_UNIT) : q === 'dmg' ? '+' + fmt(v) : `+${v}%`)).join('') +
        (it.up ? l('hammer', 'Forja', `+${it.up} de ${Gear.upMax(it)}`) : '') + l('star', 'Nota', `${n.toFixed(1).replace('.', ',')} · ${Inv.grade(n)}`);
    } else {
      const R = RING_RARITIES[s.ring.r];
      rows = l('sword', 'Dano', `+${Math.round(R.dmg * 100)}%`) + l('ring', 'Elemento', RING_ELEMENTS[s.ring.el].name);
      desc = `<p class="cp-hint">${Rings.desc(s.ring)}</p>`;
    }
    return `${arte}<div class="cp-dh">${s.name}</div><div class="cp-sub">${d.n} • <b style="color:${s.color}">${s.rar}</b>${s.it ? ` • Tier ${s.it.t}` : ''}</div>
      <ul class="cp-stats">${rows}</ul>${desc}<div class="cp-btns">${invoca}${bag}${bt('unequip', 'Desequipar', 'sai')}</div>`;
  },

  render(force) {
    if (!UI.visible('p-corpo')) return;
    const P = $('p-corpo'), auto = !!Gear.ensure().autoEquip;
    const grid = Object.keys(CORPO_SLOTS).map(k => this.cell(k)).join('');
    const tot = CORPO_TOTAL.map(k => [k, Gear.sum(k)]).filter(([, v]) => v > 0)
      .map(([k, v]) => `<li>${Inv.ic(INV_STAT_ICON[k])}${GEAR_STATS[k].fmt(v)}</li>`).join('') || '<li>nenhum ainda</li>';
    const det = this.detail(), html = [grid, tot, det, auto].join('|');
    if (!force && html === this._html) return;
    this._html = html;
    const f = document.activeElement, fk = f && P.contains(f) && f.dataset.k;
    $('cp-grid').innerHTML = grid; $('cp-total').innerHTML = tot; $('cp-detail').innerHTML = det; $('cp-auto').checked = auto;
    const n = fk && (P.querySelector(`[data-k="${fk}"]`) || P.querySelector('.cp-slot.sel')); if (n) n.focus({ preventScroll: true });
  },
};
