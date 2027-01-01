'use strict';
// ============================================================
//  Ambientação (Etapa 2): partículas por área, sombras suaves sob
//  personagens e inimigos, luz colorida e brilhos que pulsam.
//  Só visual: não mexe em nada de jogabilidade.
// ============================================================

// Formas lisas dos efeitos pequenos (pedido do Sato, 2027-01-01: nada de quadradinho). Cada desenho é feito uma vez por cor e guardado.
const Liso = {
  P: new Map(),
  sprite(key, w, h, f) {
    let c = this.P.get(key);
    if (!c) { if (this.P.size > 150) this.P.clear(); c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); this.P.set(key, c); }
    return c;
  },
  // desenho centrado, girado; w e h em px do jogo
  poe(c, im, x, y, w, h, rot = 0) {
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.translate(x, y); if (rot) c.rotate(rot);
    c.drawImage(im, -w / 2, -h / 2, w, h); c.restore();
  },
  folha(col) {
    return this.sprite('folha' + col, 48, 28, g => {
      const q = g.createLinearGradient(0, 2, 0, 26); q.addColorStop(0, Scenery.mix(col, '#ffffff', .25)); q.addColorStop(.5, col); q.addColorStop(1, Scenery.mix(col, '#000000', .35));
      g.fillStyle = q; g.beginPath(); g.moveTo(46, 14); g.quadraticCurveTo(28, -5, 9, 14); g.quadraticCurveTo(28, 33, 46, 14); g.fill();
      g.strokeStyle = Scenery.mix(col, '#000000', .45); g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(2, 16); g.quadraticCurveTo(16, 13, 40, 14); g.stroke();
    });
  },
  cinza(col) {
    return this.sprite('cinza' + col, 32, 32, g => {
      g.fillStyle = col; g.beginPath(); g.moveTo(4, 15); g.quadraticCurveTo(8, 5, 17, 7); g.quadraticCurveTo(28, 6, 27, 16); g.quadraticCurveTo(29, 25, 18, 24); g.quadraticCurveTo(7, 28, 4, 15); g.fill();
      g.fillStyle = Scenery.mix(col, '#ffffff', .2); g.beginPath(); g.ellipse(14, 13, 6, 3.5, -.4, 0, 7); g.fill();
    });
  },
  pena() {
    return this.sprite('pena', 64, 24, g => {
      const q = g.createLinearGradient(0, 2, 0, 22); q.addColorStop(0, '#ffffff'); q.addColorStop(1, '#b8b8cc');
      g.fillStyle = q; g.beginPath(); g.moveTo(62, 9); g.quadraticCurveTo(40, -3, 14, 10); g.quadraticCurveTo(30, 25, 50, 18); g.quadraticCurveTo(58, 15, 62, 9); g.fill();
      g.strokeStyle = '#9090a8'; g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(2, 15); g.quadraticCurveTo(24, 11, 54, 10); g.stroke();
    });
  },
  // ponto de luz macio
  ponto(col) {
    return this.sprite('ponto' + col, 48, 48, g => {
      const q = g.createRadialGradient(24, 24, 0, 24, 24, 24); q.addColorStop(0, '#ffffff'); q.addColorStop(.16, col); q.addColorStop(.4, Scenery.rgba(col, .35)); q.addColorStop(1, Scenery.rgba(col, 0));
      g.fillStyle = q; g.fillRect(0, 0, 48, 48);
    });
  },
  // risco que some nas duas pontas e nas bordas (vento, deitado)
  risco(col) {
    return this.sprite('risco' + col, 128, 16, g => {
      const q = g.createLinearGradient(0, 0, 128, 0); q.addColorStop(0, Scenery.rgba(col, 0)); q.addColorStop(.7, col); q.addColorStop(1, Scenery.rgba(col, 0)); g.fillStyle = q; g.fillRect(0, 0, 128, 16);
      const v = g.createLinearGradient(0, 0, 0, 16); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.5, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = v; g.fillRect(0, 0, 128, 16);
    });
  },
  // feixe em pé: forte embaixo, some para cima e para os lados
  feixe(col) {
    return this.sprite('feixe' + col, 32, 128, g => {
      const q = g.createLinearGradient(0, 0, 32, 0); q.addColorStop(0, Scenery.rgba(col, 0)); q.addColorStop(.5, col); q.addColorStop(1, Scenery.rgba(col, 0)); g.fillStyle = q; g.fillRect(0, 0, 32, 128);
      const v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.94, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = v; g.fillRect(0, 0, 32, 128);
    });
  },
  // anel: traço fino com um brilho em volta
  anel(c, x, y, r, col, w, a) {
    c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
    for (const [k, b] of [[4.2, .07], [3.2, .09], [2.3, .13], [1.5, .25], [.9, .8]]) { c.globalAlpha = a * b; c.lineWidth = w * k; c.stroke(); } // da borda mais larga e fraca até o miolo
  },
  // estrela de pontas finas (L = comprimento da ponta)
  estrela(c, x, y, L, g, rot = 0) {
    c.beginPath();
    for (let i = 0; i < 4; i++) { const a = rot + i * Math.PI / 2, b = a + Math.PI / 4; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * L, y + Math.sin(a) * L); c.lineTo(x + Math.cos(b) * g, y + Math.sin(b) * g); }
    c.closePath(); c.fill();
  },
};

