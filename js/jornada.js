// ---------- tela de loading "Jornada pelos mapas" (pedido do Sato, 2026-12-28) ----------
// Só o desenho e o som: quem baixa e conta as imagens é js/loader.js, que chama mostra(feitas, total) e fim().
// Carrega antes do loader.js. Cada cena fica CENA_MS na tela (pedido do Sato, 2026-12-29), mesmo com tudo já baixado:
// a barra, os pontos e o contador andam pelo que vier depois, o tempo das cenas ou as imagens que chegaram.
// Artes leves em img/loading (feitas dos fundos do jogo), fora da contagem. Cena que falhar: fica a anterior.

// Tamanho e lugar da janela do jogo dentro do palco (W x H, sem a barra de título). null = tela pequena, sem moldura.
// Usado por resize() em js/game.js e aqui, para o loading abrir exatamente onde o jogo vai aparecer.
const Moldura = {
  CHAVE: 'musgo_ui_v3', // posições e tamanhos salvos (LAYOUT_KEY em js/ui.js); _game.s = tamanho da tela do jogo
  TITULO: 'Arraste para aumentar ou diminuir a tela do jogo · duplo clique volta ao normal',
  salvo() { try { return JSON.parse(localStorage.getItem(this.CHAVE) || '{}') || {}; } catch (e) { return {}; } },
  // letra (em) acompanhando o tamanho da janela: 10 px na de 1032 x 590
  letra(j) {
    const mede = () => { const r = j.getBoundingClientRect(); if (r.width) j.style.fontSize = 10 * Math.max(.75, Math.min(1.7, Math.min(r.width / 1032, r.height / 590))) + 'px'; };
    const olho = new ResizeObserver(mede); olho.observe(j); mede(); return olho;
  },
  // cantinho de arrastar, igual no jogo, no loading e no login. muda(s, fim): s = tamanho novo (0 = padrão); fim = soltou, pode salvar
  canto(h, caixa, escala, muda) {
    h.title = this.TITULO;
    h.addEventListener('pointerdown', e => {
      e.preventDefault(); h.setPointerCapture(e.pointerId);
      const r = caixa.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, s0 = escala(); let s = s0;
      const mv = ev => {
        // a tela fica no meio: cresce para os dois lados, por isso o movimento conta em dobro
        const kx = 2 * (ev.clientX - x0) / r.width, ky = 2 * (ev.clientY - y0) / r.height, k = 1 + (Math.abs(kx) > Math.abs(ky) ? kx : ky);
        s = Math.max(.5, Math.min(2.5, s0 * k)); muda(s, false);
      };
      const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); if (s !== s0) muda(s, true); };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
    h.addEventListener('dblclick', () => muda(0, true));
  },
  mede(W, H, gs) {
    if (W < 1000 || H < 560 || W / Math.max(1, H) < 320 / 270) return null; // 320/270: o mesmo limite de tela em pé de resize()
    const side = Math.round(Math.max(300, Math.min(360, W * .19))), top = 96, bot = 20, aw = W - side * 2 - 20, ah = H - top - bot;
    // +15% (pedido do usuário): cresce sobre a medida base, sem deixar as colunas laterais menores que 285px
    const base = Math.min(aw, ah * 1.95), fw = Math.round(Math.min(W - 20, Math.min(W - 285 * 2, base * 1.15) * gs));
    const fh = Math.round(Math.min(H - top - 8, ah * Math.max(1, gs), fw / 1.75));
    return { x: Math.round((W - fw) / 2), y: Math.round(top + Math.max(0, (ah - fh) * .45)), w: fw, h: fh, side: Math.max(250, Math.floor((W - fw) / 2) - 10) };
  },
};

