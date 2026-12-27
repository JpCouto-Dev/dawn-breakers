'use strict';
// ============================================================
//  Caçada no servidor, em teste (pedido do Sato, 2026-12-27): a cada minuto, quem está logado avisa o que derrotou. O servidor
//  confere, faz as contas de Gold e XP, sorteia os drops e guarda tudo lá (função cacada_avisar). O save, o Gold e os itens do
//  personagem não mudam: por enquanto os dois lados andam juntos, para comparar. Os drops do servidor aparecem no Mercado de teste.
//  O aviso fica guardado no navegador até o servidor responder, e cada um tem um número: reenviar não conta duas vezes.
//  Fica de fora: velocidade acima de 1x, vida, Mana ou transformação fixa do ADMIN, fases de teste, chefes, PVP e ganho offline.
// ============================================================
const CacaServidor = {
  CADA: 60, KEY: 'db_cacada_fila', FILA_MAX: 20, TIPOS: ['crawler', 'flyer', 'hopper', 'wasp', 'golem'],
  a: null, enviando: false, espera: 0, falha: '', ultimo: null, box: null, d: null,
  vale() {
    const i = S.adminInf || {};
    return Nuvem.logado && Game.mode === 'play' && !Game.pvp && !Game.arena && HUNTS.includes(World.id) && (S.speed || 1) === 1 && !i.hp && !i.ess && !(i.tf >= 0);
  },
  // a contagem é de um personagem, numa área; mudou algum dos dois, guarda o que tinha e começa outra
  conta() {
    const k = [SLOT, World.id, Game.huntD()].join('|');
    if (this.a && this.a.k !== k) this.fecha();
    return this.a || (this.a = { k, uid: Nuvem.uid, slot: SLOT, sala: World.id, dif: Game.huntD(), t: 0, m: [0, 0, 0, 0, 0], gold: 0, xp: 0, dour: 0, dr: [0, 0, 0, 0, 0] });
  },
  morte(e) {
    const i = this.TIPOS.indexOf(e.kind); if (i < 0 || !e.loot || e.minion || e.isBoss || e.invocado || !this.vale()) return;
    const a = this.conta(); a.m[i]++; a.gold += e.loot; a.xp += e.xp || 0; // sem os bônus do personagem: o servidor ainda não conhece os Status
    if (e.rare) a.dour += (RARE_TYPES[e.rare] || RARE_TYPES.ouro).gold;
  },
  drop(it, e) { if (e instanceof Enemy && !e.isBoss && !e.invocado && this.vale()) this.conta().dr[it.r]++; },
  segundo() {
    if (this.vale() && ++this.conta().t >= this.CADA) this.fecha();
    if (this.espera > 0) this.espera--; else this.envia();
    if (this.box) this.relogio();
  },

  // ---------- fila de avisos ----------
  ler() { try { const L = JSON.parse(Store.get(this.KEY) || '[]'); return Array.isArray(L) ? L : []; } catch (e) { return []; } },
  numero() { return crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)); },
  // fecha a contagem de agora e põe na fila
  fecha() {
    const a = this.a; this.a = null; if (!a || !a.m.some(n => n)) return;
    delete a.k; a.id = this.numero(); a.em = Date.now();
    Store.set(this.KEY, JSON.stringify([...this.ler(), a].slice(-this.FILA_MAX)));
  },
  tira(id) { Store.set(this.KEY, JSON.stringify(this.ler().filter(a => a.id !== id))); },
  // manda um por vez. Sem internet, tenta de novo em 30 s; recusado pelo servidor, sai da fila
  async envia() {
    if (this.enviando || !Nuvem.logado) return;
    const a = this.ler().find(x => x.uid === Nuvem.uid); if (!a) return;
    if (Date.now() - a.em > 864e5) return this.tira(a.id);
    this.enviando = true;
    try {
      const { data, error, status } = await Nuvem.cliente.rpc('cacada_avisar', { p_slot: a.slot, p_aviso: a.id, p_sala: a.sala, p_dif: a.dif, p_segundos: a.t, p_mortes: a.m, p_gold: a.gold, p_xp: a.xp, p_dourados: a.dour, p_drops: a.dr });
      if (error && (!status || status >= 500 || status === 401 || status === 404 || status === 429)) { this.falha = 'Sem resposta do servidor. O aviso está guardado e será reenviado.'; this.espera = 30; }
      else {
        this.tira(a.id); this.falha = error ? 'O servidor recusou um aviso: ' + error.message : '';
        if (error) console.warn('Caçada recusada:', error.message);
        else if (data && data.ganho) this.ultimo = { ...data.ganho, slot: a.slot, em: Date.now() };
      }
    } catch (e) { this.falha = 'Sem conexão. O aviso está guardado e será reenviado.'; this.espera = 30; }
    this.enviando = false;
    if (this.box) this.busca();
  },

  // ---------- janela de teste (ADMIN > Recursos) ----------
  abre() {
    if (Game.mode !== 'play') return UI.toast('Entre no jogo primeiro', 'warn');
    if (!Nuvem.logado) return UI.toast('Entre na sua conta para usar a caçada no servidor', 'warn');
    this.sai(); this.d = null; const o = this.box = document.createElement('div'); o.id = 'cacada-sv'; o.className = 'overlay';
    o.innerHTML = `<div class="rk-box mk-box" role="dialog" aria-modal="true" aria-label="Caçada no servidor" tabindex="-1">
      <header><h2>Caçada no servidor</h2><span class="lj-teste">TESTE: não muda o seu personagem</span><button class="tc-btn cs-x" aria-label="Fechar">✕</button></header>
      <div class="cs-cx"></div><div class="cs-rel"></div><div class="mk-lista"></div>
      <footer><button class="lj-btn verde" data-c="ja">Avisar agora</button><span class="cs-nota">Gold e XP sem os bônus do personagem. Os drops são sorteados no servidor, por isso são outros.</span></footer></div>`;
    o.addEventListener('click', e => {
      if (e.target === o || e.target.closest('.cs-x')) return this.sai();
      if (e.target.closest('[data-c="ja"]')) { this.fecha(); this.espera = 0; if (this.ler().length) this.envia(); else this.busca(); }
    });
    o.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); this.sai(); } });
    $('stage').appendChild(o); o.firstElementChild.focus(); this.pinta(); this.busca();
  },
  sai() { if (this.box) this.box.remove(); this.box = null; },
  async busca() {
    const b = this.box; let r; try { r = await Nuvem.cliente.rpc('cacada_ver', { p_slot: SLOT }); } catch (e) { r = { error: e }; }
    if (this.box !== b || !b) return;
    if (r.error) this.falha = 'Não deu para ler o servidor: ' + r.error.message; else this.d = r.data;
    this.pinta();
  },
  relogio() {
    const el = this.box && this.box.querySelector('.cs-rel'); if (!el) return;
    const n = this.ler().filter(a => a.uid === Nuvem.uid).length, u = this.ultimo && this.ultimo.slot === SLOT ? this.ultimo : null;
    const t = this.falha ? this.falha : !this.vale() ? 'Parado: só conta caçando numa hunt, em velocidade 1x e sem vida, Mana ou transformação fixa do ADMIN.' : `Próximo aviso em ${this.CADA - (this.a ? this.a.t : 0)} s`;
    el.textContent = t + (n ? ` · ${n} na fila` : '') + (u ? ` · Último: ${u.aceitas} de ${u.mortes} monstros, +${fmt(u.gold)} Gold, +${fmt(u.xp)} XP${u.itens.length ? `, ${u.itens.length} ${u.itens.length === 1 ? 'item' : 'itens'}` : ''}${u.vendidos ? `, mochila cheia: ${u.vendidos} vendidos` : ''}` : '');
    el.classList.toggle('ruim', !!this.falha);
  },
  pinta() {
    if (!this.box) return; this.relogio();
    const d = this.d, el = this.box.querySelector('.mk-lista'), cx = this.box.querySelector('.cs-cx');
    if (!d) { el.innerHTML = `<p class="mk-vazio">${this.falha ? '' : 'Carregando...'}</p>`; return; }
    cx.innerHTML = [['Nível', `${d.nivel}`, `${fmt(d.xp)} / ${fmt(d.falta)} XP`], ['Gold', fmt(d.gold), 'com o kit do Mercado'], ['Dourados', fmt(d.dourados), ''], ['Mochila', `${d.itens} / 200`, 'equipamentos']]
      .map(([n, v, s]) => `<div><small>${n}</small><b>${v}</b><small>${s}</small></div>`).join('');
    const h = d.hoje, par = (n, [j, s]) => `<tr><td>${n}</td><td>${fmt(j)}</td><td>${fmt(s)}</td></tr>`;
    const drops = d.drops.filter(i => GEAR_SLOTS[i.peca]);
    el.innerHTML = `<table class="cs-tab"><tr><th>Hoje</th><th>No jogo</th><th>No servidor</th></tr>${par('Monstros', [h.mortes, h.aceitas])}${par('Gold', h.gold)}${par('XP', h.xp)}${par('Dourados', h.dourados)}${par('Itens', h.drops)}</table>
      <h3 class="cs-h">Últimos drops do servidor</h3>${drops.map(i => `<div class="mk-li">${Mercado.item(Mercado.peca2(i))}</div>`).join('') || '<p class="mk-vazio">Nenhum ainda. Cai, em média, 1 item a cada 120 monstros.</p>'}`;
  },
};
(() => {
  const kill = Enemy.prototype.kill, give = Gear.give;
  Enemy.prototype.kill = function () { CacaServidor.morte(this); return kill.apply(this, arguments); };
  Gear.give = function (it, src) { CacaServidor.drop(it, src); return give.apply(this, arguments); };
  setInterval(() => CacaServidor.segundo(), 1000);
  addEventListener('pagehide', () => CacaServidor.fecha()); // fechou o jogo no meio do minuto: o aviso vai na próxima vez
  const pg = document.querySelector('#p-admin [data-page="rec"]'); if (!pg) return;
  const f = document.createElement('fieldset'); f.innerHTML = '<legend>Caçada no servidor (teste)</legend><div class="ad-row"><button class="ad-btn gold">Ver a caçada no servidor</button></div><div class="ad-note">Com a conta conectada, o servidor confere cada minuto de caçada e guarda Gold, XP e drops lá. Não mexe no seu personagem.</div>';
  f.querySelector('button').addEventListener('click', e => { e.currentTarget.blur(); CacaServidor.abre(); }); pg.prepend(f);
})();