const Ambience = {
  // partículas de cada estilo de área (Scenery.ROOM_STYLE)
  KINDS: {
    forest: [{ k: 'leaf', rate: .05, cols: ['#4c8a2c', '#6fb43a', '#a8742a', '#d8344a'] }, { k: 'fly', max: 14, col: '#d8ff7a' }],
    roots: [{ k: 'leaf', rate: .04, cols: ['#4c8a2c', '#6fb43a', '#8a6a2a'] }, { k: 'fly', max: 12, col: '#e8ff90' }, { k: 'mote', max: 10, col: '#c8e8a0' }],
    canopy: [{ k: 'leaf', rate: .08, cols: ['#5ea33a', '#82c44e', '#b0ea70', '#d8a040'] }, { k: 'mote', max: 18, col: '#f0ffc0' }, { k: 'fly', max: 8, col: '#e8ff90' }],
    ruins: [{ k: 'mote', max: 22, col: '#d8d0ff' }, { k: 'leaf', rate: .015, cols: ['#5e8a4e', '#9ac080'] }],
    citadel: [{ k: 'mote', max: 18, col: '#c0d0f0' }, { k: 'ember', max: 6, col: '#ffb060' }],
    cave: [{ k: 'spore', max: 20, col: '#6af0d0' }, { k: 'spark', max: 6, col: '#a0fff0' }],
    lair: [{ k: 'ember', max: 12, col: '#ff9a4a' }, { k: 'mote', max: 10, col: '#e0b080' }, { k: 'leaf', rate: .02, cols: ['#82702e', '#5a4e22'] }],
    sky: [{ k: 'streak', max: 6, col: '#ffffff' }, { k: 'feather', rate: .02 }, { k: 'leaf', rate: .03, cols: ['#82c44e', '#c8f08a'] }],
    crystal: [{ k: 'spark', max: 18, col: '#c0fff8' }, { k: 'spore', max: 10, col: '#8af8ff' }],
    swamp: [{ k: 'spore', max: 24, col: '#b8d060' }, { k: 'fly', max: 10, col: '#d0ff60' }],
    amber: [{ k: 'ember', max: 22, col: '#ffb040' }, { k: 'spark', max: 6, col: '#fff0a0' }],
    void: [{ k: 'mote', max: 24, col: '#d0a0ff' }, { k: 'spark', max: 10, col: '#8af0ff' }],
  },
  styleKey() { return (typeof Scenery !== 'undefined' && Scenery.ROOM_STYLE[World.id]) || 'forest'; },
  count(list, k) { let n = 0; for (const a of list) if (a.kind === k) n++; return n; },

  // cria partículas novas perto da câmera (limite por tipo, para o idle longo ficar leve)
  spawn(list, cam) {
    if (list.length > 90) return;
    for (const d of this.KINDS[this.styleKey()] || this.KINDS.forest) {
      const rx = cam.x + Math.random() * VIEW_W, ry = cam.y + Math.random() * VIEW_H;
      if (d.k === 'leaf' && Math.random() < d.rate) list.push({ kind: 'leaf', x: rx, y: cam.y - 5, vx: -.2 + Math.random() * .4, vy: .25 + Math.random() * .2, t: Math.random() * 100, life: 600, col: d.cols[Math.floor(Math.random() * d.cols.length)], cinza: d.cinza });
      else if (d.k === 'feather' && Math.random() < d.rate) list.push({ kind: 'feather', x: rx, y: cam.y - 5, vx: .3, vy: .18, t: Math.random() * 100, life: 700 });
      else if (d.max && this.count(list, d.k) < d.max && Math.random() < .1) {
        const a = { kind: d.k, x: rx, y: ry, vx: 0, vy: 0, t: Math.random() * 100, life: 300 + Math.random() * 400, col: d.col };
        if (d.k === 'ember') { a.y = cam.y + VIEW_H + 4; a.vy = -.3 - Math.random() * .3; a.life = 500; }
        if (d.k === 'spore') { a.vy = -.08 - Math.random() * .1; }
        if (d.k === 'spark') { a.life = 40 + Math.random() * 40; }
        if (d.k === 'streak') { a.x = cam.x - 30; a.vx = 2.5 + Math.random() * 2; a.life = 140; a.len = 10 + Math.random() * 18; }
        list.push(a);
      }
    }
  },
  move(a) {
    a.t++; a.life--;
    switch (a.kind) {
      case 'leaf': a.x += a.vx + Math.sin(a.t * .05) * .4; a.y += a.vy; break;
      case 'feather': a.x += a.vx + Math.sin(a.t * .03) * .6; a.y += a.vy + Math.cos(a.t * .03) * .15; break;
      case 'ember': a.x += Math.sin(a.t * .06 + a.life) * .25; a.y += a.vy; break;
      case 'spore': a.x += Math.sin(a.t * .02 + a.life) * .15; a.y += a.vy; break;
      case 'streak': a.x += a.vx; break;
      case 'spark': break;
      default: // fly, mote: vagam devagar
        a.vx += (Math.random() - .5) * .05; a.vy += (Math.random() - .5) * .05; a.vx *= .97; a.vy *= .97;
        if (a.kind === 'mote') { a.vx *= .9; a.vy = a.vy * .9 - .004; }
        a.x += a.vx; a.y += a.vy;
    }
  },
  // partículas sem brilho (antes da luz)
  drawBack(c, list, cx, cy) {
    for (const a of list) {
      const X = a.x - cx, Y = a.y - cy;
      // giram e "viram" ao cair (a altura encolhe e volta)
      if (a.kind === 'leaf' && a.cinza) Liso.poe(c, Liso.cinza(a.col), X, Y, 3, 3, a.t * .02);
      else if (a.kind === 'leaf') Liso.poe(c, Liso.folha(a.col), X, Y, 5, 2.9 * (.45 + .55 * Math.abs(Math.cos(a.t * .045))), Math.sin(a.t * .05) * .8 + a.vx * 4);
      else if (a.kind === 'feather') Liso.poe(c, Liso.pena(), X, Y, 7, 2.6, Math.sin(a.t * .03) * .5);
    }
  },
  // partículas que brilham (somando luz, depois da escuridão)
  drawGlow(c, list, cx, cy) {
    for (const a of list) {
      const X = Math.round(a.x - cx), Y = Math.round(a.y - cy), fade = Math.min(1, a.life / 60);
      const V = typeof VFX !== 'undefined' && VFX.ready, sd = (a.seed || (a.seed = 1 + (Math.random() * 999) | 0));
      if (V && a.kind !== 'streak') {
        // vagalumes, poeira de luz, esporos, brasas e faíscas: sprites das pranchas de VFX
        const al = a.kind === 'fly' ? (.5 + Math.sin(a.t * .08) * .5) * fade : a.kind === 'ember' ? (.6 + Math.sin(a.t * .3) * .3) * fade
          : a.kind === 'spark' ? Math.max(0, Math.sin(Math.PI * a.life / 80)) : (.35 + Math.sin(a.t * .04) * .25) * fade;
        VFX.dot(c, a.x - cx, a.y - cy, a.col, a.kind === 'fly' ? 6 : a.kind === 'spark' ? 6 : a.kind === 'ember' ? 5 : 4, al, sd);
        continue;
      }
      if (a.kind === 'fly') {
        c.globalAlpha = (.5 + Math.sin(a.t * .08) * .5) * fade;
        c.fillStyle = a.col; c.fillRect(X, Y, 1, 1); c.fillStyle = Scenery.rgba(a.col, .35); c.fillRect(X - 1, Y - 1, 3, 3);
      } else if (a.kind === 'mote' || a.kind === 'spore') {
        c.globalAlpha = (.35 + Math.sin(a.t * .04) * .25) * fade; c.fillStyle = a.col; c.fillRect(X, Y, 1, 1);
      } else if (a.kind === 'ember') {
        c.globalAlpha = (.6 + Math.sin(a.t * .3) * .3) * fade;
        c.fillStyle = a.col; c.fillRect(X, Y, 1, 1); c.fillStyle = Scenery.rgba(a.col, .3); c.fillRect(X - 1, Y, 3, 1); c.fillRect(X, Y - 1, 1, 3);
      } else if (a.kind === 'spark') {
        const k = Math.sin(Math.PI * a.life / 80); c.globalAlpha = Math.max(0, k);
        c.fillStyle = a.col; c.fillRect(X, Y, 1, 1); c.fillRect(X - 1, Y, 3, 1); c.fillRect(X, Y - 1, 1, 3);
      } else if (a.kind === 'streak') {
        c.globalAlpha = .3 * fade; Liso.poe(c, Liso.risco(a.col), a.x - cx + a.len / 2, a.y - cy, a.len, 1.6);
      }
    }
    c.globalAlpha = 1;
  },
  // pontos de luz na escuridão (vagalumes e brasas)
  holes(list, light, cx, cy) {
    for (const a of list) if (a.kind === 'fly' || a.kind === 'ember') light(a.x - cx, a.y - cy, a.kind === 'fly' ? 14 : 10, .45);
  },

  // ---------- sombra suave no chão ----------
  groundBelow(x, y) {
    const tx = Math.floor(x / T);
    for (let ty = Math.floor(y / T); ty < Math.floor(y / T) + 5; ty++) if (World.isSolid(tx, ty) || World.isOneWay(tx, ty)) return ty * T;
    return null;
  },
  shadow(c, e, cx, cy, tam = 1) {
    const foot = e.y + e.h, gy = this.groundBelow(e.x + e.w / 2, foot - 1);
    if (gy === null) return;
    const h = Math.max(0, gy - foot), k = 1 - h / 70;
    if (k <= 0) return;
    const w = (e.w * .75 + 3) * (.6 + .4 * k) * tam;
    c.fillStyle = `rgba(0,0,0,${(.38 * k).toFixed(3)})`;
    c.beginPath(); c.ellipse(Math.round(e.x + e.w / 2 - cx), Math.round(gy - cy) + .5, w, 1.6 + k, 0, 0, Math.PI * 2); c.fill();
  },

  // ---------- luz colorida ----------
  HERO_LIGHT: { andarilho: '#b8c8ff', mago: '#9a8aff', arqueiro: '#c0ffa0', sacerdote: '#ffe6a0' },
  sources(game, cx, cy, f) {
    const L = [], p = game.player;
    L.push([p.cx - cx, p.cy - cy, 60, this.HERO_LIGHT[CLS] || '#ffffff', .07]);
    for (const o of game.props) {
      if (o.type === 'bench') L.push([o.x + 12 - cx, o.y - 10 - cy, 60, '#ffb060', .22 + Math.sin(f * .07) * .03]);
      if (o.type === 'relic') L.push([o.x - cx, o.y - cy, 50, o.ability === 'dash' ? '#9a7aff' : '#a5e06a', .3]);
      if (o.type === 'lore') L.push([o.x + 8 - cx, o.y + 8 - cy, 30, '#7af0e0', .16]);
      if (o.type === 'echo') L.push([o.x + 6 - cx, o.y + 8 - cy, 36, '#8a6aff', .2]);
      if (o.type === 'stash') L.push([o.x + 8 - cx, o.y + 8 - cy, 28, '#ffd070', .18]);
    }
    // cristais e cogumelos do cenário pulsando devagar
    for (const s of (World.tiles && World.tiles.lights) || []) {
      const X = s.x - cx, Y = s.y - cy;
      if (X < -40 || Y < -40 || X > VIEW_W + 40 || Y > VIEW_H + 40) continue;
      L.push([X, Y, s.r, s.col, .14 + Math.sin(f * .04 + s.x * .1) * .06]);
    }
    if (game.boss && !game.boss.dead) L.push([game.boss.cx - cx, game.boss.cy - cy, 70, '#ff6a4a', .08]);
    return L;
  },
  // escuridão da área com um leve tom da cor da névoa
  darkColor(th) {
    const st = typeof Scenery !== 'undefined' && World.bg && World.bg.style;
    if (!st) return `rgba(3,6,5,${th.dark})`;
    const c = Scenery.rgb(Scenery.mix(st.mist, '#000000', .93));
    return `rgba(${c[0]},${c[1]},${c[2]},${th.dark})`;
  },
  glowPass(c, L) {
    c.globalCompositeOperation = 'lighter';
    for (const [x, y, r, col, a] of L) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, Scenery.rgba(col, a)); g.addColorStop(1, Scenery.rgba(col, 0));
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.globalCompositeOperation = 'source-over';
  },
};
