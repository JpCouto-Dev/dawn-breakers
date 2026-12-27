// ---------- PVP: duelo entre dois jogadores online, por convite (pedido do usuário, 2026-12-14) ----------
// Lobby: quem está logado (js/nuvem.js) e jogando com um personagem aparece "online" num canal de tempo real do Supabase.
// No painel PVP digita-se o nome do boneco (ou clica-se nele na lista) e manda o convite; quem recebe tem 20 s para aceitar.
// Duelo (jogável, sem AUTO e sem poção): os dois saem da caçada e entram na arena PVP (a sala do Covil do Guardião, sem o chefe).
// Cada um controla o próprio boneco com os comandos e skills de sempre. O outro jogador aparece como um "fantasma":
// a posição dele chega pela rede ~15 vezes por segundo, e os golpes, flechas e skills que acertam o fantasma viram dano
// mandado para o dono, que aplica na própria vida (bloqueio e defesa dele valem). Quem zerar a vida perde.
// Contagem 3, 2, 1 parados; depois de 60 s a fúria deixa os golpes 20% mais fortes a cada 10 s. A Mana
// não acaba no duelo (volta ao valor de antes no fim). Acabou: volta para a caçada onde estava, com a vida cheia.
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
    return { uid, apelido: (typeof Nuvem !== 'undefined' && Nuvem.apelido) || '', nome: sl.name || clsNome(CLS), cls: CLS, nivel: S.level, dmg: Stats.dmg(), outfit: (typeof Outfits !== 'undefined' && Outfits.of()) || '' };
  }
  function limparInfo(f) {
    f = f || {};
    return { uid: String(f.uid || ''), apelido: String(f.apelido || '').slice(0, 14), nome: String(f.nome || '?').slice(0, 14), cls: CLASSES[f.cls] ? f.cls : 'andarilho', nivel: num(f.nivel, 1, 1e6, 1) | 0, dmg: num(f.dmg, 1, 1e12, 1), outfit: typeof f.outfit === 'string' ? f.outfit.slice(0, 30) : '' };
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

  const MODOS = { duelo: { nome: 'duelo', ico: '⚔️', titulo: 'Desafio de duelo!', painel: 'p-pvp' }, torre: { nome: 'Tower Defense', ico: '🏰', titulo: 'Desafio de Torres (PVP2)!', painel: 'p-pvp2' } };
  function convidar(alvo, modo) {
    modo = MODOS[modo] ? modo : 'duelo';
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
    pendente = { id: novoId(), para: p.uid, nome: p.nome, t0: Date.now(), modo };
    mandar({ tipo: 'convite', id: pendente.id, para: p.uid, info: eu(), modo });
    toast(`Convite enviado para ${p.nome}`); presenca(); pintar();
  }
  function chegou(m) {
    if (!m || m.para !== uid) return;
    if (m.tipo === 'convite') {
      if (ocupado() || Game.mode === 'title' || Game.arena) return mandar({ tipo: 'resposta', id: m.id, para: m.de, aceito: false, motivo: 'ocupado' });
      recebido = { id: m.id, de: m.de, info: limparInfo(m.info), t0: Date.now(), modo: MODOS[m.modo] ? m.modo : 'duelo' };
      mostrarConvite(); presenca();
    } else if (m.tipo === 'cancelar') {
      if (recebido && recebido.id === m.id) { fecharConvite(); toast('O convite de duelo expirou', 'info'); presenca(); }
    } else if (m.tipo === 'resposta') {
      if (!pendente || pendente.id !== m.id) return;
      const p = pendente; pendente = null;
      if (!m.aceito) { toast(m.motivo === 'ocupado' ? `${p.nome} está ocupado agora` : `${p.nome} recusou o duelo`, 'warn'); presenca(); pintar(); return; }
      comecar(p.id, limparInfo(m.info), 0, p.modo);
    }
  }
  function responder(aceito) {
    const r = recebido; if (!r) return;
    fecharConvite();
    if (!aceito || Game.mode === 'title' || Game.arena || Game.pvp) { mandar({ tipo: 'resposta', id: r.id, para: r.de, aceito: false, motivo: aceito ? 'ocupado' : '' }); presenca(); return; }
    mandar({ tipo: 'resposta', id: r.id, para: r.de, aceito: true, info: eu() });
    comecar(r.id, r.info, 1, r.modo);
  }

  // caixinha do convite recebido
  let cxConv = null, timerConv = 0;
  function mostrarConvite() {
    fecharConvite(true);
    const f = recebido.info;
    cxConv = document.createElement('div'); cxConv.id = 'pvp-convite';
    const M = MODOS[recebido.modo];
    cxConv.innerHTML = `<div class="pc-t">${M.ico} ${M.titulo}</div>
      <div><b>${esc(f.nome)}</b> ${clsIco(f.cls)} ${esc(clsNome(f.cls))} Nv ${f.nivel}${f.apelido ? ` <small>(${esc(f.apelido)})</small>` : ''} quer ${recebido.modo === 'torre' ? 'jogar Tower Defense' : 'duelar'} com você.</div>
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
      const p = this.p, cam = { x: this.x - X, y: this.y - Y }; let alto = 0;
      comRival(() => {
        const Z = HERO_ZOOM * Hero.tam(); alto = Hero.alto();
        // flechas e magias do adversário (as mesmas do jogo)
        for (const sh of Game.shots) sh.draw(c, sh.x - cam.x, sh.y - cam.y, f);
        const pX = X, pY = Y, tfOn = this.tf >= 0 && p.state !== 'dead';
        if (p.state === 'dead') c.globalAlpha = .4;
        const blink = p.state !== 'dead' && p.inv > 0 && Math.floor(p.inv / 4) % 2 === 0;
        c.save(); c.translate(pX + p.w / 2, pY + p.h); c.scale(Z, Z); c.translate(-(pX + p.w / 2), -(pY + p.h)); Hero.zoom = Z;
        if (tfOn) Art.aura(c, p, pX, pY, f);
        if (!blink) Art.player(c, p, pX, pY);
        const SH = typeof AuraSheet !== 'undefined' && AuraSheet.ready;
        if (SH && tfOn && Hero.brilho()) AuraSheet.draw(c, p, pX, pY, this.tf, this.tt, f, Hero.brilho(), 'lighter');
        if (!SH && tfOn && this.tf === 0) Art.goldAura(c, p, pX, pY, f, true);
        if (!SH && tfOn && this.tf === 1) Art.blueAura(c, p, pX, pY, f, true);
        if (!SH && tfOn && this.tf === 3) Art.kaiokenAura(c, p, pX, pY, f, true);
        c.restore(); Hero.zoom = 1; c.globalAlpha = 1;
      });
      if (p.state !== 'dead') {
        Game.drawName(this.info.nome, X + this.w / 2, Y - 10 - alto);
        Game.drawHpBar(X + this.w / 2, Y - 8 - alto, this.hp / this.maxHp);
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
    const forca = Skills.forca, hit = Game.hitEnemy, ring = Rings.equipped, mx = Stats.maxHp, held = Input.held, outf = Outfits.of;
    Object.assign(Skills, { portals: RS.portals, waves: RS.waves, arrows: RS.arrows, holies: RS.holies, rain: RS.rain, defT: RS.defT, buffT: RS.buffT });
    SkillFX.list = RS.list; Game.shots = RS.shots;
    Game.enemies = real.state === 'dead' ? [] : [real]; // o único alvo das coisas dele é o meu boneco
    Game.player = r.p; CLS = r.info.cls;
    S.transformLv = Math.max(0, r.tf); S.transformT = r.tf >= 0 ? Math.max(1, TRANSFORMS[r.tf].time - r.tt) : 0;
    Game.hitEnemy = () => { };
    Rings.equipped = () => r.ring;
    Stats.maxHp = () => r.maxHp;
    Skills.forca = () => 1; // o meu Espírito não vale para as habilidades dele
    Input.held = k => k === 'up' ? r.p.up : k === 'down' ? r.p.down : false;
    Outfits.of = () => r.info.outfit || '';
    try { fn(r.p, real); } catch (e) { console.warn('PVP: adversário', e); }
    finally {
      Object.assign(RS, { portals: Skills.portals, waves: Skills.waves, arrows: Skills.arrows, holies: Skills.holies, rain: Skills.rain, defT: Skills.defT, buffT: Skills.buffT, list: SkillFX.list, shots: Game.shots });
      Object.assign(Skills, sv);
      SkillFX.list = list; Game.shots = shots; Game.enemies = enemies; Game.player = real; CLS = cls0;
      S.transformLv = tfLv; S.transformT = tfT;
      Skills.forca = forca; Game.hitEnemy = hit; Rings.equipped = ring; Stats.maxHp = mx; Input.held = held; Outfits.of = outf;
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

  // ---------- PVP2: Tower Defense (pedido do usuário, 2026-12-14) ----------
  // Cada jogador tem uma torre nas costas (a sua fica do seu lado da arena). A cada 5 s a torre solta um bicho do mapa
  // da sua caçada, que anda até a torre do adversário e bate nela. Chegar perto da torre inimiga dá um dano pequeno
  // de tempo em tempo; os bichos do adversário também machucam ao encostar. Os dois continuam se batendo como no PVP.
  // Morreu: renasce na própria torre em 5 s. Vence quem derrubar a torre do outro.
  // Cada um é dono da própria torre e dos próprios bichos (anda com eles e aplica o dano que chega pela rede);
  // os do adversário aparecem como "fantasmas" que dá para acertar (o dano vai para o dono).
  const TD = {
    SPAWN: 5 * 60, MAX: 10,          // um bicho a cada 5 s, no máximo 10 vivos de cada lado
    TORRE: 600, BICHO: 6, BATE: 1,   // vida da torre e do bicho e golpe do bicho na torre (por segundo), em "golpes" do herói mais forte; sem defesa a torre cai em ~1,5 min
    ZAP_R: 60, ZAP: .04, TOQUE: .05, // torre: alcance e dano (4% da vida) por segundo; bicho encostando: 5% da vida
    RENASCE: 5 * 60,
  };
  const CORES = { meu: ['#6cc8ff', '#e8faff', '#1a5ad0'], dele: ['#ff6a5a', '#ffe0d0', '#a01a10'] };
  class Torre {
    constructor(x, chao, dono, minha, maxHp) {
      Object.assign(this, { x, w: 22, h: 44, dono, minha, hp: maxHp, maxHp, kind: 'torre', dead: false, flash: 0, kbT: 0, vx: 0, vy: 0, noContact: true, noBar: true });
      this.y = chao - this.h; this.colors = minha ? CORES.meu : CORES.dele;
      if (minha) this.untargetable = true; // a minha eu não acerto
      else this.isRival = true;
    }
    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }
    hurt(d) { if (!this.minha && D && D.fase === 'luta') { D.td.hitsTorre += Math.max(1, Math.round(d * furia())); this.flash = 6; } }
    update() { if (this.flash > 0) this.flash--; }
    draw(c, X, Y, f) {
      const C = this.colors, x = Math.round(X), y = Math.round(Y), w = this.w, h = this.h;
      c.save();
      // sombra e corpo de pedra
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x - 2, y + h - 2, w + 4, 3);
      c.fillStyle = this.flash > 2 ? '#ffffff' : '#4a4038'; c.fillRect(x + 2, y + 10, w - 4, h - 10);
      c.fillStyle = this.flash > 2 ? '#ffffff' : '#5e5248';
      for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) c.fillRect(x + 3 + k * 6 + (r % 2) * 3, y + 12 + r * 6, 5, 4);
      // ameias
      c.fillStyle = '#3a3029'; c.fillRect(x, y + 6, w, 5);
      for (let k = 0; k < 4; k++) c.fillRect(x + k * 6, y + 2, 4, 4);
      // porta
      c.fillStyle = '#1a1210'; c.fillRect(x + w / 2 - 3, y + h - 9, 6, 9);
      // estandarte e cristal na cor do time
      c.fillStyle = C[2]; c.fillRect(x + 4, y + 13, 4, 9); c.fillStyle = C[0]; c.fillRect(x + 4, y + 13, 4, 7);
      const pul = .6 + .4 * Math.sin(f * .08), gy = y - 4;
      const g = c.createRadialGradient(x + w / 2, gy, 0, x + w / 2, gy, 12);
      g.addColorStop(0, C[1]); g.addColorStop(.35, C[0] + 'cc'); g.addColorStop(1, C[0] + '00');
      c.globalAlpha = pul; c.fillStyle = g; c.fillRect(x + w / 2 - 12, gy - 12, 24, 24); c.globalAlpha = 1;
      c.fillStyle = C[1]; c.fillRect(x + w / 2 - 1, gy - 3, 3, 6); c.fillStyle = C[0]; c.fillRect(x + w / 2 - 2, gy - 1, 5, 2);
      c.restore();
      // nome e vida em cima
      Game.drawName('Torre de ' + this.dono, x + w / 2, y - 14);
      Game.drawHpBar(x + w / 2, y - 12, this.hp / this.maxHp, 26);
    }
  }
  // raio da torre no herói que chegou perto (só visual)
  function raio(t, alvo) {
    const x0 = t.cx, y0 = t.y - 4, x1 = alvo.cx, y1 = alvo.cy, n = Math.max(5, Math.round(Math.hypot(x1 - x0, y1 - y0) / 5));
    for (let i = 0; i <= n; i++) { const k = i / n; FX.parts.push({ x: x0 + (x1 - x0) * k + (Math.random() - .5) * 5, y: y0 + (y1 - y0) * k + (Math.random() - .5) * 5, vx: 0, vy: 0, life: 12, max: 12, size: 2, color: Math.random() < .5 ? '#ffffff' : t.colors[0], grav: 0, drag: 1, glow: true }); }
    FX.burst(x1, y1, 8, [t.colors[0], '#ffffff'], { speed: 1.8, life: 16, glow: true });
    Sfx.play('hit');
  }
  const CLS_BICHO = { c: () => Crawler, f: () => Flyer, s: () => Hopper, v: () => Wasp, g: () => Golem };
  const voa = ch => ch === 'f' || ch === 'v';
  function tiposDaCacada() {
    const r = ROOMS[D.antes.hunt] || ROOMS.clareira, set = new Set();
    for (const row of r.map) for (const ch of row) if (CLS_BICHO[ch]) set.add(ch);
    return { tipos: set.size ? [...set] : ['c'], tier: r.tier || 1 };
  }
  // cria o bicho do jogo (mesmo desenho) já no lugar
  function bicho(ch, x, y, tier) {
    const K = (CLS_BICHO[ch] || CLS_BICHO.c)(), e = new K(0, 0, tier);
    e.x = x; e.y = y - e.h; e.hx = e.x; e.hy = e.y; e.loot = 0; e.xp = 0; e.noContact = true; e.ch = ch;
    e.kill = function () { this.dead = true; FX.burst(this.cx, this.cy, 14, this.colors || ['#fff'], { speed: 2.4, life: 30 }); };
    return e;
  }
  // meu bicho: anda até a torre do adversário e bate nela
  function meuBichoUpdate() {
    const td = D && D.td; if (!td) return;
    const alvo = td.dele, m = this;
    if (m.flash) m.flash--;
    m.t = (m.t || 0) + 1;
    const perto = Math.abs(alvo.cx - m.cx) < alvo.w / 2 + m.w / 2 + 2;
    if (m.kbT > 0) { m.kbT--; m.vx *= .85; }
    else if (perto && D.fase === 'luta') {
      m.vx = 0;
      if (--m.atkT <= 0) { m.atkT = 60; td.torreAtk += TD.BATE * td.Dm; FX.burst(alvo.cx - m.dir * 8, m.cy, 8, ['#ffffff', ...alvo.colors], { speed: 2, life: 16 }); Sfx.play('hit'); }
    } else m.vx = D.fase === 'luta' ? m.dir * m.spd : 0;
    if (voa(m.ch)) { m.x += m.vx; m.y += (m.laneY + Math.sin(m.t * .08) * 3 - m.y) * .1; }
    else { m.vy = Math.min(m.vy + GRAV, MAXFALL); moveBody(m); if (m.hitWall && m.onGround) m.vy = -3.9; if (m.ch === 's' && m.onGround && m.vx && m.t % 50 === 0) m.vy = -3; }
    m.facing = m.dir;
  }
  function soltarBicho() {
    const td = D.td, ch = td.tipos[Math.floor(Math.random() * td.tipos.length)], t = td.minha;
    const x = t.cx + td.dir * 18, m = bicho(ch, x, t.y + t.h, td.tier);
    m.id = td.nextId++; m.dir = td.dir; m.facing = td.dir; m.hp = m.maxHp = Math.round(TD.BICHO * td.Dm);
    m.spd = { c: .6, s: .7, g: .45, f: .7, v: .75 }[ch] || .6; m.atkT = 30; m.laneY = t.y + t.h - 34;
    if (voa(ch)) m.y = m.laneY;
    m.x -= m.w / 2;
    m.untargetable = true; // o meu bicho eu não acerto
    m.update = meuBichoUpdate;
    td.meus.push(m); Game.enemies.push(m);
    FX.burst(m.cx, m.cy, 14, [t.colors[0], '#ffffff'], { speed: 2, life: 22, glow: true });
  }
  // bicho do adversário (fantasma): posição pela rede; o golpe nele vai para o dono
  function fantasmaBicho(s) {
    const td = D.td, ch = CLS_BICHO[s[1]] ? s[1] : 'c', m = bicho(ch, s[2], s[3], td.tier);
    m.y = s[3]; m.tx = s[2]; m.ty = s[3]; m.id = s[0]; m.isRival = true; m.hp = s[4]; m.maxHp = s[5];
    m.update = function () { this.x += (this.tx - this.x) * .3; this.y += (this.ty - this.y) * .3; this.t = (this.t || 0) + 1; if (this.flash) this.flash--; this.hx = this.x; this.hy = this.y; };
    m.hurt = function (d) { if (D && D.fase === 'luta' && D.td) { D.td.hitsMin.push([this.id, Math.max(1, Math.round(d * furia()))]); this.flash = 6; } };
    return m;
  }
  function torreInicio(p, lado) {
    const ents = World.ents, P = ents.find(e => e.ch === 'P'), chao = (P.ty + 1) * T;
    const esq = 2 * T + 2, dir = (World.w - 2) * T - 2 - 22;
    const Dm = Math.max(Stats.dmg(), D.rival.dmg || 1), hpT = Math.round(TD.TORRE * Dm);
    const meuNome = (Slots.get() || {}).name || clsNome(CLS);
    const { tipos, tier } = tiposDaCacada();
    D.td = {
      Dm, tipos, tier, dir: lado ? -1 : 1, meus: [], deles: new Map(), nextId: 1, spawnT: 60, hitsMin: [], hitsTorre: 0, torreAtk: 0, zapT: 0, zapV: 0, mortoT: 0,
      minha: new Torre(lado ? dir : esq, chao, meuNome, true, hpT),
      dele: new Torre(lado ? esq : dir, chao, D.rival.nome, false, hpT),
    };
    Game.enemies.push(D.td.minha, D.td.dele);
    UI.bossBar(true, `Torre de ${D.rival.nome}`); UI.bossHp(1);
  }
  function torreTick() {
    const td = D.td; if (!td) return;
    const p = Game.player;
    for (const t of [td.minha, td.dele]) if (!Game.enemies.includes(t) && D.fase !== 'fim') Game.enemies.push(t);
    UI.bossHp(td.dele.hp / td.dele.maxHp);
    td.meus = td.meus.filter(m => !m.dead);
    if (D.fase !== 'luta') return;
    if (--td.spawnT <= 0) { td.spawnT = TD.SPAWN; if (td.meus.length < TD.MAX) soltarBicho(); }
    // morto: renasce na própria torre
    if (td.mortoT > 0) {
      td.mortoT--;
      hudTexto(td.mortoT > 0 ? 'Renascendo em ' + Math.ceil(td.mortoT / 60) : '', '#ffd8a0');
      if (td.mortoT === 0) {
        p.reset(); p.x = td.minha.cx + td.dir * 26 - p.w / 2; p.y = td.minha.y + td.minha.h - p.h; p.facing = td.dir; p.hp = Stats.maxHp(); p.inv = 90;
        FX.burst(p.cx, p.cy, 24, [td.minha.colors[0], '#ffffff'], { speed: 2.6, life: 30, glow: true });
      }
      return;
    }
    if (p.state !== 'normal') return;
    // torre inimiga: raio em quem chega perto
    const near = (t, h) => Math.abs(h.cx - t.cx) < TD.ZAP_R + t.w / 2 && h.cy > t.y - 40 && h.cy < t.y + t.h + 10;
    if (near(td.dele, p)) { if (--td.zapT <= 0) { td.zapT = 60; raio(td.dele, p); levar(Math.round(Stats.maxHp() * TD.ZAP), true); } }
    else td.zapT = 20;
    // (o raio da minha torre no adversário: só o desenho aqui; o dano ele aplica lá)
    if (D.r && D.r.p.state !== 'dead' && near(td.minha, D.r)) { if (--td.zapV <= 0) { td.zapV = 60; raio(td.minha, D.r); } } else td.zapV = 20;
    // bicho do adversário encostando em mim
    if (!(p.inv > 0)) {
      const pb = insetBox(p, 1);
      for (const m of td.deles.values()) if (!m.dead && overlap(pb, insetBox(m, 2))) { levar(Math.round(Stats.maxHp() * TD.TOQUE), true, m.cx); p.inv = 45; break; }
    }
  }
  // dados da torre e dos bichos no pacote de estado
  function torreEstado() {
    const td = D.td; if (!td) return {};
    const o = {
      mn: td.meus.filter(m => !m.dead).map(m => [m.id, m.ch, Math.round(m.x), Math.round(m.y), Math.round(m.hp), m.maxHp, m.dir]),
      tw: [Math.round(td.minha.hp), td.minha.maxHp], hm: td.hitsMin.splice(0), ht: td.hitsTorre, ta: Math.round(td.torreAtk),
    };
    td.hitsTorre = 0; td.torreAtk = 0;
    return o;
  }
  function torreRecebe(m) {
    const td = D.td; if (!td) return;
    if (Array.isArray(m.tw)) { td.dele.maxHp = num(m.tw[1], 1, 1e15, td.dele.maxHp); const h = num(m.tw[0], 0, td.dele.maxHp, td.dele.hp); if (h < td.dele.hp) td.dele.flash = Math.max(td.dele.flash, 3); td.dele.hp = h; }
    // bichos do adversário: cria, move e tira os que morreram
    if (Array.isArray(m.mn)) {
      const vivos = new Set();
      for (const s of m.mn.slice(0, 20)) {
        if (!Array.isArray(s)) continue;
        const id = s[0] | 0; vivos.add(id);
        let g = td.deles.get(id);
        if (!g) { g = fantasmaBicho([id, s[1], num(s[2], -50, 5000, 0), num(s[3], -50, 5000, 0), num(s[4], 0, 1e12, 1), num(s[5], 1, 1e12, 1)]); td.deles.set(id, g); Game.enemies.push(g); }
        g.tx = num(s[2], -50, 5000, g.tx); g.ty = num(s[3], -50, 5000, g.ty); g.maxHp = num(s[5], 1, 1e12, g.maxHp);
        const hp = num(s[4], 0, g.maxHp, g.hp); if (hp < g.hp) g.flash = Math.max(g.flash, 3); g.hp = hp;
        g.dir = g.facing = s[6] < 0 ? -1 : 1;
      }
      for (const [id, g] of td.deles) if (!vivos.has(id)) { if (!g.dead) g.kill(); g.dead = true; td.deles.delete(id); }
    }
    if (D.fase !== 'luta') return;
    // golpes do adversário nos meus bichos
    if (Array.isArray(m.hm)) for (const h of m.hm.slice(0, 60)) {
      const b = td.meus.find(x => x.id === (h[0] | 0)), d = num(h[1], 0, 1e12, 0); if (!b || b.dead || !d) continue;
      b.hp -= d; b.flash = 6; b.kbT = 6; b.vx = -b.dir * 1.6;
      FX.num(b.cx, b.y - 4, '-' + fmt(d), '#ffb0a0');
      if (b.hp <= 0) { b.kill(); Sfx.play('kill'); }
    }
    // dano na minha torre (golpes dele + bichos dele batendo)
    const dt = num(m.ht, 0, 1e12, 0) + num(m.ta, 0, 1e12, 0);
    if (dt > 0) {
      const t = td.minha; t.hp = Math.max(0, t.hp - dt); t.flash = 6;
      FX.num(t.cx + (Math.random() - .5) * 10, t.y + 6, '-' + fmt(dt), '#ff8a6a');
      if (t.hp <= 0) {
        FX.burst(t.cx, t.cy, 60, ['#4a4038', '#8a7a68', ...t.colors], { speed: 3.6, life: 50 });
        Game.shake = 14;
        enviar({ t: 'fim' });
        fim(false, 'Sua torre caiu!');
      }
    }
  }
  function torreMorri() {
    const p = Game.player, td = D.td;
    p.state = 'dead'; p.deadT = 1e9; p.vx = p.vy = 0; p.hp = 0;
    td.mortoT = TD.RENASCE;
    toast(`${D.rival.nome} te derrubou! Renascendo na torre...`, 'warn');
  }

  // ---------- duelo ----------
  function comecar(id, rival, lado, modo) {
    if (Game.pvp || Game.arena) return;
    const p = Game.player;
    D = {
      id, rival, lado, modo: modo === 'torre' ? 'torre' : 'duelo', fase: 'entrando', t: 0, t0: 0, visto: Date.now(), enviado: 0, atkN: 0, lastAtk: 0,
      antes: { auto: S.auto, essence: S.essence, room: World.id, hunt: S.hunt, huntD: S.huntD, hp: p.hp },
    };
    Game.pvp = D;
    for (const k of ['p-pvp', 'p-pvp2']) if ($(k) && UI.visible(k)) UI.togglePanel(k);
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
      UI.area(D.modo === 'torre' ? 'Arena PVP2 · Torres' : 'Arena PVP');
      UI.bossBar(true, `${rival.nome} · ${clsNome(rival.cls)} Nv ${rival.nivel}`); UI.bossHp(1);
      if (D.modo === 'torre') torreInicio(p, lado);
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
    // AUTO sempre desligado no duelo
    S.essence = ESS_MAX; // skills gastam Mana, que só vem de poção: no duelo fica cheia (a recarga das skills vale)
    if (S.auto) S.auto = false;
    if (D.r) { if (D.modo !== 'torre') UI.bossHp(D.r.hp / D.r.maxHp); if (!Game.enemies.includes(D.r) && D.fase !== 'fim') Game.enemies.push(D.r); }
    if (D.modo === 'torre') torreTick();
    // golpe novo (para o outro ver a animação)
    if (p.atkT > D.lastAtk) D.atkN++;
    D.lastAtk = p.atkT;
    if (p._djF !== D.djF) { D.djF = p._djF; D.djN = (D.djN || 0) + 1; } // pulo duplo
    if (++D.enviado >= ENVIO || (D.r && D.r.hits.length) || (D.td && (D.td.hitsMin.length || D.td.hitsTorre))) {
      D.enviado = 0;
      const hits = D.r ? D.r.hits.splice(0) : [];
      enviar({ t: 'e', x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, vx: +p.vx.toFixed(2), vy: +p.vy.toFixed(2), f: p.facing, og: p.onGround ? 1 : 0, dash: p.dashT ? 1 : 0, ad: p.atkDir, ar: p.atkRanged ? 1 : 0, an: D.atkN, dj: D.djN || 0, u: Input.held('up') ? 1 : 0, d: Input.held('down') ? 1 : 0, iv: p.inv > 0 ? 1 : 0, rg: (() => { const r = Rings.equipped(); return r ? r.el + r.r : ''; })(), tf: Transform.active() ? (S.transformLv || 0) : -1, tt: Transform.active() ? Transform.cur().time - S.transformT : 0, hp: Math.max(0, Math.round(p.hp)), mx: Stats.maxHp(), st: p.state, h: hits, ...(D.td ? torreEstado() : {}) });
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
      if (D.td) torreRecebe(m);
    } else if (m.t === 'sk' && D.r && D.fase === 'luta') {
      rivalSkill(m);
    } else if (m.t === 'tiro' && D.r) {
      rivalTiro(m);
    } else if (m.t === 'fim') {
      if (D.fase !== 'fim') fim(true, D.modo === 'torre' ? `A torre de ${D.rival.nome} caiu!` : `Você derrotou ${D.rival.nome}!`);
    } else if (m.t === 'wo') {
      if (D.fase !== 'fim') fim(false, 'Você ficou fora do duelo (jogo minimizado ou sem internet)');
    } else if (m.t === 'desisto') {
      if (D.fase !== 'fim') fim(true, `${D.rival.nome} desistiu do duelo`);
    }
  }
  // dano que o outro jogador me deu
  function levar(dmg, semFuria, de) {
    const p = Game.player;
    if (!dmg || p.state === 'dead' || D.fase !== 'luta') return;
    const src = de !== undefined ? de : D.r ? D.r.cx : p.cx;
    if (Math.random() < Stats.block()) { FX.num(p.cx, p.y - 10, 'BLOQUEIO', '#bfe8ff'); Sfx.play('hit'); return; }
    dmg = Math.round(dmg * (1 - Stats.defesa((D && D.rival && D.rival.nivel) || S.level)));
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
    if (D.modo === 'torre') return torreMorri(); // PVP2: renasce na torre; perde quem perder a torre
    const p = Game.player;
    p.state = 'dead'; p.deadT = 1e9; p.vx = p.vy = 0; p.hp = 0;
    enviar({ t: 'e', x: p.x, y: p.y, vx: 0, vy: 0, f: p.facing, og: 1, an: D.atkN, hp: 0, mx: Stats.maxHp(), st: 'dead', h: [] });
    enviar({ t: 'fim' });
    fim(false, `${D.rival.nome} venceu o duelo`);
  }
  function fim(ganhei, msg) {
    if (!D || D.fase === 'fim') return;
    D.fase = 'fim';
    if (D.r) { D.r.hits = []; if (ganhei && D.modo !== 'torre') D.r.p.state = 'dead'; }
    ultimos.unshift({ ganhei, nome: D.rival.nome, cls: D.rival.cls, nivel: D.rival.nivel, modo: D.modo }); ultimos = ultimos.slice(0, 8);
    hudTexto(ganhei ? 'VITÓRIA!' : 'DERROTA', ganhei ? '#ffe08a' : '#ff6a5a');
    toast(msg, ganhei ? 'gold' : 'warn');
    Sfx.play(ganhei ? 'relic' : 'hurt');
    setTimeout(() => sair('', true), 3500);
  }
  function desistir() {
    if (!D) return;
    if (D.fase === 'luta' || D.fase === 'contagem') { enviar({ t: 'desisto' }); fim(false, 'Você desistiu do duelo'); }
  }
  // volta para a caçada de antes, com a vida cheia, AUTO e Mana como estavam
  function sair(msg, voltar) {
    if (!D) return;
    const a = D.antes, canal = D.canal;
    D = null; Game.pvp = null; RS = null;
    if (canal && sb) setTimeout(() => sb.removeChannel(canal), 500);
    S.auto = a.auto; S.essence = a.essence;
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
    for (const pre of ['pvp', 'pvp2']) pintarStatusDe(pre);
  }
  function pintarStatusDe(pre) {
    const st = $(pre + '-status'); if (!st) return;
    const logado = typeof Nuvem !== 'undefined' && Nuvem.logado;
    st.innerHTML = !logado ? 'Entre na sua conta (tela inicial) para usar o PVP.'
      : !lobby ? 'Conectando...'
      : Game.mode === 'title' ? 'Entre no jogo com um personagem para aparecer online.'
      : D ? `${D.modo === 'torre' ? 'Tower Defense' : 'Duelo'} contra <b>${esc(D.rival.nome)}</b> em andamento.`
      : pendente ? `Esperando <b>${esc(pendente.nome)}</b> responder... (${Math.max(0, Math.ceil((ESPERA - (Date.now() - pendente.t0)) / 1000))} s)`
      : `Você está online como <b>${esc((Slots.get() || {}).name || '')}</b>.`;
  }
  function pintar() {
    pintarStatus();
    const lista = [...online.values()].sort((a, b) => b.nivel - a.nivel);
    for (const [pre, modo] of [['pvp', 'duelo'], ['pvp2', 'torre']]) {
      const L = $(pre + '-online'); if (!L) continue;
      L.innerHTML = lista.length ? lista.map(o => `<div class="pv-row">
        <span>${clsIco(o.cls)} <b>${esc(o.nome)}</b> <small>${esc(clsNome(o.cls))} Nv ${o.nivel}${o.apelido ? ' · ' + esc(o.apelido) : ''}</small></span>
        ${o.ocupado ? '<em>ocupado</em>' : `<button class="tc-btn gold" data-uid="${esc(o.uid)}">Convidar</button>`}</div>`).join('')
        : '<div class="pv-vazio">Ninguém online agora.</div>';
      const R = $(pre + '-hist'), us = ultimos.filter(u => (u.modo || 'duelo') === modo);
      if (R) R.innerHTML = us.length ? us.map(u => `<div class="pv-row"><span>${u.ganhei ? '🏆 Vitória' : '💀 Derrota'} contra <b>${esc(u.nome)}</b> <small>${esc(clsNome(u.cls))} Nv ${u.nivel}</small></span></div>`).join('') : '<div class="pv-vazio">Nenhuma partida nesta sessão.</div>';
    }
  }
  function montar() {
    for (const [pre, modo, painel] of [['pvp', 'duelo', 'p-pvp'], ['pvp2', 'torre', 'p-pvp2']]) {
      const box = $(painel); if (!box) continue;
      box.addEventListener('click', e => {
        const b = e.target.closest('[data-uid]'); if (b) return convidar(b.dataset.uid, modo);
        if (e.target.closest('#' + pre + '-enviar')) convidar($(pre + '-nome').value, modo);
      });
      $(pre + '-nome').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); convidar($(pre + '-nome').value, modo); } });
    }
    pintar();
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', montar); else montar();

  return { _TD: TD, convidar, tick, skill, desenharSkills, congelado, atirou, morri, desistir, get online() { return [...online.values()]; }, get duelo() { return D; } };
})();
