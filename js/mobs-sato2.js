'use strict';
// ============================================================
//  10 monstros novos do Sato (2026-12-23), cada um na hunt que combina, no Médio e no Difícil. O Normal não muda.
//  Como os de js/mobs-sato.js, vestem um bicho que já existe na sala (mesma vida, dano e recompensa do modo).
//  Quem é de chão ganha um jeito próprio de lutar (chao); os de ar voam como antes e atiram (ar).
//  Prancha de cada um: parado 6, mover 6, golpe 6, tiro 6 (2º golpe nos que só batem), dano 4, morte 6.
//  Onde cada um nasce: MOBS_SATO.sala[sala][bicho]. Para tirar um, apague a entrada.
// ============================================================
MOBS_SATO.sala = {
  santuario: { crawler: 'espelho', flyer: 'fogofatuo' },
  abismo: { flyer: 'mosca' },
  covil: { crawler: 'ladrao', flyer: 'fogofatuo' },
  ventos: { flyer: 'libelula' },
  ruinas: { crawler: 'espelho', wasp: 'libelula' },
  cristal: { hopper: 'lesma' },
  pantano: { flyer: 'mosca', crawler: 'ladrao' },
  ambar: { crawler: 'verme', hopper: 'serpente' },
  cidadela: { golem: 'automato', hopper: 'semcabeca' },
  trono: { golem: 'semcabeca', hopper: 'serpente' },
};
Object.assign(MOBS_SATO.skins, {
  automato: { v2: true, nome: 'Autômato de Engrenagem', desc: 'Ainda cumpre a última ordem. A serra acende antes de cortar.', src: 'img/mobs/automato.webp?v=1', escala: 0.335, ar: false, caixa: { w: 22, h: 30 }, vel: .7, firme: true, perto: true, cores: ['#8a6a3a','#ff9a3c','#ffd27a'], Q: {"parado_0":[0,0,130,123,59,120],"parado_1":[130,0,130,123,58,121],"parado_2":[260,0,131,121,52,119],"parado_3":[391,0,131,124,60,121],"parado_4":[522,0,130,124,58,121],"parado_5":[652,0,130,124,58,121],"mover_0":[782,0,112,125,55,125],"mover_1":[894,0,111,127,52,124],"mover_2":[1005,0,111,127,52,126],"mover_3":[1116,0,111,127,52,125],"mover_4":[1227,0,111,126,53,124],"mover_5":[0,127,110,126,53,124],"golpe_0":[110,127,143,123,92,121],"golpe_1":[253,127,161,126,91,124],"golpe_2":[414,127,170,124,70,123],"golpe_3":[584,127,187,130,76,123],"golpe_4":[771,127,130,122,81,120],"golpe_5":[901,127,130,122,58,120],"tiro_0":[1031,127,137,130,87,128],"tiro_1":[1168,127,160,132,113,129],"tiro_2":[0,259,188,131,82,126],"tiro_3":[188,259,197,131,85,125],"tiro_4":[385,259,140,119,85,117],"tiro_5":[525,259,130,121,58,119],"dano_0":[655,259,156,130,76,126],"dano_1":[811,259,133,125,66,123],"dano_2":[944,259,133,125,59,123],"dano_3":[1077,259,130,123,59,121],"morte_0":[1207,259,153,125,81,123],"morte_1":[0,390,139,117,52,118],"morte_2":[139,390,165,107,77,105],"morte_3":[304,390,167,121,77,119],"morte_4":[471,390,160,108,76,107],"morte_5":[631,390,161,107,78,107]} },
  espelho: { v2: true, nome: 'Cavaleiro de Espelho', desc: 'Só ataca quem se vê no escudo dele. Estoca e bate com o escudo.', src: 'img/mobs/espelho.webp?v=1', escala: 0.31, ar: false, caixa: { w: 18, h: 30 }, vel: 1, perto: true, cores: ['#5a6a80','#a8e8ff','#ffffff'], Q: {"parado_0":[0,0,152,119,68,117],"parado_1":[152,0,152,119,68,117],"parado_2":[304,0,151,119,67,117],"parado_3":[455,0,152,119,67,117],"parado_4":[607,0,152,119,67,117],"parado_5":[759,0,151,119,68,117],"mover_0":[910,0,153,120,66,120],"mover_1":[1063,0,122,123,65,121],"mover_2":[1185,0,122,123,65,121],"mover_3":[0,123,122,123,65,121],"mover_4":[122,123,122,123,66,121],"mover_5":[244,123,120,123,66,121],"golpe_0":[364,123,125,117,61,115],"golpe_1":[489,123,166,117,97,115],"golpe_2":[655,123,206,110,96,108],"golpe_3":[861,123,209,110,99,108],"golpe_4":[1070,123,144,118,81,116],"golpe_5":[1214,123,152,119,68,117],"tiro_0":[0,246,137,124,64,123],"tiro_1":[137,246,156,132,77,131],"tiro_2":[293,246,191,128,83,121],"tiro_3":[484,246,200,121,85,118],"tiro_4":[684,246,148,119,80,117],"tiro_5":[832,246,152,119,68,117],"dano_0":[984,246,152,125,84,121],"dano_1":[1136,246,106,119,56,117],"dano_2":[1242,246,134,117,70,116],"dano_3":[0,378,152,120,68,118],"morte_0":[152,378,167,130,88,126],"morte_1":[319,378,161,107,74,106],"morte_2":[480,378,171,90,84,88],"morte_3":[651,378,170,119,83,117],"morte_4":[821,378,174,117,86,115],"morte_5":[995,378,169,102,83,101]} },
  semcabeca: { v2: true, nome: 'Cavaleiro sem Cabeça', desc: 'Perdeu a cabeça, não a espada. O golpe deixa um rastro de fogo.', src: 'img/mobs/semcabeca.webp?v=1', escala: 0.35, ar: false, caixa: { w: 22, h: 30 }, vel: .9, firme: true, perto: true, cores: ['#3a3a44','#ff8a3c','#6ac8ff'], Q: {"parado_0":[0,0,152,125,68,123],"parado_1":[152,0,152,125,68,123],"parado_2":[304,0,152,130,67,128],"parado_3":[456,0,152,126,67,124],"parado_4":[608,0,152,125,67,123],"parado_5":[760,0,151,125,67,123],"mover_0":[911,0,155,122,68,123],"mover_1":[1066,0,127,126,67,124],"mover_2":[1193,0,127,124,68,122],"mover_3":[0,130,127,124,68,121],"mover_4":[127,130,128,125,69,123],"mover_5":[255,130,155,124,68,123],"golpe_0":[410,130,117,127,68,125],"golpe_1":[527,130,122,127,68,125],"golpe_2":[649,130,201,118,96,117],"golpe_3":[850,130,194,115,99,113],"golpe_4":[1044,130,131,121,82,119],"golpe_5":[1175,130,151,124,67,121],"tiro_0":[0,257,130,133,81,131],"tiro_1":[130,257,137,131,92,129],"tiro_2":[267,257,194,130,83,128],"tiro_3":[461,257,201,126,85,119],"tiro_4":[662,257,136,125,82,123],"tiro_5":[798,257,152,125,68,122],"dano_0":[950,257,149,130,62,126],"dano_1":[1099,257,118,132,68,130],"dano_2":[1217,257,152,124,71,122],"dano_3":[0,390,152,125,68,123],"morte_0":[152,390,150,133,89,132],"morte_1":[302,390,159,122,74,120],"morte_2":[461,390,163,109,77,107],"morte_3":[624,390,163,127,77,125],"morte_4":[787,390,165,119,79,117],"morte_5":[952,390,167,105,83,104]} },
  fogofatuo: { v2: true, nome: 'Fogo-Fátuo', desc: 'Uma chama presa que quer companhia. Fica laranja antes de cuspir fogo.', src: 'img/mobs/fogofatuo.webp?v=1', escala: 0.26, ar: true, caixa: { w: 18, h: 24 }, tiro: 'azul', cores: ['#6a4a32','#4ab8ff','#c8f2ff'], Q: {"parado_0":[0,0,117,120,57,118],"parado_1":[117,0,117,121,59,117],"parado_2":[234,0,115,120,55,117],"parado_3":[349,0,115,120,55,118],"parado_4":[464,0,115,121,55,121],"parado_5":[579,0,117,120,58,118],"mover_0":[696,0,118,119,63,117],"mover_1":[814,0,137,119,78,117],"mover_2":[951,0,139,119,76,117],"mover_3":[1090,0,128,119,73,117],"mover_4":[1218,0,130,119,75,117],"mover_5":[0,121,123,119,73,117],"golpe_0":[123,121,121,119,59,116],"golpe_1":[244,121,143,119,75,115],"golpe_2":[387,121,193,105,101,105],"golpe_3":[580,121,226,102,122,104],"golpe_4":[806,121,111,119,64,117],"golpe_5":[917,121,117,120,57,119],"tiro_0":[1034,121,119,120,58,118],"tiro_1":[1153,121,125,120,63,118],"tiro_2":[0,241,199,119,101,118],"tiro_3":[199,241,217,119,109,117],"tiro_4":[416,241,127,121,72,118],"tiro_5":[543,241,117,120,57,118],"dano_0":[660,241,129,118,62,116],"dano_1":[789,241,108,119,53,117],"dano_2":[897,241,118,120,60,118],"dano_3":[1015,241,117,120,58,118],"morte_0":[1132,241,145,121,72,119],"morte_1":[0,362,131,122,65,120],"morte_2":[131,362,125,116,64,114],"morte_3":[256,362,109,115,56,115],"morte_4":[365,362,114,106,59,104],"morte_5":[479,362,126,119,66,117]} },
  ladrao: { v2: true, nome: 'Ladrão de Túmulo', desc: 'Leva tudo o que brilha. Corre, corta e bate com o saco.', src: 'img/mobs/ladrao.webp?v=1', escala: 0.28, ar: false, caixa: { w: 18, h: 28 }, vel: 1.25, perto: true, cores: ['#5a5a32','#8a7a4a','#c8b48a'], Q: {"parado_0":[0,0,129,121,62,119],"parado_1":[129,0,129,121,60,119],"parado_2":[258,0,129,122,62,119],"parado_3":[387,0,130,122,62,119],"parado_4":[517,0,129,121,61,119],"parado_5":[646,0,130,121,61,119],"mover_0":[776,0,128,121,56,119],"mover_1":[904,0,124,124,54,121],"mover_2":[1028,0,108,120,53,120],"mover_3":[1136,0,136,124,64,121],"mover_4":[1272,0,108,123,54,121],"mover_5":[0,124,127,122,56,120],"golpe_0":[127,124,133,118,63,116],"golpe_1":[260,124,130,116,65,114],"golpe_2":[390,124,190,116,83,114],"golpe_3":[580,124,176,117,75,115],"golpe_4":[756,124,128,119,70,117],"golpe_5":[884,124,130,121,61,119],"tiro_0":[1014,124,125,122,74,119],"tiro_1":[1139,124,139,130,86,128],"tiro_2":[0,254,196,129,78,127],"tiro_3":[196,254,178,111,86,106],"tiro_4":[374,254,120,122,57,120],"tiro_5":[494,254,130,122,61,119],"dano_0":[624,254,138,124,75,121],"dano_1":[762,254,123,123,66,121],"dano_2":[885,254,130,121,61,119],"dano_3":[1015,254,130,121,60,119],"morte_0":[1145,254,197,121,73,118],"morte_1":[0,383,154,105,66,103],"morte_2":[154,383,162,70,77,68],"morte_3":[316,383,158,117,77,115],"morte_4":[474,383,159,116,79,114],"morte_5":[633,383,152,103,77,103]} },
  lesma: { v2: true, nome: 'Lesma de Cristal', desc: 'Lenta, com um jardim afiado nas costas. Cospe lascas de cristal.', src: 'img/mobs/lesma.webp?v=1', escala: 0.245, ar: false, caixa: { w: 32, h: 20 }, vel: .7, tiro: 'cristal', cores: ['#5a6a9a','#7ae0f0','#ffffff'], Q: {"parado_0":[0,0,161,119,81,117],"parado_1":[161,0,165,113,82,112],"parado_2":[326,0,161,119,81,117],"parado_3":[487,0,163,119,81,117],"parado_4":[650,0,162,119,81,117],"parado_5":[812,0,161,119,81,117],"mover_0":[973,0,202,114,101,112],"mover_1":[1175,0,203,113,99,111],"mover_2":[0,119,180,114,88,112],"mover_3":[180,119,183,113,90,111],"mover_4":[363,119,209,113,104,111],"mover_5":[572,119,201,113,98,111],"golpe_0":[773,119,152,119,75,117],"golpe_1":[925,119,151,119,79,117],"golpe_2":[1076,119,228,111,118,113],"golpe_3":[0,238,223,115,109,113],"golpe_4":[223,238,156,115,83,113],"golpe_5":[379,238,161,117,81,115],"tiro_0":[540,238,145,119,87,117],"tiro_1":[685,238,147,120,92,117],"tiro_2":[832,238,223,105,104,103],"tiro_3":[1055,238,210,112,97,110],"tiro_4":[0,358,184,116,92,115],"tiro_5":[184,358,162,117,81,115],"dano_0":[346,358,160,114,83,113],"dano_1":[506,358,143,102,78,102],"dano_2":[649,358,178,119,91,117],"dano_3":[827,358,163,117,81,115],"morte_0":[990,358,182,113,86,109],"morte_1":[1172,358,172,113,85,110],"morte_2":[0,477,172,105,86,102],"morte_3":[172,477,157,115,82,117],"morte_4":[329,477,133,96,71,99],"morte_5":[462,477,108,76,55,80]} },
  libelula: { v2: true, nome: 'Libélula de Aço', desc: 'Asas de lâmina e olhos de brasa. Dispara ferrões de aço.', src: 'img/mobs/libelula.webp?v=1', escala: 0.24, ar: true, caixa: { w: 20, h: 14 }, tiro: 'aco', cores: ['#5a6068','#ff9a3c','#c8d8e8'], Q: {"parado_0":[0,0,136,109,70,107],"parado_1":[136,0,137,105,70,102],"parado_2":[273,0,136,82,69,84],"parado_3":[409,0,137,105,73,101],"parado_4":[546,0,136,109,71,109],"parado_5":[682,0,136,110,70,107],"mover_0":[818,0,147,100,69,106],"mover_1":[965,0,158,83,87,84],"mover_2":[1123,0,181,81,100,79],"mover_3":[0,110,149,108,71,104],"mover_4":[149,110,148,110,74,106],"mover_5":[297,110,148,108,72,105],"golpe_0":[445,110,139,116,70,110],"golpe_1":[584,110,192,114,68,110],"golpe_2":[776,110,225,89,124,97],"golpe_3":[1001,110,218,100,100,99],"golpe_4":[1219,110,128,116,65,114],"golpe_5":[0,226,136,110,70,109],"tiro_0":[136,226,135,111,69,112],"tiro_1":[271,226,140,120,75,118],"tiro_2":[411,226,226,120,117,116],"tiro_3":[637,226,219,117,107,113],"tiro_4":[856,226,156,110,80,108],"tiro_5":[1012,226,136,110,70,111],"dano_0":[1148,226,163,121,76,116],"dano_1":[0,347,148,121,73,119],"dano_2":[148,347,138,111,75,110],"dano_3":[286,347,136,109,71,109],"morte_0":[422,347,162,121,75,117],"morte_1":[584,347,133,124,72,114],"morte_2":[717,347,128,113,70,110],"morte_3":[845,347,128,120,69,113],"morte_4":[973,347,100,110,62,116],"morte_5":[1073,347,75,76,46,86]} },
  mosca: { v2: true, nome: 'Mosca de Pântano', desc: 'Incha de veneno e cospe de longe.', src: 'img/mobs/mosca.webp?v=1', escala: 0.22, ar: true, caixa: { w: 16, h: 14 }, tiro: 'verde', cores: ['#2a3a24','#7ae03a','#c8ff8a'], Q: {"parado_0":[0,0,111,109,59,107],"parado_1":[111,0,126,106,62,103],"parado_2":[237,0,133,95,67,96],"parado_3":[370,0,128,104,65,101],"parado_4":[498,0,111,109,60,107],"parado_5":[609,0,111,109,60,107],"mover_0":[720,0,115,99,55,106],"mover_1":[835,0,158,97,86,96],"mover_2":[993,0,181,95,100,92],"mover_3":[1174,0,110,108,48,106],"mover_4":[1284,0,106,110,48,108],"mover_5":[0,110,110,108,51,107],"golpe_0":[110,110,119,110,59,108],"golpe_1":[229,110,132,118,69,115],"golpe_2":[361,110,170,110,82,110],"golpe_3":[531,110,222,118,117,112],"golpe_4":[753,110,110,115,49,114],"golpe_5":[863,110,110,109,60,107],"tiro_0":[973,110,120,113,62,110],"tiro_1":[1093,110,128,128,69,120],"tiro_2":[0,238,223,115,106,113],"tiro_3":[223,238,203,110,99,113],"tiro_4":[426,238,156,110,80,108],"tiro_5":[582,238,110,109,60,109],"dano_0":[692,238,164,118,76,113],"dano_1":[856,238,149,115,74,119],"dano_2":[1005,238,142,95,74,95],"dano_3":[1147,238,110,108,60,106],"morte_0":[0,356,160,121,74,115],"morte_1":[160,356,133,125,72,113],"morte_2":[293,356,128,113,70,108],"morte_3":[421,356,130,120,70,112],"morte_4":[551,356,100,111,62,115],"morte_5":[651,356,75,99,46,107]} },
  serpente: { v2: true, nome: 'Serpente de Corrente', desc: 'Elos soltos que aprenderam a morder. Cospe brasa.', src: 'img/mobs/serpente.webp?v=1', escala: 0.28, ar: false, caixa: { w: 32, h: 18 }, vel: 1.1, tiro: 'fogo', cores: ['#3a3432','#ff8a2c','#ffd27a'], Q: {"parado_0":[0,0,165,83,85,81],"parado_1":[165,0,165,83,85,81],"parado_2":[330,0,164,95,85,93],"parado_3":[494,0,165,87,85,85],"parado_4":[659,0,166,83,85,81],"parado_5":[825,0,165,83,85,81],"mover_0":[990,0,193,62,96,62],"mover_1":[1183,0,197,96,103,92],"mover_2":[0,96,193,95,108,91],"mover_3":[193,96,198,76,102,77],"mover_4":[391,96,205,60,103,58],"mover_5":[596,96,179,64,97,64],"golpe_0":[775,96,132,128,71,125],"golpe_1":[907,96,139,131,79,129],"golpe_2":[1046,96,234,105,117,107],"golpe_3":[0,227,222,108,102,102],"golpe_4":[222,227,152,99,82,97],"golpe_5":[374,227,165,83,84,81],"tiro_0":[539,227,144,120,78,118],"tiro_1":[683,227,171,121,85,119],"tiro_2":[854,227,223,117,104,115],"tiro_3":[1077,227,209,113,97,110],"tiro_4":[0,348,191,92,91,90],"tiro_5":[191,348,165,82,84,81],"dano_0":[356,348,153,120,70,117],"dano_1":[509,348,119,98,54,97],"dano_2":[628,348,163,97,90,95],"dano_3":[791,348,165,83,84,81],"morte_0":[956,348,171,120,85,114],"morte_1":[1127,348,159,118,79,115],"morte_2":[0,468,169,106,82,106],"morte_3":[169,468,183,121,92,119],"morte_4":[352,468,177,105,91,103],"morte_5":[529,468,177,113,90,110]} },
  verme: { v2: true, nome: 'Verme de Magma', desc: 'Rocha por fora, forja por dentro. Ergue a cabeça antes de cuspir.', src: 'img/mobs/verme.webp?v=1', escala: 0.26, ar: false, caixa: { w: 34, h: 20 }, vel: .75, tiro: 'fogo', cores: ['#3a2a26','#ff7a1c','#ffd27a'], Q: {"parado_0":[0,0,180,99,94,97],"parado_1":[180,0,181,108,95,106],"parado_2":[361,0,180,113,95,112],"parado_3":[541,0,180,109,94,106],"parado_4":[721,0,179,99,93,97],"parado_5":[900,0,180,100,94,97],"mover_0":[1080,0,199,82,98,79],"mover_1":[0,113,197,99,96,97],"mover_2":[197,113,190,104,99,103],"mover_3":[387,113,202,89,100,88],"mover_4":[589,113,213,86,104,84],"mover_5":[802,113,180,95,94,93],"golpe_0":[982,113,141,130,75,128],"golpe_1":[1123,113,138,134,74,131],"golpe_2":[0,247,232,110,114,108],"golpe_3":[232,247,228,108,108,103],"golpe_4":[460,247,159,112,84,110],"golpe_5":[619,247,180,95,94,94],"tiro_0":[799,247,145,124,79,121],"tiro_1":[944,247,172,125,85,123],"tiro_2":[1116,247,224,119,104,117],"tiro_3":[0,372,213,117,99,115],"tiro_4":[213,372,198,92,98,92],"tiro_5":[411,372,180,101,94,101],"dano_0":[591,372,156,122,73,119],"dano_1":[747,372,130,98,65,98],"dano_2":[877,372,169,112,92,109],"dano_3":[1046,372,180,99,94,98],"morte_0":[1226,372,174,122,87,114],"morte_1":[0,494,175,119,88,116],"morte_2":[175,494,174,106,87,106],"morte_3":[349,494,183,121,92,120],"morte_4":[532,494,177,105,91,103],"morte_5":[709,494,177,113,91,111]} },
});

