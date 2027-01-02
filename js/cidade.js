'use strict';
// ============================================================
//  Cidade do Amanhecer (pedido do Sato, 2026-12-29): cidade vertical, vista de lado, onde os jogadores online se encontram.
//  Todo mundo começa por ela ao entrar no jogo; depois, pelo botão Cidade da barra. Abre por cima da tela do jogo. Quem está nela não caça
//  (sem XP, item nem Gold, nem do servidor, nem de tempo fora se fechar o jogo aqui),
//  e só sai quem escolhe uma área em Hunts ou um chefe em Bosses.
//  A arte são duas imagens (img/cidade): o fundo, que anda mais devagar, e a cidade. Medidas em unidades do mundo (3600 x 3500),
//  as mesmas da arte; o chão de cada lugar está em CHAO. Prédio com "abre" leva a uma janela que já existe no jogo.
//  Tempo real: cada um manda só o que mudou (direção, pulo, queda) e a posição; os outros repetem a mesma física aqui.
// ============================================================
const Cidade = (() => {
  const LW = 3600, LH = 3500, PISO = 3180, VISTA = 700, VEL = 430, GRAV = 2500, PULO = 1080, PULO2 = 960, DASH = 1150, DASH_T = .17, POR_SALA = 30, FALA_T = 6000, FUNDO_K = .6;
  // [x0, x1, y] de cada chão; menos o da praça, dá para subir por baixo e descer com ↓
  const CHAO = [[0, 3600, PISO], [60, 1180, 2560], [2440, 3540, 2480], [1300, 2320, 2330], [80, 1090, 1790], [2560, 3520, 1720], [1060, 2560, 1150],
    [1010, 1440, 1960], [2190, 2620, 1900], [1130, 1360, 2470], [2270, 2500, 2420],
    [1230, 1480, 1760], [2140, 2420, 1650], [1090, 1350, 1560], [2360, 2620, 1480], [1150, 1380, 1360], [2400, 2640, 1330], [1290, 1570, 2720], [2060, 2360, 2700], [1120, 1380, 2930], [2330, 2600, 2880]];
  const painel = id => () => { if (UI.visible(id)) UI.front(document.getElementById(id)); else UI.togglePanel(id); };
  const LUGARES = [
    { nome: 'Fonte', x: 1810, y: PISO, r: 0 },
    { nome: 'Mercado', x: 300, y: PISO, abre: () => Mercado.abre() },
    { nome: 'Estilista', x: 2960, y: PISO, r: 90, dica: 'cores e outfits', abre: () => Tinta.abre() },
    { nome: 'Loja', x: 3290, y: PISO, abre: painel('p-loja') },
    { nome: 'Forja', x: 300, y: 2560, abre: painel('p-forja') },
    { nome: 'Taverna', x: 900, y: 2560, dica: 'Tarefas', abre: painel('p-tarefas') },
    { nome: 'Casa das Guildas', x: 2700, y: 2480 },
    { nome: 'Armazém', x: 3290, y: 2480 },
    { nome: 'Ranking', x: 1810, y: 2330, abre: () => Nuvem.cliente ? Nuvem.abrirRanking() : UI.toast('Sem conexão com o servidor', 'warn') },
    { nome: 'Casa dos Anéis', x: 330, y: 1790, abre: () => { if (!UI.visible('p-inv')) Inv.open('equip'); else UI.front(document.getElementById('p-inv')); } },
    { nome: 'Magia', x: 840, y: 1790 },
    { nome: 'Arena PVP', x: 3040, y: 1720, abre: painel('p-pvp') },
    { nome: 'Portal das Caçadas', x: 1810, y: 1150, dica: 'escolher a hunt', abre: painel('p-hunts') }];
  const AGUA = [[1420, 1210, 60, 900], [2190, 1210, 50, 800], [760, 1720, 52, 760]];
  const VER = [['todos', 999], ['só 10', 10], ['ninguém', 0]];

  let aberta = false, box = null, cv, out, fundo = null, cidade = null, arte = null, raf = 0, ult = 0, cam = { x: 0, y: 0, z: 1 };
  let eu = null, gente = new Map(), alvo = null, perto = null, ver = Math.max(0, Math.min(2, +Store.get('db_cidade_ver') || 0));
  let sb = null, uid = null, canal = null, sala = 1, ligado = false, desde = 0, env = { t: 0, d: 0, parado: true }, marca = '', marcaT = 0, falouT = 0;
  let deve = null, adiantou = false; // deve: personagem que chegou com caçada aberta no servidor, de quando o jogo estava fechado
  const teclas = new Set();
  // zoom da câmera (pedido do JP, 2027-01-01): de 0,5x (vê o dobro da cidade) a 2x (o dobro do tamanho). Roda do mouse, botões ou dois dedos.
  // zMin: numa janela muito larga a cidade acaba antes do 0,5x; aí para na borda da arte. zA: o zoom de agora, que vai até o escolhido aos poucos
  const ZOOM = 2; let zoom = Math.max(1 / ZOOM, Math.min(ZOOM, +Store.get('db_cidade_zoom') || 1)), zA = zoom, zMin = 1 / ZOOM, zT = 0;
  function daZoom(v) {
    zoom = Math.max(zMin, Math.min(ZOOM, v)); if (Math.abs(zoom - 1) < .04) zoom = 1; pintaZoom();
    clearTimeout(zT); zT = setTimeout(() => Store.set('db_cidade_zoom', zoom.toFixed(3)), 400);
  }
  function pintaZoom() {
    if (!box) return; $q('.cd-z1').textContent = zoom.toFixed(1).replace('.', ',').replace(',0', '') + 'x';
    $q('[data-z="-1"]').disabled = zoom <= zMin + .001; $q('[data-z="1"]').disabled = zoom >= ZOOM - .001;
  }
  const num = (v, a, b, d) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
  const $q = s => box.querySelector(s);

  // ---------- física (a mesma para mim e para os outros) ----------
  const novo = (x, y) => ({ x, y, vx: 0, vy: 0, d: 0, v: false, no: 0, pulos: 0, dash: 0, cai: null, ex: 0, ey: 0, dj: -1 }); // no = tempo desde que saiu do chão (0 = no chão); dj = tempo desde o pulo duplo (-1 = sem)
  function passo(p, dt) {
    if (p.dash > 0) { p.dash -= dt; p.vx = DASH * (p.v ? -1 : 1); p.vy = 0; }
    else { const q = p.d * VEL, a = (p.no ? 3600 : 5600) * dt; p.vx += Math.max(-a, Math.min(a, q - p.vx)); p.vy = Math.min(1150, p.vy + GRAV * dt); }
    const y0 = p.y; p.x = Math.max(24, Math.min(LW - 24, p.x + p.vx * dt)); p.y += p.vy * dt;
    if (p.cai && p.y > p.cai[2] + 40) p.cai = null;
    let c = null; if (p.vy >= 0) for (const q of CHAO) if (q !== p.cai && p.x > q[0] - 10 && p.x < q[1] + 10 && y0 <= q[2] + .5 && p.y >= q[2] && (!c || q[2] < c[2])) c = q;
    if (c) { p.y = c[2]; p.vy = 0; p.no = 0; p.pulos = 0; p.dj = -1; p.chao = c; } else { p.no += dt; p.chao = null; if (p.dj >= 0) p.dj += dt; }
    if (p.d) p.v = p.d < 0;
  }
  function anda(p, dt) { while (dt > 0) { passo(p, Math.min(dt, 1 / 90)); dt -= 1 / 90; } }

  // ---------- eu ----------
  function pula() {
    alvo = null; if (eu.dash > 0) return;
    if (eu.no < .1 && !eu.pulos) { eu.vy = -PULO; eu.pulos = 1; Sfx.play('jump'); } // .1 s de tolerância na beirada
    else if (eu.pulos < 2) { eu.vy = -PULO2; eu.pulos = 2; eu.dj = 0; eu.djN = true; Sfx.play('djump'); } else return;
    eu.no = Math.max(eu.no, .001); eu.nova = true;
  }
  function solta() { if (eu && eu.pulos === 1 && eu.vy < -420) { eu.vy = -420; eu.nova = true; } } // soltou cedo: pulo menor
  function desce() { alvo = null; if (eu.chao && eu.chao[2] !== PISO) { eu.cai = eu.chao; eu.nova = true; } }
  function dash() { if (eu.dash > 0 || performance.now() - (eu.dashT || 0) < 650) return; alvo = null; eu.dash = DASH_T; eu.dashT = performance.now(); eu.nova = true; Sfx.play('dash'); }
  function aperta(a) { if (a === 'jump') pula(); else if (a === 'down') desce(); else if (a === 'dash') dash(); else if (a === 'up') entra(); }
  function comanda() {
    const t = (teclas.has('right') ? 1 : 0) - (teclas.has('left') ? 1 : 0); if (t) alvo = null;
    if (alvo && Math.abs(alvo.x - eu.x) < 12) { const q = alvo.l; alvo = null; if (q) entra(q); }
    eu.d = t || (alvo ? Math.sign(alvo.x - eu.x) : 0);
  }
  function entra(l = perto) {
    if (!l || !eu.chao) return; teclas.clear(); alvo = null;
    if (l.abre) { Sfx.play('ui'); l.abre(); } else UI.toast(`${l.nome}: abre em breve`, 'info');
  }
  // vai direto a um lugar (lista "Ir para")
  function vai(l) { Object.assign(eu, novo(l.x + (l.r === 0 ? (Math.random() * 300 - 150) : 0), l.y), { nova: true }); alvo = null; cam.pronta = false; }

  // ---------- tempo real ----------
  const meus = () => ({ n: String((Slots.get() || {}).name || '').slice(0, 14), c: CLS, o: Outfits.of() || '', l: S.level, x: Math.round(eu.x), y: Math.round(eu.y), em: desde });
  function manda() {
    if (!ligado) return; const t = Date.now(), parado = !eu.d && !!eu.chao && Math.abs(eu.vx) < 1, mudou = eu.nova || eu.d !== env.d || (parado && !env.parado);
    if (!(mudou && t - env.t > 120) && !(!parado && t - env.t > 1200)) return;
    const m = { u: uid, x: Math.round(eu.x), y: Math.round(eu.y), d: eu.d, vy: Math.round(eu.vy) }; if (eu.dash > 0) m.q = eu.v ? -1 : 1; if (eu.cai) m.c = 1; if (eu.djN) { if (eu.dj >= 0) m.j = 1; eu.djN = false; } if (parado) m.s = 1;
    env = { t, d: eu.d, parado }; eu.nova = false; canal.send({ type: 'broadcast', event: 'a', payload: m });
  }
  function recebe(m) {
    const p = m && gente.get(m.u); if (!p) return; const x = num(m.x, 0, LW, p.x), y = num(m.y, 0, PISO, p.y);
    p.ex += p.x - x; p.ey += p.y - y; if (Math.hypot(p.ex, p.ey) > 500) p.ex = p.ey = 0; // a diferença some aos poucos; se for grande, é porque usou o "Ir para"
    p.x = x; p.y = y; p.d = Math.sign(num(m.d, -1, 1, 0)); p.vy = num(m.vy, -PULO, 1150, 0); p.t = Date.now(); if (m.s) p.vx = 0; p.no = p.vy ? .01 : p.no;
    if (m.j && p.vy) p.dj = 0; p.dash = m.q ? DASH_T : 0; if (m.q) p.v = m.q < 0; p.cai = m.c ? CHAO.find(q => q[2] !== PISO && Math.abs(q[2] - y) < 60 && x > q[0] - 20 && x < q[1] + 20) || null : null;
  }
  // a presença guarda onde cada um parou: quem chega depois já vê todos no lugar
  function marcaLugar() {
    if (!ligado || eu.d || !eu.chao || Date.now() - marcaT < 4000) return; const m = meus(), k = JSON.stringify(m); if (k === marca) return;
    marca = k; marcaT = Date.now(); canal.track(m).catch(() => { marca = ''; });
  }
  function entraCanal() {
    saiCanal(); if (!Nuvem.logado) return;
    sb = Nuvem.cliente; uid = Nuvem.uid; const c = canal = sb.channel('cidade-' + sala, { config: { presence: { key: uid }, broadcast: { self: false } } });
    c.on('presence', { event: 'sync' }, () => { if (c === canal) lista(c.presenceState()); })
      .on('broadcast', { event: 'a' }, ({ payload: m }) => { if (c === canal) recebe(m); })
      .on('broadcast', { event: 'f' }, ({ payload: m }) => { const p = c === canal && m && gente.get(m.u), t = Date.now(); if (!p || typeof m.t !== 'string' || t - (p.falaT || 0) < 900) return; diz(p, m.t.slice(0, 120)); Chat.add('local', p.nome, p.fala); })
      .subscribe(st => { if (c !== canal) return; ligado = st === 'SUBSCRIBED'; if (ligado) { marca = JSON.stringify(meus()); marcaT = Date.now(); c.track(meus()); } pinta(); });
  }
  function saiCanal() { const c = canal; canal = null; ligado = false; marca = ''; gente.clear(); if (c && sb) sb.removeChannel(c); }
  function lista(st) {
    const L = Object.entries(st).map(([u, a]) => [u, a[a.length - 1] || {}]).sort((a, b) => num(a[1].em, 0, 9e15, 0) - num(b[1].em, 0, 9e15, 0) || (a[0] < b[0] ? -1 : 1));
    // cidade cheia: quem chegou por último vai para a próxima
    if (L.findIndex(x => x[0] === uid) >= POR_SALA) { sala++; UI.toast(`Cidade cheia. Você foi para a Cidade ${sala}`, 'info'); setTimeout(() => { if (aberta) entraCanal(); }, 0); return; }
    const tem = new Set();
    for (const [u, m] of L) {
      if (u === uid) continue; tem.add(u); let p = gente.get(u); const x = num(m.x, 24, LW - 24, 1810), y = num(m.y, 0, PISO, PISO);
      if (!p) gente.set(u, p = Object.assign(novo(x, y), { t: 0, fase: Math.floor(Math.random() * 140) })); else if (!p.d && p.chao && Date.now() - p.t > 1500 && Math.hypot(p.x - x, p.y - y) > 4) { p.x = x; p.y = y; }
      p.nome = String(m.n || '?').slice(0, 14); p.cls = CLASSES[m.c] ? m.c : 'andarilho'; p.nivel = num(m.l, 1, 1e6, 1) | 0;
      const k = typeof m.o === 'string' ? Tinta.valida(m.o) || Skins.key(p.cls, m.o) : ''; if (k !== p.out) { p.out = k; if (k && k[0] !== '#') Skins.carrega(k); }
    }
    for (const u of gente.keys()) if (!tem.has(u)) gente.delete(u);
    pinta();
  }
  const diz = (p, t) => { p.fala = t; p.falaT = Date.now(); };
  // chat, aba Local: na cidade vira balão para todos (js/chat.js)
  function fala(t) {
    if (!aberta) return true; const agora = Date.now(); if (agora - falouT < 1000) { UI.toast('Calma: uma mensagem por segundo', 'warn'); return false; }
    falouT = agora; diz(eu, t); if (ligado) canal.send({ type: 'broadcast', event: 'f', payload: { u: uid, t } }); return true;
  }

  // ---------- desenho ----------
  // uns 2 MB: baixa depois que o jogo carregou
  function carrega() {
    return arte || (arte = Promise.all(['fundo', 'cidade'].map(n => new Promise((ok, erro) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => { }) : Promise.resolve()).then(() => ok(i)); i.onerror = () => erro(new Error(n)); i.src = `img/cidade/${n}.webp?v=1`; })))
      .then(([a, b]) => { fundo = a; cidade = b; if (box) pinta(); }).catch(e => { arte = null; throw e; }));
  }
  function boneco(p, t) {
    const F = Hero.anim(p.cls, p.out || ''); if (!F) return; const X = p.x + p.ex, Y = p.y + p.ey, corre = Math.abs(p.vx) > 40;
    const dj = p.dj >= 0 && F.dj ? F.dj[Math.floor(p.dj * 15)] : null; // o mesmo ritmo do jogo: 4 quadros de 60 por desenho
    const q = dj ? dj : p.dash > 0 && F.pdash ? F.pdash : p.no > .05 ? (p.vy < 0 ? F.jump[Math.min(F.jump.length - 1, p.vy < -700 ? 0 : p.vy < -400 ? 1 : p.vy < -120 ? 2 : 3)] : F.fall[Math.min(F.fall.length - 1, p.vy < 500 ? 0 : p.vy < 900 ? 1 : 2)])
      : corre ? F.run[Math.floor(t / 62 * 8 / (F.passo || 8) + (p.fase || 0)) % F.run.length] : Palco.parado(p.cls, p.out || '', t, p.fase || 0);
    if (!q) return; const k = 1.02 * (F.tam || 1);
    out.save(); out.translate(X, Y); if (!(p.no > .05)) { out.fillStyle = '#14082066'; out.beginPath(); out.ellipse(0, 0, 25, 6, 0, 0, 7); out.fill(); } if (p.v) out.scale(-1, 1);
    out.drawImage(q.cv, -q.ax * k, -q.ay * k + 1, q.w * k, q.h * k); out.restore();
  }
  const NUVENS = Array.from({ length: 9 }, (_, i) => ({ x: (i * 977) % 4400, y: 500 + (i * 613) % 2300, r: 210 + (i * 131) % 220, v: 7 + i % 4 * 4 }));
  let nuvem = null;
  function quadro(t) {
    if (!aberta) return; raf = requestAnimationFrame(quadro); const dt = Math.min(.1, (t - ult) / 1000); ult = t;
    if (Game.mode !== 'play') { teclas.clear(); alvo = null; }
    comanda(); anda(eu, dt); manda();
    for (const p of gente.values()) { if (p.d && Date.now() - p.t > 2600) p.d = 0; anda(p, dt); const k = Math.exp(-dt * 11); p.ex *= k; p.ey *= k; }
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.max(1, Math.round(box.clientWidth * dpr)), h = Math.max(1, Math.round(box.clientHeight * dpr)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cam.pronta = false; }
    // câmera: segue de perto para os lados e com folga na altura
    const z1 = Math.max(h / VISTA, w / LW), m = Math.min(1, Math.max(1 / ZOOM, w / LW / z1, h / (PISO + 170) / z1)); if (Math.abs(m - zMin) > .001) { zMin = m; if (zoom < m) zoom = m; pintaZoom(); }
    zA = Math.max(zMin, Math.abs(zoom - zA) < .002 ? zoom : zA + (zoom - zA) * Math.min(1, dt * 10));
    const z = z1 * zA, vw = w / z, vh = h / z, ax = eu.x + (eu.v ? -40 : 40), ay = eu.y - 60;
    if (!cam.pronta) { cam.ax = ax; cam.ay = ay; cam.pronta = true; } else { cam.ax += (ax - cam.ax) * Math.min(1, dt * 6); cam.ay += (ay - cam.ay) * Math.min(1, dt * (Math.abs(ay - cam.ay) > vh * .3 ? 12 : 5)); }
    const cx = Math.max(0, Math.min(LW - vw, cam.ax - vw / 2)), cy = Math.max(0, Math.min(PISO + 170 - vh, cam.ay - vh / 2)); cam.x = cx; cam.y = cy; cam.z = z / dpr;
    out.setTransform(1, 0, 0, 1, 0, 0); out.imageSmoothingEnabled = true; out.imageSmoothingQuality = 'medium';
    if (!cidade) { out.fillStyle = '#4a4580'; out.fillRect(0, 0, w, h); return; }
    out.drawImage(fundo, cx * FUNDO_K / 2, cy * FUNDO_K / 2, vw / 2, vh / 2, 0, 0, w, h);
    out.setTransform(z, 0, 0, z, -cx * z, -cy * z);
    // nuvens passando e cascatas, entre o fundo e a cidade
    if (!nuvem) { nuvem = document.createElement('canvas'); nuvem.width = nuvem.height = 128; const g = nuvem.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#ffeee6aa'); q.addColorStop(1, '#ffeee600'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
    out.globalAlpha = .5; for (const n of NUVENS) { const X = (n.x + t / 1000 * n.v) % 4400 - 400; if (X + n.r * 2 > cx && X - n.r * 2 < cx + vw) { out.drawImage(nuvem, X - n.r * 1.8, n.y - n.r * .35, n.r * 3.6, n.r * .7); out.drawImage(nuvem, X - n.r * .7, n.y - n.r * .55, n.r * 1.7, n.r * .8); } } out.globalAlpha = 1;
    for (const [x, y, lw, lh] of AGUA) {
      if (x > cx + vw || x + lw < cx || y > cy + vh || y + lh < cy) continue;
      const g = out.createLinearGradient(0, y, 0, y + lh); g.addColorStop(0, '#cde8faf2'); g.addColorStop(.7, '#bed7f5b3'); g.addColorStop(1, '#e6e1f500'); out.fillStyle = g; out.fillRect(x, y, lw, lh);
      for (let i = 0; i < lh / 11; i++) { const Y = (i * 173 + t * (.34 + i % 5 * .05)) % lh; out.globalAlpha = 1 - Y / lh; out.fillStyle = i % 3 ? '#ffffff8c' : '#78a5d773'; out.fillRect(x + i * 37 % (lw - 4), y + Y, 4, 18 + i * 7 % 44); } out.globalAlpha = 1;
    }
    out.imageSmoothingEnabled = z !== 1; out.drawImage(cidade, cx, cy, vw, vh, cx, cy, vw, vh);
    // quem aparece: os mais perto de mim, até o limite escolhido
    const max = VER[ver][1]; let L = [...gente.values()]; if (L.length > max) L = L.sort((a, b) => Math.hypot(a.x - eu.x, a.y - eu.y) - Math.hypot(b.x - eu.x, b.y - eu.y)).slice(0, max);
    L = L.filter(p => p.x > cx - 80 && p.x < cx + vw + 80 && p.y > cy - 20 && p.y < cy + vh + 130); L.push(eu);
    if (alvo) { out.strokeStyle = '#ffd98acc'; out.lineWidth = 3; out.beginPath(); out.ellipse(alvo.x, eu.chao ? eu.y : alvo.y, 18, 5, 0, 0, 7); out.stroke(); }
    out.imageSmoothingEnabled = z < 1; for (const p of L) boneco(p, t);
    for (let i = 0; i < 34; i++) { const X = cx + ((i * 211 + t * .013 * (1 + i % 3) - cx) % vw + vw) % vw, Y = cy + ((i * 137 - t * .012 * (1 + i % 2) - cy) % vh + vh) % vh; out.globalAlpha = .45 + .45 * Math.sin(t / 500 + i); out.drawImage(Liso.ponto('#ffe096'), X - 7, Y - 7, 14, 14); } out.globalAlpha = 1;
    // nomes e balões: em tamanho de tela, para dar para ler com a janela pequena
    out.setTransform(1, 0, 0, 1, 0, 0); out.textBaseline = 'alphabetic'; const f = dpr * num(15 * z / dpr, 11, 16, 13), X = p => (p.x + p.ex - cx) * z, Y = p => (p.y + p.ey - 104 - cy) * z;
    const txt = (s, x, y, c, m = 1) => { out.font = `700 ${f * m}px Georgia, serif`; out.textAlign = 'center'; out.lineWidth = f * .24; out.lineJoin = 'round'; out.strokeStyle = '#0a0806'; out.strokeText(s, x, y); out.fillStyle = c; out.fillText(s, x, y); };
    for (const p of L) { txt(p.nome, X(p), Y(p), p === eu ? '#8dff8a' : '#fff'); txt('Nv ' + p.nivel, X(p), Y(p) - f * 1.1, '#f2d08a', .78); }
    for (const p of L) if (p.fala && Date.now() - p.falaT < FALA_T) balao(p.fala, X(p), Y(p) - f * 2.2, f, w);
    const n = eu.chao && LUGARES.find(l => l.r !== 0 && l.y === eu.y && Math.abs(l.x - eu.x) < (l.r || 120)) || null; if (n !== perto) { perto = n; pinta(); }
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
    $q('.pr-t').textContent = 'Cidade do Amanhecer' + (sala > 1 ? ' ' + sala : '');
    $q('.pr-s').textContent = !cidade ? 'Abrindo a cidade...' : !Nuvem.logado ? 'Entre na sua conta para ver os outros jogadores' : !ligado ? 'Conectando...' : n === 1 ? 'Só você aqui por enquanto' : `${n} jogadores aqui`;
    $q('.cd-ver').textContent = 'Ver jogadores: ' + VER[ver][0];
    const b = $q('.pr-npc'); b.classList.toggle('on', !!perto); if (perto) b.querySelector('span').textContent = perto.abre ? perto.nome + (perto.dica ? ' · ' + perto.dica : '') : perto.nome + ' · em breve';
  }
  function cria() {
    box = document.createElement('div'); box.id = 'cidade';
    box.innerHTML = `<canvas></canvas><div class="pr-topo"><b class="pr-t"></b><small class="pr-s" role="status"></small></div>
      <div class="cd-bot"><button class="cd-sai" title="Abrir a janela Hunts e escolher onde caçar">Escolher hunt</button><button class="cd-ir" aria-expanded="false">Ir para...</button><button class="cd-ver" title="Quantos jogadores aparecem para você"></button>
        <div class="cd-zoom" role="group" aria-label="Zoom da cidade"><button data-z="-1" title="Afastar (roda do mouse)" aria-label="Afastar">−</button><button class="cd-z1" data-z="0" title="Voltar ao tamanho normal"></button><button data-z="1" title="Aproximar (roda do mouse)" aria-label="Aproximar">+</button></div></div>
      <div class="cd-lista" hidden>${LUGARES.map((l, i) => `<button data-i="${i}">${l.nome}</button>`).join('')}</div>
      <small class="pr-caca">Caçada parada enquanto você está aqui</small><button class="pr-npc"><kbd>E</kbd><span></span></button>`;
    document.getElementById('stage').append(box); cv = $q('canvas'); out = cv.getContext('2d');
    const ir = $q('.cd-ir'), L = $q('.cd-lista'), abreL = on => { L.hidden = !on; document.body.classList.toggle('cd-lista-on', on); /* no celular a lista fica no lugar dos botões de toque */ ir.setAttribute('aria-expanded', on); };
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.blur(); });
    $q('.cd-sai').addEventListener('click', () => { Sfx.play('ui'); painel('p-hunts')(); }); ir.addEventListener('click', () => abreL(L.hidden));
    L.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { abreL(false); vai(LUGARES[b.dataset.i]); } });
    $q('.cd-ver').addEventListener('click', () => { ver = (ver + 1) % VER.length; Store.set('db_cidade_ver', String(ver)); pinta(); });
    $q('.pr-npc').addEventListener('click', () => entra());
    $q('.cd-zoom').addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (!b) return; Sfx.play('ui'); daZoom(+b.dataset.z ? zoom * Math.pow(Math.SQRT2, +b.dataset.z) : 1); });
    cv.addEventListener('wheel', e => { e.preventDefault(); const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 300 : 1); daZoom(zoom * Math.exp(-Math.max(-150, Math.min(150, d)) * .0015)); }, { passive: false });
    // dois dedos: abrir aproxima, fechar afasta; o boneco não anda por causa deles
    const dedos = new Map(); let pin = null; const vao = () => { const [a, b] = [...dedos.values()]; return Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])); };
    cv.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; dedos.set(e.pointerId, [e.clientX, e.clientY]); if (dedos.size === 2) pin = [vao(), zoom]; if (dedos.size > 1) { alvo = null; e.stopImmediatePropagation(); } });
    cv.addEventListener('pointermove', e => { if (!dedos.has(e.pointerId)) return; dedos.set(e.pointerId, [e.clientX, e.clientY]); if (pin && dedos.size === 2) daZoom(pin[1] * vao() / pin[0]); });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (dedos.delete(e.pointerId)) pin = null; });
    pintaZoom();
    // clique ou toque: anda até ali; em cima de um prédio do mesmo chão, vai até a porta e entra
    cv.addEventListener('pointerdown', e => {
      if (e.button) return; if (document.activeElement) document.activeElement.blur(); abreL(false); const q = cv.getBoundingClientRect(), x = (e.clientX - q.left) / cam.z + cam.x, y = (e.clientY - q.top) / cam.z + cam.y;
      const l = eu.chao && LUGARES.find(l => l.r !== 0 && l.y === eu.y && Math.abs(x - l.x) < (l.r || 120) && y < l.y + 10 && y > l.y - 260) || null; alvo = { x: num(l ? l.x : x, 30, LW - 30, eu.x), y: eu.y, l };
    });
  }
  function entrar(chegou) { // chegou: acabou de entrar no jogo (a janela do tempo fora pode estar aberta)
    if (aberta) return chegou ? null : UI.toast('Você já está na Cidade. Para caçar, abra Hunts e escolha a área', 'info');
    if (Game.mode !== 'play' && !(chegou && Game.mode === 'popup')) return UI.toast('Entre no jogo com um personagem primeiro', 'warn');
    if (Game.pvp || Game.arena) return UI.toast('Termine a luta antes de ir para a Cidade', 'warn');
    deve = chegou && Nuvem.logado && S.sv && S.sv.marca ? SLOT : null;
    if (!box) cria(); carrega().catch(() => { UI.toast('A cidade não abriu. Confira a internet e tente de novo.', 'warn'); if (aberta && !cidade) sair(); });
    eu = novo(1810 + (Math.random() < .5 ? -1 : 1) * (170 + Math.random() * 200), PISO);
    // sempre a classe, o outfit e o nível de agora
    for (const [k, g] of [['cls', () => CLS], ['out', () => Outfits.of()], ['nome', () => (Slots.get() || {}).name || ''], ['nivel', () => S.level]]) Object.defineProperty(eu, k, { get: g });
    writeSave(); Store.set(Slots.k('musgo_online'), ''); // fechou o jogo na cidade: não conta como tempo caçando
    CacaServidor.fora = 14; // o servidor para de pagar a hunt no próximo segundo
    aberta = true; desde = Date.now(); sala = 1; alvo = perto = null; teclas.clear(); cam.pronta = false; env = { t: 0, d: 0, parado: true };
    document.body.classList.add('na-cidade'); document.getElementById('nav-cidade').classList.add('on'); Chat.canal('local');
    entraCanal(); pinta(); ult = performance.now(); raf = requestAnimationFrame(quadro);
  }
  function sair() {
    if (!aberta) return; aberta = false; if (Game.mode !== 'title' && !Clientes.parado) Store.set(Slots.k('musgo_online'), SLOT || ''); deve = null; if (Game.mode === 'play') Game.dicas(); cancelAnimationFrame(raf); saiCanal(); teclas.clear(); perto = null; $q('.cd-lista').hidden = true;
    document.body.classList.remove('na-cidade', 'cd-lista-on'); document.getElementById('nav-cidade').classList.remove('on');
  }
  // chegou direto na cidade: pede ao servidor o que rendeu com o jogo fechado; a hunt abre e, como ele não está nela, para no segundo seguinte
  function acerta() {
    const C = CacaServidor; if (!deve || C.ocupado || C.espera) return; if (deve !== SLOT || C.r) { deve = null; return; }
    if (Game.mode === 'play' && Nuvem.logado && HUNTS.includes(World.id)) C.cacar([Nuvem.uid, SLOT, World.id, Game.huntD()].join('|')).then(() => { if (C.r || !C.espera) deve = null; });
  }
  setInterval(() => {
    if (!adiantou && Loader.aberto) { adiantou = true; carrega().catch(() => { }); } // já baixa a arte enquanto a pessoa entra na conta
    if (!aberta) return;
    if (Game.mode === 'title' || Game.pvp || Game.arena || Clientes.parado) return sair(); // trocou de personagem, aceitou duelo ou a conta abriu em outro lugar
    if ((Nuvem.logado ? Nuvem.uid : null) !== (canal ? uid : null)) entraCanal();
    acerta(); marcaLugar(); pinta();
  }, 1000);
  document.addEventListener('visibilitychange', () => { if (aberta && document.hidden) { teclas.clear(); alvo = null; eu.d = 0; eu.nova = true; env.t = 0; manda(); } });

  // teclas: na cidade, as de jogo andam e entram nos prédios aqui e não chegam ao personagem que está caçando
  addEventListener('keydown', e => {
    if (!aberta || Input.capture || Game.mode !== 'play' || (e.target && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.classList.contains('cr-sv')))) return; // cr-sv: quadro de tonalidade do Estilista
    const M = Input.map, eh = a => M[a] && M[a].includes(e.code);
    if (e.code === 'Escape') { if ($q('.cd-lista').hidden) return; $q('.cd-ir').click(); } // fecha a lista "Ir para"; sem ela, segue como no jogo: fecha a janela aberta ou abre o menu
    else if (e.code === 'KeyE') { if (!e.repeat) entra(); }
    else {
      const a = ['left', 'right', 'up', 'down', 'jump', 'dash'].find(eh);
      if (!a) { if (!['attack', 'heal', 'skill', 'skill2'].some(eh)) return; }
      else if (e.target && e.target.closest && e.target.closest('button') && e.code === 'Space') { e.stopImmediatePropagation(); return; } // espaço num botão em foco continua clicando
      else if (!e.repeat) { teclas.add(a); aperta(a); }
    }
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  addEventListener('keyup', e => { for (const a of ['left', 'right', 'up', 'down', 'jump']) if (Input.map[a].includes(e.code)) { teclas.delete(a); if (a === 'jump' && aberta) solta(); } });
  addEventListener('blur', () => teclas.clear());
  // botões de toque (js/mobile.js)
  const toque = Input.touch;
  Input.touch = function (a, on) { if (!aberta) return toque.apply(this, arguments); if (on) { Sfx.init(); teclas.add(a); aperta(a); } else { teclas.delete(a); if (a === 'jump') solta(); toque.call(this, a, false); } };

  // o jogo atrás fica parado e não conta como caçada; coberto, não precisa ser desenhado nem fazer barulho
  const passoJogo = Game.update, tela = Game.render, onde = CacaServidor.onde, som = Sfx.play, viaja = Game.travel, chefe = Game.enterBoss;
  Game.update = function () { if (aberta) return; return passoJogo.apply(this, arguments); };
  Game.render = function () { if (aberta) return; return tela.apply(this, arguments); };
  CacaServidor.onde = function () { return aberta ? '' : onde.apply(this, arguments); };
  Sfx.play = function (n) { if (aberta && !['ui', 'jump', 'dash'].includes(n)) return; return som.apply(this, arguments); };
  // escolheu a área ou o chefe e a viagem foi aceita: aí sim sai da cidade
  Game.travel = function () { const r = viaja.apply(this, arguments); if (aberta && this.fade.phase) sair(); return r; };
  Game.enterBoss = function () { const r = chefe.apply(this, arguments); if (aberta && this.arena) sair(); return r; };
  document.getElementById('nav-cidade').addEventListener('click', e => { e.currentTarget.blur(); Sfx.play('ui'); entrar(); });

  return { entrar, sair, fala, vai, CHAO, LUGARES, novo, passo, PULO, PULO2, get aberta() { return aberta; }, get eu() { return eu; }, get gente() { return gente; }, get pronta() { return !!cidade; } };
})();
