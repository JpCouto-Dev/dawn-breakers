'use strict';
// ============================================================
//  Outfits (pedido do satochato em 2026-12-16): só visual, não mexe em nenhum atributo.
//  Cada outfit é uma prancha completa da classe, na mesma grade da prancha padrão (Hero.Q faz o recorte).
//  Etapa 1: janela de outfits do Perfil. A loja cash (etapa 2) vai usar esta mesma lista e a Conta.
// ============================================================

// preco = em cash; fim = data de saída da loja ('AAAA-MM-DD') para outfit de evento, null = permanente; rar = índice de RARITIES
// prancha nova: troque o nome do arquivo (-v2, -v3...), para ninguém ficar com a antiga no cache
const SKINS = [
  { id: 'escarlate', nome: 'Lâmina Escarlate', cls: 'andarilho', rar: 4, preco: 1200, fim: null, src: 'img/outfits/andarilho-escarlate-v1.png', mini: 'img/outfits/mini-escarlate-v1.png' },
  { id: 'amanha', nome: 'Lâmina do Amanhã', cls: 'andarilho', rar: 3, preco: 900, fim: null, src: 'img/outfits/andarilho-amanha-v1.png', mini: 'img/outfits/mini-amanha-v1.png',
    formas: ['amanha-dourado', 'amanha-azul', 'amanha-prata', 'amanha-prata'] },
  { id: 'trovao', nome: 'Trovão Dourado', cls: 'andarilho', rar: 3, preco: 900, fim: null, src: 'img/outfits/andarilho-trovao-v4.png', mini: 'img/outfits/mini-trovao-v1.png', fica: true, corte: [36, 70] },
  { id: 'geraldinha', nome: 'Geraldinha', cls: 'andarilho', rar: 3, preco: 900, fim: null, src: 'img/outfits/andarilho-geraldinha-v4.png', mini: 'img/outfits/mini-geraldinha-v1.png', fica: true, corte: [180, 228] },
  { id: 'crepusculo', nome: 'Caçador do Crepúsculo', cls: 'arqueiro', rar: 3, preco: 900, fim: null, src: 'img/outfits/arqueiro-crepusculo-v1.png', mini: 'img/outfits/mini-crepusculo-v1.png' },
  { id: 'prototipo', nome: 'Protótipo de Ferro', cls: 'arqueiro', rar: 3, preco: 900, fim: null, src: 'img/outfits/arqueiro-prototipo-v1.png', mini: 'img/outfits/mini-prototipo-v1.png',
    formas: ['prototipo-patriota', 'prototipo-rubro', 'prototipo-colosso', 'prototipo-platina'] },
  { id: 'brasa', nome: 'Aprendiz da Brasa', cls: 'mago', rar: 2, preco: 600, fim: null, src: 'img/outfits/mago-brasa-v1.png', mini: 'img/outfits/mini-brasa-v1.png' },
  { id: 'carmesim', nome: 'Arquimaga Carmesim', cls: 'mago', rar: 3, preco: 900, fim: null, src: 'img/outfits/mago-carmesim-v5.webp', mini: 'img/outfits/mini-carmesim-v2.png' },
  { id: 'elfa', nome: 'Elfa Arcana', cls: 'mago', rar: 3, preco: 900, fim: null, src: 'img/outfits/mago-elfa-v1.webp', mini: 'img/outfits/mini-elfa-v1.png' },
  { id: 'feiticeira', nome: 'Feiticeira Sombria', cls: 'mago', rar: 3, preco: 900, fim: null, src: 'img/outfits/mago-feiticeira-v1.webp', mini: 'img/outfits/mini-feiticeira-v1.png' },
  { id: 'profano', nome: 'Pálido Profano', cls: 'sacerdote', rar: 4, preco: 1200, fim: null, src: 'img/outfits/sacerdote-profano-v1.png', mini: 'img/outfits/mini-profano-v1.png' },
  { id: 'grimorio', nome: 'Santa do Grimório', cls: 'sacerdote', rar: 3, preco: 900, fim: null, src: 'img/outfits/sacerdote-grimorio-v1.webp', mini: 'img/outfits/mini-grimorio-v1.png' },
];
// pranchas que um outfit veste durante a transformação (formas: uma por índice de TRANSFORMS). Não são outfits:
// não aparecem na lista nem na loja. tam = tamanho na tela (1 = o da prancha). pe = quantos px os pés
// ficam abaixo dos da classe na prancha. repete = quadro que veio vazio na arte -> quadro usado no lugar
const SKIN_FORMAS = [
  { id: 'amanha-dourado', cls: 'andarilho', src: 'img/outfits/andarilho-amanha-dourado-v1.png' },
  { id: 'amanha-azul', cls: 'andarilho', src: 'img/outfits/andarilho-amanha-azul-v1.png' },
  { id: 'amanha-prata', cls: 'andarilho', src: 'img/outfits/andarilho-amanha-prata-v1.png', repete: [['jump', 3, 2]] },
  { id: 'prototipo-patriota', cls: 'arqueiro', src: 'img/outfits/arqueiro-prototipo-patriota-v1.png' },
  { id: 'prototipo-rubro', cls: 'arqueiro', src: 'img/outfits/arqueiro-prototipo-rubro-v1.png' },
  { id: 'prototipo-colosso', cls: 'arqueiro', src: 'img/outfits/arqueiro-prototipo-colosso-v4.png', pe: 3, brilho: 0 },
  { id: 'prototipo-platina', cls: 'arqueiro', src: 'img/outfits/arqueiro-prototipo-platina-v1.png' },
];
// outfit em alta resolução: a própria grade, no formato de Hero.HQ (js/hero.js), já com a magia marcada na imagem.
// Fora da lista: parado #00 (repete o #05) e corrida #04 (soltava a mão do cajado), como no Mago.
// A corrida tem 10 quadros: a passada da arte e a mesma com a meia e a faixa trocadas, para as pernas alternarem;
// passo = quantos px do mapa ela anda por quadro (com 8 o pé escorregava)
const SKIN_HQ = {
  carmesim: { dn: 2, passo: 5, mao: { fwd: [20, -5], up: [15.6, -11.35], down: [14.04, 4.25] }, MASC: 1232, Q: {
    idle: [[668, 408, 162, 174, 30.1, 83], [1288, 226, 158, 176, 28.6, 83.5], [204, 408, 154, 174, 27.1, 83], [360, 408, 154, 174, 26.1, 83], [516, 408, 150, 174, 27.1, 83], [668, 408, 162, 174, 30.1, 83]],
    run: [[1954, 408, 214, 172, 54.6, 81.5], [2170, 408, 214, 172, 55.1, 81.5], [0, 586, 216, 172, 54.6, 81.5], [832, 408, 218, 174, 57.1, 81.5], [1052, 408, 218, 174, 56.6, 82], [2100, 586, 218, 170, 56.1, 82], [218, 586, 214, 172, 55.1, 81.5], [434, 586, 216, 172, 54.6, 81.5], [1272, 408, 216, 174, 55.6, 82], [1490, 408, 218, 174, 56.6, 82]],
    lookUp: [[652, 586, 162, 172, 30.1, 83.5], [178, 760, 168, 168, 32.1, 81], [1000, 760, 166, 166, 32.1, 80]],
    lookDown: [[816, 586, 164, 172, 30.6, 83.5], [982, 586, 178, 172, 30.1, 82.5], [1168, 760, 180, 166, 31.6, 79.5]],
    jump: [[1448, 226, 196, 176, 46.3, 83.5], [422, 226, 200, 178, 45.8, 87.5], [624, 226, 204, 178, 48.8, 92], [1646, 226, 220, 176, 55.8, 91.5]],
    dj: [[0, 226, 188, 180, 41.6, 86], [460, 0, 204, 212, 47.1, 94.5], [236, 0, 222, 214, 52.1, 94.5], [0, 0, 234, 224, 55.1, 98.5], [666, 0, 204, 204, 48.1, 98.5], [872, 0, 182, 200, 37.6, 97.5]],
    fall: [[1868, 226, 236, 176, 61.1, 86.5], [830, 226, 226, 178, 51.6, 85], [656, 932, 238, 156, 61.6, 73.5]],
    land: [[1272, 932, 236, 148, 64.6, 70], [430, 932, 224, 158, 65.1, 74.5], [1510, 932, 212, 144, 62.1, 68.5]],
    atk0: [[1162, 586, 174, 172, 33.8, 83.5], [1350, 760, 206, 166, 55.3, 80], [348, 760, 244, 168, 58.3, 78.5], [1732, 760, 252, 164, 59.8, 79], [1986, 760, 266, 162, 61.8, 78], [0, 932, 262, 162, 60.8, 78], [594, 760, 230, 168, 49.3, 81.5], [1710, 408, 242, 174, 43.3, 83.5]],
    up: [[1338, 586, 170, 172, 32.3, 83.5], [1056, 0, 204, 196, 36.8, 95.5], [1262, 0, 176, 196, 38.3, 95], [1440, 0, 172, 194, 37.8, 94.5], [1614, 0, 176, 192, 37.3, 93]],
    down: [[2106, 226, 222, 176, 55.3, 84.5], [190, 226, 230, 180, 54.8, 86.5], [1510, 586, 228, 172, 53.3, 82.5], [1058, 226, 228, 178, 59.3, 82], [0, 408, 202, 176, 58.3, 81.5]],
    hit: [[1740, 586, 184, 172, 34.8, 85], [1792, 0, 182, 188, 48.3, 91.5], [1976, 0, 190, 186, 45.3, 90.5], [2168, 0, 184, 186, 44.3, 90]],
    sombra: [[0, 760, 176, 170, 33.8, 83]],
    death: [[1926, 586, 172, 172, 32.1, 83.5], [1058, 932, 212, 152, 39.6, 70], [1724, 932, 222, 140, 43.1, 58], [2174, 932, 216, 138, 44.1, 56.5], [0, 1096, 226, 134, 47.1, 54.5], [1948, 932, 224, 140, 48.6, 56.5]],
    solto: [[228, 1096, 152, 134, 0, 0], [896, 932, 160, 154, 0, 0], [264, 932, 164, 160, 0, 0], [382, 1096, 220, 122, 0, 0], [1558, 760, 172, 166, 0, 0], [826, 760, 172, 168, 0, 0]],
  } },
  elfa: { dn: 2, passo: 5, mao: { fwd: [20, -5], up: [15.6, -11.35], down: [14.04, 4.25] }, MASC: 1140, Q: {
    idle: [[0, 384, 182, 158, 41.6, 73], [184, 384, 182, 158, 41.1, 73], [368, 384, 176, 158, 43.1, 73], [546, 384, 176, 158, 42.1, 72.5], [724, 384, 174, 158, 43.1, 73], [900, 384, 186, 158, 43.6, 73]],
    run: [[186, 704, 206, 154, 54.1, 72.5], [394, 704, 208, 154, 54.6, 72.5], [824, 544, 208, 156, 54.1, 73], [1034, 544, 206, 156, 54.1, 72.5], [604, 704, 214, 154, 57.1, 72.5], [820, 704, 210, 154, 54.6, 73], [1032, 704, 210, 154, 55.6, 72.5], [1244, 704, 210, 154, 55.1, 72], [1242, 544, 210, 156, 55.6, 72.5], [1456, 704, 214, 154, 57.6, 72.5]],
    lookUp: [[1088, 384, 186, 158, 42.6, 76], [1276, 384, 186, 158, 42.1, 76], [1464, 384, 188, 158, 42.6, 76]],
    lookDown: [[1672, 704, 188, 154, 43.6, 74], [2024, 704, 192, 152, 39.6, 72.5], [228, 862, 194, 150, 41.1, 71.5]],
    jump: [[1454, 544, 200, 156, 49.3, 73], [1654, 384, 204, 158, 49.8, 77.5], [1860, 384, 202, 158, 50.3, 82.5], [2064, 384, 208, 158, 51.8, 82]],
    dj: [[1336, 204, 186, 162, 41.1, 76.5], [236, 0, 206, 190, 47.6, 83.5], [444, 0, 220, 190, 51.6, 83], [0, 0, 234, 202, 55.1, 88], [1666, 0, 202, 186, 47.1, 88.5], [0, 204, 182, 178, 38.1, 87]],
    fall: [[666, 0, 226, 190, 57.1, 93], [1870, 0, 226, 182, 53.1, 86.5], [544, 204, 230, 174, 58.1, 82]],
    land: [[2134, 862, 214, 128, 54.6, 60], [1738, 204, 208, 160, 58.1, 76], [0, 1016, 186, 122, 54.1, 56]],
    atk0: [[1656, 544, 190, 156, 45.3, 74.5], [424, 862, 196, 150, 50.8, 71.5], [622, 862, 230, 150, 51.3, 70.5], [854, 862, 224, 148, 49.8, 71], [1080, 862, 242, 146, 49.8, 70], [1324, 862, 242, 146, 51.3, 70], [0, 862, 226, 152, 47.3, 73], [0, 544, 242, 158, 43.8, 74.5]],
    up: [[1848, 544, 174, 156, 38.8, 75.5], [1076, 0, 212, 188, 41.3, 91], [1290, 0, 186, 188, 42.8, 91], [894, 0, 180, 190, 42.8, 92], [1478, 0, 186, 188, 42.8, 91]],
    down: [[244, 544, 198, 158, 48.8, 75.5], [1124, 204, 210, 164, 50.3, 78], [2024, 544, 218, 156, 48.8, 75], [1524, 204, 212, 162, 51.3, 74.5], [1948, 204, 182, 160, 49.8, 73.5]],
    hit: [[444, 544, 194, 158, 42.3, 78], [2098, 0, 184, 182, 49.8, 88.5], [184, 204, 182, 178, 44.3, 86.5], [368, 204, 174, 178, 42.8, 86]],
    sombra: [[0, 704, 184, 156, 41.3, 76]],
    death: [[640, 544, 182, 158, 39.1, 76], [1568, 862, 196, 136, 36.6, 61], [1766, 862, 212, 136, 42.1, 55], [410, 1016, 220, 120, 44.6, 46.5], [632, 1016, 226, 120, 45.6, 46.5], [860, 1016, 228, 120, 47.6, 47]],
    solto: [[1980, 862, 152, 134, 0, 0], [1862, 704, 160, 154, 0, 0], [2132, 204, 164, 160, 0, 0], [188, 1016, 220, 122, 0, 0], [950, 204, 172, 166, 0, 0], [776, 204, 172, 168, 0, 0]],
  } },
  // skill: quadro usado na pose das skills, onde a magia pintada some (nos outros ela passa por cima da saia e do livro)
  grimorio: { dn: 2, passo: 5, mao: { fwd: [20, -5], up: [13.8, -17], down: [14, 6] }, skill: { atk0: [0, 0, 3, 3, 3, 3, 3, 0], up: [4, 4, 4, 4, 4] }, MASC: 1256, Q: {
    idle: [[502, 444, 158, 174, 45, 81], [662, 444, 158, 174, 46.5, 81], [822, 444, 162, 174, 46.5, 81], [986, 444, 180, 174, 46.5, 81], [1168, 444, 182, 174, 47, 81], [1352, 444, 158, 174, 47, 81]],
    run: [[1508, 798, 184, 166, 59.9, 80.5], [446, 622, 180, 172, 58.4, 81], [628, 622, 180, 172, 57.4, 81], [810, 622, 184, 172, 59.9, 80.5], [996, 622, 182, 172, 59.4, 80.5], [714, 798, 190, 168, 63.9, 81.5], [906, 798, 184, 168, 58.9, 80.5], [1180, 622, 180, 172, 57.4, 81], [1512, 444, 180, 174, 57.9, 81.5], [1362, 622, 182, 172, 59.4, 80.5]],
    lookUp: [[2056, 254, 152, 176, 43.1, 84.5], [1754, 254, 150, 178, 42.1, 84.5], [1906, 254, 148, 178, 41.1, 84.5]],
    lookDown: [[1694, 444, 154, 174, 44, 83], [1786, 622, 162, 170, 40, 80.5], [1868, 798, 158, 164, 40, 78]],
    jump: [[532, 254, 166, 182, 51.3, 86.6], [700, 254, 164, 182, 49.8, 91.6], [172, 254, 166, 186, 52.8, 96.1], [866, 254, 174, 180, 56.8, 96.1]],
    dj: [[340, 254, 190, 186, 43.8, 88.9], [880, 0, 210, 208, 47.8, 98.9], [1092, 0, 212, 208, 49.3, 98.4], [436, 0, 244, 228, 57.8, 102.9], [682, 0, 196, 210, 44.3, 102.4], [1534, 0, 174, 206, 39.8, 100.9]],
    fall: [[1042, 254, 216, 180, 65.3, 89.2], [1850, 444, 198, 174, 54.8, 82.7], [1008, 970, 214, 156, 65.3, 73.7]],
    land: [[2028, 798, 214, 160, 68.1, 76.7], [1224, 970, 206, 154, 68.6, 74.2], [1594, 970, 190, 140, 66.1, 66.7]],
    atk0: [[2050, 444, 196, 174, 45.9, 83.5], [1950, 622, 236, 170, 58.9, 78.5], [0, 798, 252, 170, 61.9, 77], [0, 970, 284, 160, 63.4, 77.5], [286, 970, 278, 160, 65.6, 77], [732, 970, 274, 158, 64.6, 76.5], [0, 622, 244, 174, 51.6, 82], [0, 444, 266, 176, 46.1, 83.5]],
    up: [[246, 622, 198, 174, 38.9, 83.8], [1710, 0, 212, 188, 42.4, 89.8], [1306, 0, 226, 208, 42.4, 100.8], [0, 0, 210, 252, 40.9, 122.3], [212, 0, 222, 246, 41.4, 120.3]],
    down: [[254, 798, 212, 170, 58, 84.2], [268, 444, 232, 176, 58, 85.2], [1092, 798, 240, 168, 56, 81.7], [468, 798, 244, 170, 63, 79.2], [1546, 622, 238, 172, 62, 79.2]],
    hit: [[1260, 254, 164, 180, 44, 86.7], [1924, 0, 172, 188, 48, 89.2], [2098, 0, 168, 188, 46, 90.2], [0, 254, 170, 188, 45.5, 90.2]],
    sombra: [[1426, 254, 162, 180, 46.7, 85.7]],
    death: [[1590, 254, 162, 180, 41.1, 86], [1786, 970, 208, 136, 43.1, 67.5], [2150, 970, 220, 128, 45.1, 59], [222, 1132, 216, 114, 46.1, 51.5], [440, 1132, 228, 108, 49.1, 47], [670, 1132, 228, 106, 51.1, 47]],
    solto: [[1996, 970, 152, 134, 0, 0], [1432, 970, 160, 154, 0, 0], [566, 970, 164, 160, 0, 0], [0, 1132, 220, 122, 0, 0], [1694, 798, 172, 166, 0, 0], [1334, 798, 172, 168, 0, 0]],
  } },
  feiticeira: { dn: 2, passo: 5, mao: { fwd: [20, -5], up: [15.6, -11.35], down: [14.04, 4.25] }, skill: { atk0: Array(8).fill(0), up: Array(5).fill(['jump', 1]) }, rosto: [6, 0], MASC: 1424, Q: {
    idle: [[0, 602, 238, 180, 64.5, 86.2], [240, 602, 238, 180, 64, 86.2], [480, 602, 238, 180, 64, 86.2], [720, 602, 240, 180, 64.5, 85.7], [962, 602, 240, 180, 64.5, 85.7], [1204, 602, 238, 180, 64, 86.2]],
    run: [[1302, 414, 240, 182, 65.5, 89], [688, 784, 252, 168, 72.5, 80], [1236, 960, 260, 158, 77, 74.5], [1498, 960, 238, 158, 65, 74.5], [1970, 960, 238, 156, 65, 74], [0, 1124, 230, 156, 61, 74], [232, 1124, 260, 156, 76.5, 74.5], [1982, 784, 256, 162, 74, 77.5], [574, 414, 238, 184, 66.5, 88.5], [814, 414, 242, 184, 69, 88]],
    lookUp: [[0, 960, 250, 162, 69.1, 78], [252, 960, 248, 162, 67.6, 77.5], [502, 960, 246, 162, 67.1, 77.5]],
    lookDown: [[494, 1124, 206, 156, 49, 74.5], [1162, 1124, 202, 152, 48.5, 72.5], [1366, 1124, 204, 152, 50, 72.5]],
    jump: [[1738, 960, 230, 158, 61.3, 75.1], [1544, 414, 260, 182, 72.3, 91.6], [468, 216, 306, 192, 80.3, 99.6], [1724, 0, 278, 198, 75.3, 98.1]],
    dj: [[480, 784, 206, 170, 49.3, 77.4], [0, 0, 246, 214, 66.3, 97.4], [248, 0, 242, 214, 61.8, 98.9], [942, 784, 266, 168, 62.8, 91.4], [276, 784, 202, 172, 49.3, 92.9], [0, 784, 274, 174, 67.8, 94.9]],
    fall: [[2054, 216, 232, 188, 65.8, 89.2], [0, 216, 218, 196, 63.8, 92.2], [1284, 0, 202, 200, 59.8, 90.7]],
    land: [[474, 1282, 262, 134, 72.1, 62.2], [0, 1282, 232, 140, 68.6, 65.2], [738, 1282, 202, 134, 61.1, 61.2]],
    atk0: [[1806, 414, 234, 182, 64.4, 88], [776, 216, 242, 192, 70.9, 92.5], [0, 414, 324, 186, 80.9, 83.5], [2018, 1124, 266, 146, 61.9, 71], [702, 1124, 296, 156, 71.6, 76], [2042, 414, 286, 182, 68.1, 88.5], [1444, 602, 294, 180, 71.1, 86], [750, 960, 318, 160, 76.6, 77]],
    up: [[1384, 784, 202, 166, 51.4, 79.3], [1058, 414, 242, 184, 67.9, 88.8], [492, 0, 272, 204, 65.9, 98.3], [1038, 0, 244, 202, 65.9, 97.8], [1588, 784, 218, 166, 56.4, 79.8]],
    down: [[326, 414, 246, 186, 70.5, 90.7], [2004, 0, 234, 198, 64.5, 93.7], [1532, 216, 262, 190, 66.5, 89.7], [766, 0, 270, 204, 65, 94.2], [1572, 1124, 202, 150, 62, 72.7]],
    hit: [[1020, 216, 254, 192, 71, 92.7], [220, 216, 246, 196, 77.5, 94.2], [1938, 602, 278, 176, 80, 84.7], [1276, 216, 254, 192, 71, 92.7]],
    sombra: [[1796, 216, 256, 190, 66.7, 92.2]],
    death: [[1488, 0, 234, 200, 61.1, 92.5], [234, 1282, 238, 138, 50.1, 64], [1776, 1124, 240, 150, 51.6, 65], [1682, 1282, 246, 100, 47.6, 43], [1424, 1282, 256, 102, 53.6, 42.5], [1164, 1282, 258, 108, 55.6, 42.5]],
    solto: [[1740, 602, 196, 178, 0, 0], [1000, 1124, 160, 154, 0, 0], [1070, 960, 164, 160, 0, 0], [942, 1282, 220, 122, 0, 0], [1808, 784, 172, 166, 0, 0], [1210, 784, 172, 168, 0, 0]],
  } },
};
// quadros em que a arte passa da caixa da classe: quanto alargar, [esq, cima, dir, baixo] (Hero.corta)
const SKIN_FOLGA = {
  geraldinha: {run8:[0,0,2,0],run11:[0,0,2,0],jump0:[0,0,9,0],jump1:[0,0,8,1],jump2:[0,0,9,1],jump3:[0,1,9,1],fall0:[0,0,10,0],fall1:[0,0,11,0],fall2:[0,3,12,0],dj2:[3,0,0,0],dj3:[2,0,0,0],dj4:[5,0,0,0],land1:[0,0,14,0],land2:[0,0,12,0],lookDown1:[0,5,0,0],lookDown2:[0,7,0,0],atk07:[0,0,2,0],up0:[0,2,0,0],up3:[0,5,0,0],up4:[0,5,4,0],down0:[0,0,2,0],hit1:[0,0,4,0],hit2:[2,0,0,0],hit3:[3,0,4,0]},
  trovao: {idle3:[0,0,2,0],idle4:[0,0,4,0],idle5:[0,0,6,0],jump0:[0,0,6,0],jump1:[0,0,5,0],jump2:[0,0,6,0],jump3:[0,0,5,0],fall0:[0,0,8,0],fall1:[2,0,8,0],fall2:[0,0,9,0],dj2:[4,0,0,0],dj3:[3,0,0,0],dj4:[7,0,0,0],land1:[0,0,11,0],land2:[0,0,9,0],lookDown1:[0,3,0,0],lookDown2:[0,5,0,0],atk07:[3,0,1,0],up3:[0,3,0,0],up4:[0,2,1,0],hit3:[0,0,1,0],death0:[13,0,0,0],death1:[3,0,0,0],death2:[1,0,0,0],death3:[1,0,0,0]},
  'prototipo-patriota': {dj2:[0,7,0,0],dj3:[0,0,2,0],atk01:[0,0,6,0],atk02:[0,0,7,0],atk03:[0,0,4,0],up1:[0,0,3,0],hit1:[0,0,4,0],death2:[0,2,0,0],death5:[0,23,0,0],solto0:[0,3,0,0]},
  'prototipo-rubro': {atk01:[0,0,3,0],atk02:[0,0,4,0],atk03:[0,0,3,0],up1:[0,0,5,0],up2:[0,2,0,0],down1:[0,0,2,0]},
  'prototipo-colosso': {idle0:[13,0,0,0],idle1:[13,0,0,0],idle2:[13,0,0,0],idle3:[14,0,0,0],idle4:[15,0,0,0],idle5:[15,0,0,0],run0:[0,0,6,2],run1:[0,0,3,0],run2:[0,0,3,0],run4:[0,0,0,1],run5:[0,0,0,1],run6:[3,0,1,0],run8:[0,0,0,1],run9:[0,0,7,0],run10:[2,0,7,0],run11:[0,0,0,4],jump0:[1,0,9,3],jump1:[6,0,8,1],jump2:[7,0,8,1],jump3:[3,0,13,2],fall0:[0,0,10,0],fall1:[0,0,4,1],fall2:[0,0,7,0],dj0:[2,0,1,0],dj1:[3,1,0,1],dj2:[3,9,0,1],dj3:[3,0,4,4],dj5:[1,0,0,0],land0:[0,0,6,0],land1:[0,0,25,0],land2:[6,0,26,0],lookUp0:[0,0,2,0],lookUp1:[4,0,1,0],lookUp2:[5,0,0,0],atk00:[2,0,3,0],atk01:[14,0,1,0],atk02:[9,0,22,0],atk03:[4,0,32,0],atk04:[4,0,0,0],atk05:[2,0,0,0],atk06:[10,0,0,0],atk07:[3,0,2,0],up0:[3,0,3,0],up1:[0,10,26,0],up2:[0,2,0,0],up4:[2,0,3,0],down0:[0,0,15,3],down1:[0,0,21,2],hit0:[0,0,4,0],hit1:[3,0,10,0],hit2:[3,0,7,0],hit3:[0,0,10,0],death0:[1,0,0,0],death1:[0,14,0,0],death2:[2,3,0,0],death3:[2,11,2,0],death4:[3,22,10,0],death5:[2,0,13,0],sombra0:[0,0,2,0],solto0:[0,9,0,8],solto2:[0,0,1,0],solto3:[1,7,0,8],solto4:[1,0,0,1]},
  'prototipo-platina': {atk01:[0,0,3,0],atk02:[0,0,16,0],atk03:[0,0,30,0],death2:[0,11,0,0],death3:[0,12,0,0],death4:[0,6,0,0]},
};
// onde o texto da prancha ("dj #03") entra na caixa de cada quadro: [x0, y0, x1, y1] a partir do canto da caixa.
// A prancha continua com as etiquetas; o recorte só não mostra esses pedaços (nenhum pixel do boneco cai neles)
const SKIN_TEXTO = {
  'prototipo-patriota': {atk03:[[25,87,90,91]],up3:[[0,0,80,2]],lookUp0:[[0,0,30,3]]},
  'prototipo-rubro': {atk02:[[28,90,82,91]],atk03:[[33,89,90,91]],up3:[[7,0,89,2]],lookUp0:[[0,0,30,3]]},
  'prototipo-colosso': {idle0:[[4,0,32,3]],idle1:[[0,0,31,3]],idle2:[[4,0,32,3]],idle3:[[0,0,33,3]],idle4:[[0,0,33,3]],idle5:[[0,0,33,3]],jump0:[[0,0,7,2]],jump1:[[0,0,38,7]],jump2:[[0,0,44,10]],jump3:[[0,0,48,9]],fall0:[[0,0,34,3]],dj0:[[0,0,20,4]],dj1:[[0,0,20,3],[0,98,37,101]],dj2:[[0,0,21,6]],dj3:[[0,0,20,4]],dj4:[[0,0,21,10]],dj5:[[0,0,26,10]],land2:[[118,64,122,67]],lookUp0:[[14,0,24,4]],lookUp1:[[11,0,21,2]],lookUp2:[[9,0,19,2]],lookDown2:[[53,68,56,71]],atk02:[[137,38,142,42],[131,50,137,54],[116,58,119,62],[119,60,122,63]],atk03:[[107,61,111,65]],up1:[[0,0,19,13]],up2:[[0,4,18,19]],up3:[[0,0,89,3],[0,7,17,22],[69,37,72,40]],down2:[[6,92,34,94]],down3:[[125,68,130,73],[0,93,31,106]],hit1:[[77,14,80,17]],hit2:[[84,30,87,33]],death0:[[0,0,40,2]],death5:[[19,0,108,4],[81,3,85,7],[27,9,31,12],[31,17,39,27]],solto0:[[17,40,23,43]],solto1:[[38,22,41,25]],solto2:[[53,22,56,27]]},
  'prototipo-platina': {atk03:[[34,88,90,91]],up3:[[7,0,89,2]],lookUp0:[[0,0,30,3]]},
  prototipo:{lookUp0:[[0,0,30,3]],atk03:[[26,87,95,91]]},   // prancha já veio sem etiquetas; atk03: ponta da chama do up3, logo abaixo
  escarlate:{idle0:[[0,0,29,5]],idle1:[[0,0,27,5]],idle2:[[0,0,29,5]],idle3:[[0,0,29,6]],idle4:[[0,0,29,6]],idle5:[[0,0,30,6]],run0:[[0,0,36,4]],run1:[[0,0,33,4]],run2:[[0,0,33,4]],run3:[[0,0,37,4]],run4:[[0,0,34,4]],run5:[[0,0,36,4]],run6:[[0,0,30,5]],run7:[[0,0,30,4]],run8:[[0,0,30,4]],run9:[[0,0,31,4]],run10:[[0,0,35,5]],run11:[[0,0,32,5]],jump0:[[0,0,36,4]],jump1:[[0,0,34,11]],jump2:[[0,0,38,13]],jump3:[[0,0,46,12]],fall0:[[0,0,36,6]],fall1:[[0,0,25,8]],dj0:[[0,0,19,8]],dj1:[[0,0,18,4]],dj3:[[0,0,18,6]],dj4:[[0,0,22,10]],dj5:[[0,0,25,9]],lookUp0:[[0,0,55,8]],lookUp1:[[0,0,45,6]],lookUp2:[[0,0,44,7]],atk00:[[0,0,35,4]],atk01:[[0,0,40,1]],atk07:[[0,0,35,3]],up0:[[0,0,24,5]],up1:[[0,0,19,13]],up2:[[0,0,21,14]],up3:[[0,0,22,3]],up4:[[0,0,24,4]],down0:[[0,0,51,4]],down1:[[0,0,49,5]],down2:[[0,0,49,2]],down3:[[0,0,54,1]],down4:[[0,0,54,1]],hit0:[[0,0,20,4]],hit1:[[0,0,18,4]],hit2:[[0,0,17,5]],hit3:[[0,0,18,4]],death0:[[0,0,40,4]],sombra0:[[0,0,57,4]]},
  profano:{idle0:[[0,0,18,3]],idle1:[[0,0,16,3]],idle2:[[0,0,18,2]],idle3:[[0,0,17,3]],idle4:[[0,0,17,2]],idle5:[[0,0,17,2]],run0:[[0,0,40,1]],run1:[[0,0,33,1]],run2:[[0,0,35,1]],run3:[[0,0,39,1]],run4:[[0,0,41,1]],run5:[[0,0,38,1]],run7:[[0,0,34,1]],run8:[[0,0,34,1]],run9:[[0,0,37,1]],run10:[[0,0,41,1]],run11:[[0,0,33,1]],jump0:[[0,93,21,94]],jump1:[[0,0,31,6]],jump2:[[0,0,35,10]],jump3:[[0,0,45,9]],fall0:[[0,0,36,3]],fall2:[[0,81,30,83]],dj0:[[0,0,19,3]],dj1:[[0,0,20,8],[0,101,37,104]],dj2:[[0,0,22,8],[0,101,39,103]],dj3:[[0,0,26,7]],dj4:[[0,0,23,5]],dj5:[[0,0,23,2]],lookUp0:[[0,0,40,5]],lookUp1:[[0,0,36,5]],lookUp2:[[0,0,38,5]],lookDown0:[[0,0,60,1]],atk00:[[0,0,26,1]],up0:[[0,0,15,2]],up1:[[0,0,13,12]],up2:[[0,0,16,11]],up3:[[0,0,16,8]],up4:[[0,0,18,6]],down0:[[0,0,45,2],[0,95,24,98]],down2:[[0,0,50,9],[0,102,29,104]],down3:[[0,0,53,9],[0,102,32,112]],hit0:[[0,0,14,1]],hit1:[[0,0,17,3]],hit2:[[0,0,16,2],[9,94,30,95]],hit3:[[0,0,15,3],[0,95,38,96]],death0:[[0,0,33,3]],sombra0:[[0,0,47,1]],solto1:[[1,0,31,2]],solto4:[[0,0,11,3],[15,0,27,3],[24,0,36,6],[36,0,66,3],[5,0,19,6]],solto5:[[6,0,19,2]]},
  brasa:{idle0:[[0,0,15,2]],idle1:[[0,0,12,2]],idle2:[[0,0,13,2]],idle3:[[0,0,12,2]],idle4:[[0,0,13,2]],idle5:[[0,0,15,2]],run0:[[0,0,33,1]],run1:[[0,0,28,1]],run2:[[0,0,35,1]],run3:[[0,0,33,1]],run11:[[0,0,31,1]],jump0:[[0,93,20,94]],jump1:[[0,0,31,6]],jump2:[[0,0,35,11]],jump3:[[0,0,44,10]],fall0:[[0,0,36,4]],fall1:[[0,93,20,94]],fall2:[[0,83,29,85]],dj0:[[0,0,19,3],[0,95,36,97]],dj1:[[0,0,20,12],[0,105,37,108]],dj2:[[0,0,22,13],[0,105,39,108]],dj3:[[0,0,31,19]],dj4:[[0,0,18,16]],dj5:[[0,0,14,15]],lookUp0:[[0,0,41,5]],lookUp1:[[2,0,14,3]],lookUp2:[[2,0,14,1]],lookDown0:[[0,0,61,1]],atk00:[[0,0,26,2]],atk07:[[2,0,32,2]],up0:[[0,0,12,2]],up1:[[0,0,16,7]],up2:[[0,0,17,7]],up3:[[0,0,16,6]],up4:[[0,0,18,6]],down0:[[0,0,51,2]],down1:[[0,0,47,4]],hit0:[[0,0,14,2]],hit1:[[0,0,24,2],[18,94,40,95]],hit2:[[0,0,22,3],[15,95,36,96]],hit3:[[0,0,22,3],[0,95,45,97]],death0:[[0,0,33,2]],sombra0:[[0,0,47,1]],solto4:[[2,0,33,2]]},
  amanha:{idle0:[[0,0,29,5]],idle1:[[0,0,27,5]],idle2:[[0,0,29,5]],idle3:[[0,0,29,6]],idle4:[[0,0,29,6]],idle5:[[0,0,30,6]],run0:[[0,0,36,4]],run1:[[0,0,33,4]],run2:[[0,0,33,4]],run3:[[0,0,37,4]],run4:[[0,0,34,4]],run5:[[0,0,36,4]],run6:[[0,0,30,5]],run7:[[0,0,30,4]],run8:[[0,0,30,4]],run9:[[0,0,31,4]],run10:[[0,0,35,5]],run11:[[0,0,32,5]],jump0:[[0,0,36,4]],jump1:[[0,0,34,11]],jump2:[[0,0,38,13]],jump3:[[0,0,46,12]],fall0:[[0,0,36,6]],fall1:[[0,0,25,8]],dj0:[[0,0,19,8]],dj1:[[0,0,18,4]],dj3:[[0,0,18,6]],dj4:[[0,0,23,10]],dj5:[[0,0,25,9]],lookUp0:[[0,0,55,8]],lookUp1:[[0,0,45,6]],lookUp2:[[0,0,44,7]],atk00:[[0,0,35,4]],atk01:[[0,0,40,1]],atk07:[[0,0,35,3]],up0:[[0,0,24,5]],up1:[[0,0,19,13]],up2:[[0,0,21,14]],up3:[[0,0,22,3]],up4:[[0,0,24,4]],down0:[[0,0,51,4]],down1:[[0,0,49,5]],down2:[[0,0,49,2]],down3:[[0,0,54,1]],down4:[[0,0,54,1]],hit0:[[0,0,20,4]],hit1:[[0,0,18,4]],hit2:[[0,0,17,5]],hit3:[[0,0,18,4]],death0:[[0,0,40,4]],sombra0:[[0,0,57,4]]},
  crepusculo:{idle0:[[0,0,19,4]],idle1:[[0,0,18,4]],idle2:[[0,0,20,4]],idle3:[[0,0,20,4]],idle4:[[0,0,19,4]],idle5:[[0,0,19,4]],jump0:[[0,0,7,3]],jump1:[[0,0,33,8]],jump2:[[0,0,38,11]],jump3:[[0,0,45,10]],fall0:[[0,0,34,3]],dj0:[[0,0,18,5]],dj1:[[0,0,18,3],[0,96,35,99]],dj3:[[0,0,18,5]],dj4:[[0,0,22,11]],dj5:[[0,0,25,11]],lookUp0:[[0,0,5,1],[2,0,15,1],[13,0,25,4],[25,0,55,1]],lookUp1:[[6,0,18,3]],lookUp2:[[3,0,15,3]],atk00:[[0,0,37,1]],atk01:[[0,0,35,1]],atk02:[[0,0,44,1]],atk03:[[0,0,49,1]],up0:[[0,0,24,1]],up1:[[0,0,20,3]],up2:[[0,1,19,17]],up3:[[0,7,18,23]],up4:[[0,0,24,1]],down2:[[0,91,35,94]],down3:[[0,92,32,106]],hit2:[[13,91,42,92]],death0:[[0,0,40,3]]},
  'amanha-dourado':{idle0:[[0,0,29,5]],idle1:[[0,0,27,5]],idle2:[[0,0,29,5]],idle3:[[0,0,29,6]],idle4:[[0,0,29,6]],idle5:[[0,0,30,6]],run0:[[0,0,36,4]],run1:[[0,0,33,4]],run2:[[0,0,33,4]],run3:[[0,0,37,4]],run4:[[0,0,34,4]],run5:[[0,0,36,4]],run6:[[0,0,30,5]],run7:[[0,0,30,4]],run8:[[0,0,30,4]],run9:[[0,0,31,4]],run10:[[0,0,35,5]],run11:[[0,0,32,5]],jump0:[[0,0,36,4]],jump1:[[0,0,34,11]],jump2:[[8,0,29,11],[25,0,38,10],[0,0,8,13]],jump3:[[0,0,7,9],[4,0,16,12],[16,0,37,10],[34,0,46,10]],fall0:[[0,0,36,6]],fall1:[[0,0,25,8]],dj0:[[0,0,19,8]],dj1:[[0,0,18,4]],dj3:[[0,0,18,6]],dj4:[[0,0,23,10]],dj5:[[0,0,25,9]],lookUp0:[[0,0,6,4],[2,0,16,4],[13,0,25,7],[25,0,46,4],[43,0,55,4]],lookUp1:[[0,0,8,3],[5,0,17,6],[17,0,38,3],[36,0,45,3]],lookUp2:[[0,0,5,3],[2,0,14,7],[14,0,36,3],[32,0,44,3]],atk00:[[0,0,35,4]],atk01:[[0,0,40,1]],atk07:[[0,0,35,3]],up0:[[0,0,24,5]],up1:[[0,0,19,13]],up2:[[0,0,21,14]],up3:[[0,0,22,3]],up4:[[0,0,24,4]],down0:[[0,0,51,4]],down1:[[0,0,49,5]],down2:[[0,0,49,2]],down3:[[0,0,54,1]],down4:[[0,0,54,1]],hit0:[[0,0,20,4]],hit1:[[0,0,18,4]],hit2:[[0,0,17,5]],hit3:[[0,0,18,4]],death0:[[0,0,40,4]],sombra0:[[0,0,57,4]]},
  'amanha-azul':{idle0:[[0,0,29,5]],idle1:[[0,0,27,5]],idle2:[[0,0,29,5]],idle3:[[0,0,29,6]],idle4:[[0,0,29,6]],idle5:[[0,0,30,6]],run0:[[0,0,36,4]],run1:[[0,0,33,4]],run2:[[0,0,33,4]],run3:[[0,0,37,4]],run4:[[0,0,34,4]],run5:[[0,0,36,4]],run6:[[0,0,30,5]],run7:[[0,0,30,4]],run8:[[0,0,30,4]],run9:[[0,0,31,4]],run10:[[0,0,35,5]],run11:[[0,0,32,5]],jump0:[[0,0,36,4]],jump1:[[0,0,6,11],[6,0,28,8],[25,0,34,8]],jump2:[[8,0,29,11],[25,0,38,10],[0,0,8,13]],jump3:[[0,0,7,9],[4,0,16,12],[16,0,37,10],[34,0,46,10]],fall0:[[0,0,36,6]],fall1:[[0,0,25,8]],dj0:[[0,0,19,8]],dj1:[[0,0,18,4]],dj3:[[0,0,18,6]],dj4:[[0,0,23,10]],dj5:[[0,0,25,9]],lookUp0:[[0,0,6,4],[2,0,16,4],[13,0,25,7],[25,0,46,4],[43,0,55,4]],lookUp1:[[0,0,8,3],[5,0,17,6],[17,0,38,3],[36,0,45,3]],lookUp2:[[0,0,5,3],[2,0,14,7],[14,0,36,3],[32,0,44,3]],atk00:[[0,0,35,4]],atk01:[[0,0,40,1]],atk07:[[0,0,35,3]],up0:[[0,0,24,5]],up1:[[0,0,19,13]],up2:[[0,0,21,14]],up3:[[0,0,22,3]],up4:[[0,0,24,4]],down0:[[0,0,51,4]],down1:[[0,0,49,5]],down2:[[0,0,49,2]],down3:[[0,0,54,1]],down4:[[0,0,54,1]],hit0:[[0,0,20,4]],hit1:[[0,0,18,4]],hit2:[[0,0,17,5]],hit3:[[0,0,18,4]],death0:[[0,0,40,4]],sombra0:[[0,0,57,4]]},
  'amanha-prata':{idle0:[[0,0,29,5]],idle1:[[0,0,27,5]],idle2:[[0,0,29,5]],idle3:[[0,0,29,6]],idle4:[[0,0,29,6]],idle5:[[0,0,30,6]],run0:[[0,0,36,4]],run1:[[0,0,33,4]],run2:[[0,0,33,4]],run3:[[0,0,37,4]],run4:[[0,0,34,4]],run5:[[0,0,36,4]],run6:[[0,0,30,5]],run7:[[0,0,30,4]],run8:[[0,0,30,4]],run9:[[0,0,31,4]],run10:[[0,0,35,5]],run11:[[0,0,32,5]],jump0:[[0,0,36,4]],jump1:[[0,0,6,11],[6,0,28,8],[25,0,34,7]],jump2:[[7,0,29,11],[0,0,8,13],[29,0,35,8]],jump3:[[0,0,46,12]],fall0:[[0,0,36,6]],fall1:[[0,0,25,8]],dj0:[[0,0,19,8]],dj1:[[0,0,18,4]],dj3:[[0,0,18,6]],dj5:[[0,0,25,9]],lookUp0:[[0,0,6,4],[2,0,16,4],[13,0,25,7],[25,0,46,4],[43,0,55,4]],lookUp1:[[0,0,8,3],[5,0,17,6],[17,0,38,3],[36,0,45,3]],lookUp2:[[0,0,5,3],[2,0,14,7],[14,0,36,3],[32,0,44,3]],atk00:[[0,0,35,4]],atk01:[[0,0,40,1]],atk07:[[0,0,35,3]],up0:[[0,0,24,5]],up1:[[0,0,19,13]],up2:[[0,0,21,14]],up3:[[0,0,22,3]],up4:[[0,0,24,4]],down0:[[0,0,51,4]],down1:[[0,0,21,5],[21,0,42,5],[40,0,49,5]],down2:[[0,0,49,2]],down3:[[0,0,54,1]],down4:[[0,0,54,1]],hit0:[[0,0,20,4]],hit1:[[0,0,18,4]],hit2:[[0,0,17,5]],hit3:[[0,0,18,4]],death0:[[0,0,9,4],[10,0,31,4],[28,0,40,4],[0,0,1,4]],sombra0:[[0,0,57,4]],dj4:[[0,0,20,7],[0,0,16,8]]},
};

