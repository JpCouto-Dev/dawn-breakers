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
  // nome de cada desenho (pedido do Sato, 2026-12-27: "arco de pedra" ficava esquisito). É o nome que aparece no jogo;
  // o it.name guardado no save (tipo + material) só vale se faltar um nome aqui
  NOMES: {
    a1: 'Espada de Ferro', a2: 'Espada de Aço', a3: 'Espada Real', a4: 'Espada Flamejante', a5: 'Espada Glacial', a6: 'Espada do Trovão',
    a7: 'Adaga da Serpente', a8: 'Lâmina Sombria', a9: 'Espada de Cristal', a16: 'Lança de Guerra', a17: 'Tridente', a19: 'Lança de Justa',
    a20: 'Katana', a21: 'Katana Sombria', a22: 'Rapieira', a23: 'Montante', a24: 'Claymore', a25: 'Sabre Pirata', a26: 'Cimitarra',
    a29: 'Foice', a30: 'Espadas Gêmeas', a31: 'Adagas Sai', a36: 'Glaive',
    b1: 'Cajado do Aprendiz', b2: 'Cajado Flamejante', b3: 'Cajado Glacial', b4: 'Cajado do Trovão', b5: 'Cajado da Floresta', b6: 'Cajado Sombrio',
    b7: 'Cetro Celestial', b8: 'Cajado de Cristal', b9: 'Cajado dos Ossos', b10: 'Cajado do Dragão', b11: 'Cajado Lunar', b12: 'Cajado de Madeira',
    b13: 'Varinha Estelar', b14: 'Varinha de Cristal', b15: 'Varinha Flamejante', b16: 'Varinha Glacial', b17: 'Livro da Fé', b20: 'Grimório Glacial',
    b22: 'Livro da Floresta', b23: 'Grimório do Vazio', b24: 'Livro do Sol', b25: 'Grimório do Olho Arcano', b26: 'Livro das Runas', b28: 'Grimório do Dragão',
    b29: 'Arco de Madeira', b30: 'Arco Real', b31: 'Arco de Cristal', b32: 'Arco Sombrio', b33: 'Arco da Floresta', b34: 'Arco Flamejante', b35: 'Arco Glacial', b36: 'Besta',
    c1: 'Armadura do Leão', c2: 'Armadura de Aço Azul', c3: 'Gibão do Caçador', c4: 'Gibão de Couro', c9: 'Traje do Assassino', c10: 'Traje do Ladino',
    c11: 'Armadura do Paladino', c15: 'Armadura Samurai', c16: 'Cota Viking', c17: 'Armadura de Aço', c18: 'Peitoral de Bronze', c26: 'Uniforme Real',
    c27: 'Armadura do Dragão Vermelho', c28: 'Armadura da Fênix', c29: 'Armadura Glacial', c30: 'Armadura do Trovão', c31: 'Armadura de Pedra',
    c33: 'Armadura Celestial', c34: 'Armadura Vulcânica', c35: 'Armadura da Floresta', c36: 'Armadura do Vazio',
    d1: 'Capa Azul', d2: 'Capa Verde', d3: 'Capa Vermelha', d4: 'Capa Negra', d5: 'Capa Branca', d6: 'Capa Púrpura', d7: 'Capa Dourada',
    d8: 'Manto do Viajante', d10: 'Asas de Morcego', d11: 'Manto de Penas', d12: 'Manto das Sombras', d13: 'Manto Estrelado', d14: 'Capa Flamejante',
    d15: 'Capa de Folhas', d16: 'Capa Glacial', d17: 'Capa do Trovão', d18: 'Manto Real', d19: 'Capa Esfarrapada', d20: 'Manto do Caçador',
    d21: 'Manto do Assassino', d22: 'Manto Sagrado', d23: 'Manto Arcano', d24: 'Capa do Cavaleiro', d25: 'Capa do Dragão', d26: 'Asas da Fênix',
    d27: 'Manto da Neve', d29: 'Capa de Vinhas', d30: 'Manto da Galáxia', d33: 'Manto de Urso', d34: 'Capa do Arco-Íris', d35: 'Capa de Cristal', d36: 'Capa do Sol',
    e1: 'Escudo de Carvalho', e3: 'Escudo de Torre', e4: 'Escudo de Torre Dourado', e5: 'Escudo Redondo Vermelho', e6: 'Escudo Redondo Azul', e7: 'Escudo de Louros',
    e8: 'Escudo do Dragão', e9: 'Escudo da Caveira', e10: 'Escudo Celestial', e12: 'Escudo Glacial', e13: 'Escudo Flamejante', e14: 'Escudo de Vinhas',
    e15: 'Escudo do Trovão', e17: 'Escudo do Demônio', e18: 'Escudo Espelhado', e20: 'Escudo de Cristal', e21: 'Escudo do Leão', e22: 'Escudo da Águia',
    e23: 'Escudo do Lobo', e24: 'Escudo da Serpente', e25: 'Escudo da Fênix', e26: 'Escudo da Neve', e28: 'Escudo de Pedra', e29: 'Escudo do Vazio',
    e30: 'Escudo Real', e31: 'Escudo do Cruzado', e33: 'Escudo Viking', e34: 'Escudo Samurai', e36: 'Escudo Prismático',
    x1: 'Cajado de Safira', x2: 'Escritura Sagrada', x3: 'Arco de Caça', x5: 'Espada do Cavaleiro', x6: 'Lança do Caçador', x9: 'Arco Solar', x10: 'Cajado Amaldiçoado',
    x13: 'Couraça de Couro', x14: 'Armadura Dourada', x16: 'Armadura Sombria', x17: 'Cota de Malha', x18: 'Armadura do Dragão', x29: 'Escudo de Madeira', x30: 'Escudo do Rei Leão',
  },
  V: 1,
  arq(a) { return `img/itens/novos/${a[0]}-${a.slice(1)}.webp?v=${this.V}`; },
  tipo(it) { return Math.max(0, Math.min(6, Math.floor((it.t - 1) / 2))); },
  // desenho de um equipamento ('a7'); vazio se não houver
  de(it, cls = it.cls || CLS) { const T = it.slot === 'arma' ? this.arma[cls] : this[it.slot]; return (T && T[this.tipo(it)].split(' ')[it.r]) || ''; },
  // nome do ícone (para Inv.ic e Icons.build) de um equipamento e de um anel; sem desenho = o ícone antigo do espaço
  gear(it) { const a = this.de(it); return a ? 'item:' + a : INV_SLOT_ICON[it.slot]; },
  ring(r) { const a = r && this.anel[r.el] && this.anel[r.el].split(' ')[r.r]; return a ? 'item:' + a : 'ring'; },
  nome(it) { return this.NOMES[this.de(it)] || it.name; },
};
