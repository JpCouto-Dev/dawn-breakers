'use strict';
// ============================================================
//  Cores do personagem (pedido do Sato, 2026-12-30): cabelo, roupa e detalhes na cor exata que o jogador escolher.
//  Só no visual padrão das 4 classes (com outfit vestido a janela não mostra as cores: pedido do JP, 2027-01-02), e só pela janela do Estilista, na Cidade (js/cidade.js).
//  A cor fica no save: S.cor = '#cabelo.roupa.detalhes' (rrggbb; vazio = cor original). Outfits.of() devolve isso para quem está
//  sem outfit, então o PVP e a Cidade mandam a cor para os outros pelo mesmo campo do outfit.
//  img/herois/cores/<classe>.webp marca as partes, ponto a ponto, no mesmo desenho da prancha (Hero.HQ): R = cabelo, G = roupa,
//  B = detalhes. Pele, olhos, armas e magia não estão marcados. Trocou a prancha da classe, tem que refazer a marcação dela.
// ============================================================
const Tinta = {
  PARTES: [['Cabelo', 'cabelo'], ['Roupa', 'roupa'], ['Detalhes', 'detalhes']],
  // meio-tom de cada parte na arte original (é o que vira a cor escolhida; o resto clareia ou escurece em volta)
  REF: { andarilho: [70, 116, 118], arqueiro: [53, 100, 84], mago: [50, 131, 208], sacerdote: [53, 205, 104] },
  ORIG: { andarilho: ['#46324E', '#2B4A8C', '#6E7482'], arqueiro: ['#35302E', '#4A6432', '#6B4630'], mago: ['#322E3C', '#5A3A83', '#D09038'], sacerdote: ['#35302E', '#D8C8AC', '#6B4430'] },
  // o que entra em Detalhes em cada classe (o livro do Sacerdote nunca muda: pedido do Sato, 2026-12-30)
  DET: { andarilho: 'armadura', arqueiro: 'couro, botas e arco', mago: 'faixa do chapéu e enfeites', sacerdote: 'cinto, botas, luvas e enfeites' },
  ROUPA: { andarilho: 'capa', arqueiro: 'capuz, capa e túnica', mago: 'chapéu, capa e túnica', sacerdote: 'capa e túnica' },
  SUG: [['#E8C15A', '#B5472E', '#7A2BFF', '#2E7BD6', '#E86AA6', '#D9DCE6', '#6B3F22', '#33B08A', '#F08A2C', '#16161C'],
    ['#B3272E', '#2453B8', '#6A2FB5', '#D9A62E', '#1F8F86', '#C9CDD8', '#2B2B36', '#D8622A', '#C24B8C', '#4A6432'],
    ['#D9A62E', '#C9CDD8', '#3A3A46', '#8C2F2A', '#2F6FB0', '#6B4A2C', '#2E8F5B', '#8A4FC0', '#D8622A', '#E7D9BC']],
  MIN: [.12, .2, .2], MAX: .97, VISUAIS: 32, // VISUAIS: quantos personagens coloridos ficam prontos na memória
  ARQ: { andarilho: 'andarilho-v4.webp' }, // marcação refeita junto com a prancha (classe fora daqui: <classe>.webp)
  masc: {}, feitos: new Map(),

  // ---------- cor ----------
  rgb(h, s, v) { return [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); }); },
  hsv([r, g, b]) { const a = Math.max(r, g, b), d = a - Math.min(r, g, b); let h = !d ? 0 : a === r ? (g - b) / d * 60 : a === g ? (2 + (b - r) / d) * 60 : (4 + (r - g) / d) * 60; return [(h + 360) % 360, a ? d / a : 0, a / 255]; },
  hex(c) { return '#' + c.map(x => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase(); },
  de(t) { const m = /^#?([0-9a-f]{6})$/i.exec(String(t).trim()); return m && [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)); },
  // texto da cor como fica no save, ou '' se não for válido (também vem de fora: Cidade e PVP)
  valida(t) { return typeof t === 'string' && t.length > 3 && /^#([0-9a-f]{6})?\.([0-9a-f]{6})?\.([0-9a-f]{6})?$/i.test(t) ? t.toLowerCase() : ''; },
  // [cabelo, roupa, detalhes] em rgb, dentro do claro e escuro permitidos; null = original
  partes(t) { return t.slice(1).split('.').map((x, i) => { const c = x && this.de(x); if (!c) return null; const q = this.hsv(c); return this.rgb(q[0], q[1], Math.max(this.MIN[i], Math.min(this.MAX, q[2]))); }); },

  // ---------- quadros ----------
  carrega(cls) {
    const m = this.masc[cls]; if (m && (m.im || m.p)) return m.p; if (m && Date.now() - m.erro < 30000) return Promise.resolve(false);
    const e = this.masc[cls] = {}, im = new Image();
    return (e.p = new Promise(ok => {
      im.onload = () => (im.decode ? im.decode().catch(() => { }) : Promise.resolve()).then(() => { e.im = im; ok(true); if (typeof UI !== 'undefined') { Skins.pintaRetratos(); this.render(); } });
      im.onerror = () => { e.p = null; e.erro = Date.now(); ok(false); };
      im.src = `img/herois/cores/${this.ARQ[cls] || cls + '.webp?v=2'}`;
    }));
  },
  // quadros da classe com as cores; enquanto a marcação baixa, null (aparece o original)
  anim(cls, t) {
    const F = Hero.cache['anim:' + cls]; t = this.valida(t); if (!t || !F || !this.REF[cls]) return null;
    if (!(this.masc[cls] && this.masc[cls].im)) { this.carrega(cls); return null; }
    const k = cls + t; let r = this.feitos.get(k);
    if (r && r.de === F) { if (this.feitos.size > this.VISUAIS / 2) { this.feitos.delete(k); this.feitos.set(k, r); } return r.F; }
    r = { de: F, F: this.monta(cls, F, this.partes(t)) }; this.feitos.set(k, r);
    if (this.feitos.size > this.VISUAIS) this.feitos.delete(this.feitos.keys().next().value);
    return r.F;
  },
  // a mesma animação, com cada quadro pintado só quando for usado
  monta(cls, F, C) {
    const im = this.masc[cls].im, Q = Hero.HQ[cls].Q, onde = new Map(), novos = new Map(), eu = this;
    for (const a in Q) Q[a].forEach((r, i) => onde.set(F[a][i], r));
    const troca = q => {
      if (!q || !q.cv) return q; let n = novos.get(q); if (n) return n;
      const r = onde.get(q); if (!r) return q;
      n = { ax: q.ax, ay: q.ay, w: q.w, h: q.h, azul: q.azul, marca: q.marca, ouro: q.ouro, rosto: q.rosto }; novos.set(q, n);
      let cv = null; Object.defineProperty(n, 'cv', { enumerable: true, get: () => cv || (cv = eu.pinta(cls, q.cv, im, r, C)) });
      if (q.pose) n.pose = troca(q.pose);
      return n;
    };
    const out = {}; for (const a in F) out[a] = Array.isArray(F[a]) && a[0] !== '_' ? F[a].map(troca) : F[a] && F[a].cv ? troca(F[a]) : F[a];
    return out;
  },
  pinta(cls, base, im, [x, y, w, h], C) {
    const tela = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const m = tela(), mg = m.getContext('2d', { willReadFrequently: true }); mg.drawImage(im, x, y, w, h, 0, 0, w, h);
    const cv = tela(), g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(base, 0, 0); cv.dn = base.dn;
    const I = g.getImageData(0, 0, w, h), d = I.data, M = mg.getImageData(0, 0, w, h).data, REF = this.REF[cls];
    // claridade do ponto → [quanto da cor, quanto de branco]. O cabelo original é quase preto: abre mais o meio e mantém o contorno escuro
    const T = C.map((c, k) => { if (!c) return null; const L = new Float32Array(512); for (let V = 0; V < 256; V++) { let e = 1; if (!k) { e = Math.max(0, Math.min(1, (V - 20) / 26)); e = .12 + .88 * e * e * (3 - 2 * e); }
      const r = Math.pow(V / REF[k], k ? 1 : .72) * e; L[V * 2] = Math.min(1, r); L[V * 2 + 1] = r > 1 ? Math.min(k === 2 && cls === 'sacerdote' ? .3 : .6, (r - 1) * (k ? .8 : .42)) : 0; } return L; });
    for (let j = 0; j < d.length; j += 4) for (let k = 0; k < 3; k++) {
      const a = M[j + k] / 255, L = T[k]; if (a < .02 || !L) continue;
      const c = C[k], V = Math.max(d[j], d[j + 1], d[j + 2]) * 2, z = L[V], b = L[V + 1];
      for (let n = 0; n < 3; n++) { const s = c[n] * z; d[j + n] += (s + (255 - s) * b - d[j + n]) * a; }
      break;
    }
    g.putImageData(I, 0, 0); return cv;
  },

  // ---------- janela do Estilista ----------
  parte: 0, passo: 'idle', cor: [null, null, null], F: null,
  $: s => document.querySelector('#p-cores ' + s),
  monta1() {
    const p = document.createElement('section');
    p.className = 'panel'; p.id = 'p-cores'; p.dataset.pos = 'left:50%;top:70px;transform:translateX(-50%)';
    p.innerHTML = `
      <div class="ph"><span class="pico">✦</span><div class="ptitle"><small class="cr-quem"></small>ESTILISTA</div>
        <div class="pbtns"><button data-act="lock">🔓</button><button data-act="close">✕</button></div></div>
      <div class="pb cr-pb">
        <div class="cr-prev"><canvas width="440" height="400"></canvas>
          <div class="cr-passo">${[['idle', 'Parado'], ['run', 'Correndo'], ['atk0', 'Atacando']].map(([k, n]) => `<button class="tab" data-passo="${k}">${n}</button>`).join('')}</div></div>
        <div class="cr-lado">
          <div class="cr-abas">${this.PARTES.map(([n], i) => `<button class="tab" data-parte="${i}">${n}</button>`).join('')}</div>
          <small class="cr-oque"></small>
          <div class="cr-sv" tabindex="0" role="application" aria-label="Tonalidade: setas mudam a força e a claridade"><i></i></div>
          <input class="cr-h" type="range" min="0" max="359" step="1" aria-label="Cor">
          <div class="cr-cod"><span class="cr-am"></span><input class="cr-hx" maxlength="7" spellcheck="false" autocomplete="off" aria-label="Código da cor"><button class="sbtn cr-orig">Cor original</button></div>
          <div class="cr-sug"></div>
          <div class="cr-outfit" hidden><span></span><button class="sbtn cr-vestir">Usar o visual padrão</button></div>
          <div class="cr-fim"><button class="sbtn cr-outfits">Outfits</button><button class="sbtn gold cr-salva">Salvar</button></div>
        </div>
      </div>`;
    document.getElementById('p-perfil').parentNode.appendChild(p); DEFAULT_HIDDEN.push('p-cores');
    const $ = this.$, sv = $('.cr-sv');
    p.addEventListener('click', e => {
      const a = e.target.closest('[data-parte]'), b = e.target.closest('[data-passo]'), c = e.target.closest('[data-cor]');
      if (a) { this.parte = +a.dataset.parte; Sfx.play('ui'); this.render(); }
      else if (b) { this.passo = b.dataset.passo; Sfx.play('ui'); this.render(); }
      else if (c) this.muda(...this.hsv(this.de(c.dataset.cor)));
      else if (e.target.closest('.cr-orig')) { this.cor[this.parte] = null; this.F = null; Sfx.play('ui'); this.render(); }
      else if (e.target.closest('.cr-outfits')) { Sfx.play('ui'); Skins.abre(); }
      else if (e.target.closest('.cr-vestir')) Promise.resolve(Skins.equipa('')).then(() => this.render());
      else if (e.target.closest('.cr-salva')) this.salva();
    });
    const pega = e => { const r = sv.getBoundingClientRect(), f = v => Math.max(0, Math.min(1, v)); this.muda(this.agora()[0], f((e.clientX - r.left) / r.width), 1 - f((e.clientY - r.top) / r.height)); };
    sv.addEventListener('pointerdown', e => { sv.setPointerCapture(e.pointerId); pega(e); sv.onpointermove = pega; });
    for (const f of ['pointerup', 'pointercancel']) sv.addEventListener(f, () => { sv.onpointermove = null; });
    sv.addEventListener('keydown', e => { const D = { ArrowLeft: [-.03, 0], ArrowRight: [.03, 0], ArrowUp: [0, .03], ArrowDown: [0, -.03] }[e.key]; if (!D) return; e.preventDefault(); e.stopPropagation(); const q = this.agora(); this.muda(q[0], Math.max(0, Math.min(1, q[1] + D[0])), q[2] + D[1]); });
    $('.cr-h').addEventListener('input', e => { const q = this.agora(); this.muda(+e.target.value, this.cor[this.parte] ? q[1] : Math.max(q[1], .6), this.cor[this.parte] ? q[2] : Math.max(q[2], .55)); });
    $('.cr-hx').addEventListener('input', e => { const c = this.de(e.target.value); if (c) this.muda(...this.hsv(c)); });
    $('.cr-hx').addEventListener('blur', () => this.render());
    // a janela é do Estilista: saiu da Cidade, fecha
    setInterval(() => { if (Game.mode !== 'title' && UI.visible('p-cores') && !Cidade.aberta) UI.togglePanel('p-cores'); }, 500);
  },
  agora() { return this.cor[this.parte] || this.hsv(this.de(this.ORIG[CLS][this.parte])); },
  muda(h, s, v) { this.cor[this.parte] = [h, s, Math.max(this.MIN[this.parte], Math.min(this.MAX, v))]; this.F = null; this.render(); },
  texto() { const L = this.cor.map(c => c ? this.hex(this.rgb(...c)).slice(1).toLowerCase() : ''); return L.some(Boolean) ? '#' + L.join('.') : ''; },
  abre() {
    if (!Cidade.aberta) return; this.quem = SLOT;
    const t = this.valida(S.cor); this.cor = t ? t.slice(1).split('.').map(x => x ? this.hsv(this.de(x)) : null) : [null, null, null];
    this.parte = 0; this.F = null; this.carrega(CLS).then(ok => { if (!ok) UI.toast('As cores não carregaram. Confira a internet e abra o Estilista de novo.', 'warn'); });
    if (!UI.visible('p-cores')) UI.togglePanel('p-cores'); else UI.front(document.getElementById('p-cores'));
    this.render();
  },
  salva() {
    if (!Cidade.aberta || this.quem !== SLOT || this.outfit()) return; const t = this.texto();
    if (t === (S.cor || '')) return UI.toast('Nada mudou nas cores', 'info');
    S.cor = t; writeSave(); Sfx.play('relic'); Skins.pintaRetratos(); this.render();
    UI.toast(t ? 'Cores salvas' : 'Cores originais de volta', 'gold');
  },
  outfit() { return Skins.key(CLS, S.outfit) || ''; }, // '' = visual padrão
  render() {
    if (!document.getElementById('p-cores') || !UI.visible('p-cores')) return;
    const $ = this.$, k = this.parte, [h, s, v] = this.agora(), x = this.hex(this.rgb(h, s, v)), o = Skins.get(this.outfit()); this.vestido = this.outfit();
    document.getElementById('p-cores').classList.toggle('com-outfit', !!o);
    $('.cr-quem').textContent = `${(Slots.get() || {}).name || ''} · ${CLASSES[CLS].name}`;
    document.querySelectorAll('#p-cores [data-parte]').forEach(b => b.classList.toggle('on', +b.dataset.parte === k));
    document.querySelectorAll('#p-cores [data-passo]').forEach(b => b.classList.toggle('on', b.dataset.passo === this.passo));
    $('.cr-oque').textContent = k === 0 ? 'Cabelo' : k === 1 ? 'Roupa: ' + this.ROUPA[CLS] : 'Detalhes: ' + this.DET[CLS];
    $('.cr-sv').style.background = `linear-gradient(transparent, #000), linear-gradient(90deg, #fff, hsl(${h} 100% 50%))`;
    const i = $('.cr-sv i'); i.style.left = s * 100 + '%'; i.style.top = (1 - v) * 100 + '%';
    if (document.activeElement !== $('.cr-h')) $('.cr-h').value = Math.round(h); $('.cr-am').style.background = x; if (document.activeElement !== $('.cr-hx')) $('.cr-hx').value = x;
    $('.cr-orig').disabled = !this.cor[k];
    if ($('.cr-sug').dataset.k !== String(k)) { $('.cr-sug').dataset.k = k; $('.cr-sug').innerHTML = this.SUG[k].map(c => `<button data-cor="${c}" style="background:${c}" aria-label="Cor ${c}"></button>`).join(''); }
    $('.cr-outfit').hidden = !o; if (o) $('.cr-outfit span').textContent = `Você está com o outfit ${o.nome}. Só dá para mudar as cores no visual padrão.`;
    $('.cr-salva').classList.toggle('mudou', this.texto() !== (S.cor || ''));
    if (!this._raf) this._raf = requestAnimationFrame(t => this.corre(t));
  },
  corre(t) {
    this._raf = 0; if (!UI.visible('p-cores') || !Cidade.aberta) return; this._raf = requestAnimationFrame(n => this.corre(n));
    if (this.vestido !== this.outfit()) this.render(); // trocou de outfit com a janela aberta
    const cv = this.$('canvas'), c = cv.getContext('2d'), base = Hero.cache['anim:' + CLS]; c.clearRect(0, 0, cv.width, cv.height); if (!base) return;
    const o = this.vestido, O = o && Hero.anim(CLS, o), x = o ? '' : this.texto(), pronta = this.masc[CLS] && this.masc[CLS].im;
    if (!this.F && x && pronta) this.F = this.monta(CLS, base, this.partes(x));
    const F = O || x && this.F || base, L = this.passo === 'atk0' ? F.atk0 : this.passo === 'run' ? F.run : null, n = t / 1000 * 60;
    const q = this.passo === 'run' ? L[Math.floor(n * RUN / (F.passo || 8)) % L.length] : this.passo === 'atk0' ? L[Math.min(L.length - 1, Math.floor(n % 80 / 5))] : O ? Palco.parado(CLS, o, t, 0) : F.idle[((Hero.PAUSA[CLS] || 0) + (n % 144 < 90 ? 0 : 1 + Math.min(4, Math.floor((n % 144 - 90) / 11)))) % F.idle.length];
    if (!q) return; const k = 3.3 * (O && F.tam || 1), X = cv.width / 2 - 10, Y = cv.height - 34;
    c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(X, Y + 2, 80, 11, 0, 0, Math.PI * 2); c.fill();
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(q.cv, X - q.ax * k, Y - q.ay * k, q.w * k, q.h * k);
  },
};
// sem outfit, o "visual" do personagem é a cor dele
Outfits.of = () => S.outfit || Tinta.valida(S.cor);
Tinta.monta1();
// personagens que já têm cor: a marcação entra no carregamento inicial
for (const sl of Slots.list) { let o = null; try { o = JSON.parse(Store.get(Slots.key(sl.id)) || '{}'); } catch (e) { } if (o && !o.outfit && Tinta.valida(o.cor)) Loader.espera(Tinta.carrega(sl.cls)); }
