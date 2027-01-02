'use strict';
// ============================================================
//  Tela de personagens "Palco" (pedido do Sato, 2026-12-28): na janela do jogo, o personagem escolhido grande à esquerda
//  e a lista à direita, no desenho do login. Os botões e a lista são de js/ui.js (showTitle, openCreate, renderPick);
//  aqui ficam a arte grande da classe (ou o boneco parado, para quem usa outfit) no palco e na lista, o texto embaixo dele e o tamanho da letra.
// ============================================================
const Palco = {
  PE: .81, K: 3.1 / 589, // chão e tamanho do boneco, em relação à altura do palco
  PASSO: 60, ult: 0,
  // arte grande de cada classe (pedido do Sato, 2026-12-29), todas no mesmo recorte de 900x894: X e Y = entre os pés, no chão; ALT = altura no palco (com ROSTO, o recorte da lista, igualados ao boneco dos outfits: pedido do Sato, 2027-01-02).
  // Quem está com um outfit ou com cores do Estilista continua com o boneco do jogo, para aparecerem
  ARTE: { X: 450, Y: 868, ALT: .48, ROSTO: [165, 15, 570] },
  IM: {}, // as 4 artes, guardadas aqui: o Loader solta as dele quando o jogo abre
  arte(cls, out) { return (out && this.chegou(cls, out)) ? null : this.IM[cls] || null; },
  // a skin ou as cores deste personagem já podem ser desenhadas? Se não, pede e fica a arte original da classe até chegar (pedido do Sato, 2027-01-02)
  chegou(cls, out) {
    if (out[0] === '#') { const m = Tinta.masc[cls]; if (m && m.im) return true; Tinta.carrega(cls); return false; }
    const k = Skins.key(cls, out), e = k && Skins.est[k]; if (k && !e) Skins.avisa(k);
    return !!(e && e.F);
  },
  monta() {
    const t = this.t = document.getElementById('title'), j = t.querySelector('.en-jan');
    this.cv = document.getElementById('tp-heroi'); this.g = this.cv.getContext('2d');
    Moldura.letra(j); Moldura.canto(t.querySelector('.jan-rz'), j, () => UI.gameScale(), (s, fim) => UI.setGameScale(s, fim));
    new ResizeObserver(() => { const d = Math.min(2, devicePixelRatio || 1); this.cv.width = Math.round(this.cv.clientWidth * d); this.cv.height = Math.round(this.cv.clientHeight * d); this.pinta(performance.now()); }).observe(this.cv);
    document.getElementById('t-ctl').addEventListener('click', () => t.classList.toggle('teclas'));
    document.getElementById('title-controls').addEventListener('click', () => t.classList.remove('teclas'));
    document.getElementById('t-name').addEventListener('input', () => this.texto());
    requestAnimationFrame(x => this.quadro(x));
  },
  // quem está no palco: o personagem escolhido, ou a classe que está sendo criada
  quem() {
    if (this.t.classList.contains('creating') && !UI._rename) return { cls: UI._newCls, out: '' };
    const sl = Slots.get(); return sl ? { cls: sl.cls, out: this.out, sl } : null;
  },
  mostra() {
    const sv = readSave(); this.out = (sv && (sv.outfit || Tinta.valida(sv.cor))) || ''; this.sv = sv; this.t.classList.remove('teclas');
    const on = document.querySelector('#t-classes .sel'); if (on) on.scrollIntoView({ block: 'nearest' });
    this.texto(); this.pinta(performance.now());
  },
  texto() {
    const q = this.quem(), $ = i => document.getElementById(i), sv = this.sv, c = q && CLASSES[q.cls];
    this.t.classList.toggle('vazio', !q);
    const nome = this.t.classList.contains('creating') && Slots.clean($('t-name').value);
    $('tp-nome').textContent = q ? nome || (q.sl ? q.sl.name : c.name) : 'Nenhum personagem ainda';
    $('tp-info').textContent = !q ? 'Crie o primeiro para começar' : !q.sl ? c.tag : c.name + (sv ? ` · Nível ${sv.level}` : ' · Novo');
    const sala = sv && ROOMS[sv.bench.room];
    $('tp-mais').textContent = !q ? '' : !q.sl ? c.desc : sv ? (sala ? `Parou em ${sala.name} · ` : '') + `Gold ${fmt(sv.frags)}` : '';
  },
  // o mesmo ritmo do parado no jogo (Hero.animFrame): descansa 90 quadros e respira nos outros 54. defasa: para não respirarem juntos
  parado(cls, out, t, defasa) {
    const F = Hero.anim(cls, out); if (!F) return null;
    return Hero.quieto(F, cls, this.calmo.matches ? 0 : Math.floor(t * .06) + defasa);
  },
  // quadro ampliado k vezes para o palco: a prancha tem só ~96 px de altura, então amplia suave (sem escada de pixel) e
  // depois devolve a nitidez (diferença para uma cópia borrada). Fica guardado por quadro, no último tamanho usado
  _nit: new WeakMap(),
  nitido(cv, k) {
    const j = this._nit.get(cv); if (j && j.k === k) return j.c;
    const w = Math.ceil(cv.width * k), h = Math.ceil(cv.height * k), nova = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const c = nova(), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, cv.width * k, cv.height * k);
    const b = nova(), f = b.getContext('2d', { willReadFrequently: true }); f.filter = `blur(${k * .65}px)`; f.drawImage(c, 0, 0); // sem filter no navegador: fica só o suave
    const im = g.getImageData(0, 0, w, h), d = im.data, B = f.getImageData(0, 0, w, h).data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { const a = 1.2 * B[i + 3] / 255; for (let n = i; n < i + 3; n++) d[n] += (d[n] - B[n]) * a; }
    g.putImageData(im, 0, 0); this._nit.set(cv, { k, c }); return c;
  },
  calmo: matchMedia('(prefers-reduced-motion: reduce)'),
  pinta(t) {
    const g = this.g, W = this.cv.width, H = this.cv.height, q = this.quem(), A = q && W && this.arte(q.cls, q.out);
    if (A) this.pintaArte(A, t); else this.pintaBoneco(q, t);
    document.querySelectorAll(this.t.classList.contains('creating') ? '#t-pick canvas' : '#t-classes canvas').forEach((cv, i) => {
      const cls = cv.dataset.arte || cv.dataset.por, out = cv.dataset.out || '', a = this.arte(cls, out), q = a || this.parado(cls, out, t, i * 37 + 20); if (!q || cv._q === q) return;
      cv._q = q; const c = cv.getContext('2d'), s = Math.round(34 * HERO_SIZE / Hero.K), z = cv.width, [rx, ry, r] = this.ARTE.ROSTO; // boneco: o recorte de Art.portrait
      c.clearRect(0, 0, z, z); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      if (a) c.drawImage(a, rx, ry, r, r, 0, 0, z, z); else { const n = q.cv.dn || 1, [ox, oy] = q.rosto || [0, 3]; c.drawImage(q.cv, (q.ax + ox - s / 2) * n, oy * n, s * n, s * n, 0, 0, z, z); }
    });
  },
  sombra(x, y, r) { const g = this.g; g.save(); g.translate(x, y); g.scale(1, .16); const s = g.createRadialGradient(0, 0, 0, 0, 0, r); s.addColorStop(0, '#000c'); s.addColorStop(1, '#0000'); g.fillStyle = s; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); },
  // a arte é um desenho só: respira esticando de leve a partir dos pés
  pintaArte(A, t) {
    const g = this.g, W = this.cv.width, H = this.cv.height, { X, Y, ALT } = this.ARTE, r = this.calmo.matches ? 0 : Math.sin(t / 620) * .007;
    const k = Math.min(H * ALT / A.naturalHeight, W * .96 / A.naturalWidth), x = W / 2, y = H * this.PE;
    this._q = A; g.clearRect(0, 0, W, H); this.sombra(x, y - 8 * k, 330 * k);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(A, x - X * k * (1 - r * .5), y - Y * k * (1 + r), A.naturalWidth * k * (1 - r * .5), A.naturalHeight * k * (1 + r));
  },
  pintaBoneco(q, t) {
    const g = this.g, W = this.cv.width, H = this.cv.height, Q = q && W && this.parado(q.cls, q.out, t, 0);
    if (Q !== this._q || W !== this._w || H !== this._h) {
      this._q = Q; this._w = W; this._h = H; g.clearRect(0, 0, W, H);
      if (Q) {
        const k = H * this.K, x = W / 2, y = H * this.PE;
        this.sombra(x, y, 44 * k);
        g.drawImage(this.nitido(Q.cv, k / (Q.cv.dn || 1)), Math.round(x - Q.ax * k), Math.round(y - (Q.ay + 1) * k));
      }
    }
  },
  quadro(t) {
    requestAnimationFrame(x => this.quadro(x));
    if (t - this.ult < this.PASSO || Entrada.aberta || this.t.classList.contains('hidden')) return;
    this.ult = t; this.pinta(t);
  },
};
for (const c in CLASSES) Loader.usa(`img/selecao/${c}.webp?v=2`, im => { Palco.IM[c] = im; });
