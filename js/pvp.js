// ---------- PVP: duelo entre dois jogadores online, por convite (pedido do usuário, 2026-12-14) ----------
// Lobby: quem está logado (js/nuvem.js) e jogando com um personagem aparece "online" num canal de tempo real do Supabase.
// No painel PVP digita-se o nome do boneco (ou clica-se nele na lista) e manda o convite; quem recebe tem 20 s para aceitar.
// Duelo (jogável, sem AUTO e sem poção): os dois saem da caçada e entram na arena PVP (a sala do Covil do Guardião, sem o chefe).
// Cada um controla o próprio boneco com os comandos e skills de sempre. O outro jogador aparece como um "fantasma":
// a posição dele chega pela rede ~15 vezes por segundo, e os golpes, flechas e skills que acertam o fantasma viram dano
// mandado para o dono, que aplica na própria vida (bloqueio e defesa dele valem). Quem zerar a vida perde.
// Contagem 3, 2, 1 parados; depois de 60 s a fúria deixa os golpes 20% mais fortes a cada 10 s. Flechas e cargas de magia
// não acabam no duelo (voltam ao valor de antes no fim). Acabou: volta para a caçada onde estava, com a vida cheia.
const Pvp = (() => {
  const LOBBY = 'pvp-lobby', ESPERA = 20000, ENVIO = 4; // estado a cada 4 quadros (~15 por segundo)
  const SALA = 'arena_guardiao', CONTAGEM = 3000, FURIA_T = 60 * 60, FURIA_PASSO = 10 * 60, FURIA_MAIS = .2, SUMIU = 15000;

  let sb = null, uid = null, lobby = null, online = new Map(), pendente = null, recebido = null;
  let D = null; // duelo em andamento
  let ultimos = [];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = id => document.getElementById(id);
  const toast = (m, t) => { try { UI.toast(m, t || 'info'); } catch (e) { } };
  const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const clsNome = c => (CLASSES[c] || {}).name || c;
  const clsIco = c => (CLASSES[c] || {}).icon || '';
  const num = (v, a, b, d) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };

  function eu() {
    const sl = Slots.get() || {};
    return { uid, apelido: (typeof Nuvem !== 'undefined' && Nuvem.apelido) || '', nome: sl.name || clsNome(CLS), cls: CLS, nivel: S.level, outfit: (typeof Outfits !== 'undefined' && Outfits.of()) || '' };
  }
  function limparInfo(f) {
    f = f || {};
    return { uid: String(f.uid || ''), apelido: String(f.apelido || '').slice(0, 14), nome: String(f.nome || '?').slice(0, 14), cls: CLASSES[f.cls] ? f.cls : 'andarilho', nivel: num(f.nivel, 1, 1e6, 1) | 0, outfit: typeof f.outfit === 'string' ? f.outfit.slice(0, 30) : '' };
  }

  // ---------- lobby: presença e convites ----------
  const ocupado = () => !!(D || recebido || pendente);
  function presenca() {
    if (!lobby) return;
    const jogando = typeof Game !== 'undefined' && Game.mode !== 'title' && SLOT;
    if (!jogando) { lobby.untrack(); return; }
    lobby.track(Object.assign(eu(), { ocupado: ocupado() }));
  }
  function lerOnline() {
    online = new Map();
    const st = lobby ? lobby.presenceState() : {};
    for (const k in st) { const m = st[k] && st[k][0]; if (m && m.uid && m.uid !== uid) online.set(m.uid, m); }
    pintar();
  }
  function mandar(msg) { if (lobby) lobby.send({ type: 'broadcast', event: 'pvp', payload: Object.assign({ de: uid }, msg) }); }
  function ligar() {
    sb = Nuvem.cliente; uid = Nuvem.uid;
    lobby = sb.channel(LOBBY, { config: { presence: { key: uid }, broadcast: { self: false } } });
    lobby.on('presence', { event: 'sync' }, lerOnline)
      .on('broadcast', { event: 'pvp' }, ({ payload: m }) => chegou(m))
      .subscribe(st => { if (st === 'SUBSCRIBED') presenca(); });
  }
  function desligar() {
    if (D) sair('Conta desconectada', false);
    if (lobby && sb) sb.removeChannel(lobby);
    lobby = null; uid = null; online = new Map(); pendente = null; fecharConvite(); pintar();
  }
  let ultimaPres = '';
  setInterval(() => {
    const logado = typeof Nuvem !== 'undefined' && Nuvem.logado;
    if (logado && (!lobby || uid !== Nuvem.uid)) { if (lobby) desligar(); ligar(); }
    else if (!logado && lobby) desligar();
    if (!lobby) return pintarStatus();
    const k = [Game.mode === 'title', SLOT, S.level, ocupado(), Nuvem.apelido].join('|');
    if (k !== ultimaPres) { ultimaPres = k; presenca(); }
    if (pendente && Date.now() - pendente.t0 > ESPERA) { mandar({ tipo: 'cancelar', id: pendente.id, para: pendente.para }); toast(`${pendente.nome} não respondeu o convite`, 'warn'); pendente = null; pintar(); }
    // o outro sumiu (fechou o jogo / caiu a internet): vitória por W.O.
    // (o jogo fica parado com a aba escondida; quando ela voltar, o aviso "wo" já está lá e ela fica com a derrota)
    if (D && D.fase === 'luta' && Date.now() - D.visto > SUMIU) { enviar({ t: 'wo' }); fim(true, `${D.rival.nome} saiu do duelo`); }
    pintarStatus();
  }, 1000);

  function convidar(alvo) {
    if (!lobby) return toast('Entre na sua conta (tela inicial) para usar o PVP', 'warn');
    if (Game.mode === 'title') return toast('Entre no jogo com um personagem para duelar', 'warn');
    if (D) return toast('Você já está num duelo', 'warn');
    if (Game.arena) return toast('Saia da luta contra o chefe primeiro', 'warn');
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
    pendente = { id: novoId(), para: p.uid, nome: p.nome, t0: Date.now() };
    mandar({ tipo: 'convite', id: pendente.id, para: p.uid, info: eu() });
    toast(`Convite enviado para ${p.nome}`); presenca(); pintar();
  }
  function chegou(m) {
    if (!m || m.para !== uid) return;
    if (m.tipo === 'convite') {
      if (ocupado() || Game.mode === 'title' || Game.arena) return mandar({ tipo: 'resposta', id: m.id, para: m.de, aceito: false, motivo: 'ocupado' });
      recebido = { id: m.id, de: m.de, info: limparInfo(m.info), t0: Date.now() };
      mostrarConvite(); presenca();
    } else if (m.tipo === 'cancelar') {
      if (recebido && recebido.id === m.id) { fecharConvite(); toast('O convite de duelo expirou', 'info'); presenca(); }
    } else if (m.tipo === 'resposta') {
      if (!pendente || pendente.id !== m.id) return;
      const p = pendente; pendente = null;
      if (!m.aceito) { toast(m.motivo === 'ocupado' ? `${p.nome} está ocupado agora` : `${p.nome} recusou o duelo`, 'warn'); presenca(); pintar(); return; }
      comecar(p.id, limparInfo(m.info), 0);
    }
  }
  function responder(aceito) {
    const r = recebido; if (!r) return;
    fecharConvite();
    if (!aceito || Game.mode === 'title' || Game.arena || Game.pvp) { mandar({ tipo: 'resposta', id: r.id, para: r.de, aceito: false, motivo: aceito ? 'ocupado' : '' }); presenca(); return; }
    mandar({ tipo: 'resposta', id: r.id, para: r.de, aceito: true, info: eu() });
    comecar(r.id, r.info, 1);
  }

  // caixinha do convite recebido
  let cxConv = null, timerConv = 0;
  function mostrarConvite() {
    fecharConvite(true);
    const f = recebido.info;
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

  // ---------- o outro jogador na arena ----------
  // O adversário é desenhado e animado pelo MESMO código do jogo (boneco, outfit, anel, transformação, flechas, magias
  // e skills): durante o desenho/atualização dele o jogo é "trocado" por um instante (comRival) para achar que o herói é ele.
  // O dano nunca é calculado aqui: quem acerta é o dono do golpe, e o dano chega pela rede.
  class Rival {
    constructor(info, x, y) {
      Object.assign(this, { info, x, y, w: 10, h: 14, vx: 0, vy: 0, hp: 1, maxHp: 1, kind: 'pvp', colors: ['#ffffff', '#ffd27a'], dead: false, kbT: 0, flash: 0, noContact: true, noBar: true, isRival: true });
      this.tx = x; this.ty = y; this.hits = [];
      // "herói" do adversário: os mesmos campos do Player que o desenho usa
      this.p = { x, y, w: 10, h: 14, vx: 0, vy: 0, facing: 1, onGround: true, anim: 0, atkT: 0, atkRanged: info.cls !== 'andarilho', atkDir: 'fwd', dashT: 0, state: 'normal', hp: 1, inv: 0, deadT: 999, up: false, down: false,
        get cx() { return this.x + this.w / 2; }, get cy() { return this.y + this.h / 2; } };
      this.atkN = -1; this.djN = -1; this.ring = null; this.tf = -1; this.tt = 0;
    }
    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }
    hurt(d) { if (D && D.fase === 'luta') { this.hits.push(Math.max(1, Math.round(d * furia()))); this.flash = 6; } }
    update() {
      this.x += (this.tx - this.x) * .35; this.y += (this.ty - this.y) * .35;
      const p = this.p; p.x = this.x; p.y = this.y; p.anim++; if (p.atkT > 0) p.atkT--; if (p.inv > 0) p.inv--; if (this.flash > 0) this.flash--;
      if (this.tf >= 0) this.tt++;
    }
    estado(m) {
      this.tx = num(m.x, -50, 5000, this.tx); this.ty = num(m.y, -50, 5000, this.ty);
      const p = this.p;
      p.facing = m.f < 0 ? -1 : 1; p.vx = num(m.vx, -20, 20, 0); p.vy = num(m.vy, -20, 20, 0); p.onGround = !!m.og; p.dashT = m.dash ? 1 : 0;
      p.atkDir = m.ad === 'up' || m.ad === 'down' ? m.ad : 'fwd'; p.atkRanged = !!m.ar; p.up = !!m.u; p.down = !!m.d;
      if (m.an !== this.atkN) { if (this.atkN >= 0) p.atkT = 12; this.atkN = m.an; }
      if (m.dj !== this.djN) { if (this.djN >= 0) p._djF = Game.frame; this.djN = m.dj; } // pulo duplo
      if (m.iv && !(p.inv > 0)) p.inv = 30; // piscando depois de levar golpe
      this.vx = p.vx; this.vy = p.vy;
      this.maxHp = num(m.mx, 1, 1e12, 1); this.hp = p.hp = num(m.hp, 0, this.maxHp, this.maxHp);
      p.state = m.st === 'dead' ? 'dead' : 'normal';
      const rg = typeof m.rg === 'string' && m.rg.match(/^([a-z]+)(\d)$/);
      this.ring = rg && RING_ELEMENTS[rg[1]] ? { id: 'pvp', el: rg[1], r: Math.min(3, +rg[2]) } : null;
      const tf = num(m.tf, -1, 9, -1) | 0;
      if (tf !== this.tf || Math.abs(num(m.tt, 0, 1e6, 0) - this.tt) > 30) this.tt = num(m.tt, 0, 1e6, 0);
      this.tf = TRANSFORMS[tf] ? tf : -1;
    }
    draw(c, X, Y, f) {
      const p = this.p, cam = { x: this.x - X, y: this.y - Y };
      comRival(() => {
        // flechas e magias do adversário (as mesmas do jogo)
        for (const sh of Game.shots) sh.draw(c, sh.x - cam.x, sh.y - cam.y, f);
        const pX = X, pY = Y, tfOn = this.tf >= 0 && p.state !== 'dead';
        if (p.state === 'dead') c.globalAlpha = .4;
        const blink = p.inv > 0 && Math.floor(p.inv / 4) % 2 === 0;
        c.save(); c.translate(pX + p.w / 2, pY + p.h); c.scale(HERO_ZOOM, HERO_ZOOM); c.translate(-(pX + p.w / 2), -(pY + p.h)); Hero.zoom = HERO_ZOOM;
        if (tfOn) Art.aura(c, p, pX, pY, f);
        if (!blink) Art.player(c, p, pX, pY);
        const SH = typeof AuraSheet !== 'undefined' && AuraSheet.ready;
        if (SH && tfOn) AuraSheet.draw(c, p, pX, pY, this.tf, this.tt, f, .16, 'lighter');
        if (!SH && tfOn && this.tf === 0) Art.goldAura(c, p, pX, pY, f, true);
        if (!SH && tfOn && this.tf === 1) Art.blueAura(c, p, pX, pY, f, true);
        if (!SH && tfOn && this.tf === 3) Art.kaiokenAura(c, p, pX, pY, f, true);
        c.restore(); Hero.zoom = 1; c.globalAlpha = 1;
      });
      if (p.state !== 'dead') {
        Game.drawName(this.info.nome, X + this.w / 2, Y - 10 - HERO_LIFT);
        Game.drawHpBar(X + this.w / 2, Y - 8 - HERO_LIFT, this.hp / this.maxHp);
      }
    }
  }

  // ---------- jogo "trocado" para o adversário ----------
  let RS = null;
  const rsNovo = () => ({ portals: [], waves: [], arrows: [], holies: [], rain: [], list: [], shots: [], defT: 0, buffT: 0 });
  function comRival(fn) {
    if (!D || !D.r || !RS) return;
    const r = D.r, real = Game.player, cls0 = CLS;
    const sv = { portals: Skills.portals, waves: Skills.waves, arrows: Skills.arrows, holies: Skills.holies, rain: Skills.rain, defT: Skills.defT, buffT: Skills.buffT };
    const list = SkillFX.list, shots = Game.shots, enemies = Game.enemies, tfLv = S.transformLv, tfT = S.transformT;
    const hit = Game.hitEnemy, ring = Rings.equipped, mx = Stats.maxHp, held = Input.held, outf = Outfits.of;
    Object.assign(Skills, { portals: RS.portals, waves: RS.waves, arrows: RS.arrows, holies: RS.holies, rain: RS.rain, defT: RS.defT, buffT: RS.buffT });
    SkillFX.list = RS.list; Game.shots = RS.shots;
    Game.enemies = real.state === 'dead' ? [] : [real]; // o único alvo das coisas dele é o meu boneco
    Game.player = r.p; CLS = r.info.cls;
    S.transformLv = Math.max(0, r.tf); S.transformT = r.tf >= 0 ? Math.max(1, TRANSFORMS[r.tf].time - r.tt) : 0;
    Game.hitEnemy = () => { };
    Rings.equipped = () => r.ring;
    Stats.maxHp = () => r.maxHp;
    Input.held = k => k === 'up' ? r.p.up : k === 'down' ? r.p.down : false;
    Outfits.of = () => r.info.outfit || '';
    try { fn(r.p, real); } catch (e) { console.warn('PVP: adversário', e); }
    finally {
      Object.assign(RS, { portals: Skills.portals, waves: Skills.waves, arrows: Skills.arrows, holies: Skills.holies, rain: Skills.rain, defT: Skills.defT, buffT: Skills.buffT, list: SkillFX.list, shots: Game.shots });
      Object.assign(Skills, sv);
      SkillFX.list = list; Game.shots = shots; Game.enemies = enemies; Game.player = real; CLS = cls0;
      S.transformLv = tfLv; S.transformT = tfT;
      Game.hitEnemy = hit; Rings.equipped = ring; Stats.maxHp = mx; Input.held = held; Outfits.of = outf;
    }
  }
  function rivalSkill(m) {
    const cls = D.rival.cls, d = m.k === 'e' ? SKILLS2[cls] : SKILLS[cls];
    if (!d || typeof Skills['cast_' + d.id] !== 'function') return;
    if (D.r) { D.r.x = D.r.tx = num(m.x, -50, 5000, D.r.x); D.r.y = D.r.ty = num(m.y, -50, 5000, D.r.y); D.r.p.x = D.r.x; D.r.p.y = D.r.y; D.r.p.facing = m.f < 0 ? -1 : 1; }
    comRival(fp => Skills['cast_' + d.id](fp));
  }
  function rivalTiro(m) {
    comRival((fp, real) => {
      const s = new Shot(m.k === 'orb' ? 'orb' : 'arrow', num(m.x, -50, 5000, 0), num(m.y, -50, 5000, 0), num(m.vx, -12, 12, 0), num(m.vy, -12, 12, 0), m.a && real.state !== 'dead' ? real : null);
      Game.shots.push(s);
      Sfx.play(s.kind === 'orb' ? 'djump' : 'dash');
    });
  }
  function rivalTick() {
    if (!RS || !D || !D.r) return;
    comRival(fp => {
      for (const sh of Game.shots) sh.update();
      Game.shots = Game.shots.filter(s => !s.dead);
      SkillFX.update(); Skills.updatePortals(); Skills.updateWaves(); Skills.updateArrows(); Skills.updateHolies();
      if (Skills.defT > 0) { Skills.defT--; if (Skills.defT % 12 === 0) FX.burst(fp.cx, fp.cy, 2, ['#bfe8ff', '#ffffff'], { speed: .8, life: 14, spread: Math.PI * 2, grav: 0, glow: true }); }
      if (Skills.buffT > 0) { Skills.buffT--; if (Skills.buffT % 12 === 0) FX.burst(fp.cx, fp.cy, 2, ['#ffd870', '#fff4c8'], { speed: .8, life: 14, spread: Math.PI * 2, grav: -.03, glow: true }); }
      for (let i = Skills.rain.length - 1; i >= 0; i--) if (--Skills.rain[i].t <= 0) { Skills.drop(Skills.rain[i]); Skills.rain.splice(i, 1); }
      // partículas da transformação subindo do corpo (como no Transform.tick)
      if (D.r.tf >= 0 && Game.frame % (D.r.tf ? 2 : 3) === 0) { const tf = TRANSFORMS[D.r.tf], c = tf.colors || ['#ffd86a']; FX.parts.push({ x: fp.x + Math.random() * fp.w, y: fp.y + fp.h - Math.random() * 6, vx: (Math.random() - .5) * .3, vy: -.9 - Math.random() * .8, life: 24, max: 24, size: 1, color: c[Math.floor(Math.random() * c.length)], grav: 0, drag: 1, glow: true }); }
    });
  }
  function desenharSkills(ctx, cx, cy) { if (RS && D && D.r) comRival(() => SkillFX.draw(ctx, cx, cy)); }
  function skill(k) {
    if (!D || D.fase !== 'luta') return;
    const p = Game.player;
    enviar({ t: 'sk', k, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, f: p.facing });
  }

  const furia = () => (!D || D.t < FURIA_T) ? 1 : 1 + FURIA_MAIS * (1 + Math.floor((D.t - FURIA_T) / FURIA_PASSO));

  // ---------- duelo ----------
  function comecar(id, rival, lado) {
    if (Game.pvp || Game.arena) return;
    const p = Game.player;
    D = {
      id, rival, lado, fase: 'entrando', t: 0, t0: 0, visto: Date.now(), enviado: 0, atkN: 0, lastAtk: 0,
      antes: { auto: S.auto, ammo: S.ammo, essence: S.essence, room: World.id, hunt: S.hunt, huntD: S.huntD, hp: p.hp },
    };
    Game.pvp = D;
    if (UI.visible('p-pvp')) UI.togglePanel('p-pvp');
    S.auto = false; Bot.manualT = 0; Input.virtual = null;
    // canal só deste duelo (posição e golpes não vão para o lobby inteiro)
    D.canal = sb.channel('pvp-duelo-' + id, { config: { broadcast: { self: false } } });
    D.canal.on('broadcast', { event: 'm' }, ({ payload: m }) => recebeu(m)).subscribe();
    presenca(); pintar();
    Sfx.play('door');
    Game.walk = null;
    Game.transition(() => {
      Game.enterRoom(SALA, { spawn: true });
      // cada um nasce de um lado: quem convidou à esquerda (P), quem aceitou à direita (K)
      const ents = World.ents, P = ents.find(e => e.ch === 'P'), K = ents.find(e => e.ch === 'K');
      const L = { x: P.tx * T + 3, y: (P.ty + 1) * T - p.h }, R = { x: K.tx * T + 3, y: (K.ty + 1) * T - p.h };
      const meu = lado ? R : L, dele = lado ? L : R;
      p.reset(); p.x = meu.x; p.y = meu.y; p.facing = lado ? -1 : 1; p.hp = Stats.maxHp(); p.lastSafe = { x: p.x, y: p.y };
      D.r = new Rival(rival, dele.x, dele.y); RS = rsNovo(); D.r.p.facing = lado ? 1 : -1;
      Game.enemies.push(D.r);
      Game.snapCam();
      UI.area('Arena PVP');
      UI.bossBar(true, `${rival.nome} · ${clsNome(rival.cls)} Nv ${rival.nivel}`); UI.bossHp(1);
      D.fase = 'contagem'; D.t0 = performance.now(); D.visto = Date.now();
      hud();
    });
  }
  const congelado = () => !!D && D.fase === 'contagem' && !Game.fade.phase; // na troca de sala o jogo segue (o escurecer/clarear roda no update)
  // chamado todo quadro pelo jogo durante o duelo
  function tick() {
    if (!D) return;
    const p = Game.player;
    if (D.fase === 'contagem') {
      const s = 3 - Math.floor((performance.now() - D.t0) / 1000);
      hudTexto(s > 0 ? String(s) : 'LUTEM!');
      if (s <= 0) { D.fase = 'luta'; D.visto = Date.now(); setTimeout(() => { if (D && D.fase === 'luta') hudTexto(''); }, 800); }
    }
    if (D.fase === 'luta') D.t++;
    if (!D.r) return; // ainda trocando de sala: nada de enviar posição da caçada
    rivalTick();
    // flechas e cargas de magia não acabam no duelo; AUTO sempre desligado
    if (S.ammo < 50) S.ammo = 50;
    S.essence = ESS_MAX; // skills gastam Essência, que só vem de poção: no duelo fica cheia (a recarga das skills vale)
    if (S.auto) S.auto = false;
    if (D.r) { UI.bossHp(D.r.hp / D.r.maxHp); if (!Game.enemies.includes(D.r) && D.fase !== 'fim') Game.enemies.push(D.r); }
    // golpe novo (para o outro ver a animação)
    if (p.atkT > D.lastAtk) D.atkN++;
    D.lastAtk = p.atkT;
    if (p._djF !== D.djF) { D.djF = p._djF; D.djN = (D.djN || 0) + 1; } // pulo duplo
    if (++D.enviado >= ENVIO || (D.r && D.r.hits.length)) {
      D.enviado = 0;
      const hits = D.r ? D.r.hits.splice(0) : [];
      enviar({ t: 'e', x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, vx: +p.vx.toFixed(2), vy: +p.vy.toFixed(2), f: p.facing, og: p.onGround ? 1 : 0, dash: p.dashT ? 1 : 0, ad: p.atkDir, ar: p.atkRanged ? 1 : 0, an: D.atkN, dj: D.djN || 0, u: Input.held('up') ? 1 : 0, d: Input.held('down') ? 1 : 0, iv: p.inv > 0 ? 1 : 0, rg: (() => { const r = Rings.equipped(); return r ? r.el + r.r : ''; })(), tf: Transform.active() ? (S.transformLv || 0) : -1, tt: Transform.active() ? Transform.cur().time - S.transformT : 0, hp: Math.max(0, Math.round(p.hp)), mx: Stats.maxHp(), st: p.state, h: hits });
    }
  }
  function enviar(m) { if (D && D.canal) D.canal.send({ type: 'broadcast', event: 'm', payload: m }); }
  function atirou(kind, x, y, vx, vy, alvo) { if (D && D.fase === 'luta') enviar({ t: 'tiro', k: kind, x: Math.round(x), y: Math.round(y), vx: +vx.toFixed(2), vy: +vy.toFixed(2), a: alvo ? 1 : 0 }); }
  function recebeu(m) {
    if (!D || !m) return;
    D.visto = Date.now();
    if (m.t === 'e') {
      if (D.r) D.r.estado(m);
      if (Array.isArray(m.h) && D.fase === 'luta') for (const d of m.h.slice(0, 40)) levar(num(d, 0, 1e12, 0));
    } else if (m.t === 'sk' && D.r && D.fase === 'luta') {
      rivalSkill(m);
    } else if (m.t === 'tiro' && D.r) {
      rivalTiro(m);
    } else if (m.t === 'fim') {
      if (D.fase !== 'fim') fim(true, `Você derrotou ${D.rival.nome}!`);
    } else if (m.t === 'wo') {
      if (D.fase !== 'fim') fim(false, 'Você ficou fora do duelo (jogo minimizado ou sem internet)');
    } else if (m.t === 'desisto') {
      if (D.fase !== 'fim') fim(true, `${D.rival.nome} desistiu do duelo`);
    }
  }
  // dano que o outro jogador me deu
  function levar(dmg) {
    const p = Game.player;
    if (!dmg || p.state === 'dead' || D.fase !== 'luta') return;
    const src = D.r ? D.r.cx : p.cx;
    if (Math.random() < Stats.block()) { FX.num(p.cx, p.y - 10, 'BLOQUEIO', '#bfe8ff'); Sfx.play('hit'); return; }
    if (typeof Skills !== 'undefined') dmg = Math.round(dmg * (1 - Skills.defense()));
    p.hp = Math.max(0, p.hp - dmg);
    FX.num(p.cx, p.y - 10, '-' + fmt(dmg), '#ff4a4a');
    FX.burst(p.cx, p.cy, 8, ['#ffffff', '#ff6a5a', '#2a2540'], { speed: 2.4, life: 20 });
    if (p.kbT <= 0) { p.kbT = 6; p.vx = (p.cx < src ? -1 : 1) * 1.6; }
    Game.shake = Math.max(Game.shake, 3); Sfx.play('hurt'); UI.dirty = true;
    if (p.hp <= 0) Game.die();
  }
  // a minha vida zerou (Game.die chama aqui no PVP)
  function morri() {
    if (!D || D.fase === 'fim') return;
    const p = Game.player;
    p.state = 'dead'; p.deadT = 1e9; p.vx = p.vy = 0; p.hp = 0;
    enviar({ t: 'e', x: p.x, y: p.y, vx: 0, vy: 0, f: p.facing, og: 1, an: D.atkN, hp: 0, mx: Stats.maxHp(), st: 'dead', h: [] });
    enviar({ t: 'fim' });
    fim(false, `${D.rival.nome} venceu o duelo`);
  }
  function fim(ganhei, msg) {
    if (!D || D.fase === 'fim') return;
    D.fase = 'fim';
    if (D.r) { D.r.hits = []; if (ganhei) D.r.p.state = 'dead'; }
    ultimos.unshift({ ganhei, nome: D.rival.nome, cls: D.rival.cls, nivel: D.rival.nivel }); ultimos = ultimos.slice(0, 8);
    hudTexto(ganhei ? 'VITÓRIA!' : 'DERROTA', ganhei ? '#ffe08a' : '#ff6a5a');
    toast(msg, ganhei ? 'gold' : 'warn');
    Sfx.play(ganhei ? 'relic' : 'hurt');
    setTimeout(() => sair('', true), 3500);
  }
  function desistir() {
    if (!D) return;
    if (D.fase === 'luta' || D.fase === 'contagem') { enviar({ t: 'desisto' }); fim(false, 'Você desistiu do duelo'); }
  }
  // volta para a caçada de antes, com a vida cheia, AUTO e suprimentos como estavam
  function sair(msg, voltar) {
    if (!D) return;
    const a = D.antes, canal = D.canal;
    D = null; Game.pvp = null; RS = null;
    if (canal && sb) setTimeout(() => sb.removeChannel(canal), 500);
    S.auto = a.auto; S.ammo = a.ammo; S.essence = a.essence;
    UI.bossBar(false); hudFechar();
    Game.enemies = Game.enemies.filter(e => !e.isRival);
    const vai = () => {
      const p = Game.player;
      p.reset();
      const id = ROOMS[a.room] && !ROOMS[a.room].arena ? a.room : (a.hunt || 'clareira');
      if (HUNTS.includes(id)) { S.hunt = id; S.huntD = a.huntD || 0; }
      Game.enterRoom(id, { spawn: true });
      p.hp = Stats.maxHp();
      if (msg) toast(msg, 'info');
    };
    if (voltar !== false) Game.transition(vai); else vai();
    presenca(); pintar(); UI.dirty = true; UI.full = true;
  }

  // ---------- HUD do duelo (texto grande e botão Desistir) ----------
  function hud() {
    hudFechar();
    const el = document.createElement('div'); el.id = 'pvp-hud';
    el.innerHTML = `<div class="ph-big"></div><button class="tc-btn" data-d>Desistir</button>`;
    el.querySelector('[data-d]').addEventListener('click', e => { e.stopPropagation(); desistir(); });
    el.addEventListener('pointerdown', e => e.stopPropagation());
    $('stage').appendChild(el);
  }
  function hudTexto(t, cor) { const b = document.querySelector('#pvp-hud .ph-big'); if (b) { b.textContent = t; b.style.color = cor || ''; } }
  function hudFechar() { const el = $('pvp-hud'); if (el) el.remove(); }

  // ---------- painel ----------
  function pintarStatus() {
    const st = $('pvp-status'); if (!st) return;
    const logado = typeof Nuvem !== 'undefined' && Nuvem.logado;
    st.innerHTML = !logado ? 'Entre na sua conta (tela inicial) para usar o PVP.'
      : !lobby ? 'Conectando...'
      : Game.mode === 'title' ? 'Entre no jogo com um personagem para aparecer online.'
      : D ? `Duelo contra <b>${esc(D.rival.nome)}</b> em andamento.`
      : pendente ? `Esperando <b>${esc(pendente.nome)}</b> responder... (${Math.max(0, Math.ceil((ESPERA - (Date.now() - pendente.t0)) / 1000))} s)`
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
    if (R) R.innerHTML = ultimos.length ? ultimos.map(u => `<div class="pv-row"><span>${u.ganhei ? '🏆 Vitória' : '💀 Derrota'} contra <b>${esc(u.nome)}</b> <small>${esc(clsNome(u.cls))} Nv ${u.nivel}</small></span></div>`).join('') : '<div class="pv-vazio">Nenhum duelo nesta sessão.</div>';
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

  return { convidar, tick, skill, desenharSkills, congelado, atirou, morri, desistir, get online() { return [...online.values()]; }, get duelo() { return D; } };
})();