// golpe de 50 tiques: 0-23 aviso (quadros 0 e 1), acerta no 24 (2 e 3), volta (4 e 5)
MOBS_SATO.GOLPE = { dura: 50, acerta: 24, frente: 20 };
MOBS_SATO.TIRO = {
  fogo: ['#ff9a3c', '#ffd27a', '#5a2a12'], azul: ['#3aa8ff', '#c8f2ff', '#ff9a3c'], verde: ['#6ae02a', '#d8ff9a', '#2a4a1a'],
  cristal: ['#5ad8f0', '#ffffff', '#4a6aa0'], aco: ['#ffb060', '#e8f0f8', '#7a8490'],
};
MOBS_SATO.quadroGolpe = a => a < 12 ? 0 : a < 24 ? 1 : a < 30 ? 2 : a < 37 ? 3 : a < 44 ? 4 : 5;
MOBS_SATO.quadro2 = function (e, f) {
  const s = this.skins[e.skin], L = (n, d) => n + '_' + Math.floor(f / d) % 6;
  if (e.atqT > 0) return e.atq + '_' + this.quadroGolpe(this.GOLPE.dura - e.atqT);
  if (e.kbT > 0) return 'dano_' + Math.floor(f / 5) % 2;
  if (s && s.ar) {
    if (e.state === 'wind') return e.st < 13 ? 'golpe_0' : 'golpe_1';
    if (e.state === 'dash') return e.st < 9 ? 'golpe_2' : 'golpe_3';
    if (e.swoopT > 0) return e.swoopT > 9 ? 'golpe_2' : 'golpe_3';
    return Math.hypot(e.vx || 0, e.vy || 0) > .5 ? L('mover', 5) : L('parado', 7);
  }
  return Math.abs(e.vx || 0) > .05 ? L('mover', 7) : L('parado', 10);
};

