'use strict';
// ============================================================
//  Cenários em imagem (pedido do Sato, 2026-12-25): fundo em 3 camadas, tiles e enfeites próprios de uma fase.
//  Por enquanto só as fases de teste (uma por entrada de SALAS), abertas em ADMIN > Fases. As hunts de verdade não mudam.
//  Arte em img/cenarios/<nome>/: longe, meio e perto (2576x976), tiles e enfeites. Só baixa quando alguém entra na fase.
//  PADRÃO de toda fase nova (Sato, 2026-12-25): degrau sem corte seco (quina redonda com grama, lateral irregular, terra sem
//  emenda, enfeite no pé: lista pe) e objetos grandes, medidos pelo boneco. O acabamento sai sozinho para qualquer entrada.
//  Cenário novo: uma entrada em LISTA (as caixas são [x0, y0, x1, y1] na prancha) e a sala em SALAS.
// ============================================================
const Cenarios = {
  V: 1, // versão das imagens
  SALAS: { teste_pantano: 'pantano', teste_pantano_vivo: 'pantano', teste_trilha: 'trilha', teste_santuario: 'santuario', teste_abismo: 'abismo', teste_covil: 'covil', teste_copa: 'copa', teste_ninhal: 'ninhal', teste_ruinas: 'ruinas', teste_jardim: 'jardim', teste_ambar: 'ambar', teste_cidadela: 'cidadela', teste_trono: 'trono', teste_coracao: 'coracao', teste_abismo_hq: 'abismo_hq' },
  LISTA: {
    pantano: {
      chao: { b: [64, 64, 512, 512], k: .5 },                                  // por dentro da terra (emenda nos 4 lados)
      topo: { b: [620, 223, 1248, 436], k: .5, linha: 285, grama: 34, some: [350, 432] },  // linha = onde se pisa; some = desaparece na terra
      lado: { b: [184, 640, 366, 1088], k: .5, linha: 326, some: [184, 250] },  // terra à esquerda, ar à direita
      teto: { b: [621, 704, 1249, 988], k: .5, linha: 846, some: [704, 770] },
      plataforma: { b: [1357, 254, 1984, 483], k: .36, linha: 284, ponta: 134 },
      espinhos: { b: [1357, 770, 1984, 1010], k: .3 },
      luz: '#9cf58a',
      pe: ['junco', 'galhos'],      // encostados nos degraus
      // enfeites: caixa na prancha, altura em meio-pixel, peso no sorteio, ponto da luz.
      // O boneco tem uns 75: arbusto na cintura dele, poste e toco maiores que ele, árvore com mais de 2 bonecos (pedido do Sato)
      piso: {
        cogumelo: { b: [1690, 172, 1896, 342], h: 66, p: 3, g: [.5, .35] },
        junco: { b: [153, 503, 348, 734], h: 82, p: 3 },
        tronco: { b: [609, 586, 923, 735], h: 58, p: 2 },
        poste: { b: [1181, 415, 1385, 734], h: 136, p: 2, g: [.22, .41] },
        toco: { b: [1637, 466, 1943, 732], h: 92, p: 2 },
        galhos: { b: [101, 906, 411, 1132], h: 88, p: 2 },
        inclinada: { b: [581, 792, 955, 1132], h: 204, p: 1 },
        arvore: { b: [1144, 786, 1394, 1132], h: 212, p: 1 },
        cruz: { b: [1690, 805, 1896, 1131], h: 122, p: 1 },
      },
      alto: {
        lanterna: { b: [114, 40, 396, 346], h: 112, p: 2, g: [.5, .74] },
        raizes: { b: [588, 40, 937, 335], h: 108, p: 1 },
        raizes2: { b: [1108, 40, 1454, 340], h: 108, p: 1 },
      },
    },
    trilha: {
      chao: { b: [64, 128, 574, 638], k: .5 },
      topo: { b: [638, 158, 1665, 383], k: .5, linha: 194, grama: 44, some: [310, 378] },
      lado: { b: [1780, 64, 1987, 1087], k: .5, linha: 1968, some: [1780, 1840] },
      teto: { b: [65, 833, 1023, 1080], k: .5, linha: 958, some: [833, 890] },
      plataforma: { b: [641, 486, 1662, 708], k: .4, linha: 514, ponta: 150 },
      espinhos: { b: [1118, 845, 1632, 1040], k: .3 },
      luz: '#d8f06a',
      pe: ['samambaia', 'pedra'],   // encostados nos degraus
      piso: {
        cogumelo: { b: [1674, 131, 1902, 322], h: 74, p: 3, g: [.5, .4] },
        samambaia: { b: [110, 511, 395, 698], h: 70, p: 3 },
        pedra: { b: [613, 526, 925, 696], h: 72, p: 2 },
        toco: { b: [1104, 449, 1454, 703], h: 104, p: 2 },
        pilha: { b: [1608, 458, 1969, 702], h: 112, p: 2 },
        raizes: { b: [51, 890, 459, 1131], h: 104, p: 2 },
        oca: { b: [575, 757, 952, 1133], h: 210, p: 1, g: [.55, .68] },
        menir: { b: [1103, 792, 1454, 1133], h: 176, p: 1 },
        torta: { b: [1601, 760, 1982, 1133], h: 210, p: 1 },
      },
      alto: {
        casulos: { b: [87, 40, 432, 378], h: 130, p: 2, g: [.5, .65] },
        gaiola: { b: [1154, 40, 1400, 356], h: 122, p: 2, g: [.5, .7] },
        raizes: { b: [569, 40, 960, 349], h: 112, p: 1 },
      },
    },
    santuario: {
      chao: { b: [65, 65, 674, 702], k: .5 },
      topo: { b: [741, 107, 1693, 383], k: .5, linha: 170, grama: 34, some: [310, 378] },
      lado: { b: [1737, 65, 1930, 702], k: .5, linha: 1916, some: [1745, 1810] },
      teto: { b: [66, 769, 1149, 1074], k: .5, linha: 928, some: [775, 840] },
      plataforma: { b: [741, 481, 1694, 692], k: .4, linha: 490, ponta: 166 },
      espinhos: { b: [1216, 873, 1694, 1022], k: .4 },
      luz: '#ffb060',
      pe: ['anfora', 'entulho'],     // encostados nos degraus
      piso: {
        anfora: { b: [1682, 181, 1890, 351], h: 74, p: 2, inteiro: 1 },
        cogumelo: { b: [177, 544, 332, 728], h: 76, p: 2 },
        entulho: { b: [616, 569, 923, 730], h: 78, p: 2 },
        braseiro: { b: [1200, 466, 1358, 731], h: 122, p: 2, g: [.5, .3] },
        gargula: { b: [1692, 449, 1890, 730], h: 172, p: 2 },
        fonte: { b: [88, 878, 418, 1133], h: 146, p: 1 },
        coluna: { b: [629, 808, 897, 1132], h: 204, p: 2 },
        estatua: { b: [1203, 804, 1357, 1130], h: 204, p: 2 },
        obelisco: { b: [1683, 796, 1905, 1131], h: 208, p: 1 },
      },
      alto: {
        lanterna: { b: [202, 0, 307, 358], h: 150, p: 2, g: [.5, .74] },
        braseiro: { b: [696, 0, 841, 348], h: 150, p: 2, g: [.5, .72] },
        raizes: { b: [1090, 33, 1470, 344], h: 112, p: 1 },
      },
    },
    abismo: {
      chao: { b: [65, 65, 579, 575], k: .5 },
      topo: { b: [684, 109, 1983, 383], k: .5, linha: 174, grama: 30, some: [310, 378] },
      lado: { b: [65, 641, 346, 1086], k: .5, linha: 292, some: [70, 125] },
      teto: { b: [411, 769, 1471, 1078], k: .5, linha: 902, some: [772, 815] },
      plataforma: { b: [683, 434, 1984, 692], k: .36, linha: 477, ponta: 246 },
      espinhos: { b: [1537, 794, 1983, 1000], k: .4 },
      luz: '#58f0cc',
      pe: ['samambaia', 'pedra'],    // encostados nos degraus
      piso: {
        samambaia: { b: [124, 244, 392, 410], h: 76, p: 2 },
        cogumelo: { b: [659, 226, 872, 410], h: 92, p: 3, g: [.5, .4] },
        pedra: { b: [1133, 202, 1434, 410], h: 96, p: 2 },
        moita: { b: [53, 668, 461, 922], h: 112, p: 2 },
        tronco: { b: [610, 634, 912, 922], h: 146, p: 2, g: [.5, .35] },
        rochedo: { b: [1082, 601, 1477, 922], h: 140, p: 1 },
        pico: { b: [68, 1053, 445, 1536], h: 214, p: 5 },
        cogumelao: { b: [600, 1068, 930, 1536], h: 226, p: 8, g: [.5, .3] },
      },
      alto: {
        lampadas: { b: [1577, 1024, 2008, 1494], h: 180, p: 2, g: [.5, .65] },
        estalactite: { b: [1598, 512, 1984, 877], h: 150, p: 1, g: [.5, .45] },
        raizes: { b: [1614, 103, 1968, 394], h: 120, p: 1 },
      },
    },
    covil: {
      chao: { b: [65, 65, 767, 767], k: .5 },
      topo: { b: [834, 191, 1982, 383], k: .5, linha: 219, grama: 26, some: [325, 380] },
      lado: { b: [1797, 449, 1981, 1086], k: .5, linha: 1953, some: [1800, 1832] },
      teto: { b: [65, 833, 1022, 1078], k: .5, linha: 922, some: [836, 872] },
      plataforma: { b: [833, 501, 1725, 766], k: .36, linha: 555, ponta: 185 },
      espinhos: { b: [1121, 906, 1693, 1053], k: .4 },
      luz: '#ff9a48',
      pe: ['ossos', 'espinheiro'],   // encostados nos degraus
      piso: {
        ossos: { b: [100, 266, 424, 440], h: 72, p: 2 },
        espinheiro: { b: [635, 246, 906, 436], h: 80, p: 2 },
        cranio: { b: [1130, 265, 1436, 440], h: 80, p: 2 },
        costela: { b: [1553, 186, 2016, 440], h: 122, p: 2 },
        fogueira: { b: [82, 655, 434, 996], h: 126, p: 3, g: [.5, .4] },
        boi: { b: [510, 708, 1000, 996], h: 134, p: 3 },
        espinha: { b: [1094, 572, 1472, 996], h: 192, p: 3 },
        tocha: { b: [1673, 516, 1912, 996], h: 190, p: 3, g: [.5, .32] },
        arvore: { b: [96, 1068, 420, 1512], h: 216, p: 4 },
      },
      alto: {
        estalactite: { b: [583, 1075, 958, 1466], h: 140, p: 1 },
        lanterna: { b: [1178, 1075, 1380, 1486], h: 170, p: 2, g: [.5, .72] },
        amuletos: { b: [1600, 1075, 1982, 1452], h: 142, p: 1 },
      },
    },
    copa: {
      chao: { b: [62, 50, 586, 574], k: .5 },
      topo: { b: [654, 66, 1994, 307], k: .5, linha: 120, grama: 26, some: [255, 304] },
      lado: { b: [62, 633, 270, 1151], k: .5, linha: 236, some: [66, 104] },
      teto: { b: [343, 717, 1363, 1030], k: .5, linha: 838, some: [720, 762] },
      plataforma: { b: [699, 394, 1950, 612], k: .4, linha: 430, ponta: 180 },
      espinhos: { b: [1423, 834, 1995, 1000], k: .4 },
      luz: '#a8f05a',
      pe: ['arbusto', 'lapide'],     // encostados nos degraus
      piso: {
        cogumelo: { b: [80, 464, 336, 688], h: 92, p: 2, g: [.5, .4] },
        lapide: { b: [456, 464, 728, 684], h: 98, p: 2, inteiro: 1 },
        arbusto: { b: [808, 472, 1112, 676], h: 88, p: 2 },
        tora: { b: [40, 888, 512, 1132], h: 104, p: 2 },
        bau: { b: [600, 888, 1000, 1134], h: 104, p: 1, inteiro: 1 },
        runas: { b: [1208, 400, 1496, 676], h: 144, p: 3, g: [.45, .5] },
        totem: { b: [1144, 720, 1440, 1134], h: 214, p: 3 },
        arvore: { b: [1576, 696, 2000, 1134], h: 220, p: 3 },
        oco: { b: [1552, 48, 2016, 580], h: 226, p: 4, g: [.5, .65] },
      },
      alto: {
        casulo: { b: [40, 0, 472, 392], h: 166, p: 2, g: [.5, .56] },
        lanterna: { b: [1128, 0, 1432, 360], h: 156, p: 2, g: [.5, .66] },
        musgo: { b: [544, 0, 992, 408], h: 156, p: 1 },
      },
    },
    ninhal: {
      chao: { b: [65, 65, 510, 510], k: .5 },
      topo: { b: [578, 76, 1725, 258], k: .5, linha: 96, grama: 22, some: [212, 256] },
      lado: { b: [1801, 90, 1982, 1087], k: .5, linha: 1932, some: [1803, 1836] },
      teto: { b: [65, 662, 1022, 952], k: .5, linha: 782, some: [666, 704] },
      plataforma: { b: [578, 364, 1725, 590], k: .38, linha: 386, ponta: 200 },
      espinhos: { b: [1090, 817, 1725, 1024], k: .34 },
      luz: '#ffa050',
      pe: ['ovos', 'bau'],           // encostados nos degraus
      piso: {
        ovos: { b: [1632, 280, 1952, 434], h: 74, p: 3, inteiro: 1 },
        cogumelo: { b: [152, 736, 360, 948], h: 88, p: 1 },
        bau: { b: [616, 768, 928, 948], h: 84, p: 1, inteiro: 1 },
        barril: { b: [1672, 616, 1904, 948], h: 126, p: 2 },
        pira: { b: [1144, 568, 1416, 948], h: 152, p: 2, g: [.5, .3] },
        lapide: { b: [128, 1160, 392, 1510], h: 160, p: 2, inteiro: 1 },
        tocha: { b: [1208, 1048, 1352, 1514], h: 200, p: 2, g: [.5, .25] },
        totem: { b: [640, 1048, 888, 1514], h: 208, p: 3 },
        arvore: { b: [1600, 1048, 1984, 1516], h: 222, p: 5 },
      },
      alto: {
        gaiola: { b: [184, 48, 328, 440], h: 156, p: 2, g: [.5, .7] },
        caldeirao: { b: [1176, 48, 1384, 448], h: 160, p: 2, g: [.5, .7] },
        galhos: { b: [616, 48, 928, 456], h: 156, p: 2 },
      },
    },
    ruinas: {
      chao: { b: [65, 65, 574, 574], k: .5 },
      topo: { b: [642, 65, 1982, 317], k: .5, linha: 70, grama: 45, some: [240, 314] },
      lado: { b: [65, 641, 312, 1086], k: .5, linha: 292, some: [68, 116] },
      teto: { b: [384, 832, 1469, 1070], k: .5, linha: 890, some: [832, 838] },
      plataforma: { b: [705, 449, 1921, 738], k: .38, linha: 458, ponta: 168 },
      espinhos: { b: [1602, 862, 1919, 1004], k: .42 },
      luz: '#ffc078',
      pe: ['anfora', 'entulho'],     // encostados nos degraus
      piso: {
        anfora: { b: [1736, 168, 1856, 358], h: 90, p: 2, inteiro: 1 },
        entulho: { b: [608, 600, 920, 730], h: 80, p: 2 },
        altar: { b: [184, 552, 328, 730], h: 114, p: 1 },
        fonte: { b: [144, 944, 368, 1122], h: 120, p: 2 },
        pira: { b: [1208, 456, 1352, 730], h: 164, p: 2, g: [.5, .25] },
        estatua: { b: [1720, 424, 1872, 730], h: 204, p: 3 },
        tocha: { b: [1224, 768, 1336, 1122], h: 214, p: 2, g: [.5, .18] },
        obelisco: { b: [1712, 784, 1872, 1122], h: 216, p: 2 },
        coluna: { b: [704, 784, 832, 1122], h: 222, p: 4 },
      },
      alto: {
        lanterna: { b: [200, 24, 312, 360], h: 154, p: 1, g: [.5, .7] },
        incensario: { b: [704, 24, 832, 352], h: 150, p: 1 },
        lustre: { b: [1160, 24, 1400, 360], h: 168, p: 3, g: [.5, .65] },
      },
    },
    jardim: {
      chao: { b: [130, 130, 638, 638], k: .5 },
      topo: { b: [707, 226, 1662, 382], k: .5, linha: 254, grama: 24, some: [340, 380] },
      lado: { b: [1729, 130, 1920, 1022], k: .5, linha: 1880, some: [1732, 1772] },
      teto: { b: [130, 770, 894, 1012], k: .5, linha: 868, some: [772, 806] },
      plataforma: { b: [706, 496, 1663, 676], k: .42, linha: 516, ponta: 180 },
      espinhos: { b: [1026, 828, 1662, 984], k: .42 },
      luz: '#7cc8ff',
      pe: ['geodo', 'cristalazul'],  // encostados nos degraus
      piso: {
        geodo: { b: [672, 528, 864, 678], h: 82, p: 2 },
        cristalazul: { b: [1704, 128, 1872, 302], h: 88, p: 2, g: [.5, .45] },
        cogumelo: { b: [136, 496, 376, 678], h: 92, p: 2, g: [.5, .35] },
        cristalroxo: { b: [1696, 464, 1880, 678], h: 128, p: 2, g: [.5, .4] },
        coral: { b: [1152, 448, 1424, 678], h: 144, p: 2, g: [.5, .45] },
        rochedo: { b: [88, 856, 424, 1094], h: 142, p: 2 },
        arvore: { b: [1128, 768, 1424, 1096], h: 214, p: 4 },
        pilar: { b: [1664, 776, 1912, 1096], h: 208, p: 3 },
        cristalao: { b: [648, 768, 888, 1096], h: 224, p: 6, g: [.5, .45] },
      },
      alto: {
        cristais: { b: [88, 56, 424, 352], h: 150, p: 3, g: [.5, .6] },
        lanterna: { b: [1200, 56, 1360, 376], h: 156, p: 2, g: [.5, .56] },
        estalactite: { b: [600, 56, 936, 360], h: 146, p: 1 },
      },
    },
    ambar: {
      chao: { b: [66, 66, 680, 680], k: .5 },
      topo: { b: [749, 240, 1982, 446], k: .5, linha: 258, grama: 25, some: [398, 444] },
      lado: { b: [66, 847, 306, 1460], k: .5, linha: 274, some: [68, 112] },
      teto: { b: [439, 1154, 1363, 1448], k: .5, linha: 1248, some: [1156, 1190] },
      plataforma: { b: [753, 672, 1977, 966], k: .36, linha: 692, ponta: 210 },
      espinhos: { b: [1496, 1180, 1982, 1364], k: .38 },
      luz: '#ffb040',
      pe: ['ossos', 'cristal'],      // encostados nos degraus
      piso: {
        ossos: { b: [88, 816, 416, 986], h: 80, p: 2 },
        cristal: { b: [152, 288, 360, 476], h: 92, p: 2, g: [.5, .5] },
        cogumelo: { b: [136, 1288, 376, 1498], h: 100, p: 2, g: [.5, .3] },
        fossil: { b: [592, 1240, 944, 1498], h: 132, p: 2 },
        braseiro: { b: [664, 672, 872, 988], h: 144, p: 2, g: [.5, .4] },
        estalagmite: { b: [608, 192, 928, 478], h: 150, p: 2 },
        estela: { b: [1112, 560, 1440, 988], h: 214, p: 3 },
        raizame: { b: [1096, 1072, 1464, 1498], h: 218, p: 3 },
        pico: { b: [1104, 48, 1456, 478], h: 226, p: 4, g: [.5, .6] },
      },
      alto: {
        lanterna: { b: [1728, 48, 1856, 456], h: 164, p: 2, g: [.5, .76] },
        estalactite: { b: [1632, 560, 1952, 912], h: 150, p: 2, g: [.5, .6] },
        raizes: { b: [1656, 1072, 1920, 1448], h: 160, p: 2, g: [.5, .75] },
      },
    },
    cidadela: {
      chao: { b: [66, 66, 510, 510], k: .5 },
      topo: { b: [580, 284, 1244, 510], k: .5, linha: 306, grama: 27, some: [440, 508] },
      lado: { b: [180, 646, 400, 1082], k: .5, linha: 384, some: [182, 226] },
      teto: { b: [580, 754, 1244, 964], k: .5, linha: 852, some: [756, 792] },
      plataforma: { b: [1314, 288, 1988, 502], k: .42, linha: 312, ponta: 182 },
      espinhos: { b: [1486, 768, 1808, 934], k: .32 },
      luz: '#ffa850',
      pe: ['entulho', 'vaso'],      // encostados nos degraus
      piso: {
        vaso: { b: [1696, 136, 1880, 346], h: 96, p: 2, inteiro: 1 },
        entulho: { b: [120, 528, 392, 704], h: 104, p: 2 },
        braseiro: { b: [664, 472, 872, 704], h: 124, p: 2, g: [.5, .4] },
        armas: { b: [1656, 408, 1928, 704], h: 150, p: 2 },
        gargula: { b: [1200, 424, 1360, 704], h: 176, p: 2 },
        poste: { b: [192, 776, 320, 1126], h: 206, p: 3, g: [.5, .24] },
        jaula: { b: [688, 760, 848, 1126], h: 206, p: 3 },
        bandeira: { b: [1192, 752, 1368, 1126], h: 216, p: 3 },
        coluna: { b: [1696, 760, 1880, 1126], h: 224, p: 4 },
      },
      alto: {
        lanterna: { b: [200, 40, 312, 360], h: 156, p: 2, g: [.5, .72] },
        estandarte: { b: [664, 40, 872, 360], h: 164, p: 2 },
        lustre: { b: [1152, 40, 1400, 344], h: 156, p: 2, g: [.5, .7] },
      },
    },
    trono: {
      chao: { b: [66, 66, 574, 574], k: .5 },
      topo: { b: [644, 314, 1340, 510], k: .5, linha: 332, grama: 25, some: [460, 508] },
      lado: { b: [272, 646, 408, 1082], k: .5, linha: 398, some: [274, 304] },
      teto: { b: [644, 642, 1340, 980], k: .5, linha: 762, some: [644, 676] },
      plataforma: { b: [1438, 312, 1988, 546], k: .465, linha: 332, ponta: 270 },
      espinhos: { b: [1540, 756, 1884, 936], k: .3 },
      luz: '#b478ff',
      pe: ['gargula', 'vaso'],      // encostados nos degraus
      piso: {
        vaso: { b: [736, 552, 872, 720], h: 92, p: 2, inteiro: 1 },
        gargula: { b: [1592, 216, 1744, 352], h: 92, p: 0, inteiro: 1, vira: 1 },
        lanterna: { b: [328, 472, 432, 720], h: 134, p: 2, g: [.5, .48] },
        braseiro: { b: [1160, 432, 1320, 720], h: 150, p: 2, g: [.5, .4] },
        guardiao: { b: [1592, 448, 1752, 720], h: 172, p: 2 },
        altar: { b: [296, 864, 456, 1150], h: 200, p: 0 },
        poste: { b: [752, 768, 864, 1150], h: 208, p: 3, g: [.5, .28] },
        cavaleiro: { b: [1160, 784, 1320, 1150], h: 218, p: 3 },
        coluna: { b: [1592, 792, 1744, 1150], h: 224, p: 3 },
      },
      alto: {
        lustre: { b: [256, 0, 496, 376], h: 164, p: 2, g: [.5, .66] },
        jaula: { b: [736, 0, 888, 392], h: 168, p: 2 },
        turibulo: { b: [1144, 0, 1336, 368], h: 164, p: 2, g: [.5, .62] },
      },
    },
    // Câmara do Coração: arte pintada em HD (não é pixel art), com a cena sempre inteira na tela.
    // cena = longe, meio e perto já sem o verde, cada um na sua velocidade; suave = recorte com borda macia
    coracao: {
      v: 2, cena: { luz: .1, camadas: [{ k: 1, y: .3, anda: 22, sobe: 0 }, { k: 1.03, y: 1, anda: 74, sobe: .1 }, { k: 1.4, y: .72, anda: 200, sobe: .4 }] }, suave: true,
      chao: { b: [68, 68, 700, 700], k: .5 },
      topo: { b: [764, 64, 1980, 328], k: .42, linha: 74, grama: 80, some: [250, 326] },
      lado: { b: [1772, 452, 1984, 1084], k: .42, linha: 1976, some: [1776, 1862] },
      teto: { b: [68, 768, 1020, 1088], k: .42, linha: 900, some: [768, 810] },
      plataforma: { b: [760, 448, 1680, 704], k: .3, linha: 456, ponta: 160 },
      espinhos: { b: [1084, 816, 1676, 1088], k: .24 },
      luz: '#ff5a3c',
      pe: ['correntes', 'entulho'],
      piso: {
        correntes: { b: [1576, 224, 2008, 488], h: 78, p: 2, inteiro: 1 },
        entulho: { b: [1560, 680, 2020, 996], h: 96, p: 2, inteiro: 1 },
        velas: { b: [560, 610, 968, 1006], h: 112, p: 2, g: [.5, .35] },
        cristal: { b: [84, 1110, 430, 1510], h: 124, p: 2, g: [.5, .5] },
        pedaco: { b: [72, 592, 440, 968], h: 128, p: 1 },
        braseiro: { b: [1130, 30, 1430, 496], h: 164, p: 2, g: [.5, .35] },
        gancheira: { b: [1136, 528, 1424, 1006], h: 196, p: 2 },
        coluna: { b: [148, 72, 368, 494], h: 204, p: 3 },
        estatua: { b: [660, 28, 876, 494], h: 214, p: 0 },
      },
      alto: {
        gancho: { b: [704, 1048, 832, 1510], h: 160, p: 2 },
        lanterna: { b: [1150, 1048, 1410, 1510], h: 164, p: 2, g: [.5, .66] },
        estalactite: { b: [1636, 1054, 1940, 1494], h: 160, p: 2 },
      },
    },
    // Abismo Verde 2.0: arte pintada em HD, com as 3 camadas em vídeo (grade: longe | meio / perto | máscaras).
    // hd = chão e enfeites com o dobro da resolução nas telas grandes. A prancha não tem espinhos, então a sala não tem fosso
    abismo_hq: {
      cena: { grade: true, luz: .12, camadas: [{ k: 1, y: .3, anda: 22, sobe: 0 }, { k: 1.03, y: 1, anda: 74, sobe: .1 }, { k: 1.4, y: .72, anda: 200, sobe: .4 }] }, suave: true, hd: true,
      chao: { b: [0, 450, 306, 755], k: .49 },
      topo: { b: [0, 0, 1386, 242], k: .49, linha: 52, grama: 36, some: [170, 238] },
      lado: { b: [400, 450, 552, 656], k: .49, linha: 541, some: [402, 450] },
      teto: { b: [0, 260, 1250, 431], k: .49, linha: 342, some: [262, 300] },
      plataforma: { b: [700, 450, 1094, 694], k: .4873, linha: 496, ponta: 197 }, // peça inteira = 6 blocos
      luz: '#4fe8d8',
      pe: ['flores', 'brotos'],     // encostados nos degraus
      piso: {
        tufo: { b: [2320, 1320, 2624, 1480], h: 58, p: 1 },
        flores: { b: [1704, 1216, 1992, 1480], h: 104, p: 2, g: [.5, .35] },
        brotos: { b: [2016, 1240, 2288, 1480], h: 96, p: 2, g: [.5, .4] },
        samambaia: { b: [1320, 1208, 1688, 1496], h: 110, p: 1 },
        cogumelos: { b: [1192, 544, 1568, 856], h: 126, p: 2, g: [.5, .3] },
        cogumelos2: { b: [1696, 544, 2048, 856], h: 126, p: 2, g: [.5, .3] },
        cogumelao: { b: [136, 504, 448, 856], h: 172, p: 2, g: [.5, .25] },
        tronco: { b: [560, 536, 1112, 856], h: 128, p: 1, g: [.4, .4] },
        rochedo: { b: [40, 856, 576, 1176], h: 128, p: 1 },
        pedras: { b: [1696, 872, 2240, 1192], h: 136, p: 1 },
        menir: { b: [2256, 816, 2640, 1192], h: 186, p: 2 },
        poste: { b: [2008, 40, 2368, 512], h: 204, p: 2, g: [.5, .34] },
        santuario: { b: [1512, 56, 1936, 520], h: 196, p: 0, g: [.45, .66] },
        arco: { b: [112, 32, 1400, 512], h: 236, p: 0 },
      },
      alto: {
        raizes: { b: [104, 1232, 400, 1496], h: 128, p: 2 },
        cipo: { b: [448, 1200, 896, 1488], h: 124, p: 2 },
        cipo2: { b: [936, 1208, 1304, 1472], h: 126, p: 2 },
      },
    },
  },
  prontos: {}, baixando: {},

  // ---------- fundo em vídeo (teste pedido pelo Sato, 2026-12-25) ----------
  // A cena inteira vem no vídeo, sem som, no lugar das 3 camadas. h = altura em px do jogo; cruza = segundos em que o
  // fim se mistura com o começo, para a volta não dar um pulo.
  // Na Câmara do Coração o vídeo traz as camadas separadas (montaCena) e emenda sozinho.
  VIDEOS: { teste_pantano_vivo: { src: 'img/cenarios/pantano/fundo.mp4?v=1', h: 290, cruza: 1.4 }, teste_coracao: { src: 'img/cenarios/coracao/fundo.mp4?v=3' }, teste_abismo_hq: { src: 'img/cenarios/abismo_hq/fundo.mp4?v=1' } },
  animado: Store.get('db_fundo_animado') !== '0', // interruptor "Fundo animado" do Menu
  vivos: {},
  async carregaVideo(id) {
    const D = this.VIDEOS[id]; if (!D || this.vivos[id] || !this.animado) return true;
    try {
      const r = await fetch(D.src); if (!r.ok) throw new Error('HTTP ' + r.status);
      const url = URL.createObjectURL(await r.blob());
      const v = await Promise.all([0, 1].map(() => new Promise((ok, erro) => {
        const e = document.createElement('video'); e.muted = true; e.playsInline = true; e.preload = 'auto';
        const t = setTimeout(() => erro(new Error('o vídeo não abriu')), 15000);
        e.onloadeddata = () => { clearTimeout(t); ok(e); }; e.onerror = () => { clearTimeout(t); erro(e.error || new Error('vídeo')); };
        e.src = url; e.load();
      })));
      const cena = this.LISTA[this.SALAS[id]].cena, [c, g] = cena ? [{ width: v[0].videoWidth, height: v[0].videoHeight }] : makeCanvas(v[0].videoWidth, v[0].videoHeight), V = { v, c, g, cruza: D.cruza, t: -1 };
      if (cena) this.montaCena(V, cena.grade); else g.drawImage(v[0], 0, 0);
      this.vivos[id] = V; ROOMS[id]._bg = null; return true;
    } catch (e) { console.error('Cenarios: fundo em vídeo não carregou', e); return false; }
  },
  // quadro de agora (chamado quando o fundo é desenhado); só redesenha se o vídeo andou
  quadro(V) {
    const toca = e => { if (e.paused) e.play().catch(() => {}); };
    if (V.v[0].ended) { V.v[0].currentTime = 0; V.v.reverse(); }
    const [a, b] = V.v, falta = a.duration - a.currentTime; toca(a);
    if (a.currentTime === V.t || a.seeking) return V.c;
    V.t = a.currentTime; V.g.globalAlpha = 1; V.g.drawImage(a, 0, 0);
    if (falta < V.cruza) { toca(b); if (!b.seeking) { V.g.globalAlpha = 1 - falta / V.cruza; V.g.drawImage(b, 0, 0); V.g.globalAlpha = 1; } }
    return V.c;
  },
  fundoVivo(id, bg) {
    const V = this.animado && this.vivos[id]; if (!V) return bg;
    const h = this.VIDEOS[id].h, W = Math.round(V.c.width * h / V.c.height), nada = makeCanvas(1, 1)[0];
    return { ...bg, far: { get img() { return Cenarios.quadro(V); }, y: 0, h }, mid: nada, near: null, rays: null, LW: W * 2, LH: h };
  },
  // cena em 3 camadas com parallax (Câmara do Coração): cada uma anda no máximo a sua sobra, então a borda nunca aparece.
  // anda = px para cada lado, do começo ao fim da sala; sobe = quanto desce quando a câmera sobe; k = tamanho (a frente é maior)
  fundoCena(id) {
    const P = this.prontos[this.SALAS[id]], L = this.LISTA[this.SALAS[id]].cena, pronto = {}, r = P.cena[0].width / P.cena[0].height;
    const parada = (n, w, h) => { // imagem já no tamanho da tela, refeita só quando a tela muda
      const q = pronto[n], W = Math.round(w * RS), H = Math.round(h * RS); if (q && q.width === W && q.height === H) return q;
      const [c, g] = makeCanvas(W, H); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(P.cena[n], 0, 0, W, H); return pronto[n] = c;
    };
    const desenha = (g, cx, cy) => {
      const base = Math.max(VIEW_H * r, VIEW_W + 110), lado = Math.max(-1, Math.min(1, cx / Math.max(1, World.w * T - VIEW_W) * 2 - 1)), alto = Math.max(0, World.h * T - VIEW_H - cy);
      const V = this.animado && this.vivos[id], vivo = V && this.quadroCena(V);
      g.save(); g.imageSmoothingEnabled = true;
      L.camadas.forEach((d, n) => {
        const w = base * d.k, h = w / r, x = (VIEW_W - w) / 2 - lado * Math.min(d.anda, (w - VIEW_W) / 2 - 3), y = (VIEW_H - h) * d.y + alto * d.sobe;
        const q = vivo && vivo[n]; if (q) g.drawImage(q.c, 0, q.y, q.c.width, 720, x, y, w, h); else g.drawImage(parada(n, w, h), x, y, w, h);
      });
      if (L.luz) { g.fillStyle = `rgba(8,2,4,${L.luz})`; g.fillRect(0, 0, VIEW_W, VIEW_H); } // um pouco mais escuro: o herói se destaca
      g.restore();
    };
    return { desenha, style: Scenery.style(id), key: RefArt.bgKey(id) };
  },
  // Vídeo da cena: um arquivo só, com a caverna, as camadas transparentes sobre preto e a máscara de cada uma em meia largura.
  // Assim as camadas nunca saem de sincronia e a transparência funciona em qualquer navegador. A placa de vídeo junta cor e máscara.
  // Câmara do Coração: 3 faixas empilhadas (só o meio se mexe). grade: longe | meio em cima, perto | máscaras embaixo (as 3 se mexem)
  montaCena(V, grade) {
    const H = 720, W = grade ? V.c.width / 2 : V.c.width, partes = grade ? [[[W, 0, W, H], [W, H, W / 2, H]], [[0, H, W, H], [W * 1.5, H, W / 2, H]]] : [[[0, H, W, H], [0, H * 2, W / 2, H / 2]]];
    const [far, fg] = makeCanvas(W, H), c = document.createElement('canvas'); c.width = W; c.height = H * partes.length;
    const gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }); if (!gl) throw new Error('sem WebGL');
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision mediump float;varying highp vec2 u;uniform sampler2D t;uniform highp vec4 cor,mas;void main(){
      float a=smoothstep(.05,.95,texture2D(t,mas.xy+u*mas.zw).g);vec3 c=texture2D(t,cor.xy+u*cor.zw).rgb;gl_FragColor=vec4(min(c,vec3(a)),a);}`));
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('WebGL: ' + gl.getProgramInfoLog(pr));
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    c.addEventListener('webglcontextlost', () => { V.falhou = true; });
    const uc = gl.getUniformLocation(pr, 'cor'), um = gl.getUniformLocation(pr, 'mas'), vw = V.c.width, vh = V.c.height;
    const caixa = ([x, y, w, h]) => [(x + .5) / vw, (y + .5) / vh, (w - 1) / vw, (h - 1) / vh]; // meio ponto para dentro: uma parte não vaza na outra
    const pinta = () => partes.forEach(([cor, mas], n) => { gl.viewport(0, H * (partes.length - 1 - n), W, H); gl.uniform4fv(uc, caixa(cor)); gl.uniform4fv(um, caixa(mas)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
    V.cena = { far, fg, gl, pinta, H, W, vivo: [{ c: far, y: 0 }, ...partes.map((_, n) => ({ c, y: H * n }))] };
  },
  // camadas do quadro de agora, de trás para a frente; null = usa as imagens paradas
  quadroCena(V) {
    if (V.falhou) return null;
    const toca = e => { if (e.paused) e.play().catch(() => {}); }, C = V.cena;
    if (V.v[0].ended) { V.v[0].currentTime = 0; V.v.reverse(); }
    const a = V.v[0]; toca(a);
    if (a.currentTime !== V.t && !a.seeking && a.readyState >= 2) try {
      V.t = a.currentTime; C.fg.drawImage(a, 0, 0, C.W, C.H, 0, 0, C.W, C.H);
      C.gl.texImage2D(C.gl.TEXTURE_2D, 0, C.gl.RGBA, C.gl.RGBA, C.gl.UNSIGNED_BYTE, a); C.pinta(); C.ok = true;
    } catch (e) { console.error('Cenarios: a cena animada parou', e); V.falhou = true; }
    return C.ok ? C.vivo : null;
  },
  // liga ou desliga na hora; ligando dentro da fase, baixa o vídeo e troca quando ele estiver pronto
  async ligaAnimado(v) {
    this.animado = v; Store.set('db_fundo_animado', v ? '1' : '0'); this.botao();
    const id = World.id; if (!this.VIDEOS[id]) return;
    if (!v) this.paraVideos(); else if (!await this.carregaVideo(id)) UI.toast('O fundo animado não abriu. Fica o fundo parado.', 'warn');
    if (World.id !== id || this.LISTA[this.SALAS[id]].cena) return;
    const def = ROOMS[id]; World.bg = def._bg = RefArt.buildBg(def.theme, World.room.seed, id);
  },
  botao() { const b = document.getElementById('m-fundo'); if (b) { b.textContent = 'Fundo animado: ' + (this.animado ? 'ligado' : 'desligado'); b.setAttribute('aria-pressed', this.animado); } },
  paraVideos(menos) { for (const id in this.vivos) if (id !== menos) this.vivos[id].v.forEach(e => e.pause()); },

  // baixa e recorta as peças; devolve true se deu certo
  carrega(nome) {
    if (this.prontos[nome]) return Promise.resolve(true);
    return this.baixando[nome] = this.baixando[nome] || (async () => {
      const cena = !!this.LISTA[nome].cena, im = await Promise.all(['longe', 'meio', 'perto', 'tiles', 'enfeites'].map(a => Loader.img(`img/cenarios/${nome}/${a}.webp?v=${this.LISTA[nome].v || this.V}`)));
      if (im.some(i => !i)) { delete this.baixando[nome]; return false; }
      const D = this.LISTA[nome], P = { luz: D.luz, piso: [], alto: [] };
      if (cena) P.cena = im.slice(0, 3); else im.slice(0, 3).forEach((i, n) => { RefArt.img[`bgC_${nome}_p${n + 1}`] = i; });
      const q = D.hd ? 2 : 1;
      for (const k of ['chao', 'topo', 'lado', 'teto', 'plataforma', 'espinhos']) if (D[k]) P[k] = this.peca(im[3], D[k], k === 'lado', D.suave, q);
      P.lado2 = this.espelho(P.lado);
      for (const g of ['piso', 'alto']) for (const [id, d] of Object.entries(D[g])) P[g].push({ ...d, id, im: this.recorta(im[4], d.b, d.h / (d.b[3] - d.b[1]), D.suave, q) });
      this.prontos[nome] = P; return true;
    })();
  },
  // lw e lh = tamanho em meio-pixel; o desenho tem q vezes isso (q = 2 nas fases hd)
  recorta(im, [x0, y0, x1, y1], k, suave, q = 1) {
    const lw = Math.max(1, Math.round((x1 - x0) * k)), lh = Math.max(1, Math.round((y1 - y0) * k)), w = lw * q, h = lh * q, [c, g] = makeCanvas(w, h); Object.assign(c, { q, lw, lh });
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, x0, y0, x1 - x0, y1 - y0, 0, 0, w, h);
    if (suave) return c;
    const d = g.getImageData(0, 0, w, h); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] >= 110 ? 255 : 0; // borda nítida
    g.putImageData(d, 0, 0); return c;
  },
  // peça dos tiles já reduzida, sumindo para dentro da terra; linha = distância até a borda, em meio-pixel
  peca(im, d, vert, suave, q = 1) {
    const c = this.recorta(im, d.b, d.k, suave, q), g = c.getContext('2d'), o = d.b[vert ? 0 : 1];
    if (d.some) {
      const [a, b] = d.some.map(v => (v - o) * d.k * q), gr = vert ? g.createLinearGradient(a, 0, b, 0) : g.createLinearGradient(0, a, 0, b), dentro = d.some[0] > d.linha;
      gr.addColorStop(0, `rgba(0,0,0,${dentro ? 0 : 1})`); gr.addColorStop(1, `rgba(0,0,0,${dentro ? 1 : 0})`);
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
    }
    return { im: c, w: c.lw, h: c.lh, linha: d.linha ? Math.round((d.linha - o) * d.k) : 0, ponta: d.ponta ? Math.round(d.ponta * d.k) : 0, grama: d.grama };
  },
  espelho(p) { const { q, width, height } = p.im, [c, g] = makeCanvas(width, height); Object.assign(c, { q, lw: p.w, lh: p.h }); g.translate(width, 0); g.scale(-1, 1); g.drawImage(p.im, 0, 0); return { ...p, im: c, linha: p.w - p.linha }; },
  da(id) { const n = this.SALAS[id]; return n && this.prontos[n] ? n : ''; },
  // sorteio com peso
  sorteia(L, r) { r *= L.reduce((s, d) => s + d.p, 0); for (const d of L) { r -= d.p; if (r <= 0) return d; } return L[0]; },

  // chão, paredes, teto, plataformas, espinhos e enfeites (em meio-pixel, como em js/refart.js)
  tiles(room) {
    const nome = this.da(room.id), P = this.prontos[nome], K = 2, TT = T * K, W = room.w, H = room.h, seed = room.seed, lights = [];
    const velha = RefArt._tilesId; if (velha && velha !== room.id && ROOMS[velha]) delete ROOMS[velha]._tiles; // só a sala atual fica na memória
    RefArt._tilesId = room.id;
    // tudo abaixo é medido em meio-pixel; numa fase hd cada meio-pixel tem Q = 2 pontos
    const Q = this.LISTA[nome].hd ? 2 : 1, tela = (w, h) => { const [c, g] = makeCanvas(w * Q, h * Q); g.scale(Q, Q); c.q = Q; return [c, g]; };
    const des = (g, im, ...a) => { const q = im.q || 1; if (a.length > 2) g.drawImage(im, a[0] * q, a[1] * q, a[2] * q, a[3] * q, ...a.slice(4)); else g.drawImage(im, ...a, im.width / q, im.height / q); };
    let [c, g] = tela(W * TT, H * TT); g.imageSmoothingEnabled = false;
    const dentro = (x, y) => x >= 0 && y >= 0 && x < W && y < H, at = (x, y) => dentro(x, y) ? room.grid[y][x] : '#';
    const solid = (x, y) => at(x, y) === '#', air = (x, y) => !solid(x, y) && at(x, y) !== '=';
    const rep = (p, vert, ini, L) => { // faixa que se repete, alinhada ao mundo, a partir do ponto ini
      const n = vert ? p.h : p.w, [t, q] = tela(vert ? p.w : L, vert ? L : p.h);
      for (let i = -(((ini % n) + n) % n); i < L; i += n) des(q, p.im, vert ? 0 : i, vert ? i : 0);
      return [t, q];
    };
    const apaga = (q, x0, y0, x1, y1, x, y, w, h) => { // some aos poucos de (x0, y0) até (x1, y1)
      const gr = q.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
      q.globalCompositeOperation = 'destination-out'; q.fillStyle = gr; q.fillRect(x, y, w, h); q.globalCompositeOperation = 'source-over';
    };
    // sequência de chão (s = 1) ou teto (s = -1). Ponta que encosta numa parede entra nela e some; ponta solta vira quina
    // arredondada, com a grama descendo pela curva, e a terra some para a lateral aparecer (sem corte reto)
    const E = 48, R = 26, FORA = 8, col = Q > 1 ? .5 : 2; // col = largura de cada passo da curva
    const borda = (p, X, Y, L, soltaE, soltaD, s) => {
      const [t, q] = rep(p, false, X - E, L + 2 * E), y0 = Y - p.linha, terra = p.linha + s * (p.grama || 26);
      for (const [solta, d] of [[soltaE, 0], [soltaD, 1]]) {
        const ponta = d ? E + L : E, dir = d ? 1 : -1; // onde a sequência acaba na faixa
        if (!solta) { apaga(q, ponta, 0, ponta + dir * E, 0, d ? ponta : 0, 0, E, p.h); continue; }
        const xs = d ? ponta - 64 : ponta, y = s > 0 ? terra : 0, h = s > 0 ? p.h - terra : terra;
        apaga(q, ponta - dir * 64, 0, ponta - dir * 8, 0, xs, y, 64, h);
        q.clearRect(d ? ponta + FORA : 0, 0, E - FORA, p.h);
      }
      const dentroD = soltaD ? E + L - R + FORA : L + 2 * E, a = soltaE ? E + R - FORA : 0;
      des(g, t, a, 0, dentroD - a, p.h, X - E + a, y0, dentroD - a, p.h);
      for (const [solta, d] of [[soltaE, 0], [soltaD, 1]]) if (solta) for (let i = 0; i < R; i += col) {
        const c0 = d ? E + L - R + FORA + i : E + R - FORA - col - i, cx = X - E + c0, dy = Math.round((R - Math.sqrt(R * R - i * i)) * .85 / col) * col;
        if (s > 0) g.clearRect(cx, Y - 2, col, dy + 4); else g.clearRect(cx, Y - dy - 2, col, dy + 4);
        // na quina só vai a grama, com a ponta desfiada; a terra da faixa não desce reto pela lateral
        const fio = Math.round((hash(cx >> 2, Y, 731) * 8 - 2 + Math.max(0, i - 14) * 2) / 2) * 2, a0 = s > 0 ? 0 : terra + fio, 
          h = s > 0 ? terra - fio : Math.min(p.h, Math.round(p.linha + 6 + (1 - i / R) * (p.h - p.linha) + hash(cx >> 1, Y, 737) * 10)) - a0; // no teto, o que pende encurta até a ponta
        des(g, t, c0, a0, col, h, cx, y0 + s * dy + a0, col, h);
      }
    };
    // lateral: come 8 px da terra e deixa a arte (irregular) fazer o contorno; entra no chão e no teto sumindo aos poucos
    const parede = (p, X, Y, L, cimaSolta, baixoSolta, d) => {
      g.clearRect(d > 0 ? X - 8 : X, Y, 8, L);
      const [t, q] = rep(p, true, Y - E, L + 2 * E);
      if (cimaSolta) q.clearRect(0, 0, p.w, E + 12); else apaga(q, 0, E, 0, 0, 0, 0, p.w, E);
      if (baixoSolta) q.clearRect(0, E + L - 12, p.w, E + 12); else apaga(q, 0, E + L, 0, 2 * E + L, 0, E + L, p.w, E);
      des(g, t, X - p.linha, Y - E);
    };
    const cada = fn => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) fn(x, y, x * TT, y * TT); };
    const prof = (x, y) => { for (let r = 1; r <= 3; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (dentro(x + i, y + j) && !solid(x + i, y + j)) return r - 1; return 3; };
    // 1) terra por dentro, escurecendo longe da borda
    const terra = g.createPattern(P.chao.im, 'repeat'); if (Q > 1) terra.setTransform(new DOMMatrix([1 / Q, 0, 0, 1 / Q, 0, 0]));
    g.fillStyle = terra; cada((x, y, X, Y) => { if (solid(x, y)) g.fillRect(X, Y, TT, TT); });
    const [e, eg] = makeCanvas(W, H); // 1 ponto por bloco, ampliado com suavização: sem degraus quadrados
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { eg.fillStyle = `rgba(10,11,10,${solid(x, y) ? [0, .3, .55, .75][prof(x, y)] : 0})`; eg.fillRect(x, y, 1, 1); }
    g.globalCompositeOperation = 'source-atop'; g.imageSmoothingEnabled = true; g.drawImage(e, 0, 0, W * TT, H * TT); g.imageSmoothingEnabled = false; g.globalCompositeOperation = 'source-over';
    // 2) bordas: paredes, teto e, por cima, o chão onde se pisa (depois dos enfeites)
    for (const [d, p] of [[1, P.lado], [-1, P.lado2]]) for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
      const f = j => dentro(x, j) && dentro(x + d, j) && solid(x, j) && !solid(x + d, j); if (!f(y)) continue;
      let n = 1; while (f(y + n)) n++;
      parede(p, (d > 0 ? x + 1 : x) * TT, y * TT, n * TT, !solid(x, y - 1), !solid(x, y + n), d); y += n;
    }
    const bordas = (p, s) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const f = i => dentro(i, y) && dentro(i, y - s) && solid(i, y) && !solid(i, y - s); if (!f(x)) continue;
      let n = 1; while (f(x + n)) n++;
      borda(p, x * TT, (s > 0 ? y : y + 1) * TT, n * TT, !solid(x - 1, y), !solid(x + n, y), s); x += n;
    } };
    bordas(P.teto, -1);
    // 3) espinhos e plataformas: cada sequência de blocos vira uma peça só
    const seq = (ch, fn) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === ch) { let n = 1; while (at(x + n, y) === ch) n++; fn(x * TT, y * TT, n * TT); x += n; } };
    if (P.espinhos) seq('^', (X, Y, L) => { const p = P.espinhos; for (let i = 0; i < L;) { const n = Math.min(p.w, L - i); des(g, p.im, 0, 0, n, p.h, X + i, Y + TT - p.h, n, p.h); i += n; } });
    seq('=', (X, Y, L) => {
      const p = P.plataforma, e = Math.min(p.ponta, L / 2), m = p.w - 2 * p.ponta, y0 = Y - p.linha;
      for (let i = e, n = 0; i < L - e; n++) { // meio: uma peça normal, uma espelhada, para a emenda casar
        const w = Math.min(m, L - e - i);
        if (n % 2) { g.save(); g.translate(X + i + w, y0); g.scale(-1, 1); des(g, p.im, p.ponta + m - w, 0, w, p.h, 0, 0, w, p.h); g.restore(); } else des(g, p.im, p.ponta, 0, w, p.h, X + i, y0, w, p.h);
        i += w;
      }
      des(g, p.im, 0, 0, e, p.h, X, y0, e, p.h); des(g, p.im, p.w - e, 0, e, p.h, X + L - e, y0, e, p.h);
    });
    // 4) enfeites: atrás da grama no chão, pendurados no teto
    const poe = (d, X, Y, flip) => {
      if (flip) { g.save(); g.translate(X + d.im.lw, Y); g.scale(-1, 1); des(g, d.im, 0, 0); g.restore(); } else des(g, d.im, X, Y);
      if (d.g) lights.push({ x: (X + d.im.lw * (flip ? 1 - d.g[0] : d.g[0])) / K, y: (Y + d.im.lh * d.g[1]) / K, r: 30 + d.im.lh / 6, col: P.luz });
    };
    // cabe: chão (ou teto) firme embaixo do pé e espaço livre em quase toda a largura; se o sorteado não cabe, tenta outro
    const livre = (x, y, d, s) => {
      const w = d.im.lw, pe = Math.max(0, Math.ceil((w * .22 - TT / 2) / TT)), lado = Math.max(0, Math.ceil((w * .4 - TT / 2) / TT)), alto = Math.ceil((d.im.lh + 14) / TT);
      for (let i = -pe; i <= pe; i++) if (!solid(x + i, y) || !air(x + i, y + s)) return false;
      for (let i = -lado; i <= lado; i++) for (let j = i < -pe || i > pe ? 2 : 1; j <= alto; j++) if (!dentro(x + i, y + s * j) || !air(x + i, y + s * j) || /[1-9^]/.test(at(x + i, y + s * j))) return false;
      return true;
    };
    // pé dos degraus: um enfeite encostado esconde o canto entre a parede e o chão
    const pes = [];
    // lugar marcado na sala (enfeites: [[id, coluna, linha do chão]]), antes do sorteio
    for (const [id, x, y] of ROOMS[room.id].enfeites || []) {
      const q = P.piso.find(d => d.id === id), w = q.im.lw, X = Math.round(x * TT + TT / 2 - w / 2);
      poe(q, X, y * TT - q.im.lh + 8, false); pes.push([X + w * .12, X + w * .88, y]);
    }
    for (let y = 2; y < H - 1; y++) for (let x = 1; x < W - 1; x++) for (const d of [1, -1]) {
      const chao = i => solid(x + d * i, y) && air(x + d * i, y - 1) && at(x + d * i, y - 1) !== '^';
      let alt = 0; while (alt < 6 && solid(x - d, y - 1 - alt)) alt++;
      if (!alt || alt > 4 || ![0, 1, 2].every(chao) || !air(x, y - 2)) continue;
      const L = P.piso.filter(q => this.LISTA[nome].pe.includes(q.id)), q = L[Math.floor(hash(x, y, 733) * L.length)], w = q.im.lw, X = Math.round((d > 0 ? x : x + 1) * TT + d * w * (q.inteiro ? .52 : .22) - w / 2);
      // inteiro (estátua, vaso): fica todo à vista, ao lado do degrau, e não entra na frente de um enfeite marcado
      if (q.inteiro && pes.some(([a, b, h]) => Math.abs(h - y) < 5 && X < b && X + w > a)) continue;
      poe(q, X, y * TT - q.im.lh + 8, d < 0 !== !!q.vira); pes.push([X + w * .12, X + w * .88, y]);
    }
    // o topo dos pendurados some dentro do teto, sem linha reta
    for (const d of P.alto) if (!d.macio) { d.macio = true; apaga(d.im.getContext('2d'), 0, 14 * Q, 0, 2 * Q, 0, 0, d.im.width, 14 * Q); }
    for (const s of [-1, 1]) { // -1: em cima do chão; 1: pendurado no teto
      const fim = s < 0 ? pes : []; let ult = ''; // até onde já tem enfeite, em cada altura
      for (let y = 1; y < H - 1; y++) for (let x = 0; x < W; x++) {
        if (!solid(x, y) || !dentro(x, y + s) || !air(x, y + s) || hash(x, y, 700 + seed) > (s < 0 ? .5 : .24)) continue;
        let L = (s < 0 ? P.piso : P.alto).filter(d => d.id !== ult), d = null;
        for (let n = 0; n < 5 && L.length && !d; n++) { const q = this.sorteia(L, hash(x, y, 701 + seed + n)); if (livre(x, y, q, s)) d = q; else L = L.filter(o => o !== q); }
        if (!d) continue;
        const X = Math.round(x * TT + TT / 2 - d.im.lw / 2);
        if (fim.some(([a, b, h]) => Math.abs(h - y) < 5 && X < b && X + d.im.lw > a)) continue;
        poe(d, X, s < 0 ? y * TT - d.im.lh + 8 : y * TT + TT - 10, hash(x, y, 702) < .5); ult = d.id;
        fim.push([X + d.im.lw * .12, X + d.im.lw * .88, y]);
      }
    }
    bordas(P.topo, 1);
    if (Q > 1 && RS < 4) { const [m, n] = makeCanvas(W * TT, H * TT); n.imageSmoothingEnabled = true; n.imageSmoothingQuality = 'high'; n.drawImage(c, 0, 0, W * TT, H * TT); c = m; } // tela pequena: metade basta
    c.k = c.width / (W * T); c.lights = lights; c.key = RefArt.bgKey(room.id);
    return c;
  },

  // ---------- fase de teste ----------
  emTeste() { return !!(World.room && World.room.teste); },
  livre() {
    if (Game.mode !== 'play') UI.toast('Entre no jogo primeiro', 'warn');
    else if (Game.pvp || Game.arena) UI.toast('Termine a luta primeiro', 'warn');
    else if (Game.fade.phase || Game.player.state === 'dead') UI.toast('Espere um instante e tente de novo', 'warn');
    else return true;
    return false;
  },
  async entra(id) {
    if (!this.livre()) return;
    if (World.id === id) return UI.toast('Você já está nesta fase', 'warn');
    UI.toast('Carregando a fase...', 'info');
    if (!await this.carrega(this.SALAS[id])) return UI.toast('Não deu para baixar a fase. Tente de novo.', 'warn');
    if (!await this.carregaVideo(id)) UI.toast('O fundo animado não abriu. Entrando com o fundo parado.', 'warn');
    if (!this.livre()) return;
    if (this.LISTA[this.SALAS[id]].hd && ROOMS[id]._tiles && ROOMS[id]._tiles.k !== (RS < 4 ? 2 : 4)) ROOMS[id]._tiles = null; // a tela mudou de tamanho
    Game.walk = null; Sfx.play('door');
    Game.transition(() => { Game.player.state = 'normal'; Game.enterRoom(id, { spawn: true }); });
    UI.toast('Fase de teste: os monstros não dão recompensa', 'gold');
  },
  volta() {
    if (!this.livre()) return;
    if (!this.emTeste()) return UI.toast('Você não está na fase de teste', 'warn');
    const h = S.hunt, d = S.huntD || 0; Sfx.play('door');
    Game.transition(() => { Game.player.state = 'normal'; S.hunt = h; S.huntD = d; Game.enterRoom(h, { spawn: true }); });
  },
  build() {
    const p = document.getElementById('p-admin'); if (!p) return;
    const b = document.createElement('button'); b.className = 'ad-tab'; b.dataset.tab = 'fase'; b.textContent = 'Fases'; p.querySelector('.ad-tabs').appendChild(b);
    const g = document.createElement('div'); g.className = 'ad-page'; g.dataset.page = 'fase';
    g.innerHTML = `<fieldset><legend>Fases de teste</legend>
      ${Object.keys(this.SALAS).map(id => `<div class="ad-row"><button class="ad-btn gold" data-fase="${id}">Entrar: ${ROOMS[id].name.split(' · ')[1]}</button></div>`).join('')}
      <div class="ad-row"><button class="ad-btn" data-fase="">Voltar para a hunt</button></div>
      <div class="ad-note">Fundo, chão e enfeites novos. Os monstros não dão XP, Gold nem itens, e morrer aqui não perde Gold.</div>
    </fieldset>`;
    p.querySelector('.pb').appendChild(g);
    g.addEventListener('click', e => { const t = e.target.closest('[data-fase]'); if (!t) return; t.blur(); if (t.dataset.fase) this.entra(t.dataset.fase); else this.volta(); });
  },
};

// sala de teste: degrau, fosso de espinhos, teto baixo e plataformas de 3 larguras. Sem portas e fora de HUNTS e do Mapa
ROOMS.teste_pantano = {
  name: 'Teste · Pântano Sombrio', teste: true, tier: 10, level: 1, spawn: [4, 16], doors: {},
  theme: { top: '#0d140a', bot: '#1c2612', tree: '#18220f', far: '#26341a', dark: 0.3 },
  map: [
    row(['#', 56]),
    row(['#', 56]),
    row(['#', 9], ['.', 5], ['#', 9], ['.', 26], ['#', 7]),
    row('####', ['.', 11], ['#', 7], ['.', 30], '####'),
    row('###', ['.', 50], '###'),
    row('##', ['.', 52], '##'),
    row('##', ['.', 34], 'v', ['.', 17], '##'),
    row('##', ['.', 17], 'f', ['.', 34], '##'),
    row('##', ['.', 52], '##'),
    row('##', ['.', 52], '##'),
    row('##', ['.', 20], ['=', 12], ['.', 20], '##'),
    row('##', ['.', 52], '##'),
    row('##', ['.', 6], ['=', 6], ['.', 24], ['=', 4], ['.', 12], '##'),
    row('##', ['.', 52], '##'),
    row('##', ['.', 52], '##'),
    row('##', ['.', 16], ['#', 5], ['.', 21], ['#', 12]),
    row('##', ['.', 10], 'c', ['.', 5], ['#', 5], '....s', ['.', 11], 'g', ['.', 4], ['#', 12]),
    row(['#', 30], '...', ['#', 23]),
    row(['#', 30], '^^^', ['#', 23]),
    row(['#', 56]),
    row(['#', 56]),
  ],
};
// Trilha: subida em dois degraus, fosso de espinhos e plataformas em três alturas
ROOMS.teste_trilha = {
  name: 'Teste · Trilha das Raízes', teste: true, tier: 2, level: 1, spawn: [4, 16], doors: {},
  theme: { top: '#0b1a16', bot: '#15301f', tree: '#122b1d', far: '#1a3a2b', dark: 0.26 },
  map: [
    row(['#', 60]),
    row(['#', 60]),
    row(['#', 7], ['.', 20], ['#', 8], ['.', 18], ['#', 7]),
    row('####', ['.', 25], ['#', 4], ['.', 23], '####'),
    row('###', ['.', 54], '###'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 40], 'f', ['.', 15], '##'),
    row('##', ['.', 12], 'f', ['.', 43], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 40], ['=', 6], ['.', 10], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 28], ['=', 9], ['.', 19], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 16], ['#', 7], ['.', 33], '##'),
    row('##', ['.', 16], ['#', 7], ['.', 33], '##'),
    row('##', ['.', 11], ['#', 12], ['.', 25], ['#', 10]),
    row('##', ['.', 7], 'c...', ['#', 12], '.....s', ['.', 14], 'c....', ['#', 10]),
    row(['#', 35], '...', ['#', 22]),
    row(['#', 35], '^^^', ['#', 22]),
    row(['#', 60]),
    row(['#', 60]),
  ],
};
// Santuário: pátio com altar no alto (escada dos dois lados), fosso de lanças e passarelas de pedra
ROOMS.teste_santuario = {
  name: 'Teste · Santuário Esquecido', teste: true, tier: 3, level: 1, spawn: [4, 16], doors: {},
  theme: { top: '#120f1f', bot: '#3a2c48', tree: '#1b1830', far: '#2a2545', dark: 0.26 },
  map: [
    row(['#', 60]),
    row(['#', 60]),
    row(['#', 5], ['.', 21], ['#', 8], ['.', 21], ['#', 5]),
    row('###', ['.', 54], '###'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 14], 'f', ['.', 27], 'f', ['.', 13], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 11], ['=', 7], ['.', 38], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 41], ['=', 8], ['.', 7], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 26], ['#', 9], ['.', 21], '##'),
    row('##', ['.', 26], ['#', 9], ['.', 21], '##'),
    row('##', ['.', 21], ['#', 19], ['.', 16], '##'),
    row('##', ['.', 8], 'c', ['.', 12], ['#', 19], '....s', ['.', 7], 'c...', '##'),
    row(['#', 17], '...', ['#', 40]),
    row(['#', 17], '^^^', ['#', 40]),
    row(['#', 60]),
    row(['#', 60]),
  ],
};
// Abismo: patamares que descem até o fundo, dois fossos de espinhos e pedras flutuantes por cima
ROOMS.teste_abismo = {
  name: 'Teste · Abismo Verde', teste: true, tier: 4, level: 1, spawn: [4, 13], doors: {},
  theme: { top: '#08141a', bot: '#1c3a38', tree: '#0d2226', far: '#163236', dark: 0.26 },
  map: [
    row(['#', 60]),
    row(['#', 60]),
    row(['#', 4], ['.', 24], ['#', 7], ['.', 21], ['#', 4]),
    row('###', ['.', 54], '###'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 21], 'f', ['.', 19], 'f', ['.', 14], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 17], ['=', 8], ['.', 31], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 35], ['=', 9], ['.', 12], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row(['#', 12], ['.', 46], '##'),
    row(['#', 12], ['.', 38], ['#', 10]),
    row(['#', 16], '....c', ['.', 11], 'c', ['.', 7], 's', ['.', 9], ['#', 10]),
    row(['#', 24], '...', ['#', 14], '...', ['#', 16]),
    row(['#', 24], '^^^', ['#', 14], '^^^', ['#', 16]),
    row(['#', 60]),
    row(['#', 60]),
  ],
};
// Covil: toca funda no meio, com beiradas altas dos dois lados, um fosso de presas e pedras suspensas
ROOMS.teste_covil = {
  name: 'Teste · Covil Abandonado', teste: true, tier: 5, level: 1, spawn: [4, 14], doors: {},
  theme: { top: '#1a0d0a', bot: '#3a2418', tree: '#2a140e', far: '#3a2016', dark: 0.26 },
  map: [
    row(['#', 60]),
    row(['#', 60]),
    row(['#', 6], ['.', 18], ['#', 11], ['.', 20], ['#', 5]),
    row('###', ['.', 54], '###'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 17], 'f', ['.', 21], 'f', ['.', 16], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 34], ['=', 8], ['.', 14], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 14], ['=', 7], ['.', 35], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 48], ['#', 10]),
    row(['#', 13], ['.', 32], ['#', 15]),
    row(['#', 13], '.....c', ['.', 14], 'c...s', ['.', 7], ['#', 15]),
    row(['#', 26], '...', ['#', 31]),
    row(['#', 26], '^^^', ['#', 31]),
    row(['#', 60]),
    row(['#', 60]),
  ],
};
// Copa: galhos largos em três alturas e um tronco alto no meio, com fosso de espinhos dos dois lados
ROOMS.teste_copa = {
  name: 'Teste · Copa das Árvores', teste: true, tier: 6, level: 1, spawn: [4, 16], doors: {},
  theme: { top: '#123326', bot: '#1d4a2c', tree: '#1a4029', far: '#2a5a3a', dark: 0.24 },
  map: [
    row(['#', 60]),
    row(['#', 60]),
    row(['#', 5], ['.', 14], ['#', 9], ['.', 26], ['#', 6]),
    row('###', ['.', 54], '###'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 14], 'f', ['.', 25], 'f', ['.', 15], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 37], ['=', 9], ['.', 10], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 9], ['=', 9], ['.', 38], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 24], ['#', 11], ['.', 21], '##'),
    row('##', ['.', 20], ['#', 15], ['.', 21], '##'),
    row('##', '.......c', ['.', 12], ['#', 15], '........c....s.......', '##'),
    row(['#', 18], '...', ['#', 19], '...', ['#', 17]),
    row(['#', 18], '^^^', ['#', 19], '^^^', ['#', 17]),
    row(['#', 60]),
    row(['#', 60]),
  ],
};
// Ninhal: penhasco que sobe em três lances para a direita, com pedras flutuantes no vão
ROOMS.teste_ninhal = {
  name: 'Teste · Ninhal dos Ventos', teste: true, tier: 7, level: 1, spawn: [4, 16], doors: {},
  theme: { top: '#0e2233', bot: '#1c3a4a', tree: '#183444', far: '#24485a', dark: 0.24 },
  map: [
    row(['#', 60]),
    row(['#', 60]),
    row(['#', 8], ['.', 24], ['#', 7], ['.', 16], ['#', 5]),
    row('####', ['.', 53], '###'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 18], 'f', ['.', 21], 'f', ['.', 15], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 20], ['=', 8], ['.', 28], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 8], ['=', 7], ['.', 41], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 45], ['#', 13]),
    row('##', ['.', 45], ['#', 13]),
    row('##', ['.', 33], ['#', 25]),
    row('##', '........c', ['.', 14], 'c..s......', ['#', 25]),
    row(['#', 19], '...', ['#', 38]),
    row(['#', 19], '^^^', ['#', 38]),
    row(['#', 60]),
    row(['#', 60]),
  ],
};
// Ruínas: terraço alto na esquerda, pátio baixo no meio e escadaria na direita, com passarelas de mármore
ROOMS.teste_ruinas = {
  name: 'Teste · Ruínas Celestes', teste: true, tier: 8, level: 1, spawn: [4, 13], doors: {},
  theme: { top: '#1a1a2e', bot: '#3c3650', tree: '#26243c', far: '#3a3656', dark: 0.24 },
  map: [
    row(['#', 60]),
    row(['#', 60]),
    row(['#', 5], ['.', 19], ['#', 10], ['.', 20], ['#', 6]),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 20], 'f', ['.', 19], 'f', ['.', 15], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 17], ['=', 8], ['.', 31], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 32], ['=', 8], ['.', 16], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row(['#', 12], ['.', 38], ['#', 10]),
    row(['#', 12], ['.', 34], ['#', 14]),
    row(['#', 15], '......c', ['.', 13], 'c....s.....', ['#', 14]),
    row(['#', 27], '...', ['#', 30]),
    row(['#', 27], '^^^', ['#', 30]),
    row(['#', 60]),
    row(['#', 60]),
  ],
};
// Jardim: vale com um morro de cada lado, dois fossos de cristal e uma ilha no meio, com pedras flutuantes por cima
ROOMS.teste_jardim = {
  name: 'Teste · Jardim de Cristal', teste: true, enfeites: [['cristalao', 53, 14], ['arvore', 7, 15]], tier: 9, level: 1, spawn: [4, 14], doors: {},
  theme: { top: '#0a1e24', bot: '#163a48', tree: '#10343a', far: '#1a4e56', dark: 0.24 },
  map: [
    row(['#', 60]),
    row(['#', 60]),
    row(['#', 4], ['.', 17], ['#', 8], ['.', 22], ['#', 9]),
    row('###', ['.', 53], '####'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 16], 'f', ['.', 23], 'f', ['.', 15], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 24], ['=', 9], ['.', 23], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 10], ['=', 7], ['.', 22], ['=', 7], ['.', 10], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 48], ['#', 10]),
    row(['#', 11], ['.', 39], ['#', 10]),
    row(['#', 11], '....c', ['.', 13], 'c..s.', ['.', 12], 'c...', ['#', 10]),
    row(['#', 20], '...', ['#', 15], '...', ['#', 19]),
    row(['#', 20], '^^^', ['#', 15], '^^^', ['#', 19]),
    row(['#', 60]),
    row(['#', 60]),
  ],
};
// Âmbar: mina que desce da direita para a esquerda, com um monte no meio, dois fossos e pedras suspensas
ROOMS.teste_ambar = {
  name: 'Teste · Cavernas de Âmbar', teste: true, enfeites: [['pico', 32, 15], ['estela', 51, 13]], tier: 11, level: 1, spawn: [4, 16], doors: {},
  theme: { top: '#1e1206', bot: '#3e2812', tree: '#33200c', far: '#4a2e10', dark: 0.24 },
  map: [
    row(['#', 60]),
    row(['#', 60]),
    row(['#', 7], ['.', 18], ['#', 7], ['.', 24], ['#', 4]),
    row('###', ['.', 54], '###'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 13], 'f', ['.', 24], 'f', ['.', 17], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 34], ['=', 8], ['.', 14], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 14], ['=', 8], ['.', 34], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 45], ['#', 13]),
    row('##', ['.', 45], ['#', 13]),
    row('##', ['.', 26], ['#', 9], ['.', 7], ['#', 16]),
    row('##', '.......c', ['.', 9], '..c...s..', ['#', 9], '.......', ['#', 16]),
    row(['#', 14], '...', ['#', 21], '...', ['#', 19]),
    row(['#', 14], '^^^', ['#', 21], '^^^', ['#', 19]),
    row(['#', 60]),
    row(['#', 60]),
  ],
};
// Cidadela: torre à esquerda, pátio com fosso no meio e terraço alto à direita
ROOMS.teste_cidadela = {
  name: 'Teste · Cidadela Esquecida', teste: true, enfeites: [['coluna', 18, 15], ['gargula', 48, 13], ['bandeira', 54, 13]], tier: 12, level: 1, spawn: [4, 16], doors: {},
  theme: { top: '#10121a', bot: '#262c3c', tree: '#1a1e2a', far: '#2a3040', dark: 0.24 },
  map: [
    row(['#', 60]),
    row(['#', 60]),
    row(['#', 9], ['.', 26], ['#', 8], ['.', 13], ['#', 4]),
    row('###', ['.', 54], '###'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 13], 'f', ['.', 28], 'f', ['.', 13], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', '...', ['=', 8], ['.', 45], '##'),
    row('##', ['.', 24], ['=', 8], ['.', 24], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 42], ['#', 16]),
    row('##', ['.', 42], ['#', 16]),
    row('##', ['.', 12], ['#', 9], ['.', 17], ['#', 20]),
    row('##', '....c.......', ['#', 9], '..c..........s...', ['#', 20]),
    row(['#', 29], '...', ['#', 28]),
    row(['#', 29], '^^^', ['#', 28]),
    row(['#', 60]),
    row(['#', 60]),
  ],
};
Scenery.ROOM_STYLE.teste_cidadela = 'citadel';
// Trono: salão simétrico, com degraus subindo dos dois lados até o altar no centro
ROOMS.teste_trono = {
  name: 'Teste · Trono do Vazio', teste: true, enfeites: [['altar', 29, 13], ['cavaleiro', 22, 15], ['cavaleiro', 37, 15]], tier: 13, level: 1, spawn: [4, 16], doors: {},
  theme: { top: '#0a0612', bot: '#1e1432', tree: '#120a1e', far: '#22163a', dark: 0.24 },
  map: [
    row(['#', 60]),
    row(['#', 60]),
    row(['#', 5], ['.', 18], ['#', 14], ['.', 18], ['#', 5]),
    row('###', ['.', 54], '###'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 13], 'f', ['.', 28], 'f', ['.', 13], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 8], ['=', 8], ['.', 24], ['=', 8], ['.', 8], '##'),
    row('##', ['.', 22], ['#', 12], ['.', 22], '##'),
    row('##', ['.', 22], ['#', 12], ['.', 22], '##'),
    row('##', ['.', 18], ['#', 20], ['.', 18], '##'),
    row('##', '.....c........s...', ['#', 20], '...s........c.....', '##'),
    row(['#', 11], '...', ['#', 32], '...', ['#', 11]),
    row(['#', 11], '^^^', ['#', 32], '^^^', ['#', 11]),
    row(['#', 60]),
    row(['#', 60]),
  ],
};
Scenery.ROOM_STYLE.teste_trono = 'void';
// Câmara do Coração: chão baixo e meio da sala livre, para o coração aparecer inteiro
ROOMS.teste_coracao = {
  name: 'Teste · Câmara do Coração do Mundo', teste: true, enfeites: [['braseiro', 3, 16], ['estatua', 21, 18], ['velas', 25, 18], ['cristal', 34, 18], ['estatua', 38, 18], ['braseiro', 56, 16]], tier: 13, level: 1, spawn: [6, 17], doors: {},
  theme: { top: '#0c0406', bot: '#2a1014', tree: '#160a0c', far: '#34161a', dark: 0.16 },
  map: [
    row(['#', 60]),
    row(['#', 7], ['.', 46], ['#', 7]),
    row('###', ['.', 54], '###'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 14], 'f', ['.', 26], 'f', ['.', 14], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 6], ['=', 8], ['.', 28], ['=', 8], ['.', 6], '##'),
    row('##', ['.', 56], '##'),
    row('#####', ['.', 50], '#####'),
    row('#####', ['.', 8], 'c', ['.', 11], 's', ['.', 8], 's', ['.', 11], 'c', ['.', 8], '#####'),
    row(['#', 17], '...', ['#', 20], '...', ['#', 17]),
    row(['#', 17], '^^^', ['#', 20], '^^^', ['#', 17]),
    row(['#', 60]),
  ],
};
// Abismo Verde 2.0: vale aberto com o arco de raízes no meio, uma beirada de cada lado e pontes de pedra flutuantes. Sem fosso
ROOMS.teste_abismo_hq = {
  name: 'Teste · Abismo Verde 2.0 HQ', teste: true, enfeites: [['arco', 29, 18], ['santuario', 53, 15], ['poste', 4, 16], ['cogumelao', 43, 18]], tier: 4, level: 1, spawn: [6, 15], doors: {},
  theme: { top: '#08141a', bot: '#1c3a38', tree: '#0d2226', far: '#163236', dark: 0.16 },
  map: [
    row(['#', 60]),
    row(['#', 8], ['.', 44], ['#', 8]),
    row('###', ['.', 54], '###'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 16], 'f', ['.', 22], 'f', ['.', 16], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 17], ['=', 6], ['.', 10], ['=', 6], ['.', 17], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 56], '##'),
    row('##', ['.', 9], ['=', 6], ['.', 41], '##'),
    row('##', ['.', 46], ['#', 12]),
    row(['#', 10], ['.', 38], ['#', 12]),
    row(['#', 10], ['.', 9], 'c', ['.', 6], 's', ['.', 9], 's', ['.', 7], 'c...', ['#', 12]),
    row(['#', 60]),
    row(['#', 60]),
    row(['#', 60]),
  ],
};
Scenery.ROOM_STYLE.teste_abismo_hq = 'cave';
Scenery.STYLES.coracao = { flora: 'ruins', stone: true, grass: ['#2a2220', '#4a3c38', '#6a5a54', '#a08c80'], dirt: ['#241c1c', '#171112', '#3a2e2c', '#0a0708'], wood: ['#3a2c20', '#5a4630', '#7a6242'], light: '#ffb8a0', mist: '#a05858', decor: 'ruins', glow: '#ff5a3c' };
Ambience.KINDS.coracao = [{ k: 'leaf', rate: .12, cols: ['#5e5654', '#4a4240', '#786c68'], cinza: true }, { k: 'ember', max: 10, col: '#ff7a3a' }]; // cinza caindo e brasas
Scenery.ROOM_STYLE.teste_coracao = 'coracao';
Scenery.ROOM_STYLE.teste_ambar = 'amber';
Scenery.ROOM_STYLE.teste_jardim = 'crystal';
Scenery.ROOM_STYLE.teste_copa = 'canopy'; Scenery.ROOM_STYLE.teste_ninhal = 'sky'; Scenery.ROOM_STYLE.teste_ruinas = 'ruins';
Scenery.ROOM_STYLE.teste_covil = 'lair';
Scenery.ROOM_STYLE.teste_abismo = 'cave';
Scenery.ROOM_STYLE.teste_santuario = 'ruins';
// mesma sala, com o fundo em vídeo
ROOMS.teste_pantano_vivo = { ...ROOMS.teste_pantano, name: 'Teste · Pântano Sombrio (animado)' };
Scenery.ROOM_STYLE.teste_pantano = Scenery.ROOM_STYLE.teste_pantano_vivo = 'swamp'; Scenery.ROOM_STYLE.teste_trilha = 'roots';

(() => {
  const chave = RefArt.bgKey, tiles = RefArt.buildTiles, fundo = RefArt.buildBg, entraSala = Game.enterRoom;
  RefArt.bgKey = function (id) { const n = Cenarios.da(id); return n ? 'C_' + n : chave.call(this, id); }; // o fundo é montado por RefArt.buildBgM
  RefArt.buildTiles = function (room) { return Cenarios.da(room.id) ? Cenarios.tiles(room) : tiles.call(this, room); };
  RefArt.buildBg = function (theme, seed, id) { const n = Cenarios.da(id); return n && Cenarios.LISTA[n].cena ? Cenarios.fundoCena(id) : Cenarios.fundoVivo(id, fundo.apply(this, arguments)); };
  Game.enterRoom = function (id) { Cenarios.paraVideos(id); return entraSala.apply(this, arguments); }; // vídeo só roda na sala dele
  // na fase de teste: monstros sem recompensa, o AUTO não vai embora e morrer não deixa eco
  const nasce = Game.spawnEnemy, avanca = Game.checkAdvance, morre = Game.die;
  Game.spawnEnemy = function (sp) { const r = nasce.call(this, sp); if (Cenarios.emTeste()) { sp.e.invocado = true; sp.e.xp = sp.e.loot = 0; } return r; };
  Game.checkAdvance = function () { if (!Cenarios.emTeste()) return avanca.call(this); };
  Game.die = function () {
    if (!Cenarios.emTeste() || this.pvp) return morre.call(this);
    const f = S.frags; S.frags = 0; morre.call(this); S.frags = f; writeSave();
  };
})();
Cenarios.build(); Cenarios.botao();
document.getElementById('m-fundo').addEventListener('click', () => Cenarios.ligaAnimado(!Cenarios.animado));
document.addEventListener('visibilitychange', () => { if (document.hidden) Cenarios.paraVideos(); }); // volta sozinho no próximo quadro
