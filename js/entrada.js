'use strict';
// ============================================================
//  Tela de login (pedido do Sato, 2026-12-28): na janela do jogo, depois do loading, com o Pântano animado ao fundo.
//  Aparece toda vez que o jogo abre (pedido do Sato, 2026-12-29), com o e-mail salvo e a senha se a caixinha estiver marcada; "Jogar sem conta" segue para a escolha de personagem, como antes.
//  A conta em si (entrar, criar, sessão) é de js/nuvem.js. O vídeo baixa quando as imagens do jogo já chegaram, com o loading ainda na frente.
// ============================================================
const Entrada = {
  FOTO: 'img/loading/pantano.webp?v=1', VIDEO: 'img/cenarios/pantano/fundo.mp4?v=1', CRUZA: 3,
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
      if (a.en === 'sem') { Clientes.conta('local'); Slots.troca(''); UI.showTitle(); this.fecha(); } // relê: outra aba pode ter levado personagens para a conta dela
      else if (a.en === 'rank') Nuvem.abrirRanking();
      else if (a.en !== this.modo) { this.modo = a.en; this.pinta(); }
    });
    // o que se digita aqui não vai para o jogo
    b.addEventListener('keydown', e => e.stopPropagation());
    const f = b.querySelector('form');
    f.addEventListener('submit', e => { e.preventDefault(); this.envia(); });
    f.addEventListener('input', e => { if (e.target.name === 'email') this.pontos(); });
    f.addEventListener('change', e => { if (e.target.name === 'salvar') Nuvem.lembrar(e.target.checked); });
    this.olho = Moldura.letra(b.querySelector('.en-jan'));
    Moldura.canto(b.querySelector('.jan-rz'), b.querySelector('.en-jan'), () => UI.gameScale(), (s, fim) => UI.setGameScale(s, fim));
    this.pinta(); this.anima(); Loader.aoAbrir(() => { if (this.box === b && this.salva()) b.querySelector('.en-ok').focus({ focusVisible: false }); });
  },
  fecha() {
    const b = this.box; if (!b) return; this.box = null; this.olho.disconnect();
    document.getElementById('title').inert = false; b.classList.add('some');
    setTimeout(() => { b.querySelectorAll('video').forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); }); b.remove(); }, 450);
  },

  pinta(msg = '') {
    const c = this.modo === 'criar', f = this.box.querySelector('form'), email = f.elements.email ? f.elements.email.value : Nuvem.guardado || Nuvem.ultimoEmail;
    const campo = (nome, rotulo, extra) => `<label>${rotulo}<input name="${nome}" ${extra} spellcheck="false"></label>`;
    f.innerHTML = `<div class="en-abas"><button type="button" data-en="entrar" class="${c ? '' : 'on'}">Entrar</button><button type="button" data-en="criar" class="${c ? 'on' : ''}">Criar conta</button></div>
      ${c ? campo('apelido', 'Apelido (aparece no chat e no ranking)', 'maxlength="14" autocomplete="nickname"') : ''}
      ${campo('email', 'E-mail', 'type="email" autocomplete="email"')}
      ${campo('senha', c ? 'Senha (mínimo 6)' : 'Senha', `type="password" autocomplete="${c ? 'new-password' : 'current-password'}"`)}
      ${c ? '' : `<label class="en-salva"><input type="checkbox" name="salvar" ${Nuvem.lembra ? 'checked' : ''}>Salvar senha</label>`}
      <div class="en-msg" role="status"></div><button class="en-ok">${c ? 'Criar conta' : 'Entrar'}</button>
      <div class="en-pe"><button type="button" data-en="sem">Jogar sem conta</button><button type="button" data-en="rank">Ranking</button></div>`;
    f.elements.email.value = email; this.pontos(); this.diz(msg);
  },
  // a senha está salva para o e-mail que está no campo? Então o campo mostra pontinhos e o Entrar não pede para digitar
  salva() { const f = this.box.querySelector('form'), g = Nuvem.guardado; return this.modo === 'entrar' && !!g && f.elements.email.value.trim().toLowerCase() === g.toLowerCase(); },
  pontos() { this.box.querySelector('form').elements.senha.placeholder = this.salva() ? '••••••••' : ''; },
  // a sessão guardada chegou, mudou ou venceu (js/nuvem.js)
  guardou() {
    if (!this.box) return; const e = this.box.querySelector('form').elements.email;
    if (!e.value && this.modo === 'entrar') e.value = Nuvem.guardado; this.pontos();
  },
  diz(t) { const m = this.box && this.box.querySelector('.en-msg'); if (m) m.textContent = t; },
  async envia() {
    const b = this.box, f = b.querySelector('form'), v = n => f.elements[n] ? f.elements[n].value : '', email = v('email').trim(), senha = v('senha'), criar = this.modo === 'criar';
    if (this.ocupado) return;
    const salva = !senha && this.salva();
    if (!salva && (!email || !senha)) return this.diz('Preencha e-mail e senha');
    this.ocupado = true; f.classList.add('espera'); this.diz('Aguarde...');
    try {
      if (criar) {
        if (await Nuvem.criar(email, senha, v('apelido')) && this.box === b) { this.modo = 'entrar'; this.pinta('Conta criada! Abra o e-mail que chegou, confirme e depois entre aqui.'); }
      } else await (salva ? Nuvem.retomar() : Nuvem.entrar(email, senha)); // a sessão nova fecha esta tela (js/nuvem.js)
    } catch (e) { this.diz(e.message); }
    this.ocupado = false; f.classList.remove('espera');
  },

  // Pântano em vídeo: dois tocadores do mesmo arquivo. Nos últimos CRUZA segundos de um, o outro começa por cima dele e
  // aparece aos poucos (mesmo tempo do transition de .en-fundo video no CSS). Uma vez só por volta: timeupdate chama várias
  async anima() {
    const b = this.box; if (!b || !Cenarios.animado) return;
    const vs = [0, 1].map(() => { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; return v; });
    const [a, z] = vs, fundo = b.querySelector('.en-fundo');
    let trocando = false;
    const passa = (de, para) => de.addEventListener('timeupdate', () => {
      if (trocando || this.box !== b || !de.classList.contains('on') || !de.duration || de.duration - de.currentTime > this.CRUZA + .25 || para.readyState < 2) return;
      trocando = true; de.style.zIndex = 0; para.style.zIndex = 1; para.play().catch(() => { }); para.classList.add('on');
      setTimeout(() => { trocando = false; if (this.box !== b) return; de.classList.remove('on'); de.pause(); de.currentTime = 0; }, this.CRUZA * 1000 + 100); // já coberto: volta ao começo para a próxima
    });
    passa(a, z); passa(z, a);
    a.addEventListener('playing', () => { a.classList.add('on'); if (!z.src) z.src = this.VIDEO; }, { once: true });
    fundo.append(a, z); a.src = this.VIDEO;
    // o navegador não deixou tocar sozinho: fica a foto e tenta de novo no primeiro toque ou quando a aba volta
    const toca = () => { if (this.box !== b) return fim.abort(); if (!vs.some(v => !v.paused)) (vs.find(v => v.classList.contains('on')) || a).play().catch(() => { }); };
    const fim = new AbortController(), o = { signal: fim.signal, capture: true };
    addEventListener('pointerdown', toca, o); addEventListener('keydown', toca, o); document.addEventListener('visibilitychange', toca, o); toca();
  },
};
// sem servidor vai direto para a escolha de personagem
Loader.aoCarregar(async () => { await Clientes.vaga(); if (Nuvem.cliente) Entrada.abre(); else Clientes.conta('local'); });
