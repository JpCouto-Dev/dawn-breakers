'use strict';
// ============================================================
//  Heróis (Andarilho, Arqueiro, Mago, Sacerdote)
//  Uma prancha por classe (img/herois/<classe>-v2.png, artes enviadas no Discord em 2026-12-15) é a única
//  fonte de tudo: animações, sombra, golpe solto (slash) e projétil (flecha). Aqui só tem o recorte: nenhum
//  pixel é recolorido, limpo ou redimensionado ao carregar. Enquanto a prancha não chega, nada é desenhado.
//  Unidade do desenho = meio pixel lógico; os pés ficam em y = 28.
// ============================================================
const Hero = {
  cache: {},
  zoom: 1, _hi: new WeakMap(),
  // tamanho na tela: 1 pixel da prancha = K meio-pixels (o boneco parado, ~86 px na prancha, fica da mesma altura
  // que tinha antes, ~67). Só muda o desenho: a caixa de colisão é outra coisa
  K: .78,
  // quadro do parado em que o boneco descansa (e o do retrato): o #05 do Sacerdote está de olhos abertos
  PAUSA: { sacerdote: 5 },
  SRC: { andarilho: 'img/herois/andarilho-v3.webp', arqueiro: 'img/herois/arqueiro-v3.webp', mago: 'img/herois/mago-v3.webp?v=2', sacerdote: 'img/herois/sacerdote-v3.webp' },
  // quadros: [x0, y0, x1, y1, ax, ay]; ax/ay = eixo do corpo e chão, contados do canto da caixa
  // solto: golpe para frente, cima e baixo; flecha para frente, cima e baixo (o Andarilho não atira)
  Q: {
    andarilho: {
      idle: [[367, 121, 462, 217, 51, 90], [534, 121, 629, 217, 51, 90], [701, 121, 796, 217, 51, 90], [868, 121, 963, 217, 51, 90], [1036, 121, 1130, 217, 51, 90], [1202, 121, 1297, 217, 52, 90]],
      run: [[358, 232, 466, 325, 62, 89], [526, 232, 637, 325, 62, 89], [695, 232, 805, 324, 61, 89], [859, 232, 974, 323, 64, 89], [1029, 232, 1139, 327, 61, 89], [1194, 232, 1306, 325, 62, 89], [1367, 231, 1471, 327, 56, 90], [1534, 232, 1637, 326, 56, 89], [1701, 232, 1801, 327, 56, 89], [1867, 232, 1969, 327, 57, 89], [2030, 231, 2137, 326, 61, 90], [2197, 231, 2304, 325, 61, 90]],
      jump: [[369, 344, 455, 438, 51, 89], [536, 338, 622, 435, 51, 95], [702, 335, 790, 430, 54, 98], [861, 336, 957, 430, 61, 97]],
      fall: [[356, 450, 454, 543, 63, 92], [531, 448, 624, 547, 53, 94], [693, 462, 789, 547, 59, 80]],
      dj: [[365, 557, 462, 655, 51, 94], [531, 561, 642, 653, 62, 90], [711, 567, 802, 654, 45, 84], [867, 559, 965, 651, 48, 92], [1030, 555, 1128, 658, 44, 96], [1195, 556, 1311, 657, 70, 95]],
      land: [[355, 684, 458, 765, 67, 76], [526, 680, 626, 765, 66, 80], [691, 686, 791, 765, 64, 74]],
      lookUp: [[365, 780, 463, 876, 53, 90], [540, 781, 632, 876, 45, 89], [710, 781, 803, 876, 42, 89]],
      lookDown: [[364, 897, 464, 985, 54, 83], [532, 901, 633, 985, 53, 79], [699, 903, 799, 985, 53, 77]],
      atk0: [[366, 1000, 463, 1095, 51, 89], [526, 1003, 634, 1094, 60, 86], [693, 1005, 813, 1094, 61, 84], [858, 1005, 986, 1094, 65, 84], [1022, 1006, 1158, 1094, 66, 83], [1191, 1006, 1325, 1094, 64, 83], [1368, 1004, 1482, 1094, 56, 85], [1536, 1001, 1633, 1095, 51, 88]],
      up: [[365, 1109, 462, 1205, 53, 90], [535, 1101, 643, 1205, 50, 98], [702, 1100, 813, 1204, 50, 99], [868, 1110, 969, 1204, 51, 89], [1034, 1110, 1131, 1204, 53, 89]],
      down: [[358, 1219, 463, 1314, 59, 90], [525, 1218, 643, 1311, 59, 91], [694, 1221, 815, 1314, 58, 88], [856, 1222, 974, 1314, 62, 87], [1024, 1222, 1136, 1314, 61, 87]],
      hit: [[368, 1329, 463, 1424, 50, 91], [535, 1329, 618, 1425, 50, 91], [706, 1328, 792, 1425, 46, 92], [872, 1329, 953, 1425, 47, 91]],
      death: [[371, 1438, 463, 1533, 39, 89], [537, 1455, 656, 1529, 48, 72], [699, 1470, 821, 1533, 53, 57], [866, 1471, 982, 1533, 53, 56], [1031, 1481, 1142, 1533, 56, 46], [1198, 1473, 1306, 1533, 56, 54]],
      sombra: [[366, 1548, 463, 1644, 52, 90]],
      solto: [[370, 1671, 466, 1734, 0, 0], [532, 1669, 633, 1735, 0, 0], [700, 1671, 800, 1737, 0, 0]],
    },
    arqueiro: {
      idle: [[376, 122, 471, 218, 35, 89], [542, 122, 638, 217, 36, 89], [710, 122, 805, 218, 35, 89], [877, 122, 979, 218, 35, 89], [1045, 122, 1154, 218, 35, 89], [1212, 122, 1306, 218, 35, 89]],
      run: [[355, 237, 469, 325, 65, 84], [527, 237, 640, 327, 62, 84], [692, 237, 807, 327, 64, 84], [862, 236, 969, 328, 62, 85], [1027, 237, 1136, 327, 64, 84], [1192, 238, 1304, 326, 66, 83], [1364, 237, 1477, 328, 61, 84], [1529, 237, 1642, 328, 63, 84], [1695, 236, 1802, 327, 63, 85], [1861, 237, 1971, 327, 64, 84], [2030, 236, 2138, 328, 63, 85], [2194, 237, 2305, 324, 66, 84]],
      jump: [[368, 345, 464, 438, 50, 88], [537, 340, 633, 435, 49, 93], [701, 337, 798, 430, 53, 96], [861, 338, 955, 431, 59, 95]],
      fall: [[357, 452, 453, 544, 60, 90], [530, 455, 624, 547, 50, 87], [691, 466, 789, 548, 59, 76]],
      dj: [[365, 560, 465, 654, 50, 91], [531, 562, 639, 661, 62, 89], [699, 567, 802, 656, 53, 84], [867, 560, 964, 651, 46, 91], [1030, 554, 1128, 658, 47, 97], [1194, 554, 1316, 657, 76, 97]],
      land: [[354, 687, 454, 765, 65, 73], [526, 682, 623, 765, 61, 78], [692, 689, 788, 766, 62, 71]],
      lookUp: [[365, 783, 465, 876, 46, 87], [539, 784, 635, 876, 39, 86], [709, 784, 803, 876, 36, 86]],
      lookDown: [[363, 899, 467, 985, 48, 81], [532, 902, 637, 985, 46, 78], [698, 905, 802, 986, 47, 75]],
      atk0: [[364, 1003, 465, 1095, 49, 86], [531, 1003, 644, 1094, 45, 86], [691, 1003, 808, 1094, 49, 86], [853, 1003, 974, 1094, 53, 86], [1019, 1004, 1174, 1094, 52, 85], [1184, 1004, 1345, 1094, 50, 85], [1371, 1004, 1468, 1095, 41, 85], [1536, 1004, 1637, 1095, 49, 85]],
      up: [[365, 1112, 465, 1205, 46, 87], [534, 1110, 640, 1205, 44, 89], [704, 1096, 793, 1204, 41, 103], [872, 1090, 961, 1205, 40, 109], [1034, 1112, 1134, 1204, 46, 87]],
      down: [[355, 1225, 470, 1312, 61, 84], [521, 1223, 637, 1313, 65, 86], [687, 1225, 812, 1319, 63, 84], [857, 1224, 990, 1330, 63, 85], [1021, 1224, 1132, 1321, 63, 85]],
      hit: [[365, 1333, 468, 1424, 46, 87], [533, 1334, 622, 1426, 45, 86], [702, 1334, 796, 1426, 43, 86], [867, 1333, 962, 1426, 45, 87]],
      death: [[370, 1439, 464, 1533, 37, 88], [535, 1454, 657, 1531, 43, 73], [699, 1469, 822, 1534, 46, 58], [865, 1467, 983, 1534, 47, 60], [1030, 1473, 1136, 1531, 50, 54], [1196, 1470, 1303, 1533, 51, 57]],
      sombra: [[364, 1552, 466, 1644, 47, 86]],
      solto: [[363, 1681, 468, 1731, 0, 0], [539, 1666, 622, 1747, 0, 0], [710, 1668, 789, 1745, 0, 0], [863, 1679, 968, 1731, 0, 0], [1045, 1667, 1123, 1743, 0, 0], [1211, 1669, 1291, 1745, 0, 0]],
    },
    mago: {
      idle: [[381, 124, 458, 218, 31, 87], [549, 124, 626, 219, 30, 87], [717, 124, 789, 218, 29, 87], [885, 124, 958, 218, 28, 87], [1051, 124, 1126, 218, 30, 87], [1216, 124, 1293, 219, 32, 87]],
      run: [[361, 235, 466, 328, 58, 86], [531, 235, 635, 328, 57, 86], [693, 235, 803, 327, 63, 86], [862, 235, 969, 326, 60, 86], [1030, 236, 1135, 330, 59, 85], [1197, 236, 1302, 328, 58, 85], [1364, 236, 1470, 330, 59, 85], [1530, 236, 1637, 329, 60, 85], [1698, 236, 1803, 329, 58, 85], [1864, 236, 1970, 330, 60, 85], [2028, 236, 2138, 329, 62, 85], [2198, 235, 2305, 328, 59, 86]],
      jump: [[371, 346, 467, 440, 50, 87], [539, 342, 635, 437, 49, 91], [704, 337, 804, 432, 52, 96], [863, 338, 970, 433, 59, 95]],
      fall: [[355, 452, 471, 546, 65, 90], [529, 456, 638, 550, 55, 86], [689, 465, 806, 550, 65, 77]],
      dj: [[365, 562, 464, 659, 46, 89], [529, 553, 637, 661, 50, 98], [696, 553, 804, 661, 50, 98], [854, 549, 977, 665, 58, 102], [1034, 549, 1135, 658, 47, 102], [1206, 550, 1294, 657, 41, 101]],
      land: [[354, 686, 470, 766, 68, 74], [526, 682, 635, 766, 68, 78], [692, 688, 795, 767, 65, 72]],
      lookUp: [[379, 783, 459, 876, 33, 87], [543, 785, 625, 876, 36, 85], [710, 786, 792, 876, 36, 84]],
      lookDown: [[378, 893, 459, 986, 34, 87], [546, 894, 631, 986, 33, 86], [711, 896, 798, 986, 35, 84]],
      atk0: [[375, 1002, 461, 1095, 37, 87], [528, 1005, 634, 1094, 59, 84], [694, 1007, 814, 1095, 62, 82], [859, 1006, 987, 1095, 63, 83], [1022, 1007, 1158, 1095, 66, 82], [1191, 1008, 1325, 1095, 64, 81], [1369, 1004, 1490, 1095, 53, 85], [1539, 1002, 1665, 1096, 47, 87]],
      up: [[377, 1112, 459, 1205, 35, 87], [538, 1107, 643, 1205, 41, 92], [706, 1107, 800, 1205, 40, 92], [874, 1107, 965, 1205, 39, 92], [1040, 1108, 1133, 1205, 41, 91]],
      down: [[358, 1221, 464, 1316, 59, 88], [527, 1219, 643, 1316, 58, 90], [694, 1223, 816, 1316, 57, 86], [857, 1223, 973, 1316, 63, 86], [1024, 1224, 1130, 1316, 62, 85]],
      hit: [[374, 1331, 463, 1424, 38, 89], [529, 1331, 619, 1426, 50, 89], [700, 1330, 790, 1426, 46, 90], [867, 1330, 954, 1427, 46, 90]],
      death: [[377, 1440, 459, 1533, 34, 87], [536, 1455, 639, 1530, 43, 72], [699, 1467, 810, 1533, 47, 60], [866, 1469, 973, 1533, 47, 58], [1030, 1472, 1142, 1533, 51, 55], [1196, 1470, 1307, 1533, 52, 57]],
      sombra: [[376, 1551, 460, 1644, 36, 87]],
      solto: [[375, 1671, 451, 1738, 0, 0], [544, 1665, 624, 1742, 0, 0], [710, 1668, 792, 1748, 0, 0], [862, 1675, 972, 1736, 0, 0], [1042, 1663, 1128, 1746, 0, 0], [1210, 1668, 1296, 1752, 0, 0]],
    },
    sacerdote: {
      idle: [[378, 123, 451, 218, 34, 88], [545, 123, 619, 218, 34, 88], [712, 124, 786, 218, 34, 87], [880, 123, 955, 218, 33, 88], [1047, 124, 1119, 219, 34, 87], [1214, 124, 1286, 218, 34, 87]],
      run: [[354, 235, 458, 328, 65, 86], [526, 235, 629, 327, 63, 86], [693, 235, 796, 326, 63, 86], [856, 235, 963, 326, 67, 86], [1021, 235, 1129, 329, 68, 86], [1191, 235, 1295, 328, 65, 86], [1361, 236, 1462, 329, 62, 85], [1530, 235, 1629, 328, 60, 86], [1697, 235, 1796, 329, 60, 86], [1861, 235, 1962, 329, 63, 86], [2024, 235, 2130, 329, 67, 86], [2196, 235, 2298, 327, 63, 86]],
      jump: [[371, 346, 454, 440, 50, 87], [539, 342, 621, 437, 49, 91], [704, 338, 788, 432, 52, 95], [862, 339, 955, 432, 61, 94]],
      fall: [[356, 453, 453, 546, 64, 89], [529, 458, 624, 549, 54, 84], [688, 467, 788, 550, 65, 75]],
      dj: [[365, 562, 459, 656, 55, 89], [529, 557, 637, 661, 64, 94], [696, 557, 804, 660, 65, 94], [859, 558, 969, 659, 69, 93], [1029, 560, 1131, 645, 64, 91], [1197, 563, 1298, 648, 63, 88]],
      land: [[354, 691, 455, 766, 67, 69], [526, 685, 624, 767, 65, 75], [692, 690, 789, 767, 63, 70]],
      lookUp: [[380, 783, 453, 876, 32, 87], [549, 783, 621, 876, 30, 87], [716, 782, 789, 876, 30, 88]],
      lookDown: [[380, 893, 452, 986, 32, 87], [546, 895, 621, 987, 33, 85], [712, 900, 788, 986, 34, 80]],
      atk0: [[375, 1003, 453, 1095, 39, 86], [528, 1007, 634, 1094, 59, 82], [694, 1009, 814, 1094, 61, 80], [858, 1008, 987, 1095, 65, 81], [1022, 1009, 1158, 1095, 66, 80], [1191, 1008, 1325, 1095, 64, 81], [1369, 1006, 1490, 1095, 53, 83], [1539, 1004, 1665, 1096, 48, 85]],
      up: [[374, 1112, 453, 1205, 38, 87], [541, 1102, 640, 1205, 38, 97], [707, 1103, 800, 1205, 39, 96], [874, 1105, 965, 1205, 39, 94], [1040, 1108, 1134, 1205, 41, 91]],
      down: [[364, 1221, 451, 1319, 54, 88], [526, 1229, 645, 1315, 60, 80], [693, 1214, 815, 1318, 65, 95], [857, 1214, 988, 1326, 63, 95], [1026, 1230, 1120, 1321, 60, 79]],
      hit: [[374, 1332, 454, 1424, 38, 88], [536, 1330, 618, 1426, 43, 90], [706, 1331, 789, 1426, 40, 89], [874, 1330, 953, 1426, 39, 90]],
      death: [[377, 1439, 451, 1533, 35, 88], [536, 1459, 638, 1530, 43, 68], [699, 1474, 811, 1533, 47, 53], [866, 1474, 975, 1533, 47, 53], [1030, 1481, 1137, 1533, 51, 46], [1196, 1477, 1304, 1532, 52, 50]],
      sombra: [[376, 1551, 453, 1644, 36, 87]],
      solto: [[375, 1667, 468, 1746, 0, 0], [540, 1663, 632, 1743, 0, 0], [709, 1670, 796, 1750, 0, 0], [854, 1667, 978, 1745, 0, 0], [1039, 1659, 1130, 1751, 0, 0], [1206, 1663, 1299, 1752, 0, 0]],
    },
  },
  // prancha em alta (arte do satochato, 2026-12-29): dn = pixels da imagem por pixel da grade antiga. Quadros: [x, y, w, h] na
  // imagem e [ax, ay] na medida antiga; h/ay, tamanho e posição em cena não mudam, só a nitidez. A metade de baixo da imagem
  // (a partir de MASC) marca a magia, no alfa: 128 = ganha a cor do anel; 255 = também some na pose das skills.
  // mao: de onde sai a magia, igual ao da prancha antiga (Hero.maoDe). Q.mago continua valendo para os outfits do Mago. O parado #00 repete o #05 (o #00 da arte tem outra pose e dava um pulo). A corrida pula o #04 da arte: nele a mão solta o cajado
  HQ: {
    mago: { dn: 2, mao: { fwd: [12.48, -6.28], up: [6.24, -2.38], down: [6.24, -1.6] }, MASC: 1214, Q: {
      idle: [[744, 220, 148, 176, 28.1, 83], [594, 220, 148, 176, 26.6, 83.5], [1908, 220, 140, 174, 25.6, 83], [2050, 220, 138, 174, 24.6, 83], [2190, 220, 140, 174, 26.6, 83], [744, 220, 148, 176, 28.1, 83]],
      run: [[1236, 402, 204, 172, 54.6, 81.5], [1228, 578, 204, 170, 54.1, 82], [0, 752, 214, 168, 60.1, 82], [776, 752, 210, 166, 56.6, 81.5], [1442, 402, 206, 172, 55.1, 81.5], [208, 402, 204, 174, 55.1, 81.5], [1650, 402, 206, 172, 56.1, 81.5], [1858, 402, 204, 172, 54.1, 81.5], [414, 402, 206, 174, 56.6, 81.5], [2064, 402, 214, 172, 58.6, 81.5], [1434, 578, 208, 170, 55.6, 81.5]],
      lookUp: [[0, 578, 152, 172, 29.6, 83], [216, 752, 156, 168, 31.6, 80.5], [1330, 752, 158, 164, 32.6, 79.5]],
      lookDown: [[154, 578, 154, 172, 30.6, 83], [1644, 578, 164, 170, 29.6, 82], [988, 752, 166, 166, 31.1, 79.5]],
      jump: [[894, 220, 186, 176, 46.3, 83.5], [1082, 220, 186, 176, 45.3, 87.5], [398, 220, 194, 178, 48.8, 92.5], [1270, 220, 208, 176, 55.3, 91.5]],
      dj: [[1870, 0, 182, 180, 41.6, 86], [232, 0, 198, 202, 45.1, 95], [618, 0, 200, 200, 46.6, 94.5], [0, 0, 230, 218, 54.1, 98.5], [432, 0, 184, 202, 41.6, 98.5], [820, 0, 172, 200, 37.6, 97.5]],
      fall: [[1480, 220, 224, 176, 61.1, 86.5], [622, 402, 214, 174, 51.6, 82.5], [682, 922, 228, 156, 61.6, 73.5]],
      land: [[1288, 922, 226, 146, 64.6, 70], [912, 922, 212, 156, 65.1, 75], [1516, 922, 198, 144, 62.1, 68.5]],
      atk0: [[838, 402, 156, 174, 33.3, 83.5], [1490, 752, 196, 164, 55.3, 80], [1930, 752, 224, 162, 58.3, 78.5], [1688, 752, 240, 164, 59.8, 79], [0, 922, 258, 162, 61.8, 78], [260, 922, 254, 162, 60.8, 78], [374, 752, 226, 168, 49.3, 81.5], [996, 402, 238, 174, 43.3, 83.5]],
      up: [[310, 578, 150, 172, 30.8, 83.5], [1162, 0, 194, 182, 37.3, 88], [1358, 0, 172, 182, 36.3, 88], [1532, 0, 164, 182, 34.8, 88], [2054, 0, 172, 180, 37.3, 88]],
      down: [[1706, 220, 200, 176, 55.3, 84.5], [0, 220, 218, 180, 54.8, 86.5], [462, 578, 226, 172, 52.8, 82.5], [1810, 578, 218, 170, 59.3, 82], [690, 578, 198, 172, 58.3, 82]],
      hit: [[890, 578, 174, 172, 34.8, 85], [994, 0, 166, 184, 46.3, 89.5], [220, 220, 176, 180, 43.3, 87.5], [1698, 0, 170, 182, 42.3, 87.5]],
      sombra: [[2030, 578, 156, 170, 32.8, 83]],
      death: [[1066, 578, 160, 172, 30.6, 84], [1716, 922, 204, 142, 40.1, 68.5], [2076, 922, 218, 130, 43.1, 56], [0, 1086, 212, 126, 44.1, 54.5], [650, 1086, 220, 120, 47.1, 51.5], [214, 1086, 212, 126, 48.6, 54]],
      solto: [[1922, 922, 152, 134, 0, 0], [1126, 922, 160, 154, 0, 0], [516, 922, 164, 160, 0, 0], [428, 1086, 220, 122, 0, 0], [1156, 752, 172, 166, 0, 0], [602, 752, 172, 168, 0, 0]],
    } },
    // Sacerdote em alta (arte do satochato, 2026-12-30): corrida de 10 quadros, duas passadas. skill: quadro da pose das skills
    // (no ar, o livro erguido do golpe para baixo). ouro: magia dourada, clara demais para medir a cor do anel só pelo brilho.
    // Q.sacerdote continua valendo para os outfits dele
    sacerdote: { dn: 2, passo: 5, mao: { fwd: [20, -5], up: [15.99, -12.91], down: [15.6, 2.3] }, skill: { atk0: [0, 0, 3, 3, 3, 3, 3, 0], up: Array(5).fill(['down', 0]) }, ouro: true, MASC: 1040, Q: {
      idle: [[784, 208, 130, 172, 31.1, 81.5], [916, 208, 132, 172, 30.1, 81.5], [1050, 208, 134, 172, 30.6, 81.5], [1186, 208, 132, 172, 29.6, 81.5], [1320, 208, 130, 172, 31.1, 81.5], [1452, 208, 130, 172, 31.1, 81.5]],
      run: [[1138, 560, 192, 164, 59.6, 80], [1086, 388, 196, 168, 61.6, 80], [0, 388, 184, 170, 56.1, 80], [186, 388, 188, 170, 59.1, 80], [1284, 388, 186, 168, 56.6, 80], [386, 560, 192, 166, 59.6, 80], [580, 560, 194, 166, 61.6, 79.5], [1472, 388, 182, 168, 56.1, 79.5], [376, 388, 190, 170, 58.6, 80], [568, 388, 200, 170, 63.6, 80]],
      lookUp: [[1656, 388, 130, 168, 28.1, 81.5], [1788, 388, 132, 168, 26.6, 81.5], [1584, 208, 132, 172, 26.1, 83]],
      lookDown: [[1922, 388, 130, 168, 28.1, 81], [1332, 560, 138, 164, 29.6, 78.5], [1814, 730, 138, 152, 30.6, 73]],
      jump: [[1718, 208, 152, 172, 46.3, 81.5], [492, 208, 152, 174, 45.8, 86], [1872, 208, 156, 172, 48.8, 90], [770, 388, 172, 170, 56.8, 89]],
      dj: [[2030, 208, 174, 172, 51.1, 84], [250, 0, 198, 190, 59.6, 89.5], [1042, 0, 198, 186, 61.6, 88.5], [1242, 0, 202, 184, 65.1, 88], [2180, 730, 192, 150, 60.6, 86], [1136, 730, 190, 154, 59.6, 82.5]],
      fall: [[776, 560, 182, 166, 60.6, 83], [1472, 560, 178, 164, 51.1, 78.5], [0, 890, 188, 148, 61.6, 69.5]],
      land: [[378, 890, 188, 138, 63.6, 66], [190, 890, 186, 146, 61.6, 70], [568, 890, 182, 134, 60.1, 63.5]],
      atk0: [[2054, 388, 140, 168, 35.8, 81], [0, 730, 198, 158, 55.3, 76.5], [1328, 730, 224, 154, 57.3, 75], [388, 730, 240, 156, 61.3, 75.5], [1554, 730, 258, 154, 62.3, 74.5], [630, 730, 254, 156, 60.8, 75], [1652, 560, 228, 160, 49.8, 78], [0, 560, 238, 168, 44.8, 80]],
      up: [[240, 560, 144, 168, 34.3, 81.5], [450, 0, 186, 190, 34.8, 92.5], [638, 0, 172, 190, 35.8, 92], [1446, 0, 166, 184, 34.8, 89.5], [1960, 0, 172, 180, 37.3, 87.5]],
      down: [[1798, 0, 160, 182, 50.8, 84.5], [1954, 730, 224, 152, 56.8, 73.5], [812, 0, 228, 190, 60.8, 89.5], [0, 0, 248, 206, 59.3, 90], [960, 560, 176, 166, 56.8, 74.5]],
      hit: [[2206, 208, 148, 172, 34.8, 84.5], [0, 208, 150, 178, 39.3, 86], [152, 208, 150, 178, 35.8, 86], [2134, 0, 146, 180, 35.8, 86.5]],
      sombra: [[944, 388, 140, 170, 32.3, 83]],
      death: [[646, 208, 136, 174, 31.6, 84.5], [752, 890, 192, 128, 40.1, 64], [946, 890, 212, 106, 43.6, 49.5], [1160, 890, 206, 104, 44.1, 49.5], [1570, 890, 200, 88, 47.1, 41.5], [1368, 890, 200, 98, 48.1, 46.5]],
      solto: [[200, 730, 186, 158, 0, 0], [1882, 560, 184, 160, 0, 0], [2068, 560, 174, 160, 0, 0], [886, 730, 248, 156, 0, 0], [1614, 0, 182, 184, 0, 0], [304, 208, 186, 178, 0, 0]],
    } },
    // Arqueiro em alta (arte do satochato, 2026-12-30). skill: a pose das skills fica no arco puxado, sem a flecha voando.
    // ouro com número = o quanto escurece o efeito, quase todo branco, para a cor do anel aparecer. Q.arqueiro segue nos outfits
    arqueiro: { dn: 2, passo: 5, skill: { atk0: [0, 1, 2, 2, 2, 2, 6, 7], up: [0, 1, 2, 2, 4] }, ouro: 2.2, rosto: [7, 1], MASC: 1172, Q: {
      idle: [[1416, 0, 176, 178, 32.1, 85.5], [1594, 0, 178, 178, 32.1, 85.5], [1774, 0, 176, 178, 31.6, 85.5], [0, 216, 188, 176, 31.1, 85], [1952, 0, 204, 178, 32.1, 85.5], [2158, 0, 176, 178, 32.1, 85.5]],
      run: [[1298, 740, 210, 162, 62.6, 80], [370, 568, 198, 168, 59.1, 81], [344, 394, 204, 170, 60.1, 81.5], [550, 394, 198, 170, 58.1, 81.5], [570, 568, 204, 168, 60.1, 80.5], [1510, 740, 210, 162, 62.6, 80], [776, 568, 198, 168, 59.1, 81], [750, 394, 204, 170, 60.1, 81.5], [956, 394, 198, 170, 58.1, 81.5], [680, 740, 204, 166, 60.1, 80.5]],
      lookUp: [[1538, 216, 186, 172, 42.6, 84], [1156, 394, 176, 170, 35.1, 82.5], [1334, 394, 176, 170, 33.1, 82]],
      lookDown: [[2106, 740, 194, 158, 43.6, 77.5], [160, 910, 198, 152, 42.6, 74.5], [1048, 910, 194, 148, 43.1, 71.5]],
      jump: [[944, 216, 180, 174, 46.8, 85], [190, 216, 180, 176, 45.8, 89.5], [372, 216, 180, 176, 45.8, 94.5], [1726, 216, 176, 172, 55.8, 92]],
      dj: [[554, 216, 188, 176, 46.6, 87.5], [998, 0, 204, 184, 58.6, 85.5], [886, 740, 190, 164, 49.1, 80], [976, 568, 178, 168, 42.1, 87.5], [586, 0, 180, 194, 42.6, 93.5], [768, 0, 228, 192, 71.6, 93.5]],
      fall: [[1512, 394, 180, 170, 56.6, 86.5], [1904, 216, 174, 172, 46.1, 83.5], [864, 910, 182, 150, 55.6, 73]],
      land: [[1244, 910, 186, 142, 61.1, 69.5], [360, 910, 182, 152, 57.6, 74], [1664, 910, 180, 140, 59.1, 67.5]],
      atk0: [[1694, 394, 188, 170, 44.8, 82], [1156, 568, 214, 168, 41.8, 82], [1372, 568, 220, 168, 45.3, 82], [1594, 568, 220, 168, 45.3, 82], [1816, 568, 294, 168, 47.8, 82], [0, 740, 308, 168, 45.8, 82], [310, 740, 178, 168, 36.8, 82], [1884, 394, 188, 170, 45.3, 82]],
      up: [[2080, 216, 186, 172, 42.3, 84], [744, 216, 198, 176, 39.8, 85.5], [166, 0, 164, 204, 37.3, 100], [0, 0, 164, 214, 36.8, 105], [2074, 394, 186, 170, 42.3, 83]],
      down: [[1722, 740, 214, 162, 56.8, 80.5], [1078, 740, 218, 164, 61.3, 82], [1126, 216, 234, 174, 59.3, 80.5], [332, 0, 252, 198, 59.8, 81], [1204, 0, 210, 180, 59.8, 81.5]],
      hit: [[0, 568, 192, 170, 42.3, 83.5], [0, 394, 164, 172, 41.3, 83], [194, 568, 174, 170, 39.8, 83], [166, 394, 176, 172, 41.3, 83]],
      sombra: [[490, 740, 188, 168, 42.8, 82.5]],
      death: [[1362, 216, 174, 174, 34.1, 84], [1432, 910, 230, 142, 39.1, 70], [2070, 910, 232, 116, 42.6, 54], [1846, 910, 222, 122, 43.6, 56.5], [212, 1066, 200, 102, 46.6, 49.5], [414, 1066, 200, 102, 46.6, 49.5]],
      solto: [[616, 1066, 210, 100, 0, 0], [1938, 740, 166, 162, 0, 0], [0, 910, 158, 154, 0, 0], [0, 1066, 210, 104, 0, 0], [544, 910, 156, 152, 0, 0], [702, 910, 160, 152, 0, 0]],
    } },
    // Guerreiro em alta (arte do satochato, 2026-12-30). Os golpes já vêm sem o rastro pintado (Hero.slash desenha o corte);
    // corte = os dois quadros com o rastro, só para a pose das skills. Q.andarilho segue nos outfits
    andarilho: { dn: 2, passo: 4, skill: { atk0: [0, 1, 2, 3, ['corte', 0], ['corte', 0], 6, 7], up: [0, 1, ['corte', 1], 3, 4] }, ouro: 1.6, rosto: [3, 9], MASC: 1052, Q: {
      idle: [[2096, 0, 176, 178, 48.1, 86.5], [1120, 0, 176, 180, 47.1, 86.5], [0, 198, 176, 178, 47.6, 86], [178, 198, 178, 178, 47.6, 86], [358, 198, 174, 178, 47.6, 86.5], [1298, 0, 176, 180, 48.1, 86.5]],
      run: [[852, 556, 214, 170, 60.1, 86], [0, 556, 212, 172, 58.6, 85.5], [1634, 198, 186, 176, 52.1, 86], [534, 198, 190, 178, 53.6, 86], [1822, 198, 192, 176, 52.6, 86], [214, 556, 208, 172, 58.6, 85.5], [424, 556, 212, 172, 58.6, 85.5], [2016, 198, 186, 176, 52.1, 86], [726, 198, 196, 178, 53.1, 86], [2204, 198, 192, 176, 52.6, 86]],
      lookUp: [[924, 198, 180, 178, 49.1, 86.5], [1106, 198, 172, 178, 41.6, 86], [0, 378, 172, 176, 39.1, 85.5]],
      lookDown: [[926, 730, 186, 162, 50.1, 79.5], [1540, 730, 190, 156, 49.6, 76], [188, 898, 188, 150, 49.6, 73.5]],
      jump: [[1260, 378, 158, 174, 47.8, 86], [1476, 0, 158, 180, 46.8, 91.5], [174, 378, 162, 176, 50.8, 95], [1420, 378, 178, 174, 57.3, 93.5]],
      dj: [[936, 0, 182, 184, 47.6, 90.5], [1494, 556, 206, 168, 57.6, 86], [1114, 730, 166, 162, 41.1, 80.5], [1702, 556, 178, 168, 44.1, 87.5], [368, 0, 180, 192, 40.1, 92], [702, 0, 232, 188, 65.6, 91.5]],
      fall: [[1600, 378, 182, 174, 59.1, 89], [1732, 730, 178, 156, 55.6, 76], [1912, 730, 178, 156, 55.6, 76]],
      land: [[378, 898, 192, 148, 63.6, 72], [2092, 730, 188, 156, 62.6, 76], [0, 898, 186, 152, 60.1, 70]],
      atk0: [[338, 378, 180, 176, 47.8, 85], [1882, 556, 202, 168, 55.8, 82.5], [216, 730, 220, 164, 56.8, 80.5], [438, 730, 242, 164, 61.8, 80], [682, 730, 242, 164, 61.8, 80], [2086, 556, 214, 166, 52.8, 81], [0, 730, 214, 166, 52.8, 81], [1784, 378, 180, 174, 47.3, 84]],
      up: [[1280, 198, 180, 178, 49.3, 86.5], [550, 0, 150, 192, 46.8, 93.5], [0, 0, 156, 196, 46.8, 95.5], [1966, 378, 190, 174, 47.8, 85], [520, 378, 180, 176, 49.3, 85.5]],
      down: [[702, 378, 196, 176, 55.8, 86.5], [2158, 378, 196, 174, 55.3, 88], [638, 556, 212, 172, 54.3, 84.5], [1068, 556, 212, 170, 58.8, 83.5], [1282, 556, 210, 170, 57.8, 83]],
      hit: [[900, 378, 176, 176, 46.3, 87], [1636, 0, 150, 180, 45.8, 88], [1788, 0, 158, 180, 42.3, 88.5], [1948, 0, 146, 180, 42.8, 88]],
      sombra: [[1078, 378, 180, 176, 48.3, 86]],
      death: [[1462, 198, 170, 178, 35.1, 85.5], [572, 898, 224, 136, 44.6, 68.5], [1398, 898, 230, 114, 49.1, 53.5], [1630, 898, 218, 110, 49.6, 52], [2056, 898, 208, 90, 52.6, 42], [1850, 898, 204, 106, 53.1, 50]],
      solto: [[1204, 898, 192, 126, 0, 0], [798, 898, 202, 132, 0, 0], [1002, 898, 200, 132, 0, 0]],
      corte: [[1282, 730, 256, 162, 61.8, 79.5], [158, 0, 208, 196, 46.8, 95.5]],
    } },
  },
  SOLTO: ['slash', 'slash_up', 'slash_down', 'arrow', 'arrow_up', 'arrow_down'],

  load() {
    for (const cls in this.SRC) {
      Loader.usa(this.SRC[cls], im => { this.build(cls, im); this.pronto(cls); });
    }
  },
  build(cls, im) { this.cache['anim:' + cls] = this.HQ[cls] ? this.cortaHQ(this.HQ[cls], im) : this.corta(cls, im); },
  // rosto: [x a partir do eixo, y] do recorte do retrato, para arte com algo acima da cabeça (asas)
  // esc: quadros em que a arte veio maior que o parado (1.05 = 5% maior), por animação; saem do mesmo tamanho dos outros
  // dash: [animação, quadro] da pose do dash (sem ele, a do pulo). rastro: força da cópia transparente atrás no dash (padrão .3)
  // respira: o parado inteiro é uma respiração em loop, com esse tanto de tiques por quadro (ver quieto)
  cortaHQ({ dn: DN, MASC, Q, mao, passo, skill, ouro, esc, dash, rastro, respira, rosto = [0, 3] }, im) {
    const out = {}, ler = (x, y, w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, x, y, w, h, 0, 0, w, h); return cv; };
    for (const a in Q) out[a] = Q[a].map(([x, y, w, h, ax, ay], i) => {
      const e = (esc && esc[a] && esc[a][i]) || 1, dn = DN * e; ax /= e; ay /= e;
      const cv = ler(x, y, w, h), d = ler(x, y + MASC, w, h).getContext('2d').getImageData(0, 0, w, h).data, azul = new Uint8Array(w * h), marca = new Uint8Array(w * h);
      for (let p = 0; p < azul.length; p++) { const k = d[p * 4 + 3]; if (k > 60) azul[p] = 1; if (k > 200) marca[p] = 1; }
      cv.dn = dn; return { cv, ax, ay, w: w / dn, h: h / dn, azul, marca, ouro, rosto };
    });
    out.solto.forEach((q, i) => { out[this.SOLTO[i]] = q; });
    for (const a in skill) out[a].forEach((q, i) => { const n = skill[a][i]; q.pose = n.length ? out[n[0]][n[1]] : out[a][n]; }); // pose das skills: outro quadro (Hero.corpo)
    if (dash) out.pdash = out[dash[0]][dash[1]];
    out._mao = mao; out.passo = passo; out.rastro = rastro; out.respira = respira; return out;
  },
  // recorta uma prancha na grade da classe (a padrão ou a de um outfit, js/skins.js). texto = pedaços de cada
  // quadro em que aparece a etiqueta da prancha, deixados de fora. folga = quanto alargar a caixa de um quadro
  // ([esq, cima, dir, baixo]), para arte maior que a padrão: os pés e o eixo continuam no mesmo lugar
  corta(cls, im, texto, folga) {
    const out = {};
    for (const a in this.Q[cls]) out[a] = this.Q[cls][a].map(([x0, y0, x1, y1, ax, ay], i) => {
      const m = folga && folga[a + i]; if (m) { x0 -= m[0]; y0 -= m[1]; x1 += m[2]; y1 += m[3]; ax += m[0]; ay += m[1]; }
      const w = x1 - x0, h = y1 - y0, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d'); g.drawImage(im, x0, y0, w, h, 0, 0, w, h);
      for (const [a0, b0, a1, b1] of (texto && texto[a + i]) || []) g.clearRect(a0, b0, a1 - a0, b1 - b0);
      return { cv, ax, ay, w, h };
    });
    out.solto.forEach((q, i) => { out[this.SOLTO[i]] = q; });
    return out;
  },
  // retratos que já tinham sido desenhados vazios
  pronto(cls) {
    document.querySelectorAll('canvas[data-por="' + cls + '"]').forEach(cv => Art.portrait(cv.getContext('2d'), cv.width, cls, cv.dataset.out || ''));
    if (typeof UI !== 'undefined') { if (typeof CLS !== 'undefined' && CLS === cls && UI.drawPortraits) UI.drawPortraits(); UI.dirty = true; }
  },
  hasAnim(cls) { return !!this.cache['anim:' + cls]; },
  // quadros da classe com o outfit (sem informar: o do personagem atual, se for a classe dele)
  anim(cls, out) {
    const cena = out === undefined; if (cena) out = cls === CLS ? Outfits.of() : ''; // em cena: a transformação pode trocar a prancha
    if (out && out[0] === '#') return (typeof Tinta !== 'undefined' && Tinta.anim(cls, out)) || this.cache['anim:' + cls] || null; // cores do Estilista (js/tinta.js)
    const k = typeof Skins !== 'undefined' && Skins.key(cls, out);
    return (k && ((cena && Skins.forma(k)) || Skins.anim(k))) || this.cache['anim:' + cls] || null;
  },

  // ---------- efeito desenhado nos quadros do golpe (pedido do satochato, 2026-12-18) ----------
  // Os quadros do golpe (do personagem e de cada outfit) vêm com o efeito pintado junto: meia-lua, luz, onda, disparo.
  // Efeito = pixel claro com uma cor que não existe no corpo do boneco parado/correndo/pulando (paleta tirada dessas
  // poses, por prancha). Guerreiro: o corte de verdade é desenhado à parte (Hero.slash, na cor do anel), então o pintado
  // sai. Outras classes: com anel, o pintado ganha a cor do anel; sem anel fica como veio.
  efeito(F) {
    if (!F) return null; if (F._ef) return F._ef;
    // quantos px de cada cor (5 bits por canal) aparecem por quadro nas poses do corpo e nos golpes
    const conta = Ls => { const M = new Map(); let nf = 0;
      for (const L of Ls) for (const q of (F[L] || [])) { if (!q || !q.cv) continue; nf++;
        const d = q.cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, q.cv.width, q.cv.height).data;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 60) { const k = (d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | (d[i + 2] >> 3); M.set(k, (M.get(k) || 0) + 1); } }
      for (const [k, n] of M) M.set(k, n / Math.max(1, nf)); return M; };
    const corpo = conta(['idle', 'run', 'jump', 'fall', 'land']), golpe = conta(['atk0', 'up', 'down']);
    const viz = (M, k) => { let t = 0; const R0 = k >> 10, G0 = k >> 5 & 31, B0 = k & 31;
      for (let dr = -1; dr <= 1; dr++) for (let dg = -1; dg <= 1; dg++) for (let db = -1; db <= 1; db++) { const R = R0 + dr, G = G0 + dg, B = B0 + db; if (R >= 0 && G >= 0 && B >= 0 && R < 32 && G < 32 && B < 32) t += M.get(R << 10 | G << 5 | B) || 0; } return t; };
    const C = new Map();
    // 2 = cor que não existe no corpo (efeito com certeza); 1 = cor do corpo que aparece muito mais nos golpes
    return (F._ef = (r, g, b) => {
      if (Math.max(r, g, b) < 90) return 0;
      const k = (r >> 3) << 10 | (g >> 3) << 5 | (b >> 3); let t = C.get(k);
      if (t === undefined) { const c = viz(corpo, k), a = viz(golpe, k); t = c < .5 ? 2 : a > 1.6 * c + 2 ? 1 : 0; C.set(k, t); }
      return t;
    });
  },
  // máscara do efeito num quadro: certo (2) entra; a cor dúbia (1) entra se for semitransparente (brilho) ou estiver
  // ligada a um efeito certo; no Guerreiro também o miolo claro do corte (até 4 px do efeito achado)
  mascara(q, F, cls) {
    if (q.marca) return { m: q.marca, d: q.cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, q.cv.width, q.cv.height).data, w: q.cv.width, h: q.cv.height }; // arte que já traz o efeito marcado (cortaHQ e js/skins.js)
    const ef = this.efeito(F), w = q.cv.width, h = q.cv.height, N = w * h, m = new Uint8Array(N), t = new Uint8Array(N);
    const d = q.cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, st = [];
    for (let p = 0; p < N; p++) { const i = p * 4; if (!d[i + 3]) continue; const e = ef(d[i], d[i + 1], d[i + 2]); t[p] = e; if (e === 2 || (e === 1 && d[i + 3] < 250)) { m[p] = 1; st.push(p); }
      // Guerreiro: o brilho claro e sem cor do corte (semitransparente) também, mesmo com a cor da armadura
      else if (cls === 'andarilho' && d[i + 3] < 250) { const v = Math.max(d[i], d[i + 1], d[i + 2]), s = v ? (v - Math.min(d[i], d[i + 1], d[i + 2])) / v : 0; if (s < .22 && v > 150) { m[p] = 1; st.push(p); } } }
    while (st.length) { const p = st.pop(), x = p % w; for (const k of [p - 1, p + 1, p - w, p + w, p - w - 1, p - w + 1, p + w - 1, p + w + 1]) if (k >= 0 && k < N && !m[k] && t[k] === 1 && Math.abs((k % w) - x) <= 1) { m[k] = 1; st.push(k); } }
    if (cls === 'andarilho') {
      let z = m.slice();
      for (let it = 0; it < 4; it++) { const z2 = z.slice(); for (let p = 0; p < N; p++) if (z[p]) { const x = p % w; for (const k of [p - 1, p + 1, p - w, p + w]) if (k >= 0 && k < N && Math.abs((k % w) - x) <= 1) z2[k] = 1; } z = z2; }
      for (let p = 0; p < N; p++) if (z[p] && !m[p]) { const i = p * 4, v = Math.max(d[i], d[i + 1], d[i + 2]), s = v ? (v - Math.min(d[i], d[i + 1], d[i + 2])) / v : 0; if (d[i + 3] && s < .22 && v > 150) m[p] = 2; }
    }
    return { m, d, w, h };
  },
  // outfit com 'fica' (pedido do satochato, 2026-12-18): o corte pintado continua no boneco e, com anel, ganha a cor do
  // anel, no mesmo degradê do corte solto (deAnel). Só nos quadros marcados com q.ef (corte em js/skins.js).
  // O cabelo/roupa têm cor parecida com a do corte: vale só a mancha grande à frente do corpo e o que está colado nela
  golpeAnel(q, F) {
    const r = typeof Rings !== 'undefined' && Rings.equipped(); if (!q.ef || !r || !StaffOrb.PAL[r.el]) return q;
    const C = q._golpe || (q._golpe = {}); if (C[r.el]) return C[r.el];
    try {
      const { d, w, h } = this.mascara(q, F, ''), m = q._corte || (q._corte = this.corte(q, F)), P = StaffOrb.PAL[r.el].map(StaffOrb.rgb);
      const id = new ImageData(new Uint8ClampedArray(d), w, h), o = id.data;
      for (let p = 0; p < w * h; p++) {
        if (!m[p]) continue; const i = p * 4, l = (o[i] * .3 + o[i + 1] * .59 + o[i + 2] * .11) / 255 * 3, k = Math.min(2, Math.floor(l)), f = l - k;
        for (let c = 0; c < 3; c++) o[i + c] = P[k][c] + (P[k + 1][c] - P[k][c]) * f;
      }
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').putImageData(id, 0, 0);
      return (C[r.el] = Object.assign({}, q, { cv, _golpe: null }));
    } catch (e) { return (C[r.el] = q); }
  },
  corte(q, F) {
    const { m, d, w, h } = this.mascara(q, F, ''), N = w * h, [h0, h1] = q.ef;
    const viz = p => { const x = p % w, L = []; for (const k of [p - 1, p + 1, p - w, p + w, p - w - 1, p - w + 1, p + w - 1, p + w + 1]) if (k >= 0 && k < N && Math.abs((k % w) - x) <= 1) L.push(k); return L; };
    // cor do corte: o matiz dele, ou quase branco
    const cor = (p, f = 0) => { const i = p * 4; if (!d[i + 3]) return false; const v = Math.max(d[i], d[i + 1], d[i + 2]), s = v ? (v - Math.min(d[i], d[i + 1], d[i + 2])) / v : 0, t = StaffOrb.hue(d[i], d[i + 1], d[i + 2]); return v > 110 && ((s > .2 && t >= h0 - f && t <= h1) || (s <= .2 && v > 215)); };
    const lab = new Uint8Array(N), G = [];
    for (let p0 = 0; p0 < N; p0++) { if (!m[p0] || lab[p0] || !cor(p0)) continue; const g = [p0]; lab[p0] = 1; let sx = 0;
      for (let j = 0; j < g.length; j++) { sx += g[j] % w; for (const k of viz(g[j])) if (m[k] && !lab[k] && cor(k)) { lab[k] = 1; g.push(k); } }
      G.push({ g, x: sx / g.length }); }
    const out = new Uint8Array(N), frente = G.filter(a => a.x > q.ax + 8).sort((a, b) => b.g.length - a.g.length); if (!frente.length) return out;
    // distância até a mancha grande: entram as gotas e faíscas perto dela
    const D = new Uint8Array(N).fill(99); let fila = frente[0].g.slice(); for (const p of fila) { D[p] = 0; out[p] = 1; }
    for (let n = 1; n <= 8; n++) { const nv = []; for (const p of fila) for (const k of viz(p)) if (D[k] === 99) { D[k] = n; nv.push(k); } fila = nv; }
    for (const a of frente) if (a.g.some(p => D[p] <= 8)) for (const p of a.g) out[p] = 1;
    // miolo e pontas do corte com cor igual à do corpo: longe do corpo cresce à vontade; em cima dele, só 5 px
    let b = []; for (let p = 0; p < N; p++) if (out[p]) b.push(p);
    for (let n = 1; b.length && n < 60; n++) { const nv = []; for (const p of b) for (const k of viz(p)) if (!out[k] && (k % w > q.ax + (k < w * h * .3 ? 10 : 22) ? cor(k, 12) : n <= 5 && cor(k))) { out[k] = 1; nv.push(k); } b = nv; }
    return out;
  },
  golpe(q, cls) {
    if (!q || !q.cv) return q;
    const sk = cls === 'andarilho-skill'; if (sk) cls = 'andarilho';
    const A = this.anim(cls); if (A && A.fica) return this.golpeAnel(q, A); // outfit que guarda o efeito pintado (fica em js/skins.js)
    const tira = cls === 'andarilho' && !sk, r = !tira && typeof Rings !== 'undefined' && Rings.equipped(), el = r && StaffOrb.PAL[r.el] ? r.el : null;
    if (!tira && !el || q.azul) return q; // azul: a cor do anel entra de uma vez só, em StaffOrb
    const C = q._golpe || (q._golpe = {}), k = (sk ? 's' : '') + (el || 'x'); if (C[k]) return C[k];
    try {
      const { m, d, w, h } = this.mascara(q, this.anim(cls), sk ? '' : cls), P = el && StaffOrb.PAL[el].map(StaffOrb.rgb);
      const id = new ImageData(new Uint8ClampedArray(d), w, h), o = id.data;
      for (let p = 0; p < w * h; p++) {
        if (!m[p]) continue; const i = p * 4;
        if (!P) { o[i + 3] = 0; continue; }
        const v = Math.max(o[i], o[i + 1], o[i + 2]), t = Math.max(0, Math.min(1, (v / 255 - .25) / .75)) * 3, j = Math.min(2, Math.floor(t)), f = t - j;
        for (let c = 0; c < 3; c++) o[i + c] = P[j][c] + (P[j + 1][c] - P[j][c]) * f;
      }
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').putImageData(id, 0, 0);
      return (C[k] = Object.assign({}, q, { cv, _golpe: null }));
    } catch (e) { return (C[k] = q); }
  },
  // ponto da mão (de onde saem flecha, magia e a carga das skills), em px do jogo a partir de (p.cx, p.y), por direção.
  // Mago e Sacerdote: medido em cada prancha (o meio do efeito no 1º quadro do golpe em que ele aparece à frente do
  // corpo: a magia nascendo na mão). Arqueiro, Guerreiro e prancha sem efeito: os valores fixos da classe abaixo.
  MAO: {
    mago: { fwd: [20, -5], up: [12, -21], down: [12, 5] },
    sacerdote: { fwd: [20, -5], up: [12, -21], down: [12, 5] },
    arqueiro: { fwd: [14, -7], up: [8, -15], down: [14, 5] },
    andarilho: { fwd: [16, -3], up: [10, -17], down: [14, 3] },
    palma: { fwd: [21, -7], up: [10, -18], down: [18, 5] },
  },
  maoDe(F, cls) {
    if (F._mao) return F._mao;
    const M = {}, sc = .5 * this.K;
    for (const [dir, L] of [['fwd', F.atk0], ['up', F.up], ['down', F.down]]) {
      if (!L) continue;
      for (const q of L) {
        if (!q || !q.cv) continue;
        const { m, w } = this.mascara(q, F, ''), xs = [], ys = [], dn = q.cv.dn || 1;
        for (let p = 0; p < m.length; p++) if (m[p]) { xs.push((p % w) / dn); ys.push((p / w | 0) / dn); }
        if (xs.length < 30) continue;
        // mediana em y (o brilho no rosto/olho não puxa o ponto); sem o zoom do herói (Hero.mao aplica)
        const md = (A, f = .5) => A.sort((a, b) => a - b)[Math.floor(A.length * f)];
        const fx = (md(xs) - q.ax) * sc; if (fx < 3) continue; // efeito atrás/no meio do corpo (brilho de fundo): ainda não é a mão
        M[dir] = [fx, (28 / this.K - q.ay - 1 + md(ys)) * sc]; break;
      }
    }
    return (F._mao = M);
  },
  mao(p, dir = 'fwd', cls = CLS) {
    const d = dir === 'up' || dir === 'down' ? dir : 'fwd', F = this.anim(cls), Z = HERO_ZOOM * (this.tam ? this.tam() : 1);
    // medida na prancha só para quem solta a magia da mão (Mago e Sacerdote); no Arqueiro a flecha encaixada vai do rosto
    // ao arco e os Protótipos brilham no peito, então fica o ponto fixo do arco/palma (cresce com o tamanho do outfit)
    let v = null; if (cls === 'mago' || cls === 'sacerdote') try { v = F && this.maoDe(F, cls)[d]; } catch (e) { }
    if (v) return { x: p.cx + (p.facing < 0 ? -1 : 1) * v[0] * Z, y: p.y + p.h + (v[1] - p.h) * Z };
    let T = this.MAO[cls] || this.MAO.mago;
    // Protótipo de Ferro (e as formas dele): o disparo sai da palma, com o braço esticado
    if (cls === 'arqueiro' && typeof Skins !== 'undefined' && typeof Outfits !== 'undefined') { const k = Skins.key(cls, Outfits.of()); if (k && String(k).startsWith('prototipo')) T = this.MAO.palma; }
    const M = T[d], z = this.tam ? this.tam() : 1;
    return { x: p.cx + (p.facing < 0 ? -1 : 1) * M[0] * z, y: p.y + p.h - (p.h - M[1]) * z };
  },
  castI(k, D, n) {
    const pk = Math.max(0, Math.round(n * .6) - 1), ida = Math.min(12, D * .45), volta = Math.min(8, D * .3);
    if (k < ida) return k / ida * (pk + 1);
    if (k >= D - volta) return pk + 1 + (k - (D - volta)) / volta * (n - 1 - pk);
    return pk;
  },
  // só o corpo de um quadro de golpe (o quadro inteiro traz a meia-lua/flecha/luz desenhada), na mesma posição
  // (a maior mancha opaca, com uma margem de 2 px para levar o contorno suave); guardado por quadro
  corpo(q, cls) {
    if (!q || !q.cv) return q; if (q.pose) q = q.pose;
    // Guerreiro: a pose da skill fica com o corte (a espada encosta nele); com anel, o corte ganha a cor do anel
    if (cls === 'andarilho') return this.golpe(q, 'andarilho-skill');
    if (q._corpo) return q._corpo;
    try {
      const w = q.cv.width, h = q.cv.height, g = q.cv.getContext('2d', { willReadFrequently: true }), id = g.getImageData(0, 0, w, h), d = id.data, N = w * h;
      { const mk = this.mascara(q, this.anim(cls), cls).m; for (let p = 0; p < N; p++) if (mk[p]) d[p * 4 + 3] = 0; }
      const lab = new Int32Array(N).fill(-1); let best = -1, bestN = 0, n0 = 0;
      for (let p0 = 0; p0 < N; p0++) {
        if (lab[p0] >= 0 || d[p0 * 4 + 3] < 110) continue;
        const st = [p0]; lab[p0] = n0; let n = 0;
        while (st.length) { const p = st.pop(), x = p % w; n++;
          for (const v of [p - 1, p + 1, p - w, p + w, p - w - 1, p - w + 1, p + w - 1, p + w + 1]) { if (v < 0 || v >= N || Math.abs((v % w) - x) > 1 || lab[v] >= 0 || d[v * 4 + 3] < 110) continue; lab[v] = n0; st.push(v); } }
        if (n > bestN) { bestN = n; best = n0; } n0++;
      }
      if (best < 0) return (q._corpo = q);
      const m = new Uint8Array(N); for (let p = 0; p < N; p++) if (lab[p] === best) m[p] = 1;
      for (let it = 0; it < 2 * (q.cv.dn || 1); it++) { const m2 = m.slice(); for (let p = 0; p < N; p++) if (m[p]) { const x = p % w; for (const v of [p - 1, p + 1, p - w, p + w]) if (v >= 0 && v < N && Math.abs((v % w) - x) <= 1) m2[v] = 1; } m.set(m2); }
      for (let p = 0; p < N; p++) if (!m[p]) d[p * 4 + 3] = 0;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').putImageData(id, 0, 0); cv.dn = q.cv.dn;
      return (q._corpo = Object.assign({}, q, { cv, _corpo: null }));
    } catch (e) { return (q._corpo = q); }
  },
  // há quantos quadros de jogo o boneco está na mesma pose (recomeça se ficou um tempo sem ela)
  desde(p, pose) {
    const f = Game.frame;
    if (p._pose !== pose || f - p._poseU > 8) { p._pose = pose; p._poseF = f; }
    p._poseU = f;
    return f - p._poseF;
  },
  // quadro da animação para o estado atual
  animFrame(cls, p, shadow) {
    const F = this.anim(cls); if (!F) return null;
    if (shadow) return F.sombra[0];
    const f = Game.frame, t = p.anim || 0, me = p === Game.player, air = !p.onGround;
    const at = (L, i) => L[Math.max(0, Math.min(L.length - 1, Math.floor(i)))];
    // morrendo: cai e fica no último quadro
    if (p.state === 'dead') { if (p._deadF === undefined) p._deadF = f; return at(F.death, (f - p._deadF) / 8); }
    p._deadF = undefined;
    // levando dano: só quando a vida caiu de verdade (bloqueio e renascer também piscam, mas não contam)
    if (p.hp < p._hpA && (p.inv > 0 || p.state === 'hazard')) p._hitF = f;
    p._hpA = p.hp;
    if (f - p._hitF >= 0 && f - p._hitF < 16) return at(F.hit, (f - p._hitF) / 4);
    // usando skill (pedido do satochato, 2026-12-18): pose do golpe só com o corpo (sem o efeito desenhado do golpe),
    // vai até o meio do golpe, segura enquanto a skill sai e volta no fim; no ar usa o golpe do pulo
    // Sacerdote andando (pedido do JP, 2026-12-21): só o começo do gesto; segurar a pose fazia ele deslizar parado
    if (cls === 'sacerdote' && f - p._castF >= 10 && !air && (me ? p._moving : Math.abs(p.vx) > .1)) p._castF = undefined;
    const ck = p._castF === undefined ? -1 : f - p._castF, cd = p._castD || 26;
    if (ck >= 0 && ck < cd) { const L = (air && F.up) || F.atk0; if (L && L.length) return this.corpo(at(L, this.castI(ck, cd, L.length)), cls); }
    if (p.atkT > 0) { const L = p.atkDir === 'up' ? F.up : p.atkDir === 'down' ? F.down : F.atk0; return this.golpe(at(L, (1 - p.atkT / 12) * L.length), cls); }
    if (F.pdash && (p.dashT > 0 || p.dashCD > 14)) return F.pdash; // até o quadro em que a velocidade acaba
    if (air) {
      const k = (f - p._djF) / 4; // pulo duplo
      if (k >= 0 && k < F.dj.length) return at(F.dj, k);
      if (p.vy < 1) return at(F.jump, p.vy < -3.6 ? 0 : p.vy < -2 ? 1 : p.vy < -.5 ? 2 : 3);
      return at(F.fall, p.vy < 3 ? 0 : p.vy < 5 ? 1 : 2);
    }
    if (p._land > 0) return at(F.land, (6 - p._land) / 2);
    // corrida: os passos acompanham a distância andada (8 px do mapa por quadro, ou o 'passo' da arte)
    if (me ? p._moving : Math.abs(p.vx) > .1) return F.run[Math.floor(me ? (p._runD || 0) / (F.passo || 8) : t * 2 / (F.passo || 8)) % F.run.length];
    if (me && Input.held('up')) return at(F.lookUp, this.desde(p, 'cima') / 5);
    if (me && Input.held('down')) return at(F.lookDown, this.desde(p, 'baixo') / 5);
    // parado: fica um tempo no quadro de pausa e respira (os outros 5, na ordem da prancha)
    return this.quieto(F, cls, this.desde(p, 'parado'));
  },
  quieto(F, cls, n) {
    if (F.respira) return F.idle[Math.floor(n / F.respira) % F.idle.length];
    const k = n % 144;
    return F.idle[((this.PAUSA[cls] || 0) + (k < 90 ? 0 : 1 + Math.min(4, Math.floor((k - 90) / 11)))) % F.idle.length];
  },

  // ---------- golpe solto e projétil ----------
  // com anel, o desenho da prancha ganha o degradê do elemento; sem anel, sai como veio
  deAnel(q) {
    if (q.ouro) { const r = typeof Rings !== 'undefined' && Rings.equipped(); return r ? StaffOrb.frame(q, r.el).cv : q.cv; } // mesma cor da magia pintada no corpo
    const r = typeof Rings !== 'undefined' && Rings.equipped(); if (!r || !StaffOrb.PAL[r.el]) return q.cv;
    const C = q._el || (q._el = {}); if (C[r.el]) return C[r.el];
    const P = StaffOrb.PAL[r.el].map(StaffOrb.rgb), cv = document.createElement('canvas'), W = cv.width = q.cv.width, H = cv.height = q.cv.height;
    const g = cv.getContext('2d'); g.drawImage(q.cv, 0, 0);
    const id = g.getImageData(0, 0, W, H), d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const l = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255 * 3, k = Math.min(2, Math.floor(l)), f = l - k;
      for (let c = 0; c < 3; c++) d[i + c] = P[k][c] + (P[k + 1][c] - P[k][c]) * f;
    }
    g.putImageData(id, 0, 0);
    return (C[r.el] = cv);
  },
  // tamanho da prancha em cena (tam em js/skins.js): 1 = normal. Cresce a partir do pé, com a aura; a colisão não muda
  tam() { const F = this.anim(CLS); return (F && F.tam) || 1; },
  // força da luz da aura por cima do boneco (SKIN_FORMAS pode mudar com 'brilho'; 0 = só a aura de trás)
  brilho() { const F = this.anim(CLS); return F && F.brilho !== undefined ? F.brilho : .16; },
  alto() { return Math.round((HERO_ZOOM * this.tam() * HERO_SIZE - 1) * 26); }, // quanto o nome e a vida sobem
  raro() { const r = typeof Rings !== 'undefined' && Rings.equipped(); return r ? 1 + r.r * .08 : 1; },
  // Andarilho (pedido do usuário): a ponta do golpe vai 3 px mais longe nas três direções. A lâmina cresce a partir
  // do corpo (40 px de comprimento para frente, 26 para cima/baixo); o dano (bladeBox) usa a mesma conta
  ALCANCE: { andarilho: 3 },
  cresce(d) { const n = this.ALCANCE[CLS] || 0; return 1 + n / ((d === 'fwd' ? 40 : 26) * this.raro()); },
  slash(c, p, X, Y) {
    const F = this.anim(CLS); if (!F || !(p.atkT > 0)) return;
    const d = p.atkDir, m = (this.ALCANCE[CLS] || 0) / 2, q = d === 'up' ? F.slash_up : d === 'down' ? F.slash_down : F.slash;
    const prog = 1 - p.atkT / 12, z = this.tam(), s = .5 * this.K * HERO_ZOOM * z * this.raro() * this.cresce(d) * (.8 + .2 * Math.min(1, prog * 2.6));
    c.save();
    c.globalAlpha = (p.atkT > 4 ? 1 : p.atkT / 4) * Math.min(1, prog * 4);
    c.translate(X + p.w / 2, Y + p.h / 2); if (p.facing < 0) c.scale(-1, 1);
    c.translate((d === 'up' || d === 'down' ? 3 : 20 + m) * z, (d === 'up' ? -30 - m : d === 'down' ? 13 + m : -3) * z);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(this.deAnel(q), -q.w * s / 2, -q.h * s / 2, q.w * s, q.h * s);
    c.restore();
  },
  // a flecha de cima e a de baixo são diagonais na prancha: giram só a diferença até a direção do tiro
  shot(c, s, X, Y) {
    const F = this.anim(CLS); if (!F || !F.arrow) return;
    const a = Math.atan2(s.vy, Math.abs(s.vx)), q = a < -Math.PI / 8 ? F.arrow_up : a > Math.PI / 8 ? F.arrow_down : F.arrow;
    const W = q.w - 10, H = q.h - 10, nat = q === F.arrow ? 0 : Math.atan2(H, W) * (q === F.arrow_up ? -1 : 1);
    const k = 34 * this.raro() * this.tam() / (nat ? Math.hypot(W, H) : W);
    c.save(); c.translate(X, Y); if (s.vx < 0) c.scale(-1, 1);
    c.rotate(a - nat);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    // a ponta do projétil fica na posição do tiro
    const px = q.w * .8, py = q.h * (nat < 0 ? .2 : nat > 0 ? .8 : .5);
    c.drawImage(this.deAnel(q), -px * k, -py * k, q.w * k, q.h * k);
    c.restore();
  },
};

