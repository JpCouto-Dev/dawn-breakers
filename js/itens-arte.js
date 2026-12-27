'use strict';
// ============================================================
//  Arte dos itens (pranchas do Sato, 2026-12-27): cada equipamento e anel tem o seu desenho, conforme o tipo,
//  a raridade e, na arma, a classe. É só visual: atributos, drops e saves não mudam.
//  Arquivos: img/itens/novos/<prancha>-<número>.webp, número de 1 a 36 na ordem da prancha (linha por linha).
//  Pranchas: a armas · b cajados, livros e arcos · c armaduras · d capas · e escudos · f anéis · x expansão 1
//  Cada linha das tabelas é um tipo, na ordem de GEAR_SLOTS[...].bases; as colunas são as 5 raridades.
// ============================================================
const ITENS_ARTE = {
  arma: {
    andarilho: [
      'a22 a22 a31 a31 a7',   // Agulha
      'a26 a25 a20 a21 a8',   // Lâmina
      'a16 x6 a19 a17 a17',   // Ferrão
      'a1 a2 x5 a5 a4',       // Espada
      'a1 a30 a2 a6 a9',      // Gládio
      'a29 a29 a36 a36 a8',   // Foice
      'a23 a24 a24 a5 a3',    // Montante
    ],
    arqueiro: [
      'b29 x3 b33 b35 b30',   // Arco Curto
      'x3 b29 b31 b34 x9',    // Arco
      'b29 x3 b33 b32 b30',   // Arco de Caça
      'x3 b29 b31 b35 x9',    // Arco Longo
      'b36 b36 b36 b36 b36',  // Besta
      'b29 b33 b31 b34 b30',  // Arco Composto
      'x3 b33 b31 b32 x9',    // Arco Real
    ],
    mago: [
      'b14 b16 b15 b13 b13',  // Varinha
      'b12 b5 b9 b6 b10',     // Bastão
      'b1 x1 b3 b2 b4',       // Cajado
      'b26 b20 b25 b23 b28',  // Grimório
      'b8 b3 b4 b2 b11',      // Cetro
      'b12 b1 b6 b10 b11',    // Báculo
      'b1 b8 x10 b6 b10',     // Cajado Arcano
    ],
    sacerdote: [
      'b14 b14 b13 b13 b7',   // Varinha
      'b26 b22 b17 b24 x2',   // Livro Sagrado
      'b12 b12 b5 b8 b7',     // Báculo
      'b26 b17 b22 x2 b24',   // Breviário
      'b14 b8 b13 b7 b7',     // Cetro
      'b12 b1 b5 b8 b7',      // Bastão
      'b1 b8 b8 b7 b7',       // Cajado da Luz
    ],
  },
  armadura: [
    'c4 c3 c9 c10 c26',       // Gibão
    'x13 c18 c2 c1 x14',      // Couraça
    'c31 c35 c27 c34 x18',    // Carapaça
    'x17 c16 c15 c11 c33',    // Cota
    'c18 c2 c1 c29 c28',      // Peitoral
    'c17 c2 c1 c30 x14',      // Armadura
    'c17 c11 x16 c36 c33',    // Égide
  ],
  capa: [
    'd8 d20 d33 d13 d18',     // Manto
    'd2 d1 d3 d14 d7',        // Capa
    'd19 d15 d29 d27 d34',    // Xale
    'd4 d6 d23 d16 d35',      // Véu
    'd19 d4 d21 d12 d30',     // Mortalha
    'd10 d10 d11 d25 d26',    // Asa
    'd5 d24 d22 d17 d36',     // Sudário
  ],
  escudo: [
    'x29 e5 e6 e33 e18',      // Broquel
    'e1 e6 e5 e33 e36',       // Rodela
    'e7 e31 e24 e13 e25',     // Escudo
    'e3 e34 e14 e15 e4',      // Pavês
    'e31 e23 e9 e8 e21',      // Baluarte
    'e28 e26 e12 e17 e10',    // Muralha
    'e22 e30 e20 e29 x30',    // Bastião
  ],
  // por elemento; as colunas são as 4 raridades dos anéis
  anel: { fogo: 'f25 f15 f1 f27', gelo: 'f26 f16 f13 f2', eletrico: 'f20 f20 f3 f3', sombrio: 'f24 f19 f5 f31' },
  // nome do tipo da arma nas classes que atiram, no lugar de Agulha, Lâmina, Ferrão...
  NOMES: {
    arqueiro: ['Arco Curto', 'Arco', 'Arco de Caça', 'Arco Longo', 'Besta', 'Arco Composto', 'Arco Real'],
    mago: ['Varinha', 'Bastão', 'Cajado', 'Grimório', 'Cetro', 'Báculo', 'Cajado Arcano'],
    sacerdote: ['Varinha', 'Livro Sagrado', 'Báculo', 'Breviário', 'Cetro', 'Bastão', 'Cajado da Luz'],
  },
  V: 1,
  arq(a) { return `img/itens/novos/${a[0]}-${a.slice(1)}.webp?v=${this.V}`; },
  tipo(it) { return Math.max(0, Math.min(6, Math.floor((it.t - 1) / 2))); },
  // nome do ícone (para Inv.ic e Icons.build) de um equipamento e de um anel; sem desenho = o ícone antigo do espaço
  gear(it, cls = CLS) {
    const T = it.slot === 'arma' ? ITENS_ARTE.arma[cls] : ITENS_ARTE[it.slot], a = T && T[this.tipo(it)].split(' ')[it.r];
    return a ? 'item:' + a : INV_SLOT_ICON[it.slot];
  },
  ring(r) { const a = r && this.anel[r.el] && this.anel[r.el].split(' ')[r.r]; return a ? 'item:' + a : 'ring'; },
  nome(it) {
    const N = it.slot === 'arma' && this.NOMES[CLS]; if (!N) return it.name;
    const B = GEAR_SLOTS.arma.bases, i = B.findIndex(b => it.name.startsWith(b + ' '));
    return i < 0 ? it.name : N[i] + it.name.slice(B[i].length);
  },
};
