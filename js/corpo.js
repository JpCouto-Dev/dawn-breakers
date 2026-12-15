'use strict';
// ============================================================
//  Inventário do corpo (TESTE, pedido do usuário em 2026-12-14):
//  painel no estilo "boneco de equipamentos" do Tibia, adaptado ao jogo.
//  Mostra só o que está no corpo do personagem. A Mochila (js/inventory.js)
//  continua guardando o resto. Espaços que o jogo ainda não tem
//  (Elmo, Amuleto, Calça, Bota) aparecem apagados, "em breve".
// ============================================================

// layout em 3 colunas, como no Tibia: [esquerda, centro, direita]
const CORPO_GRID = [
  ['amuleto', 'elmo', 'mochila'],
  ['arma', 'armadura', 'escudo'],
  ['anel', 'calca', 'capa'],
  ['pocao', 'bota', 'municao'],
];
const CORPO_SLOTS = {
  amuleto: { n: 'Amuleto', ic: 'amulet', soon: true },
  elmo: { n: 'Elmo', ic: 'helmet', soon: true },
  mochila: { n: 'Mochila', ic: 'pack' },
  arma: { n: 'Arma', ic: 'sword', gear: true },
  armadura: { n: 'Armadura', ic: 'armor', gear: true },
  escudo: { n: 'Escudo', ic: 'shield', gear: true },
  anel: { n: 'Anel', ic: 'ring' },
  calca: { n: 'Calça', ic: 'pants', soon: true },
  capa: { n: 'Capa', ic: 'cape', gear: true },
  pocao: { n: 'Poção', ic: 'potion' },
  bota: { n: 'Bota', ic: 'boot', soon: true },
  municao: { n: 'Munição', ic: 'quiver' },
};
const CORPO_TOTAL = ['dmg', 'hp', 'block', 'crit', 'xp', 'frag', 'luck'];

