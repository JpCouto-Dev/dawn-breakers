'use strict';
// ============================================================
//  Painel ADMIN (pedido do usuário): velocidade, nível, equipamentos,
//  anéis e fragmentos. Em abas (Jogador, Itens, Recursos), com vida e
//  Mana infinitas (pedido do satochato, 2026-12-18). Só existe no jogo local; no link público os
//  botões de velocidade e nível continuam na barra.
// ============================================================

const Admin = {
  local: ['localhost', '127.0.0.1'].includes(location.hostname),
  // 2026-12-10 (pedido do usuário): por enquanto ADMIN liberado para todo mundo, também no link público,
  // para os amigos testarem (nível, anéis, equipamentos...). Para voltar a ser só no local: ALL = false
  ALL: true,
  el(id) { return document.getElementById(id); },

  build() {
    const av = document.querySelector('#navbar .nav-avatar'), col = document.querySelector('#navbar .nav-col');
    // botão embaixo do Perfil
    const b = document.createElement('button');
    b.className = 'nav-admin'; b.dataset.panel = 'p-admin'; b.title = 'Admin: velocidade, nível, equipamentos, anéis e Gold'; b.textContent = 'ADMIN';
    col.insertBefore(b, av.nextSibling);

    const opt = list => list.map(([v, t, c]) => `<option value="${v}"${c ? ` style="color:${c}"` : ''}>${t}</option>`).join('');
    const p = document.createElement('section');
    p.className = 'panel'; p.id = 'p-admin'; p.dataset.pos = 'left:50%;top:104px;transform:translateX(-50%)';
    p.innerHTML = `
      <div class="ph"><span class="pico">🛠</span><div class="ptitle"><small>DAWN BREAKERS</small>ADMIN</div>
        <div class="pbtns"><button data-act="lock">🔓</button><button data-act="close">✕</button></div></div>
      <div class="ad-tabs"><button class="ad-tab on" data-tab="jog">⚔ Jogador</button><button class="ad-tab" data-tab="itens">🛡 Itens</button><button class="ad-tab" data-tab="rec">◆ Recursos</button></div>
      <div class="pb">
        <div class="ad-page on" data-page="jog">
        <fieldset class="ad-inf"><legend>Modo teste</legend>
          <label class="ad-sw"><input type="checkbox" id="ad-infhp"><span class="ad-sw-k"></span><span class="ad-sw-t">❤ Vida infinita<small>não perde vida nem morre</small></span></label>
          <label class="ad-sw"><input type="checkbox" id="ad-infess"><span class="ad-sw-k"></span><span class="ad-sw-t">✧ Mana infinita<small>skills sem gastar Mana</small></span></label>
          <label class="ad-sw"><input type="checkbox" id="ad-rig"><span class="ad-sw-k"></span><span class="ad-sw-t">🦴 Guerreiro com esqueleto<small>teste do rigging (só o desenho)</small></span></label>
          <div class="ad-tfs">${TRANSFORMS.map((t, i) => `<label class="ad-sw"><input type="checkbox" id="ad-tf${i}" data-tf="${i}"><span class="ad-sw-k"></span><span class="ad-sw-t" style="color:${t.text || '#fff'}">⚡ ${t.short || t.name} fixa<small>transformação sempre ligada, sem gastar ✦</small></span></label>`).join('')}</div>
          <div class="ad-note">Não valem no PVP. Ficam salvas neste personagem.</div>
        </fieldset>
        <fieldset><legend>Velocidade do jogo</legend><div class="ad-row" id="ad-speed"></div></fieldset>
        <fieldset><legend>Nível</legend>
          <div class="ad-row" id="ad-level"></div>
          <div class="ad-row"><label class="ad-inl">Ir para o nível <input type="number" id="ad-lv" min="1" max="10000" value="50"></label><button class="ad-btn gold" data-ad="lv">Aplicar</button></div>
        </fieldset>
        <fieldset><legend>Recarga das skills · <span id="ad-cdcls"></span></legend>
          <div class="ad-grid">
            <label id="ad-cdql">Q (segundos) <input type="number" id="ad-cdq" min="0" max="300" step="0.5"></label>
            <label id="ad-cdel">E (segundos) <input type="number" id="ad-cde" min="0" max="300" step="0.5"></label>
          </div>
          <div class="ad-row"><button class="ad-btn gold" data-ad="cd">Aplicar</button><button class="ad-btn" data-ad="cdreset">Voltar ao normal</button></div>
          <div class="ad-note" id="ad-cdnote"></div>
        </fieldset>
        </div>
        <div class="ad-page" data-page="itens">
        <fieldset><legend>Equipamentos</legend>
          <div class="ad-grid">
            <label>Peça <select id="ad-slot">${opt([['all', 'Conjunto completo'], ...Object.entries(GEAR_SLOTS).map(([k, s]) => [k, s.name])])}</select></label>
            <label>Raridade <select id="ad-rar">${opt(RARITIES.map((r, i) => [i, r.name, r.color]))}</select></label>
            <label>Nível do item <input type="number" id="ad-tier" min="1" max="13" value="13"></label>
            <label>Forja + <input type="number" id="ad-up" min="0" max="12" value="0"></label>
          </div>
          <div class="ad-row"><button class="ad-btn gold" data-ad="wear">Criar e vestir</button><button class="ad-btn" data-ad="bag">Criar na mochila</button></div>
        </fieldset>
        <fieldset><legend>Anéis</legend>
          <div class="ad-grid">
            <label>Elemento <select id="ad-el">${opt(Object.entries(RING_ELEMENTS).map(([k, e]) => [k, e.name]))}</select></label>
            <label>Raridade <select id="ad-rr">${opt(RING_RARITIES.map((r, i) => [i, r.name, r.color]))}</select></label>
          </div>
          <div class="ad-row"><button class="ad-btn gold" data-ad="ringeq">Criar e equipar</button><button class="ad-btn" data-ad="ring">Só criar</button></div>
        </fieldset>
        </div>
        <div class="ad-page" data-page="rec">
        <fieldset><legend>Gold e Fragmentos Dourados</legend>
          <div class="ad-row ad-qtd"><button class="ad-mini" data-q="1000">1 mil</button><button class="ad-mini" data-q="100000">100 mil</button><button class="ad-mini" data-q="10000000">10 mi</button><button class="ad-mini" data-q="1000000000000" title="1 trilhão">1T</button><input type="number" id="ad-frags" min="1" max="1000000000000" value="1000"></div>
          <div class="ad-row"><button class="ad-btn" data-ad="frags">◆ Dar Gold</button><button class="ad-btn gold" data-ad="gold">✦ Dar dourados</button></div>
        </fieldset>
        <fieldset><legend>Outfits (teste)</legend>
          <div class="ad-row"><button class="ad-btn gold" data-ad="ofsim">Liberar todos</button><button class="ad-btn" data-ad="ofnao">Bloquear todos</button></div>
        </fieldset>
        <fieldset><legend>Loja (teste: Rubis e VIP de mentira)</legend>
          <div class="ad-row"><button class="ad-btn gold" data-ad="ljon">Ligar teste</button><button class="ad-btn" data-ad="ljoff">Desligar</button><button class="ad-btn" data-ad="ljzera">Zerar</button></div>
          <div class="ad-row"><button class="ad-btn" data-ad="ljrubis">+1.000 Rubis de teste</button></div>
          <div class="ad-grid">
            <label>VIP <select id="ad-ljvip"><option value="sem">Sem VIP</option><option value="teste">Em teste</option><option value="ativo">Ativo</option><option value="cancelado">Cancelado</option><option value="vencido">Vencido</option></select></label>
            <label>Erro <select id="ad-ljfalha"><option value="">Nenhum</option><option value="compra">Na compra</option><option value="saldo">No saldo</option></select></label>
          </div>
          <div class="ad-row"><button class="ad-btn" data-ad="ljaplica">Aplicar VIP e erro</button></div>
        </fieldset>
        </div>
      </div>`;
    document.getElementById('p-bestiario').parentNode.appendChild(p);
    if (!DEFAULT_HIDDEN.includes('p-admin')) DEFAULT_HIDDEN.push('p-admin');
    this.el('ad-rar').value = '4'; this.el('ad-rr').value = '3';

    // os botões que estavam na barra vêm para cá (continuam com a mesma função)
    this.el('ad-speed').appendChild(this.el('nav-speed'));
    this.el('ad-level').appendChild(this.el('nav-dev'));

    p.addEventListener('click', e => {
      const t = e.target.closest('[data-ad]'); if (t) return this.act(t.dataset.ad);
      const ab = e.target.closest('[data-tab]'); if (ab) return this.aba(ab.dataset.tab);
      const q = e.target.closest('[data-q]'); if (q) this.el('ad-frags').value = q.dataset.q;
    });
    // teste do Guerreiro com esqueleto (js/rig-guerreiro.js)
    this.el('ad-rig').addEventListener('change', e => { if (typeof RIG !== 'undefined') RIG.liga(e.target.checked); e.target.blur(); Sfx.play('ui'); UI.toast('ADMIN: Guerreiro com esqueleto ' + (e.target.checked ? 'ligado' : 'desligado'), 'gold'); });
    // vida e Mana infinitas (liga/desliga na hora)
    for (const [id, k, n] of [['ad-infhp', 'hp', 'Vida infinita'], ['ad-infess', 'ess', 'Mana infinita']])
      this.el(id).addEventListener('change', e => {
        S.adminInf = Object.assign({}, S.adminInf, { [k]: e.target.checked }); e.target.blur();
        if (e.target.checked) this.encher();
        Sfx.play('ui'); UI.toast(`ADMIN: ${n} ${e.target.checked ? 'ligada' : 'desligada'}`, 'gold'); writeSave(); UI.dirty = true;
      });
    // transformação fixa: uma de cada vez (ligar uma desliga a outra)
    for (const el of document.querySelectorAll('#p-admin [data-tf]'))
      el.addEventListener('change', e => {
        const i = +e.target.dataset.tf, on = e.target.checked; e.target.blur();
        S.adminInf = Object.assign({}, S.adminInf, { tf: on ? i : -1 });
        if (!on && Transform.active()) S.transformT = Math.min(S.transformT, 1); // acaba já, com o brilho de fim
        this.infSync(); if (on) this.encher();
        Sfx.play('ui'); UI.toast(`ADMIN: ${TRANSFORMS[i].name} ${on ? 'fixa ligada' : 'desligada'}`, 'gold'); writeSave(); UI.dirty = true;
      });
    this.ganchos();
    // a recarga mostrada é sempre a da classe do personagem atual (atualiza ao abrir o painel)
    b.addEventListener('click', () => setTimeout(() => { this.cdSync(); this.infSync(); }, 0));
    this.cdSync(); this.infSync();
    p.addEventListener('change', e => { if (e.target.tagName === 'SELECT') e.target.blur(); });
  },

  aba(k) {
    for (const t of document.querySelectorAll('#p-admin [data-tab]')) t.classList.toggle('on', t.dataset.tab === k);
    for (const g of document.querySelectorAll('#p-admin [data-page]')) g.classList.toggle('on', g.dataset.page === k);
  },
  // ---------- vida e Mana infinitas (modo teste; desligadas no PVP) ----------
  inf(k) { return typeof S !== 'undefined' && !!(S.adminInf && S.adminInf[k]) && !(typeof Game !== 'undefined' && Game.pvp); },
  infSync() {
    if (typeof S === 'undefined') return; this.el('ad-infhp').checked = !!(S.adminInf && S.adminInf.hp); this.el('ad-infess').checked = !!(S.adminInf && S.adminInf.ess); this.el('ad-rig').checked = typeof RIG !== 'undefined' && RIG.ligado;
    const tf = this.tfFixa(true); TRANSFORMS.forEach((t, i) => { this.el('ad-tf' + i).checked = tf === i; });
  },
  // transformação fixa do ADMIN: índice em TRANSFORMS, ou -1 (todo=true ignora o PVP, para mostrar o botão)
  tfFixa(todo) {
    const v = typeof S !== 'undefined' && S.adminInf && Number.isInteger(S.adminInf.tf) ? S.adminInf.tf : -1;
    if (!TRANSFORMS[v] || (!todo && typeof Game !== 'undefined' && Game.pvp)) return -1;
    return v;
  },
  encher() {
    const p = Game.player;
    if (this.inf('hp') && p && p.state !== 'dead') { const mx = Stats.maxHp(); if (p.hp !== mx) { p.hp = mx; UI.dirty = true; } }
    if (this.inf('ess') && S.essence !== ESS_MAX) { S.essence = ESS_MAX; UI.dirty = true; }
    const tf = this.tfFixa();
    if (tf >= 0 && Game.mode === 'play') {
      if (!Transform.active() || (S.transformLv || 0) !== tf) { // liga de graça (com o efeito e o som de sempre)
        const g = S.gold || 0; S.gold = Math.max(g, TRANSFORMS[tf].cost); S.transformT = 0;
        Transform.start(tf); S.gold = g; UI.dirty = true;
      }
      S.transformT = TRANSFORMS[tf].time; // o tempo nunca acaba
    }
  },
  ganchos() {
    const G = Game, upd = G.update, hurt = G.hurtPlayer, haz = G.hazard, die = G.die;
    G.update = function () { const r = upd.apply(this, arguments); if (this.mode === 'play') Admin.encher(); return r; };
    // com vida infinita o golpe ainda empurra e mostra o dano, mas a vida não chega a zero
    const blinda = fn => function () {
      if (!Admin.inf('hp')) return fn.apply(this, arguments);
      const p = this.player; p.hp = Infinity;
      try { return fn.apply(this, arguments); } finally { if (p.state !== 'dead') p.hp = Stats.maxHp(); }
    };
    G.hurtPlayer = blinda(hurt); G.hazard = blinda(haz);
    G.die = function () { if (Admin.inf('hp') && this.player.state !== 'dead') { this.player.hp = Stats.maxHp(); return; } return die.apply(this, arguments); };
  },
  num(id) {
    const i = this.el(id), lo = +i.min, hi = +i.max;
    const v = Math.max(lo, Math.min(hi, Math.floor(+i.value) || lo));
    i.value = v; return v;
  },
  // recarga das skills Q e E da classe atual (vale só para essa classe; "Voltar ao normal" volta ao valor do jogo)
  cdSync() {
    if (typeof Skills === 'undefined' || typeof CLS === 'undefined' || !CLASSES[CLS]) return;
    const q = Skills.def(), e = Skills.def2(), o = (S.adminCd || {})[CLS] || {};
    this.el('ad-cdcls').textContent = CLASSES[CLS].name;
    this.el('ad-cdql').firstChild.textContent = `Q · ${q.name} (s) `;
    this.el('ad-cdq').value = Skills.cdOf('q');
    this.el('ad-cdel').style.display = e ? '' : 'none';
    if (e) { this.el('ad-cdel').firstChild.textContent = `E · ${e.name} (s) `; this.el('ad-cde').value = Skills.cdOf('e'); }
    const mod = o.q != null || o.e != null;
    this.el('ad-cdnote').textContent = mod ? `Normal: Q ${q.cd} s${e ? ` · E ${e.cd} s` : ''}` : 'Usando a recarga normal do jogo';
  },
  // segundos (aceita meio segundo); vazio ou inválido mantém o valor atual
  sec(id, k) {
    const i = this.el(id), n = parseFloat(String(i.value).replace(',', '.'));
    const v = isNaN(n) ? Skills.cdOf(k) : Math.max(0, Math.min(300, Math.round(n * 2) / 2));
    i.value = v; return v;
  },
  done(msg, col) { Sfx.play('relic'); UI.toast(`ADMIN: ${msg}`, 'gold', col); writeSave(); UI.dirty = true; UI.full = true; },

  act(a) {
    if (Game.mode !== 'play') return UI.toast('Entre no jogo primeiro', 'warn');
    if (a === 'lv') {
      S.level = this.num('ad-lv'); S.xp = 0; S.huntPinned = false; Game.player.hp = Stats.maxHp();
      return this.done(`nível ${S.level}`);
    }
    if (a === 'cd' || a === 'cdreset') {
      S.adminCd = S.adminCd || {};
      if (a === 'cdreset') delete S.adminCd[CLS];
      else { const q = this.sec('ad-cdq', 'q'), e = Skills.def2() ? this.sec('ad-cde', 'e') : null; S.adminCd[CLS] = { q }; if (e != null) S.adminCd[CLS].e = e; }
      // a recarga que já estava correndo não passa do novo valor
      Skills.cdT = Math.min(Skills.cdT, Skills.cdOf('q') * 60); Skills.cd2T = Math.min(Skills.cd2T, Skills.cdOf('e') * 60);
      this.cdSync(); if (typeof Bar !== 'undefined') Bar._key = null;
      return this.done(a === 'cdreset' ? `recarga normal (${CLASSES[CLS].name})` : `recarga ${CLASSES[CLS].name}: Q ${Skills.cdOf('q')} s${Skills.def2() ? ' · E ' + Skills.cdOf('e') + ' s' : ''}`);
    }
    if (a === 'frags') { const n = this.num('ad-frags'); S.frags += n; Ouro.faz({ tipo: 'admin', v: n }, n); return this.done(`+◆ ${fmt(n)}`); }
    if (a === 'gold') { const n = this.num('ad-frags'); S.gold = (S.gold || 0) + n; return this.done(`+✦ ${fmt(n)} dourados`); }
    if (a === 'ofsim' || a === 'ofnao') {
      Conta.testeLiberar(a === 'ofsim');
      if (a === 'ofnao') Skins.clica('');
      Skins.render();
      return this.done(a === 'ofsim' ? 'outfits liberados (clique na foto do Perfil)' : 'outfits bloqueados');
    }
    if (a === 'ljon' || a === 'ljoff') { LojaServico.testeLiga(a === 'ljon'); return this.done(a === 'ljon' ? 'teste da Loja ligado' : 'teste da Loja desligado'); }
    if (a === 'ljrubis') { LojaServico.testeRubis(1000); return this.done('+1.000 Rubis de teste'); }
    if (a === 'ljaplica') { LojaServico.testeVip(this.el('ad-ljvip').value); LojaServico.testeFalha(this.el('ad-ljfalha').value); return this.done('teste da Loja: VIP e erro aplicados'); }
    if (a === 'ljzera') { if (LojaServico.testeZera().includes(S.outfit)) Skins.clica(''); Skins.render(); return this.done('teste da Loja zerado'); }
    if (a === 'wear' || a === 'bag') return this.gear(a === 'wear');
    if (a === 'ring' || a === 'ringeq') return this.ring(a === 'ringeq');
  },

  gear(wear) {
    const g = Gear.ensure(), sel = this.el('ad-slot').value, r = +this.el('ad-rar').value, tier = this.num('ad-tier'), up = Math.min(FORGE_MAX[r], this.num('ad-up'));
    const slots = sel === 'all' ? Object.keys(GEAR_SLOTS) : [sel];
    // ao vestir, só o que é de verdade volta para a mochila; as peças criadas aqui que estavam vestidas somem
    const need = wear ? slots.filter(s => g.equip[s] && !g.equip[s].test).length : slots.length;
    if (g.bag.length + need > GEAR_BAG_MAX) return UI.toast(`Mochila de equipamentos cheia (${GEAR_BAG_MAX}). Venda algo antes.`, 'warn');
    for (const s of slots) {
      const it = Gear.make(tier, r, s, CLS); it.test = true; if (up) it.up = up;
      Ouro.faz({ tipo: 'cria', id: Ouro.ref(it), peca: it.slot, t: it.t, r: it.r, forja: up, atributos: [it.main, ...it.aff] });
      if (!wear) { g.bag.push(it); continue; }
      if (g.equip[s] && g.equip[s].test) g.equip[s] = null;
      Gear.equip(it, false);
    }
    if (wear) Game.player.hp = Stats.maxHp();
    this.done(`${sel === 'all' ? 'conjunto' : GEAR_SLOTS[sel].name} ${RARITIES[r].name}${up ? ' +' + up : ''} ${wear ? 'vestido' : 'na mochila'}`, RARITIES[r].color);
  },

  ring(eq) {
    const R = Rings.ensure();
    if (R.list.length >= RING_MAX) return UI.toast(`Bolsa de anéis cheia (${RING_MAX}). Desfaça alguns anéis.`, 'warn');
    const r = { id: R.seq++, el: this.el('ad-el').value, r: +this.el('ad-rr').value };
    R.list.push(r); R.last = [r.id]; if (eq) R.eq = r.id;
    this.done(`${Rings.name(r)} · ${RING_RARITIES[r.r].name}${eq ? ' equipado' : ''}`, RING_RARITIES[r.r].color);
  },
};
if (Admin.local || Admin.ALL) Admin.build();
