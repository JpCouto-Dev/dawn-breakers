'use strict';
// ============================================================
//  Zoom nas fases de hunt (pedido do JP, 2027-01-02), igual ao da Cidade: de 0,5x a 2x, pela roda do mouse, pelos botões ou com dois dedos.
//  Muda só o tamanho da vista (VIEW_W e VIEW_H, js/game.js): dano, alcance, bot e monstros não sabem dele.
//  Chefes, PVP e tela inicial ficam sempre em 1x. O fundo distante não muda de tamanho: só a fase se aproxima e se afasta.
//  Afastando, a vista passa da fase: borda() continua o chão e as paredes para fora, escurecendo.
// ============================================================
const Zoom = {
  MAX: 2, W: 480, H: 270, // W e H: a vista em 1x
  v: 1, a: 1, t0: 0, sala: null, box: null, grava: 0, extra: null, // v: o escolhido; a: o de agora, que chega nele aos poucos
  vale() { return Game.mode !== 'title' && !Game.pvp && !Game.arena && HUNTS.includes(World.id); },
  da(v) {
    this.v = Math.max(1 / this.MAX, Math.min(this.MAX, v)); if (Math.abs(this.v - 1) < .04) this.v = 1;
    this.pinta(); clearTimeout(this.grava); this.grava = setTimeout(() => Store.set('db_hunt_zoom', this.v.toFixed(3)), 400);
  },
  // resize() achou a vista de 1x
  base(w, h) { this.W = w; this.H = h; this.aplica(); },
  aplica() {
    VIEW_W = this.W / this.a; VIEW_H = this.H / this.a;
    const w = Math.ceil(VIEW_W), h = Math.ceil(VIEW_H); if (lightC.width !== w || lightC.height !== h) { lightC.width = w; lightC.height = h; }
  },
  // a cada desenho: anda até o zoom escolhido, com o meio da tela parado
  passo() {
    const t = performance.now(), dt = Math.min(.1, (t - this.t0) / 1000); this.t0 = t;
    const vale = this.vale(), alvo = vale ? this.v : 1, trocou = this.sala !== World.room; this.sala = World.room;
    if (this.box && this.box.hidden === vale) this.box.hidden = !vale;
    if (this.a === alvo) return;
    const w = VIEW_W, h = VIEW_H, cam = Game.cam;
    this.a = trocou || !vale || Math.abs(alvo - this.a) < .002 ? alvo : this.a + (alvo - this.a) * Math.min(1, dt * 10); this.aplica();
    if (trocou || !vale) return Game.snapCam();
    cam.x = this.preso(cam.x + (w - VIEW_W) / 2, World.w * T, VIEW_W); cam.y = this.preso(cam.y + (h - VIEW_H) / 2, World.h * T, VIEW_H);
  },
  preso(c, sala, vista) { return sala <= vista ? (sala - vista) / 2 : Math.max(0, Math.min(sala - vista, c)); },
  // o fundo é desenhado como em 1x, com a câmera que estaria no mesmo meio
  fundo(cx, cy, desenha) {
    if (this.a === 1) return desenha(cx, cy);
    const w = VIEW_W, h = VIEW_H, x = this.preso(cx + (w - this.W) / 2, World.w * T, this.W), y = this.preso(cy + (h - this.H) / 2, World.h * T, this.H);
    VIEW_W = this.W; VIEW_H = this.H; ctx.setTransform(RS, 0, 0, RS, 0, 0);
    try { desenha(Math.round(x), Math.round(y)); } finally { VIEW_W = w; VIEW_H = h; ctx.setTransform(RS * this.a, 0, 0, RS * this.a, 0, 0); }
  },
  // o que fica fora da fase: a última fileira de blocos de cada lado, repetida e espelhada
  borda(cx, cy) {
    const rw = World.w * T, rh = World.h * T; if (VIEW_W <= rw && VIEW_H <= rh) return;
    const mx = Math.ceil(Math.max(0, this.W * this.MAX - rw) / 2 / T + 1) * T, my = Math.ceil(Math.max(0, this.H * this.MAX - rh) / 2 / T + 1) * T;
    let E = this.extra; if (!E || E.tiles !== World.tiles || E.mx !== mx || E.my !== my) E = this.extra = this.monta(rw, rh, mx, my);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(E.c, -cx - mx, -cy - my, rw + mx * 2, rh + my * 2); ctx.restore();
  },
  monta(rw, rh, mx, my) {
    const K = 2, k = World.tiles.k || 1, W = rw + mx * 2, H = rh + my * 2, [c, g] = makeCanvas(W * K, H * K);
    g.setTransform(K, 0, 0, K, 0, 0); g.imageSmoothingEnabled = k > K; g.drawImage(World.tiles, 0, 0, rw * k, rh * k, mx, my, rw, rh);
    const copia = (sx, sy, w, h, x, y, ex, ey) => { g.save(); g.translate(x + (ex < 0 ? w : 0), y + (ey < 0 ? h : 0)); g.scale(ex, ey); g.drawImage(c, sx * K, sy * K, w * K, h * K, 0, 0, w, h); g.restore(); };
    for (let i = 0, e = -1; i * T < my; i++, e = -e) { copia(mx, my, rw, T, mx, my - (i + 1) * T, 1, e); copia(mx, my + rh - T, rw, T, mx, my + rh + i * T, 1, e); }
    for (let i = 0, e = -1; i * T < mx; i++, e = -e) { copia(mx, 0, T, H, mx - (i + 1) * T, 0, e, 1); copia(mx + rw - T, 0, T, H, mx + rw + i * T, 0, e, 1); }
    const sombra = (x0, y0, x1, y1, x, y, w, h) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, 'rgba(6,5,8,0)'); q.addColorStop(1, 'rgba(6,5,8,.86)'); g.fillStyle = q; g.fillRect(x, y, w, h); }, L = 90;
    sombra(0, my, 0, my - L, 0, 0, W, my); sombra(0, my + rh, 0, my + rh + L, 0, my + rh, W, my); sombra(mx, 0, mx - L, 0, 0, 0, mx, H); sombra(mx + rw, 0, mx + rw + L, 0, mx + rw, 0, mx, H);
    g.clearRect(mx, my, rw, rh);
    return { c, mx, my, tiles: World.tiles };
  },

  // ---------- botões, roda do mouse e dois dedos ----------
  pinta() {
    if (!this.box) return; const q = s => this.box.querySelector(s);
    q('[data-z="0"]').textContent = this.v.toFixed(1).replace('.', ',').replace(',0', '') + 'x';
    q('[data-z="-1"]').disabled = this.v <= 1 / this.MAX + .001; q('[data-z="1"]').disabled = this.v >= this.MAX - .001;
  },
  liga() {
    this.v = Math.max(1 / this.MAX, Math.min(this.MAX, +Store.get('db_hunt_zoom') || 1));
    const b = this.box = document.createElement('div'); b.id = 'hz'; b.className = 'cd-zoom'; b.hidden = true; b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'Zoom da fase');
    b.innerHTML = '<button data-z="-1" title="Afastar (roda do mouse)" aria-label="Afastar">−</button><button class="cd-z1" data-z="0" title="Voltar ao tamanho normal"></button><button data-z="1" title="Aproximar (roda do mouse)" aria-label="Aproximar">+</button>';
    document.getElementById('stage').append(b); this.pinta();
    b.addEventListener('click', e => { const q = e.target.closest('[data-z]'); if (!q) return; q.blur(); Sfx.play('ui'); this.da(+q.dataset.z ? this.v * Math.pow(Math.SQRT2, +q.dataset.z) : 1); });
    const pode = () => Game.mode === 'play' && this.vale();
    canvas.addEventListener('wheel', e => { if (!pode()) return; e.preventDefault(); const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 300 : 1); this.da(this.v * Math.exp(-Math.max(-150, Math.min(150, d)) * .0015)); }, { passive: false });
    const dedos = new Map(), vao = () => { const [p, q] = [...dedos.values()]; return Math.max(20, Math.hypot(p[0] - q[0], p[1] - q[1])); }; let pin = null;
    canvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; dedos.set(e.pointerId, [e.clientX, e.clientY]); if (dedos.size === 2) pin = [vao(), this.v]; });
    canvas.addEventListener('pointermove', e => { if (!dedos.has(e.pointerId)) return; dedos.set(e.pointerId, [e.clientX, e.clientY]); if (pin && dedos.size === 2 && pode()) this.da(pin[1] * vao() / pin[0]); });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (dedos.delete(e.pointerId)) pin = null; });
  },
};
Loader.aoCarregar(() => Zoom.liga());