const Corpo = {
  sel: 'arma', _html: null,

  init() {
    const P = $('p-corpo'); if (!P) return;
    P.addEventListener('click', e => {
      const t = e.target.closest('[data-cslot],[data-cact]'); if (!t) return;
      if (t.dataset.cslot) {
        const k = t.dataset.cslot;
        if (k === 'mochila') { Inv.open(); Sfx.play('ui'); return; }
        this.sel = k;
      } else this.act(t.dataset.cact);
      Sfx.play('ui'); this.render(true);
    });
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
        // abre o Inventário se estiver fechado, para ter onde soltar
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
        if (s.dataset.cslot !== d.slot) return UI.toast(`Esse item vai no espaço ${CORPO_SLOTS[d.slot].n}`, 'warn');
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
    else if (a === 'bag') Inv.open('equip');
    else if (a === 'best') Gear.equipBest();
    else if (a === 'potion') { if (Game.mode !== 'play') return UI.toast('Entre no jogo para usar a poção', 'warn'); usePotion('vida'); }
  },

  // o que está num espaço: { name, color, icon, over, qty, empty, soon }
  slot(k) {
    const d = CORPO_SLOTS[k], g = Gear.ensure();
    if (d.soon) return { soon: true };
    if (d.gear) { const it = g.equip[k]; return it ? { it, name: Gear.title(it), color: RARITIES[it.r].color, rar: RARITIES[it.r].name } : { empty: true }; }
    if (k === 'anel') { const r = Rings.equipped(); return r ? { ring: r, name: Rings.name(r), color: RING_RARITIES[r.r].color, rar: RING_RARITIES[r.r].name, over: Icons.GEM[r.el], badge: RING_ELEMENTS[r.el].icon } : { empty: true }; }
    if (k === 'mochila') { const n = Inv.all().length; return { name: 'Mochila', qty: n, color: '#c9a25a' }; }
    if (k === 'pocao') { const n = (S.potions && S.potions.vida) || 0; return n ? { name: 'Poção Vermelha', qty: n, color: '#ff6a7a' } : { empty: true }; }
    if (k === 'municao') {
      const sp = Cls.supply();
      if (!sp) return { soon: true, none: true };
      return S.ammo > 0 ? { name: sp.name, qty: S.ammo, color: '#7fe0ff', icon: CLS === 'arqueiro' ? 'quiver' : 'crystal' } : { empty: true, icon: CLS === 'arqueiro' ? 'quiver' : 'crystal' };
    }
    return { empty: true };
  },

  cell(k) {
    const d = CORPO_SLOTS[k], s = this.slot(k), icon = s.icon || d.ic;
    const off = s.soon || s.empty;
    const tip = s.soon ? (s.none ? `${d.n}: esta classe não usa` : `${d.n}: em breve`) : s.empty ? `${d.n}: vazio` : `${s.name}${s.rar ? ' · ' + s.rar : ''}`;
    return `<div class="cp-slot ${s.soon ? 'soon' : ''} ${this.sel === k ? 'sel' : ''}" data-cslot="${s.soon ? '' : k}" title="${tip}">
      <div class="cp-box" style="${s.color && !off ? '--rc:' + s.color : ''}">
        ${Inv.ic(icon, off ? 'ghosted' : '', s.over)}
        ${s.badge ? `<i class="cp-el">${s.badge}</i>` : ''}
        ${s.qty != null ? `<em class="cp-qty">${fmt(s.qty)}</em>` : ''}
        ${s.it && s.it.up ? `<em class="cp-up">+${s.it.up}</em>` : ''}
        ${s.soon && !s.none ? '<i class="cp-soon">em breve</i>' : ''}
      </div><small>${d.n}</small></div>`;
  },

  detail() {
    const k = this.sel, d = CORPO_SLOTS[k], s = this.slot(k);
    if (s.soon) return `<div class="cp-dh">${d.n}</div><div class="cp-hint">Ainda não existe no jogo.</div>`;
    if (s.empty) {
      const btn = d.gear || k === 'anel' ? '<button class="inv-btn gold" data-cact="bag"><span>Abrir a Mochila</span></button>' : '';
      return `<div class="cp-dh">${d.n}: vazio</div><div class="cp-hint">${d.gear ? 'Equipe um item pela Mochila (duplo clique nele).' : k === 'anel' ? 'Invoque ou equipe um anel pela Mochila.' : k === 'pocao' ? 'Compre poções na Loja.' : 'Compre na Loja.'}</div>${btn}`;
    }
    if (s.it) {
      const it = s.it, st = Gear.stats(it);
      const rows = Object.entries(st).map(([kk, v]) => `<li class="${kk === it.main.k ? 'main' : ''}">${GEAR_STATS[kk].fmt(v)}</li>`).join('');
      return `<div class="cp-dh" style="color:${s.color}">${s.name}</div>
        <div class="cp-sub">${s.rar} · Tier ${it.t}${it.up ? ` · Forja +${it.up}/${Gear.upMax(it)}` : ''} · Nota ${Inv.grade(Inv.nota(it))}</div>
        <ul class="cp-stats">${rows}</ul>
        <div class="cp-btns"><button class="inv-btn red" data-cact="unequip"><span>Tirar</span></button><button class="inv-btn gold" data-cact="bag"><span>Trocar</span></button></div>`;
    }
    if (s.ring) return `<div class="cp-dh" style="color:${s.color}">${s.name}</div><div class="cp-sub">${s.rar}</div><div class="cp-hint">${Rings.desc(s.ring)}</div>
        <div class="cp-btns"><button class="inv-btn red" data-cact="unequip"><span>Tirar</span></button><button class="inv-btn gold" data-cact="bag"><span>Trocar</span></button></div>`;
    if (k === 'pocao') return `<div class="cp-dh" style="color:${s.color}">Poção Vermelha x${fmt(s.qty)}</div><div class="cp-hint">Recupera vida. Atalho no teclado também funciona.</div><div class="cp-btns"><button class="inv-btn green" data-cact="potion"><span>Usar</span></button></div>`;
    if (k === 'municao') return `<div class="cp-dh" style="color:${s.color}">${s.name} x${fmt(s.qty)}</div><div class="cp-hint">${Cls.supply().desc}</div>`;
    return '';
  },

  render(force) {
    if (!UI.visible('p-corpo')) return;
    const grid = CORPO_GRID.map(row => row.map(k => this.cell(k)).join('')).join('');
    const tot = CORPO_TOTAL.map(k => [k, Gear.sum(k)]).filter(([, v]) => v > 0)
      .map(([k, v]) => `<li>${Inv.ic(INV_STAT_ICON[k])}<span>${GEAR_STATS[k].fmt(v)}</span></li>`).join('') || '<li class="none">Nenhum bônus ainda</li>';
    const head = `${CLASSES[CLS].name} · Nível ${S.level}`;
    const det = this.detail();
    const html = [grid, tot, head, det, CLS, S.outfit].join('|');
    if (!force && html === this._html) return;
    this._html = html;
    $('cp-head').textContent = head;
    $('cp-grid').innerHTML = grid;
    $('cp-total').innerHTML = tot;
    $('cp-detail').innerHTML = det;
    const cv = $('cp-hero'); if (cv) { const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); Art.portrait(c, cv.width); }
  },
};