// ---------- o que é da conta ----------
// ÚNICO lugar que guarda a posse dos outfits. Hoje fica neste navegador; quando houver validação no servidor,
// só as funções daqui mudam. A compra (etapa 2) entra aqui como UMA operação: confere, debita e libera junto.
const Conta = {
  KEY: 'dawn_conta',
  erro: false, // a última leitura falhou (registro estragado)
  // modo de teste da Loja (js/loja-servico.js): Rubis e VIP de mentira, ligados só pelo painel ADMIN
  testeNovo: () => ({ on: false, rubis: 0, vip: null, testeUsado: false, promoUsada: false, falha: '', tx: {}, pend: {} }),
  ler() {
    let d = {};
    try { d = JSON.parse(Store.get(this.KEY) || '{}') || {}; this.erro = false; } catch (e) { this.erro = true; console.error('Conta: registro estragado', e); }
    return { outfits: Array.isArray(d.outfits) ? d.outfits : [], teste: Object.assign(this.testeNovo(), d.teste) };
  },
  // true = gravou mesmo
  gravar(d) { const j = JSON.stringify(d); Store.set(this.KEY, j); return Store.get(this.KEY) === j; },
  tem(id) { return this.ler().outfits.includes(id); },
  // só para teste (painel ADMIN)
  testeLiberar(on) { const d = this.ler(); d.outfits = on ? SKINS.map(s => s.id) : []; this.gravar(d); },
};

