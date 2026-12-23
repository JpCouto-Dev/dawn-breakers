// ---------- carregamento do jogo: tela de loading com progresso real ----------
// Tem que ser o primeiro script da página. Baixa e decodifica todas as imagens da lista em paralelo; quem usa a
// imagem pede por Loader.usa(src, fn) e recebe ela pronta. O jogo só inicia (aoCarregar / aoAbrir) no fim.
// Imagem nova no jogo: ponha aqui com o mesmo endereço (e ?v=) usado no código. O número é o peso na barra (KB).
// Para carregar mais coisas depois (fase, bioma): await Loader.grupo([['img/x.webp', 300]], (feitas, total, pct) => ...)
const Loader = {
  ASSETS: [
    // heróis
    ['img/herois/andarilho-v2.png', 958], ['img/herois/arqueiro-v2.png', 997], ['img/herois/mago-v2.png', 1134], ['img/herois/sacerdote-v2.png', 1104],
    // auras da transformação (a Azul é pintada a partir da Dourada)
    ['img/vfx/aura-dourada-v3.png?v=1', 2466], ['img/vfx/aura-instinto-v3.png?v=1', 4255], ['img/vfx/aura-kaioken-v4.png?v=1', 3565],
    // cenários, enfeites e plataformas
    ['img/medio/por-do-sol-1.webp?v=1', 538], ['img/medio/por-do-sol-2.webp?v=1', 479], ['img/medio/por-do-sol-3.webp?v=1', 365],
    ['img/medio/caverna-1.webp?v=1', 298], ['img/medio/caverna-2.webp?v=1', 296], ['img/medio/caverna-3.webp?v=1', 171],
    ['img/dificil/lava-1.webp?v=1', 317], ['img/dificil/estatuas.webp?v=1', 301], ['img/dificil/lava-3.webp?v=1', 67],
    ['img/deco-normal-1.webp?v=1', 289], ['img/deco-normal-2.webp?v=1', 176], ['img/medio/atlas.png?v=1', 3695], ['img/deco-dificil.webp?v=1', 385],
    // efeitos, poderes e partículas
    ['img/vfx/prancha-a.webp?v=1', 420], ['img/vfx/prancha-b.webp?v=1', 412], ['img/poderes/poderes.webp?v=1', 392], ['img/particulas.png?v=1', 370],
    // ícones das skills
    ['img/skills/corte-giratorio.png', 22], ['img/skills/explosao-arcana.png', 25], ['img/skills/chuva-de-flechas.png', 20], ['img/skills/bencao-da-luz.png', 28], ['img/skills/cruz-sagrada.png?v=1', 15], ['img/skills/mago-efeitos-v1.png', 1661], ['img/skills/sacerdote-efeitos-v1.webp', 996], ['img/skills/guerreiro-efeitos-v3.webp', 477], ['img/skills/guerreiro-onda-v1.png', 363], ['img/skills/hit-v2.webp', 316],
    // ícones do HUD
    ...['hunts', 'bosses', 'loja', 'forja', 'tarefas', 'status', 'inventario', 'automacao', 'mapa', 'analyzer', 'bestiario', 'menu'].map(n => [`img/hud/${n}.png?v=1`, 9]),
  ],
  PARADO: 60000,                                // sem nenhuma imagem nova por esse tempo (conexão travada): abre assim mesmo
  VW: 1920, VH: 1080,                           // tamanho da arte (img/loading.webp)
  itens: new Map(), esperas: [], carregar: [], abrir: [], pronto: false, aberto: false,

  // uma imagem: baixa uma vez só, mesmo se vários pedirem
  item(src) {
    let it = this.itens.get(src); if (it) return it;
    const im = new Image();
    it = { im };
    it.p = new Promise(res => {
      im.onload = async () => { try { if (im.decode) await im.decode(); } catch (e) { /* já baixou: decodifica no primeiro desenho */ } res(im); };
      im.onerror = () => { console.error('Loader: não carregou ' + src); res(null); };
    });
    im.src = src;
    this.itens.set(src, it);
    return it;
  },
  el(src) { return this.item(src).im; },        // o <img>, talvez ainda carregando
  img(src) { return this.item(src).p; },        // promessa: a imagem decodificada, ou null se falhou
  // fn recebe a imagem decodificada; se ela falhou, fn não é chamada
  usa(src, fn) {
    const p = this.img(src).then(im => { if (im) fn(im); }).catch(e => console.error('Loader: erro ao preparar ' + src, e));
    this.espera(p); return p;
  },
  espera(p) { if (!this.pronto) this.esperas.push(p); },
  grupo(lista, aoMudar) {
    const total = lista.length, peso = lista.reduce((s, a) => s + (a[1] || 1), 0); let n = 0, k = 0;
    if (aoMudar) aoMudar(0, total, 0);
    return Promise.all(lista.map(([src, w]) => this.img(src).then(im => { n++; k += w || 1; if (aoMudar) aoMudar(n, total, k / peso); return im; })));
  },

  aoCarregar(fn) { this.pronto ? fn() : this.carregar.push(fn); },  // tudo carregado, tela de loading ainda na frente
  aoAbrir(fn) { this.aberto ? fn() : this.abrir.push(fn); },        // a tela de loading já sumiu
  roda(L) { for (const fn of L.splice(0)) try { fn(); } catch (e) { console.error('Loader: erro ao iniciar', e); } },

  async inicia() {
    this.tela = document.getElementById('intro');
    this.caixa = this.tela.querySelector('.intro-box'); this.barra = this.tela.querySelector('.intro-fill'); this.conta = this.tela.querySelector('.intro-n');
    const ajusta = () => this.ajusta(); addEventListener('resize', ajusta); ajusta();
    // nada do jogo reage ao teclado enquanto a tela está na frente
    const trava = e => { e.stopImmediatePropagation(); if (['Tab', 'Enter', ' '].includes(e.key)) e.preventDefault(); };
    addEventListener('keydown', trava, true);

    let ultimo = performance.now();
    const tudo = this.grupo(this.ASSETS, (n, total, pct) => { ultimo = performance.now(); this.mostra(n, total, pct); });
    const dom = new Promise(r => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r, { once: true }) : r());
    let vigia;
    const travou = new Promise(r => { vigia = setInterval(() => { if (performance.now() - ultimo > this.PARADO) { console.error('Loader: conexão parada, abrindo com o que já chegou'); r(); } }, 1000); });
    await dom;                                  // todos os scripts já rodaram e pediram as suas imagens
    await Promise.race([Promise.all([tudo, document.fonts && document.fonts.ready]).then(() => Promise.all(this.esperas)), travou]);
    clearInterval(vigia);

    this.pronto = true; this.esperas = [];
    this.roda(this.carregar);
    await this.dorme(320);                      // a barra termina de encher (transição do CSS)
    this.tela.classList.add('out');
    await this.dorme(550);
    removeEventListener('keydown', trava, true); removeEventListener('resize', ajusta);
    this.tela.remove(); this.itens.clear(); this.aberto = true;
    this.roda(this.abrir);
  },
  dorme(ms) { return new Promise(r => setTimeout(r, ms)); },
  mostra(n, total, pct) {
    this.barra.style.transform = `scaleX(${pct})`;
    this.conta.textContent = `${n}/${total} assets`;
  },
  // a arte cobre a janela, sem cortar o logo nem a barra; o que sobrar mostra a mesma arte desfocada
  ajusta() {
    const W = innerWidth, H = innerHeight, s = Math.min(Math.max(W / this.VW, H / this.VH), W / (this.VW * .45), H / (this.VH * .94));
    const w = this.VW * s, h = this.VH * s;
    Object.assign(this.caixa.style, { width: w + 'px', height: h + 'px', left: (W - w) / 2 + 'px', top: (h > H ? H - h : (H - h) / 2) + 'px' });
    this.conta.style.fontSize = Math.max(9, h * .024) + 'px';
  },
};
Loader.inicia();