// Poeira dourada subindo devagar: a mesma no loading e no fundo da página (js/pagina.js)
const Poeira = {
  cria: n => Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), v: .008 + Math.random() * .02, r: .7 + Math.random() * 1.4, f: Math.random() * 7 })),
  pinta(g, graos, w, h, s, dt, u) { // s = relógio e dt = passo, em segundos; u = tamanho
    g.clearRect(0, 0, w, h); g.fillStyle = '#ffdf96';
    for (const p of graos) {
      p.y -= p.v * dt; if (p.y < -.01) { p.y = 1.01; p.x = Math.random(); }
      g.globalAlpha = .2 + .45 * (.5 + .5 * Math.sin(s * 1.3 + p.f)); g.beginPath(); g.arc(p.x * w + Math.sin(s * .6 + p.f) * 12, p.y * h, p.r * u, 0, 7); g.fill();
    }
  },
};

const Jornada = {
  CENAS: [
    { id: 'santuario', frase: 'Algo antigo desperta…', nota: 392 },
    { id: 'jardim', frase: 'Os cristais começam a cantar…', nota: 440 },
    { id: 'cidadela', frase: 'Os portões se abrem…', nota: 523.25 },
    { id: 'trono', frase: 'Quase lá…', nota: 587.33 },
  ],
  CENA_MS: 3000, ESPERA_MS: 5000, // tempo de cada cena; quanto esperar por uma que ainda não baixou antes de pular
  // só o que já vale no jogo. Guardadas para quando valerem: chave de masmorra, limite de jogadores na cidade
  DICAS: ['Dica: Elite marcado só cai na mão. O AUTO ignora ele.', 'Dica: Espírito deixa Q e E mais fortes e mais baratos.', 'Dica: dash não ganha altura. Pulo duplo, sim.'],
  PONTOS: 13, // um por hunt
  feitas: 0, total: 0, vis: 0, cena: -1, tCena: 0, pressa: 0, mx: 0, my: 0, px: 0, py: 0, acabou: null,

  liga(tela) {
    this.tela = tela; this.jan = tela.querySelector('.jr'); const q = s => tela.querySelector(s);
    this.el = { fundo: q('.jr-fundo'), po: q('.jr-po'), frase: q('.jr-frase'), barra: q('.jr-barra i'), pts: q('.jr-pts'), n: q('.jr-n'), dica: q('.jr-dica'), som: q('.jr-som') };
    this.el.pts.innerHTML = '<i></i>'.repeat(this.PONTOS);
    this.g = this.el.po.getContext('2d');
    this.graos = Poeira.cria(48);
    this.fim_ = new AbortController(); const o = { signal: this.fim_.signal };
    addEventListener('resize', () => this.ajusta(), o);
    addEventListener('pointermove', e => { this.mx = e.clientX / innerWidth * 2 - 1; this.my = e.clientY / innerHeight * 2 - 1; }, o);
    // o navegador só libera som depois do primeiro toque; o toque também apressa a barra até o que já carregou
    addEventListener('pointerdown', () => { this.pressa = 1; this.Som.liga(); }, o);
    addEventListener('keydown', () => this.Som.liga(), { ...o, capture: true });
    this.el.som.addEventListener('click', () => this.Som.troca());
    this.gs = (Moldura.salvo()._game || {}).s || 1;
    Moldura.canto(q('.jr-rz'), this.jan, () => this.gs, (s, fim) => this.tamanho(s, fim));
    this.Som.pinta(); this.ajusta();
    this.CENAS.forEach((c, i) => this.baixa(c, i));
    this.dica = Math.floor(Math.random() * this.DICAS.length); this.el.dica.textContent = this.DICAS[this.dica]; this.tDica = performance.now();
    this.ult = this.tCena = performance.now(); this.raf = requestAnimationFrame(t => this.quadro(t));
  },
  async baixa(c, i) {
    const d = document.createElement('div'); d.className = 'jr-cena';
    const ims = Array.from({ length: 3 }, (_, j) => { const im = new Image(); im.alt = ''; im.draggable = false; if (!i) im.fetchPriority = 'high'; im.src = `img/loading/${c.id}-${j + 1}.webp?v=1`; d.append(im); return im; });
    try { await Promise.all(ims.map(im => im.decode())); } catch (e) { console.warn('Loading: a cena ' + c.id + ' não carregou, segue sem ela'); c.falhou = true; return; }
    if (this.acabou === 'saiu') return;
    c.ims = ims; c.el = d; this.el.fundo.append(d);
  },

  ajusta() {
    const st = document.getElementById('stage'), r = st && st.getBoundingClientRect(), topo = r ? r.top : 28, W = innerWidth, H = innerHeight - topo;
    const m = Moldura.mede(W, H, this.gs) || { x: 0, y: 0, w: W, h: W > 640 && W / H < 320 / 270 ? Math.min(Math.round(W * 270 / 256), Math.round(H * .62)) : H, cheia: true }; // em pé o jogo fica só no alto (resize()); no celular o loading e o login usam a tela toda
    Object.assign(this.jan.style, { left: m.x + 'px', top: topo + m.y + 'px', width: m.w + 'px', height: m.h + 'px' });
    this.jan.classList.toggle('cheia', !!m.cheia);
    this.u = Math.max(.62, Math.min(1.7, Math.min(m.w / 1032, m.h / 590))); this.jan.style.fontSize = 10 * this.u + 'px';
    this.w = this.el.po.width = m.w; this.h = this.el.po.height = m.h;
  },

  // cantinho arrastado no loading: vale também para o login e para o jogo
  tamanho(s, fim) {
    this.gs = s || 1; this.mexeu = !fim;
    if (Loader.pronto) UI.setGameScale(s, fim); // a interface já abriu e guarda o tamanho
    else if (fim) { const L = Moldura.salvo(); if (s) L._game = { s }; else delete L._game; try { localStorage.setItem(Moldura.CHAVE, JSON.stringify(L)); } catch (e) { } }
    this.ajusta();
  },

  // chamado pelo Loader a cada imagem que chega
  mostra(n, total) { this.feitas = n; this.total = total; },
  troca(el, txt) { // some, troca o texto e volta
    if (el._alvo === txt) return; const vazio = !el.textContent; el._alvo = txt;
    if (vazio) { el.textContent = txt; return; }
    el.classList.add('some'); setTimeout(() => { el.textContent = el._alvo; el.classList.remove('some'); }, 260);
  },

  quadro(t) {
    this.raf = requestAnimationFrame(x => this.quadro(x));
    const dt = Math.min(.1, (t - this.ult) / 1000); this.ult = t;
    const N = this.CENAS.length, passou = t - this.tCena, dura = this.cena < 0 ? 0 : this.CENA_MS;
    const real = Math.min(this.total ? this.feitas / this.total : 0, this.cena < 0 ? 0 : (this.cena + Math.min(1, passou / dura)) / N);
    this.vis += (real - this.vis) * (1 - Math.exp(-dt * (this.acabou ? 14 : this.pressa ? 16 : 6)));
    if (real - this.vis < .002) { this.vis = real; this.pressa = 0; }
    this.el.barra.style.transform = `scaleX(${this.vis})`;
    const txt = `Carregando… ${Math.floor(this.vis * this.total + 1e-6)}/${this.total} · ${Math.floor(this.vis * 100 + 1e-6)}%`; if (txt !== this.txt) this.el.n.textContent = this.txt = txt;
    const P = this.el.pts.children; for (let i = 0; i < P.length; i++) P[i].classList.toggle('on', this.vis >= (i + 1) / P.length - 1e-6);
    // acabou o tempo desta cena: entra a próxima que já baixou
    if (passou >= dura && this.cena < N - 1) {
      let k = this.cena + 1; while (k < N && !this.CENAS[k].el && (this.CENAS[k].falhou || passou > dura + this.ESPERA_MS)) k++;
      const c = this.CENAS[k];
      if (!c) { this.cena = N - 1; this.tCena = t - this.CENA_MS; } // nenhuma das que faltam veio
      else if (c.el) {
        this.cena = k; this.tCena = t; this.el.fundo.append(c.el); c.el.offsetWidth; c.el.classList.add('on');
        this.Som.nota(c.nota); if (!this.cheio) this.troca(this.el.frase, c.frase);
      }
    }
    if (this.vis === 1 && !this.cheio) { this.cheio = true; this.troca(this.el.frase, 'O amanhecer chegou.'); this.Som.acorde(); }
    if (t - this.tDica > 5000) { this.tDica = t; this.dica = (this.dica + 1) % this.DICAS.length; this.troca(this.el.dica, this.DICAS[this.dica]); }
    // fundo acompanha o mouse: cada camada anda mais que a de trás
    this.px += (this.mx - this.px) * Math.min(1, dt * 4); this.py += (this.my - this.py) * Math.min(1, dt * 4);
    for (const c of this.CENAS) if (c.el && c.el.classList.contains('on')) c.ims.forEach((im, j) => { const a = [4, 8, 14][j]; im.style.transform = `translate(${-this.px * a * this.u}px,${-this.py * a * .45 * this.u}px)`; });
    Poeira.pinta(this.g, this.graos, this.w, this.h, t / 1000, dt, this.u);
  },

  // tudo carregado: espera as cenas terminarem o seu tempo e o Loader segue a saída normal.
  // Aba escondida não desenha nada, então não espera; o limite é só para nunca prender ninguém aqui
  async fim() {
    this.acabou = 'fim'; if (this.feitas < this.total) this.feitas = this.total; // conexão parada: abre com o que chegou
    const t0 = performance.now(), max = this.CENAS.length * (this.CENA_MS + this.ESPERA_MS) + 1000;
    while (!this.cheio && !document.hidden && performance.now() - t0 < max) await new Promise(r => setTimeout(r, 30));
    await new Promise(r => setTimeout(r, 300));
  },
  // a tela saiu: nada do loading continua rodando
  desliga() { this.acabou = 'saiu'; if (this.mexeu) UI.setGameScale(this.gs, true); /* ainda arrastando */ cancelAnimationFrame(this.raf); this.fim_.abort(); this.Som.desliga(); for (const c of this.CENAS) c.el = c.ims = null; },

  // tudo gerado por código; respeita o som ligado/desligado do jogo (musgo_mute)
  Som: {
    ctx: null, mudo: (() => { try { return localStorage.getItem('musgo_mute') === '1'; } catch (e) { return false; } })(),
    pinta() { Jornada.el.som.textContent = 'SOM: ' + (this.mudo ? 'desligado' : 'ligado'); },
    troca() {
      this.mudo = !this.mudo; try { localStorage.setItem('musgo_mute', this.mudo ? '1' : '0'); } catch (e) { }
      if (typeof Sfx !== 'undefined') Sfx.muted = this.mudo;
      const b = document.getElementById('tb-mute'); if (b) b.textContent = this.mudo ? '🔇' : '🔊';
      this.pinta(); this.liga(); if (this.ctx) this.sai.gain.setTargetAtTime(this.mudo ? 0 : .5, this.ctx.currentTime, .08);
    },
    liga() {
      if (this.ctx || this.mudo || Jornada.acabou) return;
      try {
        const A = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); A.resume().catch(() => { });
        this.sai = A.createGain(); this.sai.gain.value = .5; this.sai.connect(A.destination);
        const b = this.base = A.createGain(), l = A.createOscillator(), lg = A.createGain(); b.gain.setValueAtTime(0, A.currentTime); b.gain.linearRampToValueAtTime(.045, A.currentTime + 1.5);
        l.frequency.value = .12; lg.gain.value = .018; l.connect(lg); lg.connect(b.gain); l.start(); b.connect(this.sai);
        for (const f of [110, 164.8, 220]) { const o = A.createOscillator(); o.frequency.value = f; o.connect(b); o.start(); }
      } catch (e) { this.ctx = null; }
    },
    nota(f, espera = 0, dura = 2.6, vol = .15) {
      const A = this.ctx; if (!A || this.mudo) return;
      const o = A.createOscillator(), g = A.createGain(), t = A.currentTime + espera; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.exponentialRampToValueAtTime(.0005, t + dura);
      o.connect(g); g.connect(this.sai); o.start(t); o.stop(t + dura);
    },
    acorde() { [392, 523.25, 659.25].forEach((f, i) => this.nota(f, i * .11, 1.8, .12)); },
    desliga() { const A = this.ctx; if (!A) return; this.sai.gain.setTargetAtTime(0, A.currentTime + .6, .4); setTimeout(() => A.close().catch(() => { }), 2600); },
  },
};