const Skins = {
  est: {}, filtro: 'todas', sel: '', _raf: 0,
  get(id) { return SKINS.find(s => s.id === id) || null; },
  // id do outfit se ele existe e é da classe; senão '' (visual padrão)
  key(cls, id) { const s = id && this.get(id); return s && s.cls === cls ? s.id : ''; },

  // baixa e recorta a prancha uma vez; promessa: true se deu certo. Se falhou, a próxima chamada tenta de novo
  carrega(id) {
    const s = this.get(id) || SKIN_FORMAS.find(x => x.id === id), e = this.est[id]; if (!s) return Promise.resolve(false);
    if (e && e.st !== 'erro') return e.p;
    const n = this.est[id] = { st: 'indo', F: null };
    n.p = Promise.all([Loader.img(s.src), s.efeito && Loader.img(s.efeito)]).then(([im, ef]) => {
      Loader.itens.delete(s.src); if (s.efeito) Loader.itens.delete(s.efeito);
      if (!im || (s.efeito && !ef)) throw new Error('não carregou ' + (im ? s.efeito : s.src));
      n.F = SKIN_HQ[id] ? Hero.cortaHQ(SKIN_HQ[id], im) : Hero.corta(s.cls, im, SKIN_TEXTO[id], SKIN_FOLGA[id]);
      for (const [a, i, j] of s.repete || []) n.F[a][i] = n.F[a][j];
      if (s.pe) for (const a in n.F) if (Array.isArray(n.F[a])) for (const q of n.F[a]) q.ay += s.pe;
      n.F.tam = s.tam || 1; n.F.fica = !!s.fica; // fica: o efeito pintado nos golpes não é apagado (o cabelo tem a mesma cor dele)
      // corte: matiz [de, até] do corte pintado, que ganha a cor do anel (Hero.golpeAnel); marca os quadros que têm corte
      if (s.corte) for (const [a, i0] of [['atk0', 2], ['up', 1], ['down', 2]]) n.F[a].forEach((q, i) => { if (i >= i0) q.ef = s.corte; });
      if (ef) this.marca(s, n.F, Hero.corta(s.cls, ef, null, SKIN_FOLGA[id]));
      n.F.brilho = s.brilho;
      n.st = 'ok';
      this.pintaRetratos(); return true;
    }).catch(err => { n.st = 'erro'; n.t = Date.now(); console.error('Outfit ' + (s.nome || id) + ':', err.message); this.render(); return false; });
    return n.p;
  },
  // efeito: segunda imagem, na mesma grade, que marca onde está a magia pintada nos golpes. Para arte em que a roupa tem a cor
  // da magia e a conta por cor (Hero.mascara) erra. É só essa parte que ganha a cor do anel e que some na pose das skills
  marca(s, F, E) {
    for (const a of ['atk0', 'up', 'down']) F[a].forEach((q, i) => {
      const d = E[a][i].cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, q.w, q.h).data, m = new Uint8Array(q.w * q.h);
      let tem = false; for (let p = 0; p < m.length; p++) if (d[p * 4 + 3] > 70) { m[p] = 1; tem = true; }
      q.marca = m; if (tem) { q.ef = [0, 360]; q._corte = m; }
    });
    F._mao = Object.assign({}, Hero.maoDe(F, s.cls), { fwd: Hero.MAO[s.cls].fwd }); // para frente a magia sai da mão, não da explosão no chão
  },
  // quadros do outfit, ou null enquanto ele não chegou (aí sai o visual padrão, sempre com aviso na tela)
  anim(id) {
    const e = this.est[id];
    if (e) return e.F;
    this.avisa(id); return null;
  },
  // quadros da forma, se quem está em cena está transformado e o outfit tem uma; senão null (fica o visual normal do
  // outfit, também enquanto a prancha da forma baixa). No PVP, S e CLS já são os do adversário na vez dele
  forma(id) {
    const s = this.get(id); if (!s || !s.formas || !Transform.active()) return null;
    const k = s.formas[S.transformLv || 0], e = this.est[k];
    if (e && e.F) return e.F;
    if (k && (!e || (e.st === 'erro' && Date.now() - e.t > 30000))) this.carregaForma(k, s);
    return null;
  },
  carregaForma(k, s) {
    const de = this.est[k];
    this.carrega(k).then(ok => { if (!ok && !de) UI.toast(`Uma transformação do outfit ${s.nome} não carregou. Mostrando o visual normal dele.`, 'warn'); });
  },
  // baixa as formas antes, em segundo plano, para a troca ser na hora
  adianta(id) { const s = this.get(id); for (const k of new Set((s && s.formas) || [])) if (!this.est[k]) this.carregaForma(k, s); },
  avisa(id) {
    const s = this.get(id); if (!s) return;
    if (typeof UI !== 'undefined' && Game.mode !== 'title') UI.toast(`Carregando o outfit ${s.nome}...`, 'info');
    this.carrega(id).then(ok => { if (!ok) UI.toast(`O outfit ${s.nome} não carregou. Mostrando o visual padrão.`, 'warn'); });
  },
  pintaRetratos() {
    document.querySelectorAll('canvas[data-por][data-out]').forEach(cv => Art.portrait(cv.getContext('2d'), cv.width, cv.dataset.por, cv.dataset.out));
    if (typeof UI !== 'undefined') { UI.drawPortraits(); UI.dirty = true; }
    if (typeof Corpo !== 'undefined') Corpo.render(true);
  },
  // entrou no jogo com um personagem
  entrou() {
    const k = this.key(CLS, S.outfit);
    if (k && !(this.est[k] && this.est[k].F)) { delete this.est[k]; this.avisa(k); }
    this.adianta(k);
    this.sel = k; this.render();
  },

  async equipa(id) {
    const s = this.get(id), slot = SLOT;
    if (id) {
      if (!s || s.cls !== CLS || !Conta.tem(id)) return;
      if (!await this.carrega(id)) { UI.toast(`O outfit ${s.nome} não carregou. Nada foi trocado.`, 'warn'); return; }
      if (SLOT !== slot || this.sel !== id) return; // trocou de personagem ou escolheu outro enquanto baixava
    }
    if ((S.outfit || '') === id) return this.render();
    S.outfit = id; this.adianta(id); writeSave(); Sfx.play('relic');
    this.pintaRetratos(); this.render();
  },
  clica(id) {
    this.sel = id; this.render();
    if (!id || Conta.tem(id)) return this.equipa(id);
    Sfx.play('ui'); this.carrega(id).then(() => this.render());
    UI.toast('Outfit bloqueado. Veja na Loja, em Outfits.', 'info');
  },

  // ---------- janela ----------
  monta() {
    const p = document.createElement('section');
    p.className = 'panel'; p.id = 'p-outfits'; p.dataset.pos = 'left:50%;top:92px;transform:translateX(-50%)';
    p.innerHTML = `
      <div class="ph"><span class="pico">✦</span><div class="ptitle"><small id="of-quem"></small>OUTFITS</div>
        <div class="pbtns"><button data-act="lock">🔓</button><button data-act="close">✕</button></div></div>
      <div class="pb of-pb">
        <div class="of-lado">
          <div class="of-filtros">${[['todas', 'Todas'], ['possuidas', 'Possuídas'], ['bloqueadas', 'Bloqueadas']].map(([k, n]) => `<button class="tab" data-f="${k}">${n}</button>`).join('')}</div>
          <div class="of-lista" id="of-lista"></div>
          <button class="sbtn of-padrao" id="of-padrao">Padrão</button>
        </div>
        <div class="of-prev"><canvas id="of-cv" width="440" height="360"></canvas><div class="of-erro" id="of-erro"></div><b id="of-nome"></b><small id="of-info"></small></div>
      </div>`;
    document.getElementById('p-perfil').parentNode.appendChild(p);
    DEFAULT_HIDDEN.push('p-outfits');
    p.addEventListener('click', e => {
      const f = e.target.closest('[data-f]'), c = e.target.closest('[data-skin]');
      if (f) { this.filtro = f.dataset.f; Sfx.play('ui'); this.render(); }
      else if (c) this.clica(c.dataset.skin);
      else if (e.target.closest('#of-padrao')) this.clica('');
    });
    const foto = document.getElementById('portrait');
    foto.title = 'Outfits'; foto.addEventListener('click', () => { this.abre(); Sfx.play('ui'); });
  },
  abre() {
    this.sel = this.key(CLS, S.outfit);
    if (!UI.visible('p-outfits')) UI.togglePanel('p-outfits'); else UI.front(document.getElementById('p-outfits'));
    this.render();
  },
  render() {
    const $ = id => document.getElementById(id);
    if (!$('p-outfits') || !UI.visible('p-outfits')) return;
    const eq = this.key(CLS, S.outfit), meus = SKINS.filter(s => s.cls === CLS);
    const L = meus.filter(s => this.filtro === 'todas' || Conta.tem(s.id) === (this.filtro === 'possuidas'));
    $('of-quem').textContent = `${(Slots.get() || {}).name || ''} · ${CLASSES[CLS].name}`;
    document.querySelectorAll('#p-outfits [data-f]').forEach(b => b.classList.toggle('on', b.dataset.f === this.filtro));
    $('of-lista').innerHTML = L.map(s => {
      const R = RARITIES[s.rar], tem = Conta.tem(s.id), on = s.id === eq, er = (this.est[s.id] || {}).st === 'erro';
      return `<button class="of-card ${tem || on ? '' : 'trava'} ${on ? 'eq' : ''} ${s.id === this.sel ? 'sel' : ''}" data-skin="${s.id}" style="--rc:${R.color}">
        <span class="of-foto"><img src="${Loader.fixo(s.mini)}" alt="" draggable="false">${tem || on ? '' : '<i>🔒</i>'}</span>
        <b>${s.nome}</b><em>${R.name}</em>
        <span class="of-st">${er ? 'Erro ao carregar' : on ? 'Equipada' : tem ? 'Possuída' : fmt(s.preco) + ' Rubis'}</span></button>`;
    }).join('') || `<div class="of-vazio">${this.filtro === 'possuidas' ? 'Nenhum outfit desta classe ainda.' : 'Nenhum outfit bloqueado.'}</div>`;
    $('of-lista').querySelectorAll('img').forEach(im => im.addEventListener('error', () => { im.parentNode.classList.add('falhou'); }));
    $('of-padrao').classList.toggle('gold', !eq);
    $('of-padrao').textContent = eq ? 'Padrão' : 'Padrão (em uso)';
    const s = this.get(this.sel), e = s && this.est[s.id];
    $('of-nome').textContent = s ? s.nome : 'Visual padrão';
    $('of-info').textContent = s ? RARITIES[s.rar].name + (s.fim ? ' · evento até ' + s.fim.split('-').reverse().join('/') : '') + (s.formas ? ' · muda com a aura' : '') : CLASSES[CLS].name;
    $('of-erro').textContent = !s ? '' : e && e.st === 'erro' ? 'A prancha deste outfit não carregou. Clique nele para tentar de novo.' : !e || e.st === 'indo' ? 'Carregando...' : '';
    if (s && !e) this.carrega(s.id).then(() => this.render());
    if (!this._raf) this._raf = requestAnimationFrame(t => this.corre(t));
  },
  // prévia grande: corrida em loop, no passo do jogo (12 quadros = 96 px, a RUN px por tique = 4 tiques por quadro)
  corre(t) {
    this._raf = 0;
    if (!UI.visible('p-outfits')) return;
    this._raf = requestAnimationFrame(n => this.corre(n));
    const cv = document.getElementById('of-cv'), c = cv.getContext('2d');
    const s = this.get(this.sel), F = s ? (this.est[s.id] || {}).F : Hero.anim(CLS, '');
    c.clearRect(0, 0, cv.width, cv.height); if (!F) return;
    const q = F.run[Math.floor(t / 1000 * 60 * RUN / (F.passo || 8)) % F.run.length], k = 3.1, x = cv.width / 2, y = cv.height - 34;
    c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(x, y + 2, 80, 11, 0, 0, Math.PI * 2); c.fill();
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(q.cv, x - q.ax * k, y - q.ay * k, q.w * k, q.h * k);
  },
};

// o resto do jogo (PVP, inventário do corpo) pergunta o outfit por aqui; ele fica no save do personagem
Outfits.of = () => S.outfit || '';
Skins.monta();
// personagens que já estão de outfit: a prancha entra no carregamento inicial
for (const sl of Slots.list) {
  let o = ''; try { o = (JSON.parse(Store.get(Slots.key(sl.id)) || '{}') || {}).outfit; } catch (e) { }
  const k = Skins.key(sl.cls, o); if (k) Loader.espera(Skins.carrega(k));
}
