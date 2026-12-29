'use strict';
// ============================================================
//  Pedidos do Sato (2026-12-23):
//   - ADMIN > Monstros: invoca qualquer monstro perto do personagem, para testar. Os invocados não dão XP, Fragmentos,
//     itens nem contam em missões, estatísticas e Bestiário. Somem ao sair da sala.
//   - Bestiário: os monstros novos (Médio e Difícil), com contagem própria em S.bestSato e onde aparecem.
// ============================================================
const Invocar = {
  MAX: 20,
  CLASSE: { crawler: Crawler, flyer: Flyer, hopper: Hopper, wasp: Wasp, golem: Golem },
  // todos os invocáveis: id -> { nome, kind (o bicho por baixo), skin }
  lista() {
    const L = {}, base = {};
    for (const k in this.CLASSE) L[k] = { nome: BESTIARY[k].name, kind: k };
    for (const m of Object.values(MOBS_SATO.sala)) for (const k in m) base[m[k]] = base[m[k]] || k;
    for (const k in MOBS_SATO.mapa) for (const id of Object.values(MOBS_SATO.mapa[k])) if (id) base[id] = base[id] || k;
    L.gosma = { nome: GOSMA.nome, kind: 'crawler', novo: true };
    for (const id in MOBS_SATO.skins) if (base[id]) L[id] = { nome: MOBS_SATO.skins[id].nome, kind: base[id], skin: id, novo: true };
    return L;
  },
  vivos() { return Game.enemies.filter(e => e.invocado && !e.elite && !e.dead); },
  // chão livre mais perto, começando pela frente do personagem: [tx, ty] do bloco vazio em cima do chão
  lugar(n) {
    const p = Game.player, livre = (x, y) => !World.isSolid(x, y) && !World.isDoor(World.at(x, y)) && World.at(x, y) !== '^';
    const achados = [];
    for (let d = 4; d < 16; d++) for (const s of [p.facing, -p.facing]) {
      const tx = Math.floor(p.cx / T) + s * d; if (tx < 2 || tx > World.w - 3) continue;
      const fy = Skills.floorAt(tx * T + 8, p.y - 24, 160); if (fy === null) continue;
      const ty = fy / T - 1;
      if ([-1, 0, 1].every(i => livre(tx + i, ty) && livre(tx + i, ty - 1))) achados.push([tx, ty]);
    }
    return achados.length ? achados[(n * 2) % achados.length] : null;
  },
  um(id, hd, n) {
    const m = this.lista()[id], pos = this.lugar(n); if (!m || !pos) return false;
    const tier = World.room.tier || 1, e = new this.CLASSE[m.kind](pos[0], m.kind === 'flyer' || m.kind === 'wasp' ? pos[1] - 1 : pos[1], tier);
    if (hd) { e.hp = e.maxHp = Math.round(e.maxHp * hpTier(tier + HUNTS.length * hd) / hpTier(tier)); e.contactDmg = HUNT_DIFFS[hd].dmg; e.hd = hd; }
    e.invocado = true; e.xp = e.loot = 0; e.home = { x: e.x, y: e.y };
    if (m.skin) MOBS_SATO.veste(e, m.skin); else if (id === 'gosma') GOSMA.veste(e); else e.puro = true;
    e.dir = e.facing = Math.sign(Game.player.cx - e.cx) || 1;
    Game.enemies.push(e); FX.burst(e.cx, e.cy, 14, e.colors, { speed: 2, life: 22, glow: true });
    return true;
  },
  invoca() {
    if (Game.mode !== 'play') return UI.toast('Entre no jogo primeiro', 'warn');
    if (Game.pvp || Game.arena) return UI.toast('Só dá para invocar fora do PVP e das arenas', 'warn');
    const id = Admin.el('inv-mob').value, f = Admin.el('inv-forca').value, hd = f === 'hunt' ? Game.huntD() : +f;
    const cabe = this.MAX - this.vivos().length, qtd = Math.min(cabe, Admin.num('inv-qtd'));
    if (cabe <= 0) return UI.toast(`Já tem ${this.MAX} monstros invocados. Derrote ou remova alguns.`, 'warn');
    let n = 0; for (let i = 0; i < qtd; i++) if (this.um(id, hd, i)) n++;
    if (!n) return UI.toast('Sem espaço no chão por perto: vá para um lugar mais aberto', 'warn');
    Admin.done(`${n}× ${this.lista()[id].nome} (${HUNT_DIFFS[hd].name})`);
  },
  remove() {
    const v = this.vivos(); for (const e of v) e.dead = true;
    if (Elite.a && Elite.a.teste) { v.push(Elite.e); Elite.some(); } // o de verdade fica
    Game.enemies = Game.enemies.filter(e => !e.dead); Admin.done(v.length ? `${v.length} invocado${v.length > 1 ? 's' : ''} removido${v.length > 1 ? 's' : ''}` : 'nenhum monstro invocado aqui');
  },
  elite() { const erro = Game.mode !== 'play' ? 'Entre no jogo primeiro' : Elite.testa(); if (erro) UI.toast(erro, 'warn'); },
  build() {
    const p = document.getElementById('p-admin'); if (!p) return;
    const b = document.createElement('button'); b.className = 'ad-tab'; b.dataset.tab = 'mob'; b.textContent = 'Monstros'; p.querySelector('.ad-tabs').appendChild(b);
    const L = Object.entries(this.lista()), op = novo => L.filter(([, m]) => !!m.novo === novo).map(([id, m]) => `<option value="${id}">${m.nome}</option>`).join('');
    const g = document.createElement('div'); g.className = 'ad-page'; g.dataset.page = 'mob';
    g.innerHTML = `<fieldset><legend>Invocar monstros</legend>
      <div class="ad-grid">
        <label>Monstro <select id="inv-mob"><optgroup label="Novos">${op(true)}</optgroup><optgroup label="Antigos">${op(false)}</optgroup></select></label>
        <label>Força <select id="inv-forca"><option value="hunt">Igual à hunt atual</option>${HUNT_DIFFS.map((d, i) => `<option value="${i}">${d.name}</option>`).join('')}</select></label>
        <label>Quantidade <input type="number" id="inv-qtd" min="1" max="5" value="1"></label>
      </div>
      <div class="ad-row"><button class="ad-btn gold" data-inv="vai">Invocar</button><button class="ad-btn" data-inv="tira">Remover invocados</button></div>
      <div class="ad-note">Aparecem perto do personagem. Não dão XP, Gold nem itens, e somem ao sair da sala.</div>
    </fieldset>
    <fieldset><legend>Elite marcado</legend>
      <div class="ad-row"><button class="ad-btn gold" data-inv="elite">Invocar Elite</button></div>
      <div class="ad-note">Aparece longe de você, por 40 s, como o de verdade, mas não dá prêmio. O AUTO não ataca ele.</div>
    </fieldset>`;
    p.querySelector('.pb').appendChild(g);
    g.addEventListener('click', e => { const t = e.target.closest('[data-inv]'); if (t) { t.blur(); this[{ vai: 'invoca', tira: 'remove', elite: 'elite' }[t.dataset.inv]](); } });
  },
};

