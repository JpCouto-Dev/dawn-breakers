'use strict';
// ============================================================
//  Tela de login (pedido do Sato, 2026-12-28): na janela do jogo, depois do loading, com o Pântano animado ao fundo.
//  Aparece toda vez que o jogo abre (pedido do Sato, 2026-12-29), com o e-mail salvo e a senha se a caixinha estiver marcada; "Jogar sem conta" mostra sempre o aviso para criar uma (pedido do Sato, 2026-12-29) e, continuando, segue para a escolha de personagem.
//  A conta em si (entrar, criar, sessão) é de js/nuvem.js. O vídeo baixa quando as imagens do jogo já chegaram, com o loading ainda na frente.
// ============================================================
const Entrada = {
  FOTO: 'img/loading/pantano.webp?v=1', VIDEO: 'img/cenarios/pantano/fundo.mp4?v=1', CRUZA: 3,
  box: null, modo: 'entrar', // modo: entrar, criar, aviso (vai jogar sem conta), esqueci (pede o link por e-mail) ou nova (voltou pelo link: escolhe a senha)
  email: '',
  // olhinho da senha (pedido do JP, 2026-12-30): fechado = escondida, aberto = aparecendo
  OLHO: '<svg viewBox="0 0 24 24" aria-hidden="true"><g class="ab"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></g><path class="fe" d="M2 10.5c2.4 3.6 5.8 5.4 10 5.4s7.6-1.8 10-5.4M12 15.9v3.3M6.6 14.7l-1.7 2.8M17.4 14.7l1.7 2.8"/></svg>',
  get aberta() { return !!this.box; },

  abre() {
    if (this.box) return;
    const b = this.box = document.createElement('div'); b.id = 'entrada'; this.modo = Nuvem.recupera ? 'nova' : 'entrar'; this.email = '';
    b.innerHTML = `<div class="en-jan"><div class="en-fundo"><img src="${this.FOTO}" alt="" draggable="false"></div><div class="en-veu"></div>
      <div class="en-lado"><img class="en-logo" src="img/loading/logo.webp?v=1" alt="Dawn Breakers" draggable="false"><form class="en-form" novalidate></form></div><div class="jan-rz"></div></div>`;
    const title = document.getElementById('title'); title.after(b); title.inert = true;
    b.addEventListener('mousedown', e => { if (e.target.closest('.en-olho')) e.preventDefault(); }); // o cursor continua no campo
    b.addEventListener('click', e => {
      const o = e.target.closest('.en-olho'); if (o) return this.espia(o);
      const a = (e.target.closest('[data-en]') || {}).dataset; if (!a) return;
      if (a.en === 'sem' && this.modo !== 'aviso') { if (this.ocupado) return; this.modo = 'aviso'; this.pinta(); b.querySelector('.en-ok').focus({ focusVisible: false }); }
      else if (a.en === 'sem') { Clientes.conta('local'); Slots.troca(''); UI.showTitle(); this.fecha(); } // relê: outra aba pode ter levado personagens para a conta dela
      else if (a.en === 'rank') Nuvem.abrirRanking();
      else if (a.en !== this.modo && !this.ocupado) { this.modo = a.en; this.pinta(); if (a.en === 'esqueci') b.querySelector('[name=email]').focus(); }
    });
    // o que se digita aqui não vai para o jogo
    b.addEventListener('keydown', e => e.stopPropagation());
    const f = b.querySelector('form');
    f.addEventListener('submit', e => { e.preventDefault(); this.envia(); });
    f.addEventListener('input', e => { if (e.target.name === 'email') this.pontos(); });
    f.addEventListener('change', e => { if (e.target.name === 'salvar') Nuvem.lembrar(e.target.checked); });
    this.olho = Moldura.letra(b.querySelector('.en-jan'));
    Moldura.canto(b.querySelector('.jan-rz'), b.querySelector('.en-jan'), () => UI.gameScale(), (s, fim) => UI.setGameScale(s, fim));
    this.pinta(Nuvem.linkRuim ? 'O link do e-mail venceu ou já foi usado. Para trocar a senha, peça outro em "Esqueceu sua senha?".' : ''); this.anima(); Loader.aoAbrir(() => { if (this.box === b && this.salva()) b.querySelector('.en-ok').focus({ focusVisible: false }); });
  },
  fecha() {
    const b = this.box; if (!b) return; this.box = null; this.olho.disconnect();
    document.getElementById('title').inert = false; b.classList.add('some');
    setTimeout(() => { b.querySelectorAll('video').forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); }); b.remove(); }, 450);
  },

  pinta(msg = '') {
    const c = this.modo === 'criar', f = this.box.querySelector('form'), email = this.email = f.elements.email ? f.elements.email.value : this.email || Nuvem.guardado || Nuvem.ultimoEmail;
    if (this.modo === 'aviso') {
      f.innerHTML = `<div class="en-aviso" role="status"><b>Você vai jogar sem conta</b><p>Seus personagens ficam só neste navegador. Se os dados dele forem apagados, você perde tudo.</p>
        <p>Com uma conta grátis:</p><ul><li>o progresso fica salvo na nuvem</li><li>você joga em qualquer aparelho</li><li>encontra os outros jogadores na Cidade</li><li>compra e vende no Mercado</li></ul></div>
        <button class="en-ok">Criar conta</button><div class="en-pe"><button type="button" data-en="entrar">Já tenho conta</button><button type="button" data-en="sem">Continuar sem conta</button></div>`;
      return;
    }
    const campo = (nome, rotulo, extra) => `<label>${rotulo}<input name="${nome}" ${extra} spellcheck="false"></label>`;
    const secreto = (nome, rotulo, auto) => `<div class="en-senha">${campo(nome, rotulo, `type="password" autocomplete="${auto}" autocapitalize="off"`)}<button type="button" class="en-olho" title="Mostrar a senha" aria-label="Mostrar a senha">${this.OLHO}</button></div>`;
    if (this.modo === 'esqueci' || this.modo === 'nova') {
      const n = this.modo === 'nova';
      f.innerHTML = `<div class="en-aviso"><b>${n ? 'Criar senha nova' : 'Esqueceu sua senha?'}</b><p>${n ? 'Escolha a senha nova da sua conta. Depois de salvar, você já entra no jogo.' : 'Digite o e-mail da sua conta. Vamos mandar um link para você criar uma senha nova.'}</p></div>
        ${campo('email', 'E-mail', `type="email" autocomplete="${n ? 'username" readonly' : 'email"'}`)}
        ${n ? secreto('senha', 'Senha nova (mínimo 6)', 'new-password') + secreto('repete', 'Repita a senha nova', 'new-password') : ''}
        <div class="en-msg" role="status"></div><button class="en-ok">${n ? 'Salvar e entrar' : 'Enviar link'}</button>
        <div class="en-pe"><button type="button" data-en="entrar">Voltar ao login</button></div>`;
      f.elements.email.value = n ? Nuvem.guardado : email; return this.diz(msg);
    }
    f.innerHTML = `<div class="en-abas"><button type="button" data-en="entrar" class="${c ? '' : 'on'}">Entrar</button><button type="button" data-en="criar" class="${c ? 'on' : ''}">Criar conta</button></div>
      ${c ? campo('apelido', 'Apelido (aparece no chat e no ranking)', 'maxlength="14" autocomplete="nickname"') : ''}
      ${campo('email', 'E-mail', 'type="email" autocomplete="email"')}
      ${secreto('senha', c ? 'Senha (mínimo 6)' : 'Senha', c ? 'new-password' : 'current-password')}
      ${c ? '' : `<div class="en-linha"><label class="en-salva"><input type="checkbox" name="salvar" ${Nuvem.lembra ? 'checked' : ''}>Salvar senha</label><button type="button" data-en="esqueci">Esqueceu sua senha?</button></div>`}
      <div class="en-msg" role="status"></div><button class="en-ok">${c ? 'Criar conta' : 'Entrar'}</button>
      <div class="en-pe"><button type="button" data-en="sem">Jogar sem conta</button><button type="button" data-en="rank">Ranking</button></div>`;
    f.elements.email.value = email; this.pontos(); this.diz(msg);
  },
  // mostra ou esconde a senha digitada; a salva não dá para mostrar: o que fica guardado é a sessão, não a senha
  espia(o, ver = !o.classList.contains('on')) {
    const i = o.parentNode.querySelector('input');
    if (ver && !i.value && i.name === 'senha' && this.salva()) return this.diz('A senha salva não pode ser mostrada. Só dá para ver a que você digitar.');
    i.type = ver ? 'text' : 'password'; o.classList.toggle('on', ver); o.title = ver ? 'Esconder a senha' : 'Mostrar a senha'; o.setAttribute('aria-label', o.title);
  },
  // a senha está salva para o e-mail que está no campo? Então o campo mostra pontinhos e o Entrar não pede para digitar
  salva() { const f = this.box.querySelector('form'), g = Nuvem.guardado; return this.modo === 'entrar' && !!g && f.elements.email.value.trim().toLowerCase() === g.toLowerCase(); },
  pontos() { const s = this.box.querySelector('form').elements.senha; if (s) s.placeholder = this.salva() ? '••••••••' : ''; },
  // a sessão guardada chegou, mudou ou venceu (js/nuvem.js)
  guardou() {
    const e = this.box && this.box.querySelector('form').elements.email; if (!e) return;
    if (!e.value && (this.modo === 'entrar' || this.modo === 'nova')) e.value = Nuvem.guardado; this.pontos();
  },
  diz(t) { const m = this.box && this.box.querySelector('.en-msg'); if (m) m.textContent = t; },
  async envia() {
    if (this.modo === 'aviso') { this.modo = 'criar'; this.pinta(); return this.box.querySelector('[name=apelido]').focus(); }
    const b = this.box, f = b.querySelector('form'), v = n => f.elements[n] ? f.elements[n].value : '', email = v('email').trim(), senha = v('senha'), criar = this.modo === 'criar';
    if (this.ocupado) return;
    const salva = !senha && this.salva(), pede = this.modo === 'esqueci', nova = this.modo === 'nova';
    if (pede && !email) return this.diz('Digite o seu e-mail');
    if (nova && senha.length < 6) return this.diz('A senha precisa de pelo menos 6 caracteres');
    if (nova && senha !== v('repete')) return this.diz('As duas senhas estão diferentes');
    if (!pede && !nova && !salva && (!email || !senha)) return this.diz('Preencha e-mail e senha');
    f.querySelectorAll('.en-olho.on').forEach(o => this.espia(o, false)); // vai como senha, para o navegador oferecer salvar
    this.ocupado = true; f.classList.add('espera'); this.diz('Aguarde...');
    try {
      if (pede) { await Nuvem.esqueci(email); if (this.box === b) this.diz('Se este e-mail tiver conta, o link chega em alguns minutos. Olhe também o spam.'); }
      else if (nova) await Nuvem.novaSenha(senha);
      else if (criar) {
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
