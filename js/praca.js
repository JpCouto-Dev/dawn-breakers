'use strict';
// ============================================================
//  Praça do Amanhecer (pedido do JP, 2026-12-29): lugar visto de cima onde os jogadores online se encontram.
//  Todo mundo começa por ela ao entrar no jogo; depois, pelo botão Praça da barra. Abre por cima da tela do jogo. Quem está na praça não caça: sem XP, item nem Gold,
//  nem do servidor, nem de tempo fora se fechar o jogo aqui (pedido do JP). Só sai daqui quem escolhe
//  uma área na janela Hunts (ou um chefe, em Bosses): nem o Esc nem o botão Praça tiram (pedido do JP).
//  Quem está na praça vem da presença do canal de tempo real do Supabase; o andar vai por mensagem só quando muda a
//  direção, quando para e a cada 1,2 s andando (os outros calculam o meio do caminho), para gastar pouco do plano.
//  Os NPCs só cumprimentam: a função de cada um ainda vai ser decidida. Medidas em unidades do mundo (1600 x 900); a arte é desenhada na metade.
// ============================================================
const Praca = (() => {
  const W = 800, H = 450, LW = W * 2, LH = H * 2, VEL = 230, PASSO = 95 /* ms por quadro: passo de quem anda */, POR_SALA = 30, FALA_T = 6000;
  const LIMITE = { x0: 40, x1: 1560, y0: 112, y1: 880 };
  // o que barra o caminho, na altura dos pés: [x0, y0, x1, y1] ou [cx, cy, rx, ry, 'e']
  const SOLIDO = [[40, 60, 432, 424], [1168, 60, 1552, 424], [536, 264, 26, 14, 'e'], [1068, 264, 26, 14, 'e'], [446, 378, 522, 424], [1086, 398, 1158, 458], [800, 470, 114, 54, 'e'],
    [74, 634, 278, 696], [1322, 634, 1526, 696], [386, 770, 590, 832], [1010, 770, 1214, 832], [750, 648, 850, 674], [38, 800, 130, 836], [1436, 806, 1538, 850], [800, 612, 26, 12, 'e'],
    ...[[578, 504], [1022, 504], [322, 860], [1278, 860], [666, 880], [934, 880]].map(([x, y]) => [x, y, 16, 9, 'e'])];
  const NPCS = [
    { nome: 'Mestre da Feira', x: 800, y: 612, tom: 100, k: 1.3, fala: 'Bem-vindo à Praça do Amanhecer! Aqui os aventureiros se encontram. A feira ainda está sendo montada, volte sempre.' },
    { nome: 'Boticária', x: 176, y: 656, tom: 70, barraca: 1, fala: 'Estou preparando os frascos. Logo a barraca abre!' },
    { nome: 'Ferreiro', cls: 'arqueiro', x: 1424, y: 656, tom: -95, v: 1, barraca: 1, fala: 'O carvão ainda não chegou. Passe aqui outro dia.' },
    { nome: 'Feirante', x: 488, y: 792, tom: 125, barraca: 1, fala: 'Fruta fresquinha! Quer dizer... quando a feira abrir.' },
    { nome: 'Alquimista', x: 1112, y: 792, tom: -90, v: 1, barraca: 1, fala: 'Não encoste nos vidros, por favor. Ainda estou testando.' }];

  for (const n of NPCS) n.fase = n.x * 7;

  let aberta = false, box = null, cv, out, chao, luzes, pecas = null, luz = [], placas = [], raf = 0, ult = 0, cam = { x: 0, y: 0, z: 1 };
  let deve = null; // personagem que chegou com caçada aberta no servidor, de quando o jogo estava fechado
  let eu = null, gente = new Map(), alvo = null, quer = null, dlg = null;
  let sb = null, uid = null, canal = null, sala = 1, ligado = false, desde = 0, env = { t: 0, vx: 0, vy: 0 }, marca = '', marcaT = 0, falouT = 0;
  const teclas = new Set();
  const num = (v, a, b, d) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ---------- arte ----------
  function monta() {
    let sd = 7, g; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = a => a[ri(0, a.length - 1)];
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (cx, cy, rx, ry, c) => { g.fillStyle = c; for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry + .01))); g.fillRect(cx - w, cy + y, w * 2, 1); } };
    const sombra = (x, y, rx, ry) => { g.globalAlpha = .38; ell(x, y, rx, ry, '#07080f'); g.globalAlpha = 1; };
    pecas = []; luz = []; placas = [];
    // cada objeto é um recorte próprio, com a linha do chão (base): quem está atrás é desenhado antes
    const peca = (base, x, y, w, h, fn) => { const c = mk(w, h); g = c.getContext('2d'); g.translate(-x, -y); fn(); pecas.push({ c, x: x * 2, topo: y * 2, y: base * 2 }); };

    chao = mk(W, H); g = chao.getContext('2d'); r(0, 0, W, H, '#30343f');
    for (let y = 0; y < H; y += 10) for (let x = -ri(0, 14); x < W;) {
      const w = ri(13, 20); r(x + 1, y + 1, w - 1, 9, pick(['#5d6373', '#565c6b', '#646a79', '#50566a', '#5a5f6c', '#6a6d78'])); r(x + 1, y + 1, w - 1, 1, '#7d8392'); r(x + 1, y + 9, w - 1, 1, '#434857'); r(x + 1, y + 1, 1, 1, '#30343f'); r(x + w - 1, y + 1, 1, 1, '#30343f');
      if (R() < .12) r(x + ri(2, 8), y + ri(3, 7), ri(2, 4), 1, '#454a59');
      if (R() < .09) { r(x, y + 8, ri(3, 7), 2, '#4f7040'); r(x + 1, y + 7, 2, 1, '#6b9150'); }
      x += w;
    }
    for (const [rx, ry, c] of [[112, 62, '#3a3a40'], [110, 60, '#8b8270'], [100, 53, '#3a3a40'], [98, 51, '#6f6a62']]) ell(400, 232, rx, ry, c);
    for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283; for (let k = 52; k < 61; k++) r(400 + Math.cos(a) * k * 1.84, 232 + Math.sin(a) * k, 1, 1, '#4a463f'); }
    for (let y = -50; y <= 50; y += 8) for (let x = -96; x < 96;) { const w = ri(10, 16); if ((x / 98) ** 2 + (y / 51) ** 2 < .86 && ((x + w) / 98) ** 2 + ((y + 8) / 51) ** 2 < .93) { r(400 + x, 232 + y, w - 1, 7, pick(['#79736a', '#827b70', '#736d66'])); r(400 + x, 232 + y, w - 1, 1, '#958d80'); } x += w; }
    // paliçada ao norte, com o portão
    for (let x = 0; x < W; x += 9) { if (x > 350 && x < 446) continue; r(x, 0, 8, 30, '#5f3d22'); r(x, 0, 2, 30, '#8a5d35'); r(x + 7, 0, 1, 30, '#38210f'); }
    r(0, 8, 352, 4, '#3d2512'); r(447, 8, 360, 4, '#3d2512'); r(0, 30, W, 5, '#07080f66');
    for (const x of [346, 440]) { r(x, 0, 15, 40, '#747886'); for (let j = 0; j < 40; j += 8) { r(x, j, 15, 1, '#4b4e5a'); r(x + (j % 16 ? 5 : 9), j, 1, 8, '#4b4e5a'); } r(x - 2, 38, 19, 4, '#8d91a0'); }

    const casa = (x, y, w, [t1, t2, t3, t4], placa) => peca(y + 150, x - 6, y - 20, w + 20, 184, () => {
      const rh = 84, wh = 66, b = y + rh + wh;
      g.globalAlpha = .4; r(x + 4, b, w + 4, 9, '#07080f'); g.globalAlpha = 1;
      r(x + 8, y + rh - 6, w - 16, wh + 6, '#7b5434'); for (let i = x + 8; i < x + w - 8; i += 9) { r(i, y + rh - 6, 1, wh + 6, '#583a22'); r(i + 1, y + rh - 6, 1, wh + 6, '#8f6641'); }
      r(x + 8, b - 8, w - 16, 8, '#5a5d68'); for (let i = x + 8; i < x + w - 10; i += 12) { r(i, b - 8, 11, 7, pick(['#747886', '#686c7a'])); r(i, b - 8, 11, 1, '#8d91a0'); }
      for (const i of [x + 8, x + w - 14]) { r(i, y + rh - 4, 6, wh - 4, '#432a18'); r(i + 1, y + rh - 4, 1, wh - 4, '#76502f'); } r(x + 8, y + rh + 14, w - 16, 3, '#432a18'); r(x + 8, y + rh - 6, w - 16, 9, '#2b1a10aa');
      const px = x + w / 2 - 15; r(px - 3, b - 54, 36, 54, '#33200f'); r(px, b - 51, 30, 51, '#6d4222'); for (let i = 0; i < 30; i += 6) r(px + i, b - 51, 1, 51, '#4a2b14');
      r(px, b - 40, 30, 2, '#33343c'); r(px, b - 14, 30, 2, '#33343c'); r(px + 23, b - 27, 3, 3, '#e3b75c'); r(px - 6, b, 42, 4, '#80848f'); r(px - 6, b, 42, 1, '#a0a4b0');
      for (const jx of [x + 22, x + w - 46]) {
        r(jx - 2, b - 46, 28, 26, '#3a2412'); r(jx, b - 44, 24, 22, '#ffca63'); r(jx + 2, b - 42, 9, 8, '#ffe6a0'); r(jx + 11, b - 44, 2, 22, '#4f3219'); r(jx, b - 34, 24, 2, '#4f3219'); r(jx - 3, b - 20, 30, 5, '#5d3a1c');
        for (let i = 0; i < 9; i++) r(jx - 2 + i * 3, b - 23 + ri(0, 1), 2, 3, pick(['#5f9a48', '#d95c5c', '#e8c35a', '#4b7f3a'])); luz.push([jx + 12, b - 34, 50, 1]);
      }
      for (let j = 0; j < rh; j += 7) { const e = Math.max(0, 12 - j * .3); for (let i = x + e - (j / 7 % 2 ? 5 : 0); i < x + w - e; i += 10) { const a = Math.max(i, x + e), z = Math.min(i + 10, x + w - e); if (z <= a) continue; r(a, y + j, z - a, 7, pick([t1, t1, t2])); r(a, y + j + 6, z - a, 1, t4); r(z - 1, y + j, 1, 6, t4); r(a, y + j, z - a - 1, 1, t3); } }
      r(x + 10, y - 4, w - 20, 6, t3); r(x + 10, y + 1, w - 20, 2, t4); r(x - 2, y + rh - 2, w + 4, 4, '#40250f'); r(x - 2, y + rh - 2, w + 4, 1, '#8a5a30');
      r(x + w - 44, y - 14, 18, 30, '#5c5f6b'); r(x + w - 46, y - 17, 22, 5, '#7c808d'); r(x + w - 40, y - 6, 6, 3, '#484b57'); r(x + w - 34, y + 3, 6, 3, '#484b57');
      r(x + w / 2 - 34, y + rh + 2, 68, 15, '#33200f'); r(x + w / 2 - 32, y + rh + 4, 64, 11, '#8a5f34'); r(x + w / 2 - 32, y + rh + 4, 64, 1, '#b98849');
      placas.push([placa, (x + w / 2) * 2, (y + rh + 10) * 2, b * 2]);
    });
    const barraca = (x, y, [a, b], tipo) => {
      peca(y + 58, x - 8, y + 14, 112, 72, () => { sombra(x + 48, y + 76, 54, 7); for (const i of [x + 3, x + 89]) { r(i, y + 18, 4, 56, '#4b2f19'); r(i + 1, y + 18, 1, 56, '#8a5d35'); } r(x + 7, y + 26, 82, 28, '#1c1520'); });
      peca(y + 77, x - 6, y - 4, 108, 84, () => {
        r(x, y + 52, 96, 8, '#a2713f'); r(x, y + 52, 96, 1, '#cf9a5b'); r(x + 2, y + 60, 92, 17, '#6a4425'); for (let i = x + 2; i < x + 94; i += 11) r(i, y + 60, 1, 17, '#452a15');
        for (let i = 0; i < 7; i++) {
          const q = x + 6 + i * 12.5, cy = y + 46;
          if (tipo === 'pocao') { r(q + 3, cy - 4, 3, 3, '#d8c9a0'); r(q + 2, cy - 1, 5, 2, '#cfe6ee'); r(q, cy + 1, 9, 6, ['#e0483f', '#4a9be8', '#5cc46a', '#b566e0'][i % 4]); r(q + 1, cy + 1, 2, 3, '#ffffffaa'); }
          else if (tipo === 'fruta') { for (let k = 0; k < 5; k++) { const fy = cy + 3 - (k > 2 ? 3 : 0); r(q + (k % 3) * 3, fy, 3, 3, ['#d9463c', '#e9a53a', '#7fb04a'][i % 3]); r(q + (k % 3) * 3, fy, 1, 1, '#fff5'); } r(q - 1, cy + 5, 11, 2, '#7a5129'); }
          else { const c = ['#c9d3e2', '#e3b75c', '#9fb0c9'][i % 3]; if (i % 2) { r(q + 3, cy - 9, 2, 14, c); r(q, cy + 3, 8, 2, '#7a5129'); } else { r(q, cy - 2, 9, 8, c); r(q + 2, cy, 5, 4, '#4c566b'); } }
        }
        for (let i = 0; i < 8; i++) { const c = i % 2 ? a : b; r(x - 4 + i * 13, y, 13, 22, c); r(x - 4 + i * 13, y, 13, 3, '#ffffff30'); r(x - 3 + i * 13, y + 22, 11, 4, c); r(x - 1 + i * 13, y + 26, 7, 2, c); r(x - 4 + i * 13, y + 20, 13, 2, '#00000030'); } r(x - 4, y - 2, 104, 3, '#5b3a1f');
      });
      luz.push([x + 48, y + 38, 62, 1]);
    };
    const poste = (x, y) => { luz.push([x + 3, y - 71, 92, 1]); peca(y, x - 8, y - 90, 26, 96, () => { sombra(x + 3, y, 9, 3); r(x - 1, y - 6, 9, 6, '#5e626f'); r(x - 1, y - 6, 9, 1, '#8a8e9b'); r(x + 1, y - 62, 5, 57, '#4b2f19'); r(x + 2, y - 62, 1, 57, '#8a5d35'); r(x - 4, y - 64, 15, 3, '#2b2d35'); r(x - 4, y - 80, 15, 16, '#2b2d35'); r(x - 2, y - 78, 11, 13, '#ffb545'); r(x, y - 76, 7, 9, '#ffe9a8'); r(x - 5, y - 83, 17, 4, '#3c3f4a'); r(x + 1, y - 87, 5, 4, '#3c3f4a'); }); };
    const barril = (x, y) => peca(y + 24, x - 6, y - 4, 32, 34, () => { sombra(x + 9, y + 24, 12, 4); r(x, y + 3, 18, 20, '#7d5129'); r(x + 1, y + 3, 3, 20, '#a2713f'); r(x - 1, y + 7, 20, 2, '#40434e'); r(x - 1, y + 17, 20, 2, '#40434e'); ell(x + 9, y + 3, 9, 3, '#a2713f'); ell(x + 9, y + 3, 7, 2, '#5a3819'); });
    const caixa = (x, y) => peca(y + 24, x, y, 28, 28, () => { r(x + 2, y + 22, 24, 4, '#07080f66'); r(x, y, 24, 24, '#8a5d35'); r(x, y, 24, 2, '#bb8650'); for (let i = 0; i < 20; i++) r(x + 2 + i, y + 2 + i, 3, 2, '#5e3c1e'); r(x, y, 2, 24, '#5e3c1e'); r(x + 22, y, 2, 24, '#5e3c1e'); r(x, y + 22, 24, 2, '#5e3c1e'); });
    const arvore = (x, y) => peca(y, x - 48, y - 106, 96, 116, () => { sombra(x, y, 30, 8); r(x - 6, y - 40, 12, 40, '#4a3020'); r(x - 4, y - 40, 3, 40, '#7a5434'); for (let i = 0; i < 150; i++) { const a = R() * 6.283, q = Math.sqrt(R()), cy = y - 66 + Math.sin(a) * q * 32; ell(Math.round(x + Math.cos(a) * q * 38), Math.round(cy), ri(4, 7), ri(3, 5), cy < y - 78 ? pick(['#5f9450', '#74a95c']) : cy < y - 58 ? pick(['#3f7343', '#4d8449']) : '#2c5638'); } });

    casa(24, 56, 196, ['#8f3029', '#7d2922', '#b4493b', '#4e1713'], 'ARMAZÉM'); casa(580, 56, 196, ['#35608f', '#2d5480', '#4f80b4', '#183350'], 'ESTILISTA');
    arvore(268, 132); arvore(534, 132); barril(226, 176); barril(240, 186); caixa(552, 180); caixa(546, 204);
    // fonte, com o sol nascente do jogo no topo
    peca(258, 338, 150, 124, 118, () => {
      sombra(400, 250, 58, 14); ell(400, 236, 52, 24, '#4f525e'); ell(400, 232, 52, 24, '#9a9eab'); ell(400, 232, 47, 20, '#5b5f6c'); ell(400, 233, 44, 18, '#2f7fb5'); ell(400, 231, 38, 13, '#4aa5d8');
      for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; r(400 + Math.cos(a) * 50, 232 + Math.sin(a) * 22, 1, 3, '#5b5f6c'); }
      r(394, 186, 12, 46, '#8d91a0'); r(394, 186, 3, 46, '#b7bbc7'); r(403, 186, 3, 46, '#666a78'); ell(400, 206, 24, 8, '#5b5f6c'); ell(400, 203, 24, 8, '#a8acb9'); ell(400, 203, 20, 5, '#5fc0ee'); r(396, 172, 8, 15, '#a8acb9');
      ell(400, 166, 9, 9, '#e3b75c'); ell(400, 166, 6, 6, '#fff0b8'); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; for (let k = 11; k < 15; k++) r(400 + Math.cos(a) * k, 166 + Math.sin(a) * k, 1, 1, '#f2d08a'); }
    });
    luz.push([400, 190, 95, 2]);
    barraca(40, 268, ['#c94b3f', '#f0e2c4'], 'pocao'); barraca(664, 268, ['#3f7f5a', '#f0e2c4'], 'arma'); barraca(196, 336, ['#d69a38', '#f0e2c4'], 'fruta'); barraca(508, 336, ['#7a4fae', '#f0e2c4'], 'pocao');
    for (const [x, y] of [[286, 252], [508, 252], [158, 430], [636, 430], [330, 440], [464, 440]]) poste(x, y);
    barril(22, 386); barril(44, 392); caixa(742, 384); caixa(720, 398);
    peca(337, 372, 320, 56, 24, () => { sombra(400, 337, 25, 3); r(378, 322, 44, 5, '#a2713f'); r(378, 322, 44, 1, '#cf9a5b'); r(378, 327, 44, 3, '#5e3c1e'); r(381, 330, 4, 7, '#4b2f19'); r(415, 330, 4, 7, '#4b2f19'); });
    peca(9999, 200, 55, 400, 60, () => { // varais de bandeirinhas: por cima de todos
      const fio = (x0, y0, x1, y1, b) => { const n = Math.abs(x1 - x0); let k = 0; for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + b * 4 * t * (1 - t); r(x, y, 1, 1, '#2a1d14'); if (i % 14 === 7) { const c = ['#e05a4e', '#f0c45c', '#5fae6b', '#5a9ad8', '#b57be0'][k++ % 5]; for (let j = 0; j < 8; j++) r(x - 4 + j / 2, y + 1 + j, 8 - j, 1, c); } } };
      fio(214, 66, 392, 62, 26); fio(408, 62, 586, 66, 26);
    });
    // noite com luz quente: multiplicada por cima de tudo
    luzes = mk(W, H); g = luzes.getContext('2d'); r(0, 0, W, H, '#747cae'); g.globalCompositeOperation = 'lighter';
    for (const [x, y, q, k] of luz) { const z = q * 1.5, d = g.createRadialGradient(x, y, 2, x, y, z), m = k === 2 ? ['#6fb0c8', '#24485a'] : ['#e09a48', '#6a3e18']; d.addColorStop(0, m[0]); d.addColorStop(.45, m[1]); d.addColorStop(1, '#000'); g.fillStyle = d; g.fillRect(x - z, y - z, z * 2, z * 2); }
  }

  // troca só a cor da roupa dos NPCs: pele, cabelo e metal ficam
  const TOM = { arqueiro: [70, 175], mago: [235, 320] }, tintas = new Map();
  function tinge(q, cls, h) {
    let c = tintas.get(q.cv); if (c && c[h]) return c[h];
    const n = mk(q.w, q.h), x = n.getContext('2d'); x.drawImage(q.cv, 0, 0); const im = x.getImageData(0, 0, q.w, q.h), d = im.data, [z0, z1] = TOM[cls];
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue; const A = d[i] / 255, B = d[i + 1] / 255, C = d[i + 2] / 255, M = Math.max(A, B, C), D = M - Math.min(A, B, C); if (D < .05) continue;
      let t = 60 * (M === A ? ((B - C) / D + 6) % 6 : M === B ? (C - A) / D + 2 : (A - B) / D + 4); if (t < z0 || t > z1) continue; t = (t + h + 360) % 360;
      const f = k => { const e = (k + t / 60) % 6; return (M - D * Math.max(0, Math.min(e, 4 - e, 1))) * 255; }; d[i] = f(5); d[i + 1] = f(3); d[i + 2] = f(1);
    }
    x.putImageData(im, 0, 0); if (!c) tintas.set(q.cv, c = {}); return c[h] = n;
  }

  // ---------- andar ----------
  const livre = (x, y) => x >= LIMITE.x0 && x <= LIMITE.x1 && y >= LIMITE.y0 && y <= LIMITE.y1 && !SOLIDO.some(s => s[4] ? ((x - s[0]) / (s[2] + 12)) ** 2 + ((y - s[1]) / (s[3] + 6)) ** 2 < 1 : x > s[0] - 12 && x < s[2] + 12 && y > s[1] - 4 && y < s[3] + 6);
  function anda(dt) {
    let vx = 0, vy = 0; const passo = VEL * dt;
    if (teclas.size) {
      alvo = quer = null; vx = (teclas.has('right') ? 1 : 0) - (teclas.has('left') ? 1 : 0); vy = (teclas.has('down') ? 1 : 0) - (teclas.has('up') ? 1 : 0);
      const n = Math.hypot(vx, vy) || 1; vx /= n; vy /= n;
      if (!livre(eu.x + vx * passo, eu.y + vy * passo)) { if (vx && livre(eu.x + Math.sign(vx) * passo, eu.y)) { vx = Math.sign(vx); vy = 0; } else if (vy && livre(eu.x, eu.y + Math.sign(vy) * passo)) { vy = Math.sign(vy); vx = 0; } else vx = vy = 0; }
    } else if (alvo) {
      const dx = alvo.x - eu.x, dy = alvo.y - eu.y, d = Math.hypot(dx, dy);
      if (d < alvo.menor - 2) { alvo.menor = d; alvo.t = 0; } else alvo.t += dt;
      if (d <= passo + 2 || alvo.t > 2.5 || (quer && Math.hypot(quer.x - eu.x, quer.y - eu.y) < 105)) alvo = null;
      else { // contorna: tenta reto e vai abrindo o ângulo, sempre para o mesmo lado enquanto estiver barrado
        const a = Math.atan2(dy, dx), testa = g => livre(eu.x + Math.cos(a + g) * passo, eu.y + Math.sin(a + g) * passo);
        let g = 0; if (testa(0)) alvo.lado = 0;
        else { const abre = s => { for (let k = .3; k < 2.8; k += .3) if (testa(k * s)) return k * s; return 0; }; if (!alvo.lado) { const p = abre(1), q = abre(-1); alvo.lado = p && (!q || p <= -q) ? 1 : -1; } g = abre(alvo.lado) || abre(-alvo.lado); }
        if (g || testa(0)) { vx = Math.cos(a + g); vy = Math.sin(a + g); } else alvo = null;
      }
    }
    eu.x += vx * passo; eu.y += vy * passo; eu.vx = vx; eu.vy = vy; eu.corre = !!(vx || vy); if (Math.abs(vx) > .1) eu.v = vx < 0;
    if (!alvo && quer) { const q = quer; quer = null; if (Math.hypot(q.x - eu.x, q.y - eu.y) < 170) conversa(q); }
    manda();
  }
  // os outros: seguem a última direção que chegou e deslizam até a posição certa
  function andaOutro(p, dt) {
    if (p.vx || p.vy) { if (Date.now() - p.t > 2200) p.vx = p.vy = 0; else { p.ax = num(p.ax + p.vx * VEL * dt, LIMITE.x0, LIMITE.x1, p.ax); p.ay = num(p.ay + p.vy * VEL * dt, LIMITE.y0, LIMITE.y1, p.ay); } }
    const dx = p.ax - p.x, dy = p.ay - p.y, d = Math.hypot(dx, dy), k = d > 400 ? 1 : Math.min(1, dt * 9); p.x += dx * k; p.y += dy * k;
    p.corre = !!(p.vx || p.vy) || d > 6; if (Math.abs(p.vx) > .1) p.v = p.vx < 0; else if (Math.abs(dx) > 6) p.v = dx < 0;
  }

  // ---------- tempo real ----------
  const meus = () => ({ n: String((Slots.get() || {}).name || '').slice(0, 14), c: CLS, o: Outfits.of() || '', l: S.level, x: Math.round(eu.x), y: Math.round(eu.y), em: desde });
  function manda() {
    if (!ligado) return; const t = Date.now(), parou = !eu.vx && !eu.vy, mudou = Math.hypot(eu.vx - env.vx, eu.vy - env.vy) > .25 || (parou && (env.vx || env.vy));
    if (!(mudou && t - env.t > 180) && !(!parou && t - env.t > 1200)) return;
    env = { t, vx: eu.vx, vy: eu.vy };
    canal.send({ type: 'broadcast', event: 'a', payload: { u: uid, x: Math.round(eu.x), y: Math.round(eu.y), vx: +eu.vx.toFixed(2), vy: +eu.vy.toFixed(2) } });
  }
  // a presença guarda onde cada um parou: quem chega depois já vê todos no lugar
  function marcaLugar() {
    if (!ligado || eu.corre || Date.now() - marcaT < 4000) return; const m = meus(), k = JSON.stringify(m); if (k === marca) return;
    marca = k; marcaT = Date.now(); canal.track(m).catch(() => { marca = ''; });
  }
  function entraCanal() {
    saiCanal(); if (!Nuvem.logado) return;
    sb = Nuvem.cliente; uid = Nuvem.uid; const c = canal = sb.channel('praca-' + sala, { config: { presence: { key: uid }, broadcast: { self: false } } });
    c.on('presence', { event: 'sync' }, () => { if (c === canal) lista(c.presenceState()); })
      .on('broadcast', { event: 'a' }, ({ payload: m }) => { const p = c === canal && m && gente.get(m.u); if (!p) return; p.ax = num(m.x, LIMITE.x0, LIMITE.x1, p.ax); p.ay = num(m.y, LIMITE.y0, LIMITE.y1, p.ay); p.vx = num(m.vx, -1, 1, 0); p.vy = num(m.vy, -1, 1, 0); p.t = Date.now(); })
      .on('broadcast', { event: 'f' }, ({ payload: m }) => { const p = c === canal && m && gente.get(m.u), t = Date.now(); if (!p || typeof m.t !== 'string' || t - (p.falaT || 0) < 900) return; diz(p, m.t.slice(0, 120)); Chat.add('local', p.nome, p.fala); })
      .subscribe(st => { if (c !== canal) return; ligado = st === 'SUBSCRIBED'; if (ligado) { marca = JSON.stringify(meus()); marcaT = Date.now(); c.track(meus()); } pinta(); });
  }
  function saiCanal() { const c = canal; canal = null; ligado = false; marca = ''; gente.clear(); if (c && sb) sb.removeChannel(c); }
  function lista(st) {
    const L = Object.entries(st).map(([u, a]) => [u, a[a.length - 1] || {}]).sort((a, b) => num(a[1].em, 0, 9e15, 0) - num(b[1].em, 0, 9e15, 0) || (a[0] < b[0] ? -1 : 1));
    // praça cheia: quem chegou por último vai para a próxima
    if (L.findIndex(x => x[0] === uid) >= POR_SALA) { sala++; UI.toast(`Praça cheia. Você foi para a Praça ${sala}`, 'info'); setTimeout(() => { if (aberta) entraCanal(); }, 0); return; }
    const tem = new Set();
    for (const [u, m] of L) {
      if (u === uid) continue; tem.add(u);
      let p = gente.get(u); const x = num(m.x, LIMITE.x0, LIMITE.x1, 800), y = num(m.y, LIMITE.y0, LIMITE.y1, 740);
      if (!p) gente.set(u, p = { x, y, ax: x, ay: y, vx: 0, vy: 0, t: 0, fase: Math.random() * 9e3 }); else if (!p.vx && !p.vy) { p.ax = x; p.ay = y; }
      p.nome = String(m.n || '?').slice(0, 14); p.cls = CLASSES[m.c] ? m.c : 'andarilho'; p.nivel = num(m.l, 1, 1e6, 1) | 0;
      const k = typeof m.o === 'string' ? Skins.key(p.cls, m.o) : ''; if (k !== p.out) { p.out = k; if (k) Skins.carrega(k); }
    }
    for (const u of gente.keys()) if (!tem.has(u)) gente.delete(u);
    pinta();
  }
  const diz = (p, t) => { p.fala = t; p.falaT = Date.now(); };
  // chat, aba Local: na praça vira balão para todos (js/chat.js)
  function fala(t) {
    if (!aberta) return true; const agora = Date.now(); if (agora - falouT < 1000) { UI.toast('Calma: uma mensagem por segundo', 'warn'); return false; }
    falouT = agora; diz(eu, t); if (ligado) canal.send({ type: 'broadcast', event: 'f', payload: { u: uid, t } }); return true;
  }

  // ---------- desenho ----------
  function boneco(p, t) {
    const cls = p.cls || 'mago', F = Hero.anim(cls, p.out || ''); if (!F) return;
    // o ritmo dos passos só depende do tempo: igual para todo lado. A fase (só para não respirarem todos juntos) não pode mudar com a posição
    const L = F[p.corre ? 'run' : 'idle'], n = p.corre ? L.length : 2, q = L[Math.floor((t + (p.fase || 0)) / (p.corre ? PASSO : 420)) % n], k = 1.12 * (p.k || 1) * (F.tam || 1);
    out.save(); out.translate(p.x, p.y); out.fillStyle = '#05060c66'; out.beginPath(); out.ellipse(0, -2, 30 * (p.k || 1), 9, 0, 0, 7); out.fill(); if (p.v) out.scale(-1, 1);
    out.drawImage(p.tom ? tinge(q, cls, p.tom) : q.cv, -q.ax * k, -q.ay * k, q.w * k, q.h * k); out.restore();
  }
  function quadro(t) {
    if (!aberta) return; raf = requestAnimationFrame(quadro); const dt = Math.min(.1, (t - ult) / 1000); ult = t;
    if (Game.mode !== 'play') teclas.clear();
    anda(dt); for (const p of gente.values()) andaOutro(p, dt);
    // tamanho da janela do jogo e câmera
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.max(1, Math.round(box.clientWidth * dpr)), h = Math.max(1, Math.round(box.clientHeight * dpr)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const z = Math.max(h / 700, w / LW), vw = w / z, vh = h / z, cx = num(eu.x - vw / 2, 0, LW - vw, 0), cy = num(eu.y - 45 - vh / 2, 0, LH - vh, 0); cam = { x: cx, y: cy, z: z / dpr };
    out.setTransform(z, 0, 0, z, -cx * z, -cy * z); out.imageSmoothingEnabled = false; out.drawImage(chao, 0, 0, LW, LH);
    if (alvo) { out.strokeStyle = '#ffd98aaa'; out.lineWidth = 2; out.beginPath(); out.ellipse(alvo.x, alvo.y, 14, 6, 0, 0, 7); out.stroke(); }
    const L = [...pecas, eu, ...gente.values(), ...NPCS].sort((a, b) => a.y - b.y);
    out.imageSmoothingEnabled = z < 1; for (const o of L) if (o.c) out.drawImage(o.c, o.x, o.topo, o.c.width * 2, o.c.height * 2); else boneco(o, t);
    out.globalCompositeOperation = 'multiply'; out.imageSmoothingEnabled = true; out.drawImage(luzes, 0, 0, LW, LH); out.globalCompositeOperation = 'lighter';
    for (const [x, y, q0, k] of luz) { const q = q0 * (1 + .05 * Math.sin(t / 130 + x)), d = out.createRadialGradient(x * 2, y * 2, 0, x * 2, y * 2, q); d.addColorStop(0, k === 2 ? '#5fc0ee38' : '#ffb54560'); d.addColorStop(1, '#0000'); out.fillStyle = d; out.fillRect(x * 2 - q, y * 2 - q, q * 2, q * 2); }
    for (let i = 0; i < 30; i++) { out.fillStyle = `rgba(255,208,120,${.25 + .25 * Math.sin(t / 500 + i)})`; out.fillRect((i * 197 + t * .012 * (1 + i % 3)) % LW, (i * 131 - t * .01 * (1 + i % 2) + 9e6) % LH, 3, 3); }
    out.globalCompositeOperation = 'source-over';
    for (const [s, x, y] of placas) { out.font = '700 15px Georgia, serif'; out.textAlign = 'center'; out.textBaseline = 'middle'; out.fillStyle = '#ffe9b8'; out.fillText(s, x, y); }
    // nomes e balões: em tamanho de tela, para dar para ler com a janela pequena
    out.setTransform(1, 0, 0, 1, 0, 0); out.textBaseline = 'alphabetic'; const f = dpr * num(16 * z / dpr, 11, 16, 13), X = p => (p.x - cx) * z, Y = p => (p.y - (p.barraca ? 134 : 106 * (p.k || 1)) - cy) * z;
    const txt = (s, x, y, c, m = 1) => { out.font = `700 ${f * m}px Georgia, serif`; out.textAlign = 'center'; out.lineWidth = f * .24; out.lineJoin = 'round'; out.strokeStyle = '#0a0806'; out.strokeText(s, x, y); out.fillStyle = c; out.fillText(s, x, y); };
    const P = [...gente.values(), eu].sort((a, b) => a.y - b.y);
    for (const n of NPCS) { txt(n.nome, X(n), Y(n), '#8fd6ff'); if (n.k) txt('!', X(n), Y(n) - f * 1.2, '#ffd24a', 1.9); }
    for (const p of P) { txt(p.nome, X(p), Y(p), p === eu ? '#8dff8a' : '#fff'); txt('Nv ' + p.nivel, X(p), Y(p) - f * 1.1, '#f2d08a', .78); }
    for (const p of P) if (p.fala && Date.now() - p.falaT < FALA_T) balao(p.fala, X(p), Y(p) - f * 2.2, f, w);
    const perto = NPCS.find(n => Math.hypot(n.x - eu.x, n.y - eu.y) < 170); if (perto && !dlg && perto !== box.perto) { box.perto = perto; pinta(); } else if (!perto && box.perto) { box.perto = null; pinta(); }
  }
  function balao(s, x, y, f, w) {
    out.font = `${f * .95}px Georgia, serif`; const max = Math.min(w * .6, f * 17), L = ['']; // quebra em linhas; palavra comprida demais é cortada
    for (let p of s.split(' ')) { while (out.measureText(p).width > max) { let k = p.length; while (out.measureText(p.slice(0, k)).width > max) k--; L.push(p.slice(0, k)); p = p.slice(k); } const n = (L[L.length - 1] + ' ' + p).trim(); if (out.measureText(n).width > max) L.push(p); else L[L.length - 1] = n; }
    const l = L.filter(Boolean), bw = Math.max(...l.map(q => out.measureText(q).width)) + f * 1.4, bh = l.length * f * 1.25 + f * .7, bx = num(x - bw / 2, 4, w - bw - 4, 4), by = Math.max(4, y - bh);
    out.fillStyle = '#fff6df'; out.beginPath(); out.roundRect(bx, by, bw, bh, f * .5); out.fill(); out.beginPath(); out.moveTo(x - f * .4, by + bh - 1); out.lineTo(x + f * .4, by + bh - 1); out.lineTo(x, by + bh + f * .5); out.fill();
    out.fillStyle = '#2a1a08'; out.textAlign = 'center'; l.forEach((q, i) => out.fillText(q, bx + bw / 2, by + f * 1.2 + i * f * 1.25));
  }

  // ---------- janela ----------
  function pinta() {
    if (!box) return; const n = gente.size + 1;
    box.querySelector('.pr-t').textContent = 'Praça do Amanhecer' + (sala > 1 ? ' ' + sala : '');
    box.querySelector('.pr-s').textContent = !Nuvem.logado ? 'Entre na sua conta para ver os outros jogadores' : !ligado ? 'Conectando...' : n === 1 ? 'Só você aqui por enquanto' : `${n} jogadores aqui`;
    box.querySelector('.pr-caca').textContent = 'Caçada parada enquanto você está aqui';
    const b = box.querySelector('.pr-npc'); b.classList.toggle('on', !!box.perto && !dlg); if (box.perto) b.querySelector('span').textContent = 'Conversar com ' + box.perto.nome;
    const d = box.querySelector('.pr-dlg'); d.classList.toggle('on', !!dlg); if (dlg) { d.querySelector('b').textContent = dlg.nome; d.querySelector('p').textContent = dlg.fala; }
  }
  function conversa(n) { dlg = n; if (Math.abs(n.x - eu.x) > 8) eu.v = n.x < eu.x; pinta(); }
  function cria() {
    box = document.createElement('div'); box.id = 'praca';
    box.innerHTML = `<canvas></canvas><div class="pr-topo"><b class="pr-t"></b><small class="pr-s" role="status"></small></div>
      <button class="pr-sai" title="Abrir a janela Hunts e escolher onde caçar">Escolher hunt</button><small class="pr-caca"></small>
      <button class="pr-npc"><kbd>E</kbd><span></span></button><div class="pr-dlg"><b></b><p></p><button>Fechar</button></div>`;
    document.getElementById('stage').append(box); cv = box.querySelector('canvas'); out = cv.getContext('2d');
    box.querySelector('.pr-sai').addEventListener('click', e => { e.currentTarget.blur(); Sfx.play('ui'); if (!UI.visible('p-hunts')) UI.togglePanel('p-hunts'); });
    box.querySelector('.pr-npc').addEventListener('click', e => { e.currentTarget.blur(); if (box.perto) conversa(box.perto); });
    box.querySelector('.pr-dlg button').addEventListener('click', () => { dlg = null; pinta(); });
    // clique ou toque: anda até lá; em cima de um NPC, vai até ele e conversa
    cv.addEventListener('pointerdown', e => {
      if (e.button) return; if (document.activeElement) document.activeElement.blur(); dlg = null; const q = cv.getBoundingClientRect(), x = (e.clientX - q.left) / cam.z + cam.x, y = (e.clientY - q.top) / cam.z + cam.y;
      quer = NPCS.find(n => Math.abs(x - n.x) < 48 && y < n.y + (n.barraca ? 36 : 8) && y > n.y - 125) || null;
      const a = quer ? { x: quer.x, y: quer.y + (quer.barraca ? 60 : 40) } : { x, y }; alvo = { x: num(a.x, LIMITE.x0, LIMITE.x1, 800), y: num(a.y, LIMITE.y0, LIMITE.y1, 700), menor: 1e9, t: 0, lado: 0 }; pinta();
    });
  }
  function entrar(chegou) { // chegou: acabou de entrar no jogo (a janela do tempo fora pode estar aberta)
    if (aberta) return chegou ? null : UI.toast('Você já está na Praça. Para caçar, abra Hunts e escolha a área', 'info');
    if (Game.mode !== 'play' && !(chegou && Game.mode === 'popup')) return UI.toast('Entre no jogo com um personagem primeiro', 'warn');
    if (Game.pvp || Game.arena) return UI.toast('Termine a luta antes de ir para a Praça', 'warn');
    if (!pecas) monta(); if (!box) cria();
    let x, y; do { x = 620 + Math.random() * 360; y = 700 + Math.random() * 80; } while (!livre(x, y));
    eu = { x, y, vx: 0, vy: 0, v: Math.random() < .5, get cls() { return CLS; }, get out() { return Outfits.of(); }, get nome() { return (Slots.get() || {}).name || ''; }, get nivel() { return S.level; } };
    writeSave(); Store.set(Slots.k('musgo_online'), ''); // fechou o jogo na praça: não conta como tempo caçando
    deve = chegou && Nuvem.logado && S.sv && S.sv.marca ? SLOT : null;
    CacaServidor.fora = 14; // o servidor para de pagar a hunt no próximo segundo, sem a espera de quem só passa por uma porta
    aberta = true; desde = Date.now(); sala = 1; alvo = quer = dlg = null; teclas.clear(); env = { t: 0, vx: 0, vy: 0 };
    document.body.classList.add('na-praca'); document.getElementById('nav-praca').classList.add('on'); Chat.canal('local');
    entraCanal(); pinta(); ult = performance.now(); raf = requestAnimationFrame(quadro);
  }
  function sair() {
    if (!aberta) return; aberta = false; if (Game.mode !== 'title' && !Clientes.parado) Store.set(Slots.k('musgo_online'), SLOT || ''); deve = null; if (Game.mode === 'play') Game.dicas(); cancelAnimationFrame(raf); saiCanal(); teclas.clear(); dlg = null; box.perto = null;
    document.body.classList.remove('na-praca'); document.getElementById('nav-praca').classList.remove('on');
  }
  // chegou direto na praça: pede ao servidor o que rendeu com o jogo fechado; a hunt abre e, como ele não está nela, para no segundo seguinte
  function acerta() {
    const C = CacaServidor; if (!deve || C.ocupado || C.espera) return; if (deve !== SLOT || C.r) { deve = null; return; }
    if (Game.mode === 'play' && Nuvem.logado && HUNTS.includes(World.id)) C.cacar([Nuvem.uid, SLOT, World.id, Game.huntD()].join('|')).then(() => { if (C.r || !C.espera) deve = null; });
  }
  setInterval(() => {
    if (!aberta) return;
    if (Game.mode === 'title' || Game.pvp || Game.arena || Clientes.parado) return sair(); // trocou de personagem, aceitou duelo ou a conta abriu em outro lugar
    if ((Nuvem.logado ? Nuvem.uid : null) !== (canal ? uid : null)) entraCanal();
    acerta(); marcaLugar(); pinta();
  }, 1000);
  document.addEventListener('visibilitychange', () => { if (aberta && document.hidden) { teclas.clear(); alvo = quer = null; eu.vx = eu.vy = 0; eu.corre = false; env.t = 0; manda(); } });

  // teclas: na praça, as de jogo andam e conversam aqui e não chegam ao personagem que está caçando
  addEventListener('keydown', e => {
    if (!aberta || Input.capture || Game.mode !== 'play' || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
    const M = Input.map, eh = a => M[a] && M[a].includes(e.code), dir = ['left', 'right', 'up', 'down'].find(eh);
    if (dir) { teclas.add(dir); dlg && (dlg = null, pinta()); }
    else if (e.code === 'Escape') { if (!dlg) return; dlg = null; pinta(); } // fecha a conversa; sem ela, segue como no jogo: fecha a janela aberta ou abre o menu
    else if (e.code === 'KeyE') { if (dlg) { dlg = null; pinta(); } else if (box.perto) conversa(box.perto); }
    else if (!['jump', 'attack', 'dash', 'heal', 'skill', 'skill2'].some(eh)) return;
    else if (e.target && e.target.closest && e.target.closest('button') && e.code === 'Space') { e.stopImmediatePropagation(); return; } // espaço num botão em foco continua clicando
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  addEventListener('keyup', e => { for (const d of ['left', 'right', 'up', 'down']) if (Input.map[d].includes(e.code)) teclas.delete(d); });
  addEventListener('blur', () => teclas.clear());

  // o jogo atrás fica parado e não conta como caçada; coberto, não precisa ser desenhado nem fazer barulho
  const passo = Game.update, tela = Game.render, onde = CacaServidor.onde, som = Sfx.play;
  Game.update = function () { if (aberta) return; return passo.apply(this, arguments); };
  Game.render = function () { if (aberta) return; return tela.apply(this, arguments); };
  CacaServidor.onde = function () { return aberta ? '' : onde.apply(this, arguments); };
  // escolheu a área ou o chefe e a viagem foi aceita: aí sim sai da Praça
  const viaja = Game.travel, chefe = Game.enterBoss;
  Game.travel = function () { const r = viaja.apply(this, arguments); if (aberta && this.fade.phase) sair(); return r; };
  Game.enterBoss = function () { const r = chefe.apply(this, arguments); if (aberta && this.arena) sair(); return r; };
  Sfx.play = function (n) { if (aberta && n !== 'ui') return; return som.apply(this, arguments); };
  document.getElementById('nav-praca').addEventListener('click', e => { e.currentTarget.blur(); Sfx.play('ui'); entrar(); });

  return { entrar, sair, fala, get aberta() { return aberta; }, get deve() { return deve; }, get eu() { return eu; }, get gente() { return gente; } };
})();
