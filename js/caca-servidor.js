'use strict';
// ============================================================
//  Etapa 2 do Mercado, escondida (pedido do Sato, 2026-12-27): a cada minuto, quem está logado informa ao servidor
//  quantos monstros derrotou. O servidor refaz as contas de Gold e drop só para comparar com o jogo (tabela cacadas,
//  função comparar_cacadas). Nada aqui muda o Gold, os itens ou a tela do jogador.
//  Fica de fora: velocidade acima de 1x, vida, Mana ou transformação fixa do ADMIN, fases de teste, chefes e PVP.
// ============================================================
const CacaServidor = {
  CADA: 60, TIPOS: ['crawler', 'flyer', 'hopper', 'wasp', 'golem'], a: null,
  vale() {
    const i = S.adminInf || {};
    return Nuvem.logado && Game.mode === 'play' && !Game.pvp && !Game.arena && HUNTS.includes(World.id) && (S.speed || 1) === 1 && !i.hp && !i.ess && !(i.tf >= 0);
  },
  // a contagem é de um personagem, numa área; mudou algum dos dois, manda o que tinha e começa outra
  conta() {
    const k = [SLOT, World.id, Game.huntD()].join('|');
    if (this.a && this.a.k !== k) this.manda();
    return this.a || (this.a = { k, slot: SLOT, sala: World.id, dif: Game.huntD(), t: 0, m: [0, 0, 0, 0, 0], gold: 0, dour: 0, dr: [0, 0, 0, 0, 0] });
  },
  morte(e) {
    const i = this.TIPOS.indexOf(e.kind); if (i < 0 || !e.loot || e.minion || e.isBoss || e.invocado || !this.vale()) return;
    const a = this.conta(); a.m[i]++; a.gold += e.loot; // sem os bônus do personagem: o servidor ainda não conhece os Status
    if (e.rare) a.dour += (RARE_TYPES[e.rare] || RARE_TYPES.ouro).gold;
  },
  drop(it, e) { if (e instanceof Enemy && !e.isBoss && !e.invocado && this.vale()) this.conta().dr[it.r]++; },
  segundo() {
    if (!this.vale()) { if (this.a && !Nuvem.logado) this.a = null; return; }
    if (++this.conta().t >= this.CADA) this.manda();
  },
  manda() {
    const a = this.a; this.a = null; if (!a || a.t < 10 || !Nuvem.logado || !a.m.some(n => n)) return;
    Nuvem.cliente.rpc('informar_cacada', { p_slot: a.slot, p_sala: a.sala, p_dif: a.dif, p_segundos: a.t, p_mortes: a.m, p_gold: a.gold, p_dourados: a.dour, p_drops: a.dr })
      .then(({ error }) => { if (error) console.warn('Caçada não informada:', error.message); }, () => { }); // sem internet: só perde a comparação deste minuto
  },
};
(() => {
  const kill = Enemy.prototype.kill, give = Gear.give;
  Enemy.prototype.kill = function () { CacaServidor.morte(this); return kill.apply(this, arguments); };
  Gear.give = function (it, src) { CacaServidor.drop(it, src); return give.apply(this, arguments); };
  setInterval(() => CacaServidor.segundo(), 1000);
})();