const HERO_ZOOM = 1.2; // tamanho dos heróis na tela (1 = original)
const HERO_SIZE = 1.3225; // altura dos heróis (pedido do usuário em 2026-12-11); usada no nome, na vida e no retrato
// quadro ampliado 3x sem misturar pixels: reduzido com suavização até o tamanho final,
// os pixels ficam do mesmo tamanho (sem a escada torta de uma escala quebrada)
Hero.hi = cv => {
  let h = Hero._hi.get(cv);
  if (!h) { h = document.createElement('canvas'); h.width = cv.width * 3; h.height = cv.height * 3; const g = h.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(cv, 0, 0, h.width, h.height); Hero._hi.set(cv, h); }
  return h;
};
Hero.blit = (c, cv, x, y) => {
  const sm = c.imageSmoothingEnabled, q = c.imageSmoothingQuality; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  const dn = cv.dn || 1; c.drawImage(dn > 1 ? cv : Hero.hi(cv), x, y, cv.width / dn, cv.height / dn); // arte em alta já reduz suave, sem a cópia 3x
  c.imageSmoothingEnabled = sm; c.imageSmoothingQuality = q;
};

Object.assign(Art, {
  player(c, p, X, Y, o = {}) {
    const shadow = !!o.shadow, cls = o.cls || CLS;
    // o.copia: o mesmo boneco desenhado de novo no mesmo quadro (brilho do contorno); não mexe no estado da animação
    if (!shadow && !o.copia && p === Game.player) {
      // aterrissagem
      if (p.dashT > 0 && !p._dashV) p._dashChao = !p._wasAir; p._dashV = p.dashT > 0;
      const F = Hero.anim(cls), semPouso = F && F.pdash && p._dashChao && p.dashCD > 8; // dash que começou no chão: sem a pose de pouso no fim
      if (p.onGround && p._wasAir && p._airT > 6 && !semPouso) p._land = 6;
      else if (p._land > 0) p._land--;
      p._airT = p.onGround ? 0 : (p._airT || 0) + 1;
      p._wasAir = !p.onGround;
      const dx = Math.abs(p.x - (p._px === undefined ? p.x : p._px)); p._px = p.x;
      // passinhos curtos (o bot se ajeitando) não alternam parado/corrida a cada quadro (as pernas
      // "trepidavam"): só passa a correr depois de andar alguns quadros seguidos e só para depois de
      // alguns quadros parado
      const step = p.onGround && dx > .05 && dx < 40;
      p._movT = Math.max(0, Math.min(8, (p._movT || 0) + (step ? 2 : -1)));
      if (!p.onGround || dx >= 40) p._moving = false;
      else if (p._movT >= 4) p._moving = true;
      else if (p._movT === 0) p._moving = false;
      if (p._moving) p._runD = (p._runD || 0) + dx; else if (p.onGround) p._runD = 0;
    }
    const Q = Hero.animFrame(cls, p, shadow); if (!Q) return;
    const K = Hero.K;
    c.save();
    c.translate(Math.round((X + p.w / 2) * 2) / 2, Math.round(Y * 2) / 2);
    if (p.facing < 0) c.scale(-1, 1);
    c.scale(.5 * K, .5 * K);
    const ox = -Q.ax, oy = 28 / K - (Q.ay + 1);
    if (p.dashT) { const F = Hero.anim(cls), r = (F && F.rastro) || .3; c.globalAlpha *= r; Hero.blit(c, Q.cv, ox - 14 / K, oy); c.globalAlpha /= r; }
    Hero.blit(c, Q.cv, ox, oy);
    c.restore();
  },
  portrait(c, size, cls = CLS, out = cls === CLS ? Outfits.of() : '') {
    c.clearRect(0, 0, size, size);
    const F = Hero.anim(cls, out); if (!F) return;
    const Q = F.idle[Hero.PAUSA[cls] || 0], s = Math.round(34 * HERO_SIZE / Hero.K);
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    const n = Q.cv.dn || 1, [rx, ry] = Q.rosto || [0, 3]; c.drawImage(Q.cv, (Q.ax + rx - s / 2) * n, ry * n, s * n, s * n, 0, 0, size, size);
    c.restore();
  },
});

