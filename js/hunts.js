// ============================================================
//  Janela Hunts (pedido do Sato em 2026-12-19): mapa de progressão · detalhe da área.
//  Só mostra dados que o jogo já tem: áreas e criaturas de ROOMS, estimativa de Game.baseRate e a média
//  medida pelo AUTO (S.rates). Clicar numa área só muda o detalhe; quem viaja é o botão "Entrar na Hunt".
//  Fotos: img/hunts/<área>-<dificuldade>.webp e os círculos em nos-<dificuldade>.webp (na ordem de HUNTS).
// ============================================================
const Hunts = {
  V: 1, // versão das fotos
  sel: 'clareira', d: 0, era: '',
  PASSO: 86, // altura de cada área na trilha
  BICHO: { c: 'crawler', f: 'flyer', s: 'hopper', v: 'wasp', g: 'golem' },

  // ---------- dados ----------
  // onde o personagem está caçando; numa arena ou duelo, a hunt para onde ele volta
  atual() { return HUNTS.includes(World.id) && !Game.arena ? { id: World.id, d: Game.huntD() } : { id: S.hunt, d: S.huntD || 0 }; },
  ehAtual(id, d) { const a = this.atual(); return a.id === id && a.d === d; },
  bloqueada(id, d) { return S.level < huntLevel(id, d) && !this.ehAtual(id, d); },
  conta(id) {
    const n = {}; let baus = 0, reliquia = false;
    ROOMS[id].map.forEach((l, y) => [...l].forEach((ch, x) => {
      if (this.BICHO[ch]) n[this.BICHO[ch]] = (n[this.BICHO[ch]] || 0) + 1;
      if (ch === 'o') baus++;
      if (ch === 'D') reliquia = true;
    }));
    const pegos = Object.keys(S.flags).filter(k => k.startsWith(id + ':') && S.flags[k]).length;
    return { n, baus, faltam: Math.max(0, baus - pegos), reliquia };
  },
  tempo(s) { const m = Math.floor(s / 60), h = Math.floor(m / 60); return h ? `${fmt(h)}h ${m % 60}min` : `${m} min`; },

  // ---------- montagem ----------
  init() {
    const P = $('p-hunts'); if (!P) return;
    const H = HUNTS.length * this.PASSO, xy = i => [i % 2 ? 62 : 40, H - (i + .5) * this.PASSO];
    let path = ''; HUNTS.forEach((id, i) => { const [x, y] = xy(i); if (!i) path = `M${x} ${y}`; else { const [a, b] = xy(i - 1), lado = i % 2 ? 24 : -24; path += `C${a + lado} ${b - 30} ${x + lado} ${y + 30} ${x} ${y}`; } });
    $('ht-trilha').style.height = H + 'px';
    // a Clareira fica embaixo e o Trono em cima; na ordem do Tab, da Clareira para cima
    $('ht-trilha').innerHTML = `<svg width="110" height="${H}" aria-hidden="true"><path d="${path}"/></svg>` + HUNTS.map((id, i) => {
      const [x, y] = xy(i);
      return `<button class="ht-no" data-area="${id}" style="top:${y - this.PASSO / 2}px;padding-left:${x + 40}px"><i class="ht-foto" style="left:${x - 30}px;background-position:${i / (HUNTS.length - 1) * 100}% 0"></i><span class="ht-cad" style="left:${x + 10}px">🔒</span><b>${ROOMS[id].name}</b><small></small><em>Você está aqui</em></button>`;
    }).join('');
    $('ht-img').addEventListener('error', () => { $('ht-img').hidden = true; $('ht-semimg').hidden = false; });
    P.addEventListener('click', e => {
      const t = e.target.closest('[data-area],[data-hd],[data-entrar]'); if (!t || t.disabled) return;
      if ('entrar' in t.dataset) return this.entra();
      if (t.dataset.area) this.sel = t.dataset.area; else this.d = S.huntTab = +t.dataset.hd;
      Sfx.play('ui'); this.render();
      if (t.dataset.area && P.offsetWidth <= 700) $('ht-det').scrollIntoView({ block: 'start' }); // empilhado: mostra o detalhe
    });
    // teclado: Tab, Enter e Espaço ficam na janela
    P.addEventListener('keydown', e => {
      if (e.key === 'Tab') return e.stopPropagation();
      if (e.target === P || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.stopPropagation(); if (e.repeat) e.preventDefault();
    });
    $('autoadvance').addEventListener('change', e => { S.autoAdvance = e.target.checked; if (S.autoAdvance) S.huntPinned = false; writeSave(); UI.full = true; });
    addEventListener('resize', () => setTimeout(() => Status.coloca(P), 60));
  },
  entra() {
    const { sel, d } = this;
    if ((this.ehAtual(sel, d) && !Praca.aberta && !Cidade.aberta) || this.bloqueada(sel, d)) return this.render();
    Game.travel(sel, true, d);
  },

  // ---------- desenho ----------
  put(el, t) { if (el.textContent !== t) el.textContent = t; },
  html(el, h) { if (el._h !== h) { el._h = h; el.innerHTML = h; } },
  render() {
    if (!UI.visible('p-hunts')) return;
    const a = this.atual(), k = huntKey(a.id, a.d);
    // trocou de área com a janela aberta: acompanha, se era a área atual que estava selecionada
    if (this.era && this.era !== k && this.era === huntKey(this.sel, this.d)) { this.sel = a.id; this.d = a.d; this.centra(); }
    this.era = k;
    const { sel, d } = this, put = this.put;
    this.html($('hunt-diffs'), HUNT_DIFFS.map((D, i) => { const lv = huntLevel(HUNTS[0], i), lk = S.level < lv; return `<button class="ht-aba${i === d ? ' on' : ''}" data-hd="${i}" aria-pressed="${i === d}" title="${D.name}: a partir do Nv. ${lv}">${D.name}${lk ? `<small>Nv. ${lv}</small>` : ''}</button>`; }).join(''));
    const t = $('ht-trilha'); if (t.dataset.d !== String(d)) { t.dataset.d = d; for (const i of t.querySelectorAll('.ht-foto')) i.style.backgroundImage = `url("img/hunts/nos-${d}.webp?v=${this.V}")`; }
    for (const b of t.querySelectorAll('.ht-no')) {
      const id = b.dataset.area, lk = this.bloqueada(id, d), at = this.ehAtual(id, d) && !Praca.aberta && !Cidade.aberta;
      b.classList.toggle('sel', id === sel); b.classList.toggle('lock', lk); b.classList.toggle('cur', at);
      b.setAttribute('aria-pressed', id === sel); b.title = lk ? `Requer nível ${huntLevel(id, d)}` : '';
      put(b.querySelector('small'), `Nv. ${huntLevel(id, d)}`);
    }
    this.detalhe(put);
    $('autoadvance').checked = S.autoAdvance !== false;
    put($('hunt-pin'), S.autoAdvance === false ? 'Desligado: continua na área atual.' : S.huntPinned ? 'Área escolhida à mão: fica aqui até liberar uma área nova.' : 'Vai sozinho para a melhor área liberada.');
  },
  detalhe(put) {
    const { sel, d } = this, r = ROOMS[sel], lv = huntLevel(sel, d), lk = this.bloqueada(sel, d), at = this.ehAtual(sel, d) && !Praca.aberta && !Cidade.aberta, key = huntKey(sel, d);
    put($('ht-nome'), r.name); put($('ht-sub'), `Nv. ${lv}+ · ${HUNT_DIFFS[d].name}`);
    const img = $('ht-img'), src = `img/hunts/${sel}-${d}.webp?v=${this.V}`;
    if (img.getAttribute('src') !== src) { img.hidden = false; $('ht-semimg').hidden = true; img.src = src; img.alt = `Mapa ${r.name}`; }
    const c = this.conta(sel);
    const arte = key + (typeof RefArt !== 'undefined' && RefArt.ready); // refaz quando a arte termina de carregar
    if (this._bichos !== arte) {
      this._bichos = arte;
      $('ht-bichos').innerHTML = Object.keys(BESTIARY).filter(k => c.n[k]).map(k => `<li><canvas width="112" height="96" data-k="${k}"></canvas><span>${bichoNome(k, this.d, sel)}</span></li>`).join('') || '<li>Nenhuma criatura cadastrada</li>';
      for (const cv of $('ht-bichos').querySelectorAll('canvas')) this.bicho(cv, sel, r.tier || 1, d);
    }
    // estimativa: sempre a do cadastro, com os bônus de Fortuna, Sabedoria e itens do personagem
    const e = Game.baseRate(sel, d), xm = Stats.xpMult(), up = tierMul(huntTier(sel, d), 1.6) / tierMul(r.tier || 1, 1.6);
    const ok = v => Number.isFinite(v), N = v => v >= 1e6 ? fmtK(v) : fmt(v), F = L => L.map(Math.max(...L) >= 1e6 ? fmtK : fmt).join(' a ');
    const xp = r.xpRange ? r.xpRange.map(v => v * xm * up) : [e.xp], mul = r.rareMul || 1, ch = Object.values(RARE_TYPES);
    const li = (ic, n, v, s = '') => `<li>${ic === 'bau' ? `<img class="pxi" src="${Loader.fixo('img/hud/bau.png?v=1')}" alt="" draggable="false">` : Inv.ic(ic)}<span>${n}${s ? `<small>${s}</small>` : ''}</span><b>${v}</b></li>`;
    this.html($('ht-est'), li('bookblue', 'XP/h', xp.every(ok) ? F(xp) : 'Sem dados ainda') + li('frag', 'Gold/h', ok(e.frags) ? N(e.frags) : 'Sem dados ainda')
      + li('spark', 'Criatura rara', `1 em ${Math.round(1 / (ch.reduce((s, t) => s + t.chance, 0) * mul))}`, mul > 1 ? `${mul}x mais comum nesta área` : 'por inimigo que nasce')
      + li('gold', 'Frag. Dourados', ch.map(t => t.gold).join(' ou '), `por raro ${ch.map(t => t.name).join(' ou ')}`)
      + (c.baus ? li('bau', 'Baús', `${c.faltam} de ${c.baus}`, 'ainda fechados, uma vez por personagem') : '')
      + (c.reliquia ? li('dark', ABILITIES.dash.name, S.abilities.dash ? 'Já pega' : 'Está aqui', 'libera o Dash') : ''));
    const m = S.rates[key], tem = m && m.t >= 120 && ok(m.xp) && ok(m.frags);
    this.html($('ht-med'), tem ? `<span>${Inv.ic('bookblue')}XP/h <b>${N(m.xp)}</b></span><span>${Inv.ic('frag')}Gold/h <b>${N(m.frags)}</b></span><small>Média do AUTO · ${this.tempo(m.t)} medidos</small>` : '<span>Sem dados ainda</span><small>Aparece depois de 2 minutos de AUTO nesta área</small>');
    const b = $('ht-entrar'); b.disabled = lk || at; b.classList.toggle('aqui', at);
    put(b.querySelector('span'), at ? 'Você está aqui' : lk ? `Requer Nv. ${lv}` : 'Entrar na Hunt');
  },
  // a criatura como aparece no jogo, na cor da área (mesmas funções do Bestiário)
  bicho(cv, id, tier, hd) {
    const k = cv.dataset.k, e = { crawler: { w: 14, dir: 1 }, flyer: { w: 12, seed: 1 }, hopper: { w: 14, dir: 1, onGround: true }, wasp: { w: 12, facing: 1, state: 'hover', t: 0 }, golem: { w: 18, dir: 1 } }[k];
    // desenha com folga, acha as bordas e encaixa inteira no quadro (cada área tem uma arte de tamanho diferente)
    const o = document.createElement('canvas'); o.width = o.height = 400; const oc = o.getContext('2d', { willReadFrequently: true }); oc.imageSmoothingEnabled = false;
    oc.scale(4, 4); // a arte muda conforme a sala (js/refart.js): por um instante, a sala é a da área mostrada
    const sala = World.id; World.id = id;
    try { Art[k](oc, { ...e, flash: 0, tier, hd }, 42, 42, 0); } finally { World.id = sala; }
    const p = oc.getImageData(0, 0, 400, 400).data; let x0 = 400, y0 = 400, x1 = -1, y1 = -1;
    for (let y = 0; y < 400; y++) for (let x = 0; x < 400; x++) if (p[(y * 400 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < 0) return;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, z = Math.min(cv.width / w, cv.height / h, 1.5), c = cv.getContext('2d'); c.imageSmoothingEnabled = z < 1;
    c.drawImage(o, x0, y0, w, h, (cv.width - w * z) / 2, cv.height - h * z, w * z, h * z);
  },

  // ---------- abrir ----------
  abriu() {
    const a = this.atual(); this.sel = a.id; this.d = S.huntTab = a.d; this.era = '';
    this.render(); Status.coloca($('p-hunts')); this.centra();
  },
  // rola só a trilha (nunca a página) até a área selecionada
  centra() {
    const m = $('ht-mapa'), b = $('ht-trilha').querySelector(`[data-area="${this.sel}"]`);
    if (b) m.scrollTop = b.offsetTop - (m.clientHeight - this.PASSO) / 2;
  },
};
