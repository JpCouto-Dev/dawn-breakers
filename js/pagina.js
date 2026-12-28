'use strict';
// ============================================================
//  Fundo da página em volta da janela do jogo (pedido do Sato, 2026-12-28). As cores são só CSS (#stage em css/style.css);
//  aqui fica a poeira dourada, num canvas atrás do jogo. Só existe com a moldura (tela larga); no resto o jogo cobre tudo.
//  Para sozinha com a aba escondida e com a tela de login na frente. Quem pede menos movimento vê a poeira parada.
// ============================================================
const Pagina = {
  N: 46, PASSO: 33, ult: 0, w: 0, h: 0, // PASSO: um desenho a cada 33 ms basta para algo tão lento
  liga() {
    const st = document.getElementById('stage'), c = this.c = document.createElement('canvas'); c.id = 'pg-poeira'; st.prepend(c);
    this.g = c.getContext('2d'); this.graos = Poeira.cria(this.N); this.calmo = matchMedia('(prefers-reduced-motion: reduce)');
    new ResizeObserver(() => { this.w = c.width = st.clientWidth; this.h = c.height = st.clientHeight; if (this.calmo.matches) this.pinta(0, 0); }).observe(st);
    requestAnimationFrame(t => this.quadro(t));
  },
  pinta(s, dt) { Poeira.pinta(this.g, this.graos, this.w, this.h, s, dt, 1); },
  quadro(t) {
    requestAnimationFrame(x => this.quadro(x)); // aba escondida: o navegador já não chama
    if (t - this.ult < this.PASSO - 4 || this.calmo.matches || Entrada.aberta || !document.body.classList.contains('framed')) return;
    const dt = Math.min(.1, (t - this.ult) / 1000); this.ult = t; this.pinta(t / 1000, dt);
  },
};
Loader.aoAbrir(() => Pagina.liga());
