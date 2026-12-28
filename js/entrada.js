'use strict';
// ============================================================
//  Tela de login (pedido do Sato, 2026-12-28): na janela do jogo, depois do loading, com o Pântano animado ao fundo.
//  Aparece para quem está sem conta conectada; "Jogar sem conta" segue para a escolha de personagem, como antes.
//  A conta em si (entrar, criar, sessão) é de js/nuvem.js. O vídeo só baixa depois que o jogo abriu.
// ============================================================
const Entrada = {
  FOTO: 'img/loading/pantano.webp?v=1', VIDEO: 'img/cenarios/pantano/fundo.mp4?v=1', CRUZA: 1.4,
  box: null, modo: 'entrar',
  get aberta() { return !!this.box; },

  abre() {
    if (this.box) return;
    const b = this.box = document.createElement('div'); b.id = 'entrada'; this.modo = 'entrar';
    b.innerHTML = `<div class="en-jan"><div class="en-fundo"><img src="${this.FOTO}" alt="" draggable="false"></div><div class="en-veu"></div>
      <div class="en-lado"><img class="en-logo" src="img/loading/logo.webp?v=1" alt="Dawn Breakers" draggable="false"><form class="en-form" novalidate></form></div><div class="jan-rz"></div></div>`;
    const title = document.getElementById('title'); title.after(b); title.inert = true;
    b.addEventListener('click', e => {
      const a = (e.target.closest('[data-en]') || {}).dataset; if (!a) return;
      if (a.en === 'sem') this.fecha();
      else if (a.en === 'rank') Nuvem.abrirRanking();
      else if (a.en !== this.modo) { this.modo = a.en; this.pinta(); }
    });
    // o que se digita aqui não vai para o jogo
    b.addEventListener('keydown', e => e.stopPropagation());
    b.querySelector('form').addEventListener('submit', e => { e.preventDefault(); this.envia(); });
    this.medir = () => { const j = b.querySelector('.en-jan'), r = j.getBoundingClientRect(); if (r.width) j.style.fontSize = 10 * Math.max(.75, Math.min(1.7, Math.min(r.width / 1032, r.height / 590))) + 'px'; };
    this.olho = new ResizeObserver(this.medir); this.olho.observe(b.querySelector('.en-jan')); this.medir();
    Moldura.canto(b.querySelector('.jan-rz'), b.querySelector('.en-jan'), () => UI.gameScale(), (s, fim) => UI.setGameScale(s, fim));
    this.pinta(); Loader.aoAbrir(() => this.anima());
  },
  fecha() {
    const b = this.box; if (!b) return; this.box = null; this.olho.disconnect();
    document.getElementById('title').inert = false; b.classList.add('some');
    setTimeout(() => { b.querySelectorAll('video').forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); }); b.remove(); }, 450);
  },

  pinta(msg = '') {
    const c = this.modo === 'criar', f = this.box.querySelector('form'), email = (f.elements.email || {}).value || '';
    const campo = (nome, rotulo, extra) => `<label>${rotulo}<input name="${nome}" ${extra} spellcheck="false"></label>`;
    f.innerHTML = `<div class="en-abas"><button type="button" data-en="entrar" class="${c ? '' : 'on'}">Entrar</button><button type="button" data-en="criar" class="${c ? 'on' : ''}">Criar conta</button></div>
      ${c ? campo('apelido', 'Apelido (aparece no chat e no ranking)', 'maxlength="14" autocomplete="nickname"') : ''}
      ${campo('email', 'E-mail', 'type="email" autocomplete="email"')}
      ${campo('senha', c ? 'Senha (mínimo 6)' : 'Senha', `type="password" autocomplete="${c ? 'new-password' : 'current-password'}"`)}
      <div class="en-msg" role="status"></div><button class="en-ok">${c ? 'Criar conta' : 'Entrar'}</button>
      <div class="en-pe"><button type="button" data-en="sem">Jogar sem conta</button><button type="button" data-en="rank">Ranking</button></div>`;
    f.elements.email.value = email; this.diz(msg);
  },
  diz(t) { const m = this.box && this.box.querySelector('.en-msg'); if (m) m.textContent = t; },
  async envia() {
    const b = this.box, f = b.querySelector('form'), v = n => f.elements[n] ? f.elements[n].value : '', email = v('email').trim(), senha = v('senha'), criar = this.modo === 'criar';
    if (this.ocupado) return;
    if (!email || !senha) return this.diz('Preencha e-mail e senha');
    this.ocupado = true; f.classList.add('espera'); this.diz('Aguarde...');
    try {
      if (criar) {
        if (await Nuvem.criar(email, senha, v('apelido')) && this.box === b) { this.modo = 'entrar'; this.pinta('Conta criada! Abra o e-mail que chegou, confirme e depois entre aqui.'); }
      } else await Nuvem.entrar(email, senha); // a sessão nova fecha esta tela (js/nuvem.js)
    } catch (e) { this.diz(e.message); }
    this.ocupado = false; f.classList.remove('espera');
  },

  // Pântano em vídeo: dois tocadores do mesmo arquivo, o fim de um se mistura com o começo do outro
  async anima() {
    const b = this.box; if (!b || !Cenarios.animado) return;
    const vs = [0, 1].map(() => { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; return v; });
    const [a, z] = vs, fundo = b.querySelector('.en-fundo');
    const passa = (de, para) => de.addEventListener('timeupdate', () => {
      if (!de.classList.contains('on') || !de.duration || de.duration - de.currentTime > this.CRUZA || this.box !== b) return;
      para.currentTime = 0; para.play().catch(() => { }); fundo.append(para); para.offsetWidth; para.classList.add('on'); setTimeout(() => de.classList.remove('on'), this.CRUZA * 1000);
    });
    passa(a, z); passa(z, a);
    a.addEventListener('playing', () => { a.classList.add('on'); if (!z.src) z.src = this.VIDEO; }, { once: true });
    fundo.append(a, z); a.src = this.VIDEO; a.play().catch(() => { }); // não tocou: fica a foto
  },
};
// quem já está conectado (ou sem servidor) vai direto para a escolha de personagem
Loader.aoCarregar(() => { if (Nuvem.cliente && !Nuvem.temConta()) Entrada.abre(); });