// derrota: o invocado só morre; os outros contam no Bestiário dos monstros novos
(() => {
  const antes = Enemy.prototype.kill;
  Enemy.prototype.kill = function () {
    if (this.invocado) {
      this.dead = true; if (this.skin) Game.projectiles.push(new MobSatoMorte(this.skin, this));
      Sfx.play('kill'); UI.dirty = true; return;
    }
    const id = this.skin || (this.gosma ? 'gosma' : null);
    if (id && !this.minion) { S.bestSato = S.bestSato || {}; S.bestSato[id] = (S.bestSato[id] || 0) + 1; }
    return antes.call(this);
  };
})();

// Bestiário: os de sempre e, embaixo, os novos
(() => {
  const antes = UI.renderBestiary;
  let onde = null;
  const lugares = () => {
    if (onde) return onde; onde = {};
    for (const s of HUNTS) for (const k in Hunts.conta(s).n) for (const hd of [1, 2]) {
      const id = MOBS_SATO.id(k, hd, s) || (k === 'crawler' && hd === 2 ? 'gosma' : null); if (!id) continue;
      const o = onde[id] = onde[id] || { hd: new Set(), salas: new Set() }; o.hd.add(hd); o.salas.add(ROOMS[s].name);
    }
    return onde;
  };
  UI.renderBestiary = function () {
    const S2 = S.bestSato || {}, prontas = Object.values(MOBS_SATO.skins).filter(s => s.img.naturalWidth).length + (GOSMA.img.naturalWidth ? 1 : 0), chave = JSON.stringify([S.bestiary, S2, prontas]);
    if (this._best2 === chave) return;
    this._best2 = chave; this._best = null; antes.call(this);
    const list = document.getElementById('bestiary-list'), L = Invocar.lista();
    for (const id in L) {
      if (!L[id].novo) continue;
      const n = S2[id] || 0, s = id === 'gosma' ? GOSMA : MOBS_SATO.skins[id], o = lugares()[id], div = document.createElement('div'); div.className = 'beast';
      const cv = document.createElement('canvas'); cv.width = cv.height = 96; cv.style.imageRendering = 'auto'; div.appendChild(cv);
      const info = document.createElement('div'), modo = o ? [...o.hd].map(h => HUNT_DIFFS[h].name).join(' e ') : '';
      info.innerHTML = n ? `<h4>${s.nome}</h4><p>${s.desc}</p><div class="kc">Derrotados: <b>${fmt(n)}</b></div>` : '<h4>???</h4><p>Derrote esta criatura para registrá-la.</p>';
      if (o) info.innerHTML += `<div class="kc">${modo}: ${[...o.salas].join(', ')}</div>`;
      div.appendChild(info); list.appendChild(div);
      const q = s.Q.parado_0; if (!s.img.naturalWidth) continue;
      const c = cv.getContext('2d'), k = Math.min(90 / q[2], 90 / q[3], 1); if (!n) c.globalAlpha = .15;
      c.imageSmoothingQuality = 'high'; c.drawImage(s.img, q[0], q[1], q[2], q[3], (96 - q[2] * k) / 2, (96 - q[3] * k) / 2, q[2] * k, q[3] * k);
    }
  };
})();
Invocar.build();
