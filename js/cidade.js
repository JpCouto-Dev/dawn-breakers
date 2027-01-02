'use strict';
// ============================================================
//  Cidade do Amanhecer (pedido do Sato, 2026-12-29): cidade vertical, vista de lado, onde os jogadores online se encontram.
//  Todo mundo começa por ela ao entrar no jogo; depois, pelo botão Cidade da barra. Abre por cima da tela do jogo. Quem está nela não caça
//  (sem XP, item nem Gold, nem do servidor, nem de tempo fora se fechar o jogo aqui),
//  e só sai quem escolhe uma área em Hunts ou um chefe em Bosses.
//  A cidade da fonte que sobe ao céu (pedido do Sato, 2027-01-02): o desenho vivo está em js/cidade-viva.js; aqui, o que o jogador faz.
//  CHAO são linhas em unidades da arte (x E = mundo): sobem e descem com pontes e escadas. Prédio com "abre" leva a uma janela que já existe no jogo.
//  A água da fonte é o elevador: sobe sozinha e acelera; o dash tira dela em qualquer altura, e quem não sai chega ao Portal.
//  Tempo real: cada um manda só o que mudou (direção, pulo, queda) e a posição; os outros repetem a mesma física aqui.
// ============================================================
const Cidade = (() => {
  const E = CidadeViva.E, LW = 2576 * E, LH = 1725 * E, VISTA = 820, VEL = 430, GRAV = 2500, PULO = 1080, PULO2 = 960, DASH = 1150, DASH_T = .17, POR_SALA = 30, FALA_T = 6000;
  const X0 = 165 * E, X1 = 2556 * E; // até onde dá para andar
  // cada chão é uma linha de pontos [x, y]; dá para subir por baixo de todos e descer com ↓ (menos do primeiro, o térreo)
  const CHAO = [
    [[0, 1376], [1010, 1376], [1060, 1400], [1520, 1400], [1565, 1376], [2250, 1376], [2576, 1369]], // térreo e cais
    [[146, 1006], [300, 1034], [400, 1046], [560, 1042], [640, 1046], [760, 1024], [1020, 1024], [1060, 1010], [1100, 991], [1150, 978], [1205, 971], [1372, 971], [1427, 978], [1477, 991], [1516, 1010], [1560, 1024], [1860, 1024], [1960, 1044], [2100, 1046], [2260, 1030], [2428, 1000]], // Arena, ponte e Guildas
    [[380, 682], [540, 710], [700, 710], [780, 703], [1020, 701], [1060, 696], [1100, 678], [1150, 664], [1212, 655], [1364, 655], [1426, 664], [1476, 678], [1516, 696], [1560, 703], [1760, 708], [1940, 712], [2040, 702], [2112, 684]], // Magia, ponte e Ranking
    [[774, 378], [900, 387], [1150, 389], [1430, 389], [1700, 387], [1842, 376]], // Portal
    [[0, 1180], [498, 1180], [628, 1320], [666, 1371]], // aqueduto e escada da Forja
    [[688, 838], [812, 838], [952, 1019]], [[800, 838], [926, 710]], // escadas da esquerda
    [[1596, 872], [1690, 870], [1750, 834], [1852, 830]], [[1642, 710], [1764, 832]], // escadas da direita
    [[1656, 1200], [1800, 1184], [1950, 1178], [2112, 1196]], // muralha do Mercado
    [[2150, 1296], [2382, 1290]]].map(q => q.map(([x, y]) => [x * E, y * E]));
  // altura do chão q em x (null fora dele)
  const alt = (q, x) => { if (x < q[0][0] || x > q[q.length - 1][0]) return null; let i = 1; while (i < q.length - 1 && x > q[i][0]) i++; const [a, b] = q[i - 1], [c, d] = q[i]; return b + (d - b) * (x - a) / (c - a); };
  const AG = { x: 1289 * E, l: 64 * E, pe: 1300 * E, topo: 350 * E, t: 1.8 }; // coluna de água: meio, meia largura, de onde pega, onde acaba, tempo até o topo
  const painel = id => () => { if (UI.visible(id)) UI.front(document.getElementById(id)); else UI.togglePanel(id); };
  const LUGARES = [
    { nome: 'Fonte', x: 1180, c: 0, r: 0 },
    { nome: 'Forja', x: 410, c: 0, abre: painel('p-forja') },
    { nome: 'Taverna', x: 900, c: 0, dica: 'Tarefas', abre: painel('p-tarefas') },
    { nome: 'Mercado', x: 1700, c: 0, abre: () => Mercado.abre() },
    { nome: 'Armazém', x: 1925, c: 0 },
    { nome: 'Arena PVP', x: 588, c: 1, abre: painel('p-pvp') },
    { nome: 'Casa das Guildas', x: 2005, c: 1 },
    { nome: 'Magia', x: 600, c: 2, r: 100 },
    { nome: 'Casa dos Anéis', x: 752, c: 2, r: 90, abre: () => { if (!UI.visible('p-inv')) Inv.open('equip'); else UI.front(document.getElementById('p-inv')); } },
    { nome: 'Loja', x: 965, c: 2, abre: painel('p-loja') },
    { nome: 'Estilista', x: 1620, c: 2, dica: 'cores e outfits', abre: () => Tinta.abre() },
    { nome: 'Ranking', x: 1850, c: 2, abre: () => Nuvem.cliente ? Nuvem.abrirRanking() : UI.toast('Sem conexão com o servidor', 'warn') },
    { nome: 'Portal das Caçadas', x: 1289, c: 3, r: 200, dica: 'escolher a hunt', abre: painel('p-hunts') }].map(l => { const x = l.x * E; return Object.assign(l, { x, y: alt(CHAO[l.c], x) }); });
  let bt = null; // botão de ação do celular
  const SAI = { nome: 'Dash: sair da água', agua: true, abre: () => dash() };
  const SOBE = { nome: 'Subir pela água', agua: true, abre: () => molha(eu) };
  const VER = [['todos', 999], ['só 10', 10], ['ninguém', 0]];

  let aberta = false, box = null, cv, out, arte = null, raf = 0, ult = 0, cam = { x: 0, y: 0, z: 1 };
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
  // no = tempo desde que saiu do chão (0 = no chão); dj = tempo desde o pulo duplo (-1 = sem); ag = tempo na água (0 = fora); sem = a água não pega até pisar;
  // joga = para que lado a água o atirou no topo; ev = o que acabou de acontecer, para o desenho
  const novo = (x, y) => ({ x, y, vx: 0, vy: 0, d: 0, v: false, no: 0, pulos: 0, dash: 0, cai: null, ex: 0, ey: 0, dj: -1, ag: 0, sem: false, joga: 0, molhado: false, ev: '', chao: null });
  function molha(p) { p.ag = .001; p.chao = p.cai = null; p.vy = 0; p.no = .01; p.pulos = 1; p.dj = -1; p.joga = 0; p.molhado = true; p.ev = 'entra'; p.nova = true; }
  function passo(p, dt) {
    if (p.ag && p.dash > 0) { p.ag = 0; p.sem = true; p.pulos = 1; p.ev = 'dash'; } // saiu com o dash: ainda tem o pulo duplo
    if (p.ag) {
      p.ag += dt; p.no += dt; p.vx = 0; p.vy = -(110 + 1650 * Math.pow(Math.min(1, p.ag / AG.t), 1.3)); p.x += (AG.x - p.x) * Math.min(1, dt * 8); p.y += p.vy * dt; if (p.d) p.v = p.d < 0;
      if (p.y < AG.topo) { p.y = AG.topo; p.ag = 0; p.sem = true; p.joga = p.v ? -1 : 1; p.vx = VEL * p.joga; p.vy = -640; p.dj = 0; p.ev = 'topo'; }
      return;
    }
    if (p.dash > 0) { p.dash -= dt; p.vx = DASH * (p.v ? -1 : 1); p.vy = 0; }
    else { const q = (p.d || p.joga) * VEL, a = (p.no ? 3600 : 5600) * dt; p.vx += Math.max(-a, Math.min(a, q - p.vx)); p.vy = Math.min(1150, p.vy + GRAV * dt); }
    const x0 = p.x, y0 = p.y, era = p.chao; p.x = Math.max(X0, Math.min(X1, p.x + p.vx * dt)); p.y += p.vy * dt;
    if (p.cai) { const h = alt(p.cai, p.x); if (h === null || p.y > h + 40) p.cai = null; }
    let c = null, cy = 0;
    if (era && p.vy >= 0 && p.cai !== era) { // já estava no chão: acompanha a subida e a descida dele; com ↑, pega a escada que sobe dali
      c = era; cy = alt(era, p.x); if (cy === null) c = null;
      if (p.sobe || !c) for (const q of CHAO) { const a = q === era ? null : alt(q, x0), b = a === null ? null : alt(q, p.x); if (b !== null && Math.abs(a - y0) < 16 && (!c || b < cy - .01)) { c = q; cy = b; } }
    }
    if (!c && p.vy >= 0) for (const q of CHAO) { if (q === p.cai) continue; const b = alt(q, p.x), a = alt(q, x0); if (b !== null && y0 <= (a === null ? b : a) + .5 && p.y >= b && (!c || b < cy)) { c = q; cy = b; } }
    if (c) { if (!era && p.molhado) { p.molhado = false; p.ev = 'pisa'; } p.y = cy; p.vy = 0; p.no = 0; p.pulos = 0; p.dj = -1; p.chao = c; p.sem = false; p.joga = 0; }
    else { p.no += dt; p.chao = null; if (p.dj >= 0) p.dj += dt; if (!p.sem && p.dash <= 0 && Math.abs(p.x - AG.x) < AG.l && p.y < AG.pe && p.y > AG.topo + 90) molha(p); }
    if (p.d) p.v = p.d < 0;
  }
  function anda(p, dt) { while (dt > 0) { passo(p, Math.min(dt, 1 / 90)); dt -= 1 / 90; } }

  // ---------- eu ----------
  function pula() {
    alvo = null; if (eu.dash > 0 || eu.ag) return; // na água, só o dash tira
    if (eu.no < .1 && !eu.pulos) { eu.vy = -PULO; eu.pulos = 1; Sfx.play('jump'); } // .1 s de tolerância na beirada
    else if (eu.pulos < 2) { eu.vy = -PULO2; eu.pulos = 2; eu.dj = 0; eu.djN = true; Sfx.play('djump'); } else return;
    eu.no = Math.max(eu.no, .001); eu.nova = true;
  }
  function solta() { if (eu && eu.pulos === 1 && eu.vy < -420) { eu.vy = -420; eu.nova = true; } } // soltou cedo: pulo menor
  function desce() { alvo = null; if (eu.chao && eu.chao !== CHAO[0]) { eu.cai = eu.chao; eu.sem = true; eu.nova = true; } }
  function dash() { if (eu.dash > 0 || performance.now() - (eu.dashT || 0) < 650) return; alvo = null; eu.dash = DASH_T; eu.dashT = performance.now(); eu.nova = true; Sfx.play('dash'); }
  function aperta(a) { if (a === 'jump') pula(); else if (a === 'down') desce(); else if (a === 'dash') dash(); else if (a === 'up' && perto && perto.agua && !eu.ag) entra(); } // ↑ só chama a água; prédio e morador, só com E, clique ou o botão do celular (pedido do Sato, 2027-01-02)
  function comanda() {
    const t = (teclas.has('right') ? 1 : 0) - (teclas.has('left') ? 1 : 0); if (t) alvo = null;
    if (alvo && Math.abs(alvo.x - eu.x) < 12) { const q = alvo.l; alvo = null; if (q) entra(q); }
    eu.sobe = teclas.has('up'); eu.d = t || (alvo ? Math.sign(alvo.x - eu.x) : 0);
  }
  function entra(l = perto) {
    if (eu.ag) return dash(); if (!l || !eu.chao) return; if (l.agua) { alvo = null; Sfx.play('ui'); return l.abre(); } teclas.clear(); alvo = null;
    if (l.abre) { Sfx.play('ui'); l.abre(); } else UI.toast(`${l.nome}: abre em breve`, 'info');
  }
  // vai direto a um lugar (lista "Ir para")
  function vai(l) { Object.assign(eu, novo(l.x + (l.r === 0 ? (Math.random() * 120 - 60) : 0), l.y), { nova: true }); eu.y = alt(CHAO[l.c], eu.x) - 1; alvo = null; cam.pronta = false; }

  // ---------- tempo real ----------
  const meus = () => ({ n: String((Slots.get() || {}).name || '').slice(0, 14), c: CLS, o: Outfits.of() || '', l: S.level, x: Math.round(eu.x), y: Math.round(eu.y), em: desde });
  function manda() {
    if (!ligado) return; const t = Date.now(), parado = !eu.d && !!eu.chao && Math.abs(eu.vx) < 1, mudou = eu.nova || eu.d !== env.d || (parado && !env.parado);
    if (!(mudou && t - env.t > 120) && !(!parado && t - env.t > 1200)) return;
    const m = { u: uid, x: Math.round(eu.x), y: Math.round(eu.y), d: eu.d, vy: Math.round(eu.vy) }; if (eu.dash > 0) m.q = eu.v ? -1 : 1; if (eu.ag) m.g = +eu.ag.toFixed(2); if (eu.sobe) m.i = 1; if (eu.sem) m.w = 1; if (eu.cai) m.c = 1; if (eu.djN) { if (eu.dj >= 0) m.j = 1; eu.djN = false; } if (parado) m.s = 1;
    env = { t, d: eu.d, parado }; eu.nova = false; canal.send({ type: 'broadcast', event: 'a', payload: m });
  }
  function recebe(m) {
    const p = m && gente.get(m.u); if (!p) return; const x = num(m.x, 0, LW, p.x), y = num(m.y, 0, LH, p.y);
    p.ex += p.x - x; p.ey += p.y - y; if (Math.hypot(p.ex, p.ey) > 500) p.ex = p.ey = 0; // a diferença some aos poucos; se for grande, é porque usou o "Ir para"
    p.x = x; p.y = y; p.d = Math.sign(num(m.d, -1, 1, 0)); p.vy = num(m.vy, -PULO, 1150, 0); p.t = Date.now(); if (m.s) p.vx = 0; p.no = p.vy ? .01 : p.no;
    if (m.j && p.vy) p.dj = 0; p.dash = m.q ? DASH_T : 0; if (m.q) p.v = m.q < 0; p.sobe = !!m.i; p.sem = !!m.w; p.chao = null;
    const ag = num(m.g, 0, 4, 0); if (ag && !p.ag) molha(p); p.ag = ag; if (m.s) { p.y = y - 1; p.vy = 1; }
    p.cai = m.c ? CHAO.find(q => { const h = q === CHAO[0] ? null : alt(q, x); return h !== null && Math.abs(h - y) < 60; }) || null : null;
  }
  // a presença guarda onde cada um parou: quem chega depois já vê todos no lugar
  function marcaLugar() {
    if (!ligado || eu.d || !eu.chao || Date.now() - marcaT < 4000) return; const m = meus(), k = JSON.stringify(m); if (k === marca) return;
    marca = k; marcaT = Date.now(); canal.track(m).catch(() => { marca = ''; });
  }
  function entraCanal() {
    saiCanal(); if (!Nuvem.logado) return;
    sb = Nuvem.cliente; uid = Nuvem.uid; const c = canal = sb.channel('cidade-fonte-' + sala, { config: { presence: { key: uid }, broadcast: { self: false } } });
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
      if (u === uid) continue; tem.add(u); let p = gente.get(u); const x = num(m.x, X0, X1, 1180 * E), y = num(m.y, 0, LH, 1376 * E) - 1;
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
    return arte || (arte = CidadeViva.carrega().then(() => { if (box) pinta(); }).catch(e => { arte = null; throw e; }));
  }
  function boneco(p, t) {
    const F = Hero.anim(p.cls, p.out || ''); if (!F) return; const X = p.x + p.ex, Y = p.y + p.ey, corre = Math.abs(p.vx) > 40;
    const dj = !p.ag && p.dj >= 0 && F.dj ? F.dj[Math.floor(p.dj * 15)] : null; // o mesmo ritmo do jogo: 4 quadros de 60 por desenho
    const q = p.ag ? F.jump[Math.min(F.jump.length - 1, 1)] : dj ? dj : p.dash > 0 && F.pdash ? F.pdash : p.no > .05 ? (p.vy < 0 ? F.jump[Math.min(F.jump.length - 1, p.vy < -700 ? 0 : p.vy < -400 ? 1 : p.vy < -120 ? 2 : 3)] : F.fall[Math.min(F.fall.length - 1, p.vy < 500 ? 0 : p.vy < 900 ? 1 : 2)])
      : corre ? F.run[Math.floor(t / 62 * 8 / (F.passo || 8) + (p.fase || 0)) % F.run.length] : Palco.parado(p.cls, p.out || '', t, p.fase || 0);
    if (!q) return; const k = 1.02 * (F.tam || 1);
    out.save(); out.translate(X, Y); if (!(p.no > .05)) { out.fillStyle = '#14082066'; out.beginPath(); out.ellipse(0, 0, 25, 6, 0, 0, 7); out.fill(); } if (p.v) out.scale(-1, 1);
    out.drawImage(q.cv, -q.ax * k, -q.ay * k + 1, q.w * k, q.h * k); out.restore();
  }
  let custo = 8, leve = 1, tq = 0; // aparelho lento: primeiro menos gotas e água mais simples (CidadeViva.leve), depois menos pontos na tela (leve)
  function quadro(t) {
    if (!aberta) return; raf = requestAnimationFrame(quadro); const dt = Math.min(.1, (t - ult) / 1000); ult = t;
    if (Game.mode !== 'play') { teclas.clear(); alvo = null; }
    custo += (Math.min(100, t - tq) - custo) * .03; tq = t; if (custo > 22 && !CidadeViva.emLeve) { CidadeViva.leve(true); custo = 16; } else if (custo > 27 && leve > .5) { leve -= .25; custo = 16; }
    comanda(); anda(eu, dt); manda();
    for (const p of gente.values()) { if (p.d && Date.now() - p.t > 2600) p.d = 0; anda(p, dt); const k = Math.exp(-dt * 11); p.ex *= k; p.ey *= k; }
    const dpr = Math.min(1.5, devicePixelRatio || 1) * leve, w = Math.max(1, Math.round(box.clientWidth * dpr)), h = Math.max(1, Math.round(box.clientHeight * dpr)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cam.pronta = false; }
    // câmera: segue de perto para os lados e com folga na altura
    const z1 = Math.max(h / VISTA, w / LW), m = Math.min(1, Math.max(1 / ZOOM, w / LW / z1, h / LH / z1)); if (Math.abs(m - zMin) > .001) { zMin = m; if (zoom < m) zoom = m; pintaZoom(); }
    zA = Math.max(zMin, Math.abs(zoom - zA) < .002 ? zoom : zA + (zoom - zA) * Math.min(1, dt * 10));
    const z = z1 * zA, vw = w / z, vh = h / z, ax = eu.x + (eu.v ? -40 : 40), ay = eu.y - 60;
    if (!cam.pronta) { cam.ax = ax; cam.ay = ay; cam.pronta = true; } else { cam.ax += (ax - cam.ax) * Math.min(1, dt * 6); cam.ay += (ay - cam.ay) * Math.min(1, dt * (eu.ag || Math.abs(ay - cam.ay) > vh * .3 ? 12 : 5)); }
    const cx = Math.max(0, Math.min(LW - vw, cam.ax - vw / 2)), cy = Math.max(0, Math.min(LH - vh, cam.ay - vh / 2)); cam.x = cx; cam.y = cy; cam.z = z / dpr;
    out.setTransform(1, 0, 0, 1, 0, 0); out.imageSmoothingEnabled = true; out.imageSmoothingQuality = 'medium';
    if (!CidadeViva.pronta) { out.fillStyle = '#6f6a94'; out.fillRect(0, 0, w, h); return; }
    CidadeViva.fundo(out, t / 1000, dt, w, h, cx / E, cy / E, vw / E, vh / E, z * E);
    out.setTransform(z, 0, 0, z, -cx * z, -cy * z); out.globalAlpha = 1; out.globalCompositeOperation = 'source-over';
    // quem aparece: os mais perto de mim, até o limite escolhido
    const max = VER[ver][1]; let L = [...gente.values()]; if (L.length > max) L = L.sort((a, b) => Math.hypot(a.x - eu.x, a.y - eu.y) - Math.hypot(b.x - eu.x, b.y - eu.y)).slice(0, max);
    L = L.filter(p => p.x > cx - 80 && p.x < cx + vw + 80 && p.y > cy - 20 && p.y < cy + vh + 130); L.push(eu);
    for (const p of gente.values()) if (!L.includes(p)) p.ev = '';
    for (const p of L) if (p.ev) { CidadeViva.acontece(p.ev, p.x + p.ex, p.y + p.ey, p.v ? -1 : 1); if (p === eu && p.ev !== 'pisa') Sfx.play(p.ev === 'dash' ? 'dash' : 'djump'); p.ev = ''; }
    if (alvo) { out.strokeStyle = '#ffd98acc'; out.lineWidth = 3; out.beginPath(); out.ellipse(alvo.x, eu.chao ? eu.y : alvo.y, 18, 5, 0, 0, 7); out.stroke(); }
    for (const p of L) { if (p.ag) CidadeViva.tras(p.x + p.ex, p.y + p.ey, t / 1000, p.ag); boneco(p, t); if (p.ag) CidadeViva.bolha(p.x + p.ex, p.y + p.ey, t / 1000, p.ag, dt); }
    CidadeViva.soltas(dt); CidadeViva.frente(t / 1000);
    // nomes e balões: em tamanho de tela, para dar para ler com a janela pequena
    out.setTransform(1, 0, 0, 1, 0, 0); out.textBaseline = 'alphabetic'; const f = dpr * num(15 * z / dpr, 11, 16, 13), X = p => (p.x + p.ex - cx) * z, Y = p => (p.y + p.ey - 104 - cy) * z;
    const txt = (s, x, y, c, m = 1) => { out.font = `700 ${f * m}px Georgia, serif`; out.textAlign = 'center'; out.lineWidth = f * .24; out.lineJoin = 'round'; out.strokeStyle = '#0a0806'; out.strokeText(s, x, y); out.fillStyle = c; out.fillText(s, x, y); };
    for (const p of L) { txt(p.nome, X(p), Y(p), p === eu ? '#8dff8a' : '#fff'); txt('Nv ' + p.nivel, X(p), Y(p) - f * 1.1, '#f2d08a', .78); }
    for (const p of L) if (p.fala && Date.now() - p.falaT < FALA_T) balao(p.fala, X(p), Y(p) - f * 2.2, f, w);
    const n = eu.chao && LUGARES.find(l => l.r !== 0 && eu.chao === CHAO[l.c] && Math.abs(l.x - eu.x) < (l.r || 120)) || (eu.chao && CHAO.indexOf(eu.chao) < 3 && Math.abs(eu.x - AG.x) < AG.l + 40 ? SOBE : eu.ag ? SAI : null); if (n !== perto) { perto = n; pinta(); }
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
    $q('.pr-s').textContent = !CidadeViva.pronta ? 'Abrindo a cidade...' : !Nuvem.logado ? 'Entre na sua conta para ver os outros jogadores' : !ligado ? 'Conectando...' : n === 1 ? 'Só você aqui por enquanto' : `${n} jogadores aqui`;
    $q('.cd-ver').textContent = 'Ver jogadores: ' + VER[ver][0];
    const b = $q('.pr-npc'); b.classList.toggle('on', !!perto); if (bt) { bt.classList.toggle('on2', !!perto); if (perto) bt.innerHTML = perto.agua ? (eu.ag ? '»<small>Sair</small>' : '≋<small>Subir</small>') : '✦<small>Entrar</small>'; } if (perto) b.querySelector('span').textContent = perto.abre ? perto.nome + (perto.dica ? ' · ' + perto.dica : '') : perto.nome + ' · em breve';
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
    // celular: botão de ação no lugar do Atacar, perto do polegar; só aparece quando há o que fazer ali
    const acts = document.querySelector('#touchpad .tp-acts');
    if (acts) { bt = document.createElement('button'); bt.className = 'tp-ent'; bt.setAttribute('aria-label', 'Entrar ou usar'); bt.addEventListener('pointerdown', e => { e.preventDefault(); Sfx.init(); entra(); }); bt.addEventListener('contextmenu', e => e.preventDefault()); acts.append(bt); }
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
      const l = eu.chao && LUGARES.find(l => l.r !== 0 && eu.chao === CHAO[l.c] && Math.abs(x - l.x) < (l.r || 120) && y < l.y + 10 && y > l.y - 260) || null; alvo = { x: num(l ? l.x : x, X0 + 4, X1 - 4, eu.x), y: eu.y, l };
    });
  }
  function entrar(chegou) { // chegou: acabou de entrar no jogo (a janela do tempo fora pode estar aberta)
    if (aberta) return chegou ? null : UI.toast('Você já está na Cidade. Para caçar, abra Hunts e escolha a área', 'info');
    if (Game.mode !== 'play' && !(chegou && Game.mode === 'popup')) return UI.toast('Entre no jogo com um personagem primeiro', 'warn');
    if (Game.pvp || Game.arena) return UI.toast('Termine a luta antes de ir para a Cidade', 'warn');
    deve = chegou && Nuvem.logado && S.sv && S.sv.marca ? SLOT : null;
    if (!box) cria(); carrega().catch(() => { UI.toast('A cidade não abriu. Confira a internet e tente de novo.', 'warn'); if (aberta && !CidadeViva.pronta) sair(); });
    eu = novo((1289 + (Math.random() < .5 ? -1 : 1) * (105 + Math.random() * 120)) * E, 1370 * E);
    // sempre a classe, o outfit e o nível de agora
    for (const [k, g] of [['cls', () => CLS], ['out', () => Outfits.of()], ['nome', () => (Slots.get() || {}).name || ''], ['nivel', () => S.level]]) Object.defineProperty(eu, k, { get: g });
    writeSave(); Store.set(Slots.k('musgo_online'), ''); // fechou o jogo na cidade: não conta como tempo caçando
    CacaServidor.fora = 14; // o servidor para de pagar a hunt no próximo segundo
    aberta = true; desde = Date.now(); sala = 1; alvo = perto = null; teclas.clear(); cam.pronta = false; env = { t: 0, d: 0, parado: true };
    document.body.classList.add('na-cidade'); document.getElementById('nav-cidade').classList.add('on'); Chat.canal('local');
    entraCanal(); pinta(); ult = performance.now(); tq = ult; custo = 16; raf = requestAnimationFrame(quadro);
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
  Sfx.play = function (n) { if (aberta && !['ui', 'jump', 'djump', 'dash'].includes(n)) return; return som.apply(this, arguments); };
  // escolheu a área ou o chefe e a viagem foi aceita: aí sim sai da cidade
  Game.travel = function () { const r = viaja.apply(this, arguments); if (aberta && this.fade.phase) sair(); return r; };
  Game.enterBoss = function () { const r = chefe.apply(this, arguments); if (aberta && this.arena) sair(); return r; };
  document.getElementById('nav-cidade').addEventListener('click', e => { e.currentTarget.blur(); Sfx.play('ui'); entrar(); });

  return { entrar, sair, fala, vai, CHAO, LUGARES, novo, passo, PULO, PULO2, get aberta() { return aberta; }, get eu() { return eu; }, get gente() { return gente; }, get pronta() { return CidadeViva.pronta; } };
})();