// tiro: fogo, fogo azul, veneno, lasca de cristal ou ferrão de aço
class MobTiro extends GosmaFogo {
  constructor(x, y, vx, vy, dmg, tipo) { super(x, y, 1, dmg); this.kind = 'mobTiro'; this.vx = vx; this.vy = vy; this.tipo = tipo; this.cor = MOBS_SATO.TIRO[tipo]; }
  update() {
    this.t++; this.x += this.vx; this.y += this.vy;
    if (Game.frame % 3 === 0) FX.parts.push({ x: this.x + 4, y: this.y + 4, vx: -this.vx * .2, vy: (Math.random() - .5) * .4, life: 11, max: 11, size: 1, color: this.cor[Math.random() < .6 ? 0 : 1], grav: 0, drag: .95, glow: true });
    if (this.t > 110 || World.isSolid(Math.floor((this.x + 4) / T), Math.floor((this.y + 4) / T))) { this.dead = true; FX.burst(this.x + 4, this.y + 4, 7, this.cor, { speed: 1.5, life: 15, glow: true }); }
  }
  draw(c, X, Y) {
    const [a, b, d] = this.cor, x = X + 4, y = Y + 4;
    c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 8); g.addColorStop(0, a + 'cc'); g.addColorStop(1, a + '00'); c.fillStyle = g; c.fillRect(-8, -8, 16, 16);
    c.globalCompositeOperation = 'source-over'; c.rotate(Math.atan2(this.vy, this.vx));
    const pontudo = this.tipo === 'cristal' || this.tipo === 'aco', L = pontudo ? 6 : 4, H = pontudo ? 1.8 : 3;
    for (const [cor, k] of [[d, 1.25], [a, 1], [b, .5]]) { c.fillStyle = cor; c.beginPath(); c.moveTo(L * k, 0); c.quadraticCurveTo(0, -H * 1.3 * k, -L * k * (pontudo ? .8 : 1.5), 0); c.quadraticCurveTo(0, H * 1.3 * k, L * k, 0); c.fill(); }
    c.restore();
  }
}
// área do golpe de perto: invisível (o rastro já está na prancha), acompanha o bicho
class MobGolpe {
  constructor(e) { Object.assign(this, { kind: 'mobGolpe', e, dmg: e.contactDmg || 1, t: 0, dead: false, w: MOBS_SATO.GOLPE.frente, h: e.h }); this.segue(); }
  segue() { const e = this.e; this.x = e.dir > 0 ? e.x + e.w : e.x - this.w; this.y = e.y; }
  update() { if (++this.t > 9 || this.e.dead || !(this.e.atqT > 0)) this.dead = true; else this.segue(); }
  draw() { }
}

