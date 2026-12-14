// ---------- PVP: duelo entre dois jogadores online, por convite (pedido do usuário, 2026-12-14) ----------
// Como funciona:
//  - quem está logado (js/nuvem.js) e jogando com um personagem aparece "online" num canal de tempo real do Supabase (presença);
//  - no painel PVP digita-se o nome do boneco (ou clica-se nele na lista) e manda o convite;
//  - quem recebe tem 20 s para Aceitar ou Recusar;
//  - aceitou: os dois abrem a arena, contagem 3, 2, 1 e os bonecos lutam sozinhos até um zerar a vida. Sem poções.
// A luta não depende da internet: no convite vão a "semente" e o status do desafiante, na resposta o status de quem aceitou,
// e cada PC roda a mesma simulação passo a passo (mesmo resultado nos dois). A vida do duelo é só do duelo:
// não mexe na vida nem no save do personagem. A partir de 30 s de luta os golpes ficam 15% mais fortes a cada 5 s (fúria),
// e com 3 min ganha quem tiver mais vida (%), para nenhum duelo durar para sempre.
const Pvp = (() => {
  const CANAL = 'pvp-lobby', ESPERA = 20000, TPS = 60;
  const FURIA_T = 30 * TPS, FURIA_PASSO = 5 * TPS, FURIA_MAIS = .15, LIMITE = 180 * TPS;
  const W = 480, H = 210, CHAO = 172, K = 2; // arena em pixels do jogo; desenhada 2x

  let sb = null, uid = null, canal = null, online = new Map(), pendente = null, recebido = null, duelo = null;
  let ultimos = []; // resultados desta sessão
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = id => document.getElementById(id);
  const toast = (m, t) => { try { UI.toast(m, t || 'info'); } catch (e) { } };
  const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const clsNome = c => (CLASSES[c] || {}).name || c;
  const clsIco = c => (CLASSES[c] || {}).icon || '';

  // ---------- status do meu personagem para o duelo ----------
  function meuStatus() {
    const sl = Slots.get() || {}, cls = CLS, caster = Cls.caster(cls), ranged = cls !== 'andarilho';
    return {
      uid, apelido: (typeof Nuvem !== 'undefined' && Nuvem.apelido) || '', nome: sl.name || clsNome(cls), cls, nivel: S.level,
      hp: Stats.maxHp(), dmg: Stats.dmg(), crit: Stats.crit(), block: Stats.block(),
      cd: Stats.atkCD() + Cls.cdExtra(), mult: caster ? ORB_MULT : ranged ? ARROW_MULT : 1,
      alcance: caster ? 120 : ranged ? 145 : 24,
    };
  }
  // números que chegam pela rede: só aceita o que faz sentido (evita travar a arena com lixo)
  function limpar(f) {
    const n = (v, a, b, d) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
    return {
      uid: String(f.uid || ''), apelido: String(f.apelido || '').slice(0, 14), nome: String(f.nome || '?').slice(0, 14),
      cls: CLASSES[f.cls] ? f.cls : 'andarilho', nivel: n(f.nivel, 1, 1e6, 1) | 0,
      hp: n(f.hp, 1, 1e12, 1000), dmg: n(f.dmg, 1, 1e12, 10), crit: n(f.crit, 0, .75, 0), block: n(f.block, 0, .5, 0),
      cd: n(f.cd, 8, 200, 40) | 0, mult: n(f.mult, .1, 3, 1), alcance: n(f.alcance, 20, 160, 24),
    };
  }

  // ---------- simulação (igual nos dois PCs) ----------
  function rng32(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function Sim(seed, A, B) {
    const r = rng32(seed);
    const mk = (s, x, face) => Object.assign({}, s, { x, face, vida: s.hp, cdT: 24 + Math.floor(r() * 30), atkT: 0, anim: 0, vx: 0, hitT: 0 });
    this.f = [mk(A, 150, 1), mk(B, 330, -1)];
    this.t = 0; this.tiros = []; this.nums = []; this.fim = null; this.r = r;
  }
  Sim.prototype.furia = function () { return this.t < FURIA_T ? 1 : 1 + FURIA_MAIS * (1 + Math.floor((this.t - FURIA_T) / FURIA_PASSO)); };
  Sim.prototype.step = function () {
    if (this.fim) return;
    const r = this.r, F = this.f, fu = this.furia();
    this.t++;
    for (let i = 0; i < 2; i++) {
      const me = F[i], ot = F[1 - i];
      me.anim++; if (me.atkT > 0) me.atkT--; if (me.hitT > 0) me.hitT--;
      const d = Math.abs(ot.x - me.x);
      me.vx = 0;
      if (d > me.alcance + .5) {
        const passo = Math.min(1.2, d - me.alcance);
        me.x = Math.max(20, Math.min(W - 20, me.x + me.face * passo)); me.vx = me.face * passo;
      } else if (--me.cdT <= 0) {
        me.cdT = me.cd; me.atkT = 12;
        const bloq = r() < ot.block, crit = r() < me.crit, varia = Math.floor(r() * 3) - 1;
        const dmg = bloq ? 0 : Math.max(1, Math.round((me.dmg + varia) * me.mult * fu)) * (crit ? 2 : 1);
        if (me.cls === 'andarilho') this.tiros.push({ de: i, alvo: 1 - i, dmg, crit, bloq, perto: 5 });
        else this.tiros.push({ de: i, alvo: 1 - i, dmg, crit, bloq, x: me.x + me.face * 10, tipo: me.cls });
      }
    }
    for (let k = this.tiros.length - 1; k >= 0; k--) {
      const s = this.tiros[k], alvo = F[s.alvo];
      if (s.perto !== undefined) { if (--s.perto > 0) continue; }
      else { s.x += F[s.de].face * 5; if (Math.abs(s.x - alvo.x) > 6) continue; }
      this.tiros.splice(k, 1);
      if (s.bloq) { this.nums.push({ x: alvo.x, y: CHAO - 46, txt: 'BLOQUEIO', cor: '#bfe8ff', v: 50 }); continue; }
      alvo.vida = Math.max(0, alvo.vida - s.dmg); alvo.hitT = 10;
      this.nums.push({ x: alvo.x + (r() - .5) * 10, y: CHAO - 46, txt: (s.crit ? 'CRÍTICO -' : '-') + fmt(s.dmg), cor: s.crit ? '#ffb347' : '#ff6a5a', v: 50 });
      if (alvo.vida <= 0) { this.fim = { venc: s.de, t: this.t }; return; }
    }
    if (this.t >= LIMITE) {
      const pa = F[0].vida / F[0].hp, pb = F[1].vida / F[1].hp;
      this.fim = { venc: pa >= pb ? 0 : 1, t: this.t, tempo: true };
    }
  };

  // ---------- rede: presença e convites ----------
  const ocupado = () => !!(duelo || recebido || pendente);
  function presenca() {
    if (!canal) return;
    const jogando = typeof Game !== 'undefined' && Game.mode !== 'title' && SLOT;
    if (!jogando) { canal.untrack(); return; }
    const sl = Slots.get() || {};
    canal.track({ uid, apelido: (Nuvem.apelido || ''), nome: sl.name || clsNome(CLS), cls: CLS, nivel: S.level, ocupado: ocupado() });
  }
  function lerOnline() {
    online = new Map();
    const st = canal ? canal.presenceState() : {};
    for (const k in st) { const m = st[k] && st[k][0]; if (m && m.uid && m.uid !== uid) online.set(m.uid, m); }
    pintar();
  }
  function mandar(msg) { if (canal) canal.send({ type: 'broadcast', event: 'pvp', payload: Object.assign({ de: uid }, msg) }); }
  function ligar() {
    sb = Nuvem.cliente; uid = Nuvem.uid;
    canal = sb.channel(CANAL, { config: { presence: { key: uid }, broadcast: { self: false } } });
    canal.on('presence', { event: 'sync' }, lerOnline)
      .on('broadcast', { event: 'pvp' }, ({ payload: m }) => chegou(m))
      .subscribe(st => { if (st === 'SUBSCRIBED') presenca(); });
  }
  function desligar() {
    if (canal && sb) sb.removeChannel(canal);
    canal = null; uid = null; online = new Map(); pendente = null; fecharConvite(); pintar();
  }
  // a cada 3 s: liga/desliga conforme a conta e mantém a presença (nível, personagem, ocupado) em dia
  let ultimaPres = '';
  setInterval(() => {
    const logado = typeof Nuvem !== 'undefined' && Nuvem.logado;
    if (logado && (!canal || uid !== Nuvem.uid)) { if (canal) desligar(); ligar(); }
    else if (!logado && canal) desligar();
    if (!canal) return pintarStatus();
    const k = [Game.mode === 'title', SLOT, S.level, ocupado(), Nuvem.apelido].join('|');
    if (k !== ultimaPres) { ultimaPres = k; presenca(); }
    if (pendente && Date.now() - pendente.t0 > ESPERA) { mandar({ tipo: 'cancelar', id: pendente.id, para: pendente.para }); toast(`${pendente.nome} não respondeu o convite`, 'warn'); pendente = null; pintar(); }
    pintarStatus();
  }, 3000);

  function convidar(alvo) {
    if (!canal) return toast('Entre na sua conta (tela inicial) para usar o PVP', 'warn');
    if (Game.mode === 'title') return toast('Entre no jogo com um personagem para duelar', 'warn');
    if (duelo) return toast('Você já está num duelo', 'warn');
    if (pendente) return toast(`Esperando ${pendente.nome} responder`, 'warn');
    let p = alvo && online.get(alvo);
    if (!p) {
      const nome = String(alvo || '').trim().toLowerCase();
      if (!nome) return toast('Digite o nome do boneco', 'warn');
      if (nome === String((Slots.get() || {}).name || '').toLowerCase()) return toast('Esse é o seu boneco', 'warn');
      p = [...online.values()].find(o => String(o.nome).toLowerCase() === nome);
      if (!p) return toast(`Nenhum boneco chamado "${alvo}" está online agora`, 'warn');
    }
    if (p.ocupado) return toast(`${p.nome} está ocupado agora`, 'warn');
    pendente = { id: novoId(), para: p.uid, nome: p.nome, t0: Date.now(), seed: (Math.random() * 4294967296) >>> 0, fA: meuStatus() };
    mandar({ tipo: 'convite', id: pendente.id, para: p.uid, seed: pendente.seed, fA: pendente.fA });
    toast(`Convite enviado para ${p.nome}`); presenca(); pintar();
  }

  function chegou(m) {
    if (!m || m.para !== uid) return;
    if (m.tipo === 'convite') {
      if (ocupado() || Game.mode === 'title') return mandar({ tipo: 'resposta', id: m.id, para: m.de, aceito: false, motivo: 'ocupado' });
      recebido = { id: m.id, de: m.de, seed: m.seed >>> 0, fA: limpar(m.fA), t0: Date.now() };
      mostrarConvite(); presenca();
    } else if (m.tipo === 'cancelar') {
      if (recebido && recebido.id === m.id) { fecharConvite(); toast('O convite de duelo expirou', 'info'); presenca(); }
    } else if (m.tipo === 'resposta') {
      if (!pendente || pendente.id !== m.id) return;
      const p = pendente; pendente = null;
      if (!m.aceito) { toast(m.motivo === 'ocupado' ? `${p.nome} está ocupado agora` : `${p.nome} recusou o duelo`, 'warn'); presenca(); pintar(); return; }
      abrirArena(p.seed, p.fA, limpar(m.fB), 0);
    }
  }
  function responder(aceito) {
    const r = recebido; if (!r) return;
    fecharConvite();
    if (!aceito) { mandar({ tipo: 'resposta', id: r.id, para: r.de, aceito: false }); presenca(); return; }
    if (Game.mode === 'title') { mandar({ tipo: 'resposta', id: r.id, para: r.de, aceito: false, motivo: 'ocupado' }); return; }
    const fB = meuStatus();
    mandar({ tipo: 'resposta', id: r.id, para: r.de, aceito: true, fB });
    abrirArena(r.seed, r.fA, fB, 1);
  }

  // ---------- convite recebido (caixinha no topo da tela) ----------
  let cxConv = null, timerConv = 0;
  function mostrarConvite() {
    fecharConvite(true);
    const f = recebido.fA;
    cxConv = document.createElement('div'); cxConv.id = 'pvp-convite';
    cxConv.innerHTML = `<div class="pc-t">⚔️ Desafio de duelo!</div>
      <div><b>${esc(f.nome)}</b> ${clsIco(f.cls)} ${esc(clsNome(f.cls))} Nv ${f.nivel}${f.apelido ? ` <small>(${esc(f.apelido)})</small>` : ''} quer duelar com você.</div>
      <div class="pc-b"><button class="tc-btn gold" data-r="1">Aceitar</button><button class="tc-btn" data-r="0">Recusar</button><small class="pc-s"></small></div>`;
    cxConv.addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) responder(b.dataset.r === '1'); });
    cxConv.addEventListener('pointerdown', e => e.stopPropagation());
    $('stage').appendChild(cxConv);
    Sfx.play('ui');
    timerConv = setInterval(() => {
      if (!recebido) return fecharConvite();
      const s = Math.ceil((ESPERA - (Date.now() - recebido.t0)) / 1000);
      if (s <= 0) return responder(false);
      const el = cxConv && cxConv.querySelector('.pc-s'); if (el) el.textContent = s + ' s';
    }, 250);
  }
  function fecharConvite(manter) {
    clearInterval(timerConv); timerConv = 0;
    if (cxConv) { cxConv.remove(); cxConv = null; }
    if (!manter) recebido = null;
  }

  // ---------- arena ----------
  let raf = 0;
  function abrirArena(seed, fA, fB, eu) {
    fA = limpar(fA); fB = limpar(fB);
    const sim = new Sim(seed, fA, fB);
    duelo = { sim, eu, fA, fB, t0: performance.now(), acc: 0, last: performance.now(), fimMostrado: false, ps: [0, 1].map(i => ({ w: 10, facing: i ? -1 : 1, onGround: true, vx: 0, vy: 0, anim: 0, atkT: 0, atkRanged: false, atkDir: 'fwd', dashT: 0 })) };
    presenca(); pintar();
    let el = $('pvp-arena');
    if (!el) {
      el = document.createElement('div'); el.id = 'pvp-arena'; el.className = 'overlay';
      el.innerHTML = `<div class="pa-box"><canvas width="${W * K}" height="${H * K}"></canvas><div class="pa-pe"><small>Sem poções · a partir de 30 s a fúria deixa os golpes mais fortes</small><button class="mbtn gold hidden" data-x>Fechar</button></div></div>`;
      el.addEventListener('click', e => { if (e.target.closest('[data-x]')) fecharArena(); });
      el.addEventListener('pointerdown', e => e.stopPropagation());
    }
    el.querySelector('[data-x]').classList.add('hidden');
    $('stage').appendChild(el);
    if (UI.visible('p-pvp')) UI.togglePanel('p-pvp');
    Sfx.play('ui');
    cancelAnimationFrame(raf); raf = requestAnimationFrame(quadro);
  }
  function fecharArena() {
    cancelAnimationFrame(raf); raf = 0;
    const el = $('pvp-arena'); if (el) el.remove();
    duelo = null; presenca(); pintar();
  }
  const CONTAGEM = 3000; // ms antes de soltar a luta
  function quadro(now) {
    if (!duelo) return;
    const D = duelo, sim = D.sim, dt = Math.min(1000, now - D.last); D.last = now;
    const passou = now - D.t0;
    if (passou > CONTAGEM && !sim.fim) {
      D.acc += dt * TPS / 1000;
      let n = 0; while (D.acc >= 1 && !sim.fim && n++ < 600) { sim.step(); D.acc -= 1; }
    }
    for (const q of sim.nums) { q.y -= .5; q.v--; }
    sim.nums = sim.nums.filter(q => q.v > 0);
    desenhar(D, passou);
    if (sim.fim && !D.fimMostrado) terminou(D);
    raf = requestAnimationFrame(quadro);
  }
  function terminou(D) {
    D.fimMostrado = true;
    const ganhei = D.sim.fim.venc === D.eu, eu = D.sim.f[D.eu], ele = D.sim.f[1 - D.eu];
    ultimos.unshift({ ganhei, contra: ele.nome, cls: ele.cls, nivel: ele.nivel, t: Date.now() }); ultimos = ultimos.slice(0, 8);
    const el = $('pvp-arena'); if (el) el.querySelector('[data-x]').classList.remove('hidden');
    toast(ganhei ? `Você venceu o duelo contra ${ele.nome}!` : `${ele.nome} venceu o duelo`, ganhei ? 'info' : 'warn');
    Sfx.play(ganhei ? 'ui' : 'hit');
  }
  function desenhar(D, passou) {
    const cv = document.querySelector('#pvp-arena canvas'); if (!cv) return;
    const c = cv.getContext('2d'), sim = D.sim;
    c.setTransform(K, 0, 0, K, 0, 0); c.imageSmoothingEnabled = false;
    // fundo: salão escuro, colunas e chão de pedra
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120d18'); g.addColorStop(.7, '#1d1622'); g.addColorStop(1, '#0b080d');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#2a2030'; for (const x of [40, 430]) { c.fillRect(x, 40, 12, CHAO - 40); c.fillRect(x - 4, 36, 20, 6); }
    c.fillStyle = '#3a2e22'; c.fillRect(0, CHAO, W, H - CHAO); c.fillStyle = '#5a4630'; c.fillRect(0, CHAO, W, 2);
    c.fillStyle = '#2c2218'; for (let x = 0; x < W; x += 24) c.fillRect(x + ((x / 24) % 2) * 12, CHAO + 10, 1, 28);
    // barras de vida e nomes
    for (let i = 0; i < 2; i++) {
      const f = sim.f[i], x = i ? W - 12 - 190 : 12, k = f.vida / f.hp;
      c.fillStyle = '#000a'; c.fillRect(x, 12, 190, 30);
      c.fillStyle = '#3a0d0d'; c.fillRect(x + 4, 28, 182, 9);
      c.fillStyle = k > .3 ? '#d23b3b' : '#ff6a2a'; const w = Math.round(182 * k); c.fillRect(i ? x + 4 + 182 - w : x + 4, 28, w, 9);
      c.font = 'bold 9px sans-serif'; c.textBaseline = 'top'; c.textAlign = i ? 'right' : 'left';
      c.fillStyle = i === D.eu ? '#ffe08a' : '#e8dcc8';
      c.fillText(`${f.nome}${i === D.eu ? ' (você)' : ''} · ${clsNome(f.cls)} Nv ${f.nivel}`, i ? x + 186 : x + 4, 15);
      c.font = '7px sans-serif'; c.fillStyle = '#fff'; c.fillText(`${fmt(Math.ceil(f.vida))} / ${fmt(f.hp)}`, i ? x + 184 : x + 6, 29);
    }
    c.textAlign = 'center';
    const seg = Math.floor(sim.t / TPS); c.font = 'bold 10px sans-serif'; c.fillStyle = sim.furia() > 1 ? '#ff8a4a' : '#bba890';
    c.fillText(`${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}${sim.furia() > 1 ? ` · FÚRIA x${sim.furia().toFixed(2)}` : ''}`, W / 2, 16);
    // bonecos
    const zs = Hero.zoom;
    for (let i = 0; i < 2; i++) {
      const f = sim.f[i], p = D.ps[i];
      p.facing = f.face; p.vx = f.vx; p.anim = f.anim; p.atkT = f.atkT; p.atkRanged = f.cls !== 'andarilho';
      const vivo = !(sim.fim && sim.fim.venc !== i);
      c.save();
      if (!vivo) { c.globalAlpha = .45; }
      else if (f.hitT > 6) c.filter = 'brightness(2.2)';
      c.translate(f.x, CHAO); c.scale(HERO_ZOOM * 1.15, HERO_ZOOM * 1.15); c.translate(-f.x, -CHAO);
      Hero.zoom = HERO_ZOOM;
      try { Art.player(c, p, f.x - p.w / 2, CHAO - 28, { cls: f.cls }); } catch (e) { }
      c.restore();
    }
    Hero.zoom = zs;
    // flechas e magias
    for (const s of sim.tiros) {
      if (s.x === undefined) continue;
      const dir = sim.f[s.de].face, y = CHAO - 20;
      if (s.tipo === 'arqueiro') { c.strokeStyle = '#e8d8b0'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(s.x - dir * 9, y); c.lineTo(s.x, y); c.stroke(); c.fillStyle = '#fff'; c.fillRect(s.x - 1, y - 1, 2, 2); }
      else {
        const cor = s.tipo === 'sacerdote' ? '255,220,120' : '170,120,255', gr = c.createRadialGradient(s.x, y, 0, s.x, y, 7);
        gr.addColorStop(0, `rgba(255,255,255,.95)`); gr.addColorStop(.4, `rgba(${cor},.8)`); gr.addColorStop(1, `rgba(${cor},0)`);
        c.fillStyle = gr; c.fillRect(s.x - 7, y - 7, 14, 14);
      }
    }
    // números de dano
    c.font = 'bold 9px sans-serif';
    for (const q of sim.nums) { c.globalAlpha = Math.min(1, q.v / 20); c.fillStyle = '#000'; c.fillText(q.txt, q.x + .6, q.y + .6); c.fillStyle = q.cor; c.fillText(q.txt, q.x, q.y); }
    c.globalAlpha = 1;
    // contagem 3, 2, 1, LUTEM! e o fim
    let big = '', cor = '#ffe08a';
    if (passou < CONTAGEM) big = String(3 - Math.floor(passou / 1000));
    else if (passou < CONTAGEM + 800) { big = 'LUTEM!'; cor = '#ff7a4a'; }
    if (sim.fim) { const g2 = sim.fim.venc === D.eu; big = g2 ? 'VITÓRIA!' : 'DERROTA'; cor = g2 ? '#ffe08a' : '#ff6a5a'; }
    if (big) {
      c.font = `bold ${sim.fim ? 34 : 44}px sans-serif`; c.textBaseline = 'middle';
      c.fillStyle = '#000c'; c.fillText(big, W / 2 + 2, 92 + 2); c.fillStyle = cor; c.fillText(big, W / 2, 92);
      if (sim.fim && sim.fim.tempo) { c.font = '9px sans-serif'; c.fillStyle = '#e8dcc8'; c.fillText('Tempo esgotado: venceu quem tinha mais vida', W / 2, 118); }
    }
  }

  // ---------- painel ----------
  function pintarStatus() {
    const st = $('pvp-status'); if (!st) return;
    const logado = typeof Nuvem !== 'undefined' && Nuvem.logado;
    st.innerHTML = !logado ? 'Entre na sua conta (tela inicial) para usar o PVP.'
      : !canal ? 'Conectando...'
      : Game.mode === 'title' ? 'Entre no jogo com um personagem para aparecer online.'
      : pendente ? `Esperando <b>${esc(pendente.nome)}</b> responder... (${Math.max(0, Math.ceil((ESPERA - (Date.now() - pendente.t0)) / 1000))} s)`
      : duelo ? 'Duelo em andamento.'
      : `Você está online como <b>${esc((Slots.get() || {}).name || '')}</b>.`;
  }
  function pintar() {
    const L = $('pvp-online'); if (!L) return;
    pintarStatus();
    const lista = [...online.values()].sort((a, b) => b.nivel - a.nivel);
    L.innerHTML = lista.length ? lista.map(o => `<div class="pv-row">
        <span>${clsIco(o.cls)} <b>${esc(o.nome)}</b> <small>${esc(clsNome(o.cls))} Nv ${o.nivel}${o.apelido ? ' · ' + esc(o.apelido) : ''}</small></span>
        ${o.ocupado ? '<em>ocupado</em>' : `<button class="tc-btn gold" data-uid="${esc(o.uid)}">Convidar</button>`}</div>`).join('')
      : '<div class="pv-vazio">Ninguém online agora.</div>';
    const R = $('pvp-hist');
    if (R) R.innerHTML = ultimos.length ? ultimos.map(u => `<div class="pv-row"><span>${u.ganhei ? '🏆 Vitória' : '💀 Derrota'} contra <b>${esc(u.nome || u.contra)}</b> <small>${esc(clsNome(u.cls))} Nv ${u.nivel}</small></span></div>`).join('') : '<div class="pv-vazio">Nenhum duelo nesta sessão.</div>';
  }
  function montar() {
    const box = $('p-pvp'); if (!box) return;
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-uid]'); if (b) return convidar(b.dataset.uid);
      if (e.target.closest('#pvp-enviar')) convidar($('pvp-nome').value);
    });
    $('pvp-nome').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); convidar($('pvp-nome').value); } });
    pintar();
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', montar); else montar();

  // teste local (sem rede): Pvp._teste() abre uma arena contra uma cópia do próprio boneco
  function _teste(seed) { const a = meuStatus(), b = Object.assign({}, a, { nome: 'Sombra', cls: 'mago', mult: ORB_MULT, alcance: 120 }); abrirArena(seed || 12345, a, b, 0); }
  return { convidar, _teste, _Sim: Sim, get online() { return [...online.values()]; } };
})();
