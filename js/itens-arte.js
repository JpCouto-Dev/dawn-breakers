'use strict';
// ============================================================
//  Arte dos itens (pranchas do Sato, 2026-12-27): cada equipamento e anel tem o seu desenho, conforme o tipo,
//  a raridade e, na arma, a classe. É só visual: atributos, drops e saves não mudam.
//  Arquivos: img/itens/novos/<prancha>-<número>.webp, número de 1 a 36 na ordem da prancha (linha por linha).
//  Pranchas: a armas · b cajados, livros e arcos · c armaduras · d capas · e escudos · f anéis
//    g elmos · h calças · i botas (1 a 20) e luvas (21 a 36) · j amuletos · x expansão 1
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
  elmo: [
    'g23 g26 g25 g24 g27',    // Capuz
    'g19 g6 g7 g8 g28',       // Chapéu
    'g5 g2 x19 g4 g36',       // Elmo
    'g14 g13 g10 g30 g29',    // Tiara
    'g1 g33 g31 g3 g34',      // Capacete
    'g20 g18 g16 g15 g35',    // Máscara
    'g22 g21 g32 g12 g11',    // Coroa
  ],
  calca: [
    'h6 h8 h10 h9 h28',       // Calça
    'h27 h35 h19 h22 h24',    // Calção
    'h14 h26 h31 h15 h16',    // Perneiras
    'h23 h34 h32 h18 h17',    // Grevas
    'h11 h5 h25 h12 h20',     // Saiote
    'x25 h1 h4 h30 h2',       // Coxotes
    'h7 x26 h33 h29 h36',     // Calça de Guerra
  ],
  bota: [
    'i3 i5 i12 i8 i7',        // Botina
    'i4 i6 i9 i10 i16',       // Bota
    'x28 i17 i12 i11 i14',    // Coturno
    'i6 i4 i18 i9 i15',       // Borzeguim
    'i1 i18 i8 i10 i2',       // Greva
    'x27 i19 i11 i14 i20',    // Sabatão
    'i1 i18 i9 i15 i13',      // Escarpe
  ],
  luva: [
    'i22 i35 i23 i28 i24',    // Luva
    'i32 i25 i35 i34 i33',    // Braçadeira
    'i25 i32 i23 i30 i26',    // Munhequeira
    'i22 i21 i31 i27 i26',    // Manopla
    'i32 i21 i28 i29 i33',    // Punho
    'i25 i35 i27 i30 i36',    // Garra
    'i21 i23 i24 i31 i36',    // Guante
  ],
  amuleto: [
    'j27 j26 j14 j9 j34',     // Colar
    'j12 j30 j31 j24 j33',    // Cordão
    'j18 j13 j17 j5 j35',     // Corrente
    'j19 j15 j16 j3 j23',     // Pingente
    'x31 x32 j1 j2 j28',      // Medalhão
    'j25 j20 j32 j10 j29',    // Talismã
    'j19 j36 j7 j8 j11',      // Amuleto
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
    g1: 'Elmo do Cruzado', g2: 'Elmo Espartano', g3: 'Elmo Samurai', g4: 'Elmo Alado', g5: 'Elmo Viking', g6: 'Chapéu de Mago Azul',
    g7: 'Chapéu de Mago Vermelho', g8: 'Chapéu Estrelado', g10: 'Mitra Sagrada', g11: 'Coroa Real', g12: 'Coroa de Safira', g13: 'Coroa de Flores',
    g14: 'Coroa de Folhas', g15: 'Elmo do Dragão', g16: 'Elmo da Caveira', g18: 'Chapéu de Pirata', g19: 'Chapéu de Vaqueiro', g20: 'Capuz Negro',
    g21: 'Capuz Branco', g22: 'Capuz Vermelho', g23: 'Capuz Verde', g24: 'Capuz Arcano', g25: 'Capuz Azul', g26: 'Capuz do Caçador',
    g27: 'Capuz do Assassino', g28: 'Chapéu do Arquimago', g29: 'Tiara do Sol', g30: 'Tiara de Cristal', g31: 'Elmo do Carneiro', g32: 'Elmo da Valquíria',
    g33: 'Elmo do Gladiador', g34: 'Elmo do Paladino', g35: 'Elmo do Demônio', g36: 'Elmo Celestial',
    h1: 'Perneiras de Aço', h2: 'Perneiras Douradas', h4: 'Perneiras de Aço Azul', h5: 'Calça de Malha', h6: 'Calça Remendada', h7: 'Calça de Couro Negro',
    h8: 'Calça de Couro', h9: 'Calça Arcana', h10: 'Calça do Mago', h11: 'Calça Branca', h12: 'Saiote Sagrado', h14: 'Calça de Pele',
    h15: 'Perneiras do Dragão Vermelho', h16: 'Perneiras do Dragão Negro', h17: 'Perneiras Glaciais', h18: 'Perneiras Flamejantes',
    h19: 'Calça do Assassino', h20: 'Perneiras Celestiais', h22: 'Calça do Trovão', h23: 'Perneiras de Pedra', h24: 'Calça da Galáxia',
    h25: 'Calça Samurai', h26: 'Calça Viking', h27: 'Calça de Pirata', h28: 'Calça Real', h29: 'Perneiras do Cavaleiro', h30: 'Perneiras do Paladino',
    h31: 'Calça do Bárbaro', h32: 'Calça do Druida', h33: 'Calça dos Ossos', h34: 'Saiote do Gladiador', h35: 'Calça do Explorador',
    h36: 'Perneiras Prismáticas',
    i1: 'Bota de Aço', i2: 'Bota Dourada', i3: 'Bota Verde', i4: 'Bota Preta', i5: 'Bota Vermelha', i6: 'Bota de Pele', i7: 'Bota Alada',
    i8: 'Bota Sombria', i9: 'Bota Glacial', i10: 'Bota Flamejante', i11: 'Bota do Trovão', i12: 'Bota de Vinhas', i13: 'Bota Celestial',
    i14: 'Bota do Dragão', i15: 'Bota de Cristal', i16: 'Bota Real', i17: 'Bota de Pirata', i18: 'Bota do Cavaleiro', i19: 'Botas do Cruzado',
    i20: 'Botas do Rei', i21: 'Manopla de Aço', i22: 'Luva de Couro', i23: 'Luva Arcana', i24: 'Luva Sagrada', i25: 'Luva do Ladino', i26: 'Manopla Real',
    i27: 'Garra do Dragão', i28: 'Manopla Glacial', i29: 'Manopla Sombria', i30: 'Manopla Flamejante', i31: 'Manopla do Trovão',
    i32: 'Braçadeira de Couro', i33: 'Bracelete Dourado', i34: 'Bracelete de Cristal', i35: 'Luva de Folhas', i36: 'Manopla Celestial',
    j1: 'Medalhão de Safira', j2: 'Medalhão de Esmeralda', j3: 'Pingente de Ametista', j5: 'Amuleto de Rubi', j7: 'Amuleto Glacial',
    j8: 'Amuleto do Trovão', j9: 'Amuleto da Floresta', j10: 'Amuleto Sombrio', j11: 'Amuleto da Estrela', j12: 'Colar de Presa', j13: 'Colar de Pérolas',
    j14: 'Colar de Rubi', j15: 'Colar de Safira', j16: 'Colar de Esmeralda', j17: 'Corrente de Ouro', j18: 'Corrente de Prata', j19: 'Pingente de Cristal',
    j20: 'Amuleto da Lua', j23: 'Amuleto do Coração', j24: 'Amuleto da Caveira', j25: 'Cruz Dourada', j26: 'Amuleto de Folha', j27: 'Colar de Pena',
    j28: 'Olho Arcano', j29: 'Amuleto da Fênix', j30: 'Dente de Lobo', j31: 'Colar de Garras', j32: 'Astrolábio', j33: 'Amuleto do Vazio',
    j34: 'Amuleto do Arco-Íris', j35: 'Colar de Diamante', j36: 'Colar de Ametista',
    x19: 'Elmo de Chifres', x25: 'Perneiras de Ferro', x26: 'Calça do Batedor', x27: 'Botas de Ferro', x28: 'Botas do Caçador',
    x31: 'Colar Antigo de Safira', x32: 'Colar Antigo de Esmeralda',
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