(() => {
  const M = MOBS_SATO, G = M.GOLPE, def = e => e.skin && M.skins[e.skin].v2 ? M.skins[e.skin] : null;
  // ---------- chão ----------
  function chao(e, s) {
    if (e.flash) e.flash--;
    const p = Game.player, walk = (.45 + Math.min(13, e.tier) * .025) * s.vel;
    e.atqCD = (e.atqCD ?? 40 + Math.random() * 60) - 1;
    if (e.kbT > 0) { e.kbT--; e.vx *= .85; if (!s.firme) e.atqT = 0; }
    else if (!(e.atqT > 0)) {
      e.vx = e.groundAI(150, walk, walk * 1.75);
      const dx = p.cx - e.cx, ad = Math.abs(dx), colado = ad < e.w / 2 + G.frente + 4;
      if (e.aggro > 0 && e.onGround && e.atqCD <= 0 && Math.abs(p.y + p.h - e.y - e.h) < 26 && (colado || s.tiro && ad > 48 && ad < 150) && e.seesPlayer(155)) {
        e.dir = Math.sign(dx) || e.dir; e.atqT = G.dura; e.vx = 0;
        e.atq = colado ? (s.perto && Math.random() < .5 ? 'tiro' : 'golpe') : 'tiro'; e.longe = !colado;
        e.atqCD = G.dura + (colado ? 60 + Math.random() * 60 : 150 + Math.random() * 90);
      }
    }
    if (e.atqT > 0) {
      const a = G.dura - --e.atqT;
      if (!(e.kbT > 0)) e.vx = !e.longe && a >= G.acerta && a < G.acerta + 8 && !e.blockedAhead(e.dir) ? e.dir * 1.5 : 0;
      if (a === G.acerta) {
        if (e.longe) Game.projectiles.push(new MobTiro(e.cx + e.dir * (e.w / 2 + 2), e.y + e.h * .4, e.dir * 2.4, 0, e.contactDmg || 1, s.tiro));
        else Game.projectiles.push(new MobGolpe(e));
        Sfx.play('slash');
      }
    }
    e.vy = Math.min(e.vy + GRAV, MAXFALL);
    moveBody(e);
    // patrulha: sobe degrau, vira na parede e na beirada (igual aos outros bichos de chão)
    if (e.kbT === 0 && !(e.aggro > 0) && !(e.atqT > 0)) {
      if (e.hitWall) { if (e.onGround) { if (e.canStep(e.dir)) e.vy = -3.9; else e.dir *= -1; } }
      else if (e.onGround && e.blockedAhead(e.dir) && !e.lidJump(e.dir)) e.dir *= -1;
    }
  }
  for (const C of [Crawler, Hopper, Golem]) {
    const antes = C.prototype.update;
    C.prototype.update = function () { const s = def(this); return s && !s.ar ? chao(this, s) : antes.call(this); };
  }
  // ---------- ar: voa como o bicho de baixo; de média distância para e atira mirando ----------
  for (const C of [Flyer, Wasp]) {
    const antes = C.prototype.update;
    C.prototype.update = function () {
      const s = def(this); if (!s) return antes.call(this);
      const p = Game.player, dx = p.cx - this.cx, dy = p.cy - this.cy, d = Math.hypot(dx, dy) || 1;
      this.atqCD = (this.atqCD ?? 60 + Math.random() * 120) - 1;
      if (this.atqT > 0 && !(this.kbT > 0)) {
        if (this.flash) this.flash--;
        this.t++; this.vx *= .85; this.vy *= .85; if (Math.abs(dx) > 2) this.facing = Math.sign(dx);
        if (G.dura - --this.atqT === G.acerta) {
          const x = this.cx + this.facing * 9, y = this.cy, ax = p.cx - x, ay = p.cy - y, k = 2.2 / (Math.hypot(ax, ay) || 1);
          Game.projectiles.push(new MobTiro(x, y, ax * k, ay * k, this.contactDmg || 1, s.tiro)); Sfx.play('slash');
        }
        moveBody(this); return;
      }
      this.atqT = 0;
      antes.call(this);
      if (this.kbT > 0) return;
      if (this.kind === 'flyer' && Math.abs(this.vx) > .2) this.facing = Math.sign(this.vx);
      const livre = this.kind === 'wasp' ? this.state === 'hover' : !(this.swoopT > 0);
      if (!this.minion && livre && this.atqCD <= 0 && d > 40 && d < 150 && p.state === 'normal' && Cls.los(this.cx, this.cy, p.cx, p.cy)) {
        this.atq = 'tiro'; this.atqT = G.dura; this.atqCD = G.dura + 160 + Math.random() * 100;
      }
    };
  }
  // imagens: depois que o jogo abriu, para não pesar na entrada (até chegar, aparece o desenho antigo)
  for (const s of Object.values(M.skins)) if (s.v2) { s.img = new Image(); s.img.onload = () => { if (typeof Hunts !== 'undefined') Hunts._bichos = null; }; s.img.onerror = () => console.error('Monstro novo: ' + s.src + ' não carregou'); }
  const carrega = () => { for (const s of Object.values(M.skins)) if (s.v2 && !s.img.src) s.img.src = s.src; };
  if (document.readyState === 'complete') carrega(); else addEventListener('load', carrega);
})();