// Mago (pedido do usuário): a bolinha do cajado fica na cor do anel equipado
// (fogo, elétrico, gelo, sombrio). Cada quadro recolorido fica guardado.
const StaffOrb = {
  PAL: {
    fogo: ['#7a1606', '#ff4a1a', '#ffb020', '#fff0a0'],
    gelo: ['#1a5a8a', '#5ac8ff', '#c8f2ff', '#ffffff'],
    eletrico: ['#7a6a08', '#f5d21a', '#fff36a', '#ffffff'],
    sombrio: ['#2a0a4a', '#8a4aff', '#c080ff', '#f0d8ff'],
  },
  rgb: h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)),
  hue(r, g, b) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx === mn) return -1;
    let h = mx === r ? ((g - b) / (mx - mn)) * 60 : mx === g ? (2 + (b - r) / (mx - mn)) * 60 : (4 + (r - g) / (mx - mn)) * 60;
    return h < 0 ? h + 360 : h;
  },
  // azul-ciano forte da bolinha (o chapéu e a roupa são roxos, ficam de fora)
  isOrb(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = this.hue(r, g, b); return mx >= 120 && (mx - mn) / mx >= .35 && h >= 185 && h <= 232; },
  isBlue(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = this.hue(r, g, b); return mx >= 50 && (mx - mn) / mx >= .25 && h >= 180 && h <= 240; },
  recolor(q, el) {
    const P = this.PAL[el].map(this.rgb), w = q.cv.width, h = q.cv.height;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(q.cv, 0, 0);
    const id = g.getImageData(0, 0, w, h), d = id.data, on = new Uint8Array(w * h);
    if (q.azul) return this.pinta(q, P, q.azul, c, g, id);
    for (let p = 0; p < w * h; p++) { const i = p * 4; if (d[i + 3] && this.isOrb(d[i], d[i + 1], d[i + 2])) on[p] = 1; }
    // grupos de pixels azuis da magia (bolinha do cajado e efeitos desenhados na prancha)
    const lab = new Int32Array(w * h).fill(-1), comps = [];
    for (let p0 = 0; p0 < w * h; p0++) {
      if (!on[p0] || lab[p0] >= 0) continue;
      const st = [p0], cp = { n: 0, x0: 1e9, y0: 1e9, x1: -1, y1: -1, px: [] }; lab[p0] = comps.length;
      while (st.length) {
        const p = st.pop(), x = p % w, y = (p / w) | 0; cp.n++; cp.px.push(p);
        cp.x0 = Math.min(cp.x0, x); cp.x1 = Math.max(cp.x1, x); cp.y0 = Math.min(cp.y0, y); cp.y1 = Math.max(cp.y1, y);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const k = ny * w + nx; if (on[k] && lab[k] < 0) { lab[k] = comps.length; st.push(k); }
        }
      }
      comps.push(cp);
    }
    if (!comps.length) return q;
    const big = comps.reduce((a, b) => b.n > a.n ? b : a), M = 4;
    const keep = new Uint8Array(w * h);
    for (const cp of comps) for (const p of cp.px) keep[p] = 1;
    // borda escura azul colada na bolinha também troca de cor
    for (let y = big.y0 - M; y <= big.y1 + M; y++) for (let x = big.x0 - M; x <= big.x1 + M; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue; const p = y * w + x, i = p * 4;
      if (keep[p] || !d[i + 3] || !this.isBlue(d[i], d[i + 1], d[i + 2])) continue;
      let near = false; for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && keep[ny * w + nx] === 1) { near = true; break; } }
      if (near) keep[p] = 2;
    }
    return this.pinta(q, P, keep, c, g, id);
  },
  pinta(q, P, keep, c, g, id) {
    const d = id.data;
    for (let p = 0; p < keep.length; p++) {
      if (!keep[p]) continue; const i = p * 4;
      // brilho do pixel -> degradê da cor do anel (escuro, cor, claro, brilho)
      const mx = Math.max(d[i], d[i + 1], d[i + 2]); let v = q.ouro ? mx * .45 + Math.min(d[i], d[i + 1], d[i + 2]) * .55 : mx;
      if (q.ouro > 1) v = 235 * Math.pow(v / 255, q.ouro);
      const t = Math.max(0, Math.min(1, (v / 255 - .25) / .75)) * 3;
      const k = Math.min(2, Math.floor(t)), f = t - k, A = P[k], B = P[k + 1];
      d[i] = A[0] + (B[0] - A[0]) * f; d[i + 1] = A[1] + (B[1] - A[1]) * f; d[i + 2] = A[2] + (B[2] - A[2]) * f;
    }
    g.putImageData(id, 0, 0); c.dn = q.cv.dn;
    return Object.assign({}, q, { cv: c });
  },
  frame(q, el) {
    if (!q || !q.cv || !this.PAL[el]) return q;
    const C = q._orb || (q._orb = {});
    return C[el] || (C[el] = this.recolor(q, el));
  },
};
(() => {
  const base = Hero.animFrame.bind(Hero);
  Hero.animFrame = function (cls, p, shadow) {
    const q = base(cls, p, shadow);
    if ((cls !== 'mago' && !(q && q.azul)) || shadow || !q || typeof Rings === 'undefined') return q; // q.azul: arte com a magia já marcada, em qualquer classe
    const r = Rings.equipped();
    return r ? StaffOrb.frame(q, r.el) : q;
  };
})();
Hero.load();
