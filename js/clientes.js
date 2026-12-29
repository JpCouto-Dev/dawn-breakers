'use strict';
// ============================================================
//  Limite de clientes (pedido do JP, 2026-12-28): até 4 jogos abertos por navegador e 1 por conta.
//  Usa as travas do navegador (Web Locks): fechou, recarregou ou caiu a aba, a vaga se solta sozinha.
//  A mesma conta em outro navegador ou PC é conferida no servidor (js/nuvem.js, funções cliente_*).
//  Quem abre por último fica; o anterior para, sem gravar mais nada.
// ============================================================
const Clientes = {
  MAX: 4, parado: false, fim: null, vez: 0,
  id: crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)),
  travas: typeof navigator !== 'undefined' && navigator.locks || null, // navegador muito antigo: sem trava, sem limite

  // pega uma das vagas e fica com ela até a página fechar
  tenta(n) {
    return new Promise(ok => this.travas.request('db-cliente-' + n, { ifAvailable: true }, t => { ok(!!t); return t ? new Promise(() => { }) : undefined; }).catch(() => ok(false)));
  },
  async pega() { for (let n = 1; n <= this.MAX; n++) if (await this.tenta(n)) return true; return false; },
  // só termina quando houver vaga
  async vaga() {
    if (!this.travas) return;
    const espera = ms => new Promise(f => setTimeout(f, ms));
    for (let i = 0; i < 4; i++) { if (await this.pega()) return; await espera(350); } // recarregar a página: a vaga antiga demora um instante para soltar
    this.parado = true;
    const a = this.aviso(`Você já está com ${this.MAX} clientes abertos`, 'Feche um deles para jogar aqui. Esta tela abre sozinha quando houver vaga.');
    while (!await this.pega()) await espera(2000);
    a.remove(); this.parado = false; this.inerte(false);
  },

  // esta aba passa a ser a dona da conta ('local' = jogando sem conta); a que estava com ela para
  conta(dono) {
    this.larga(); if (!this.travas) return;
    const v = this.vez;
    this.travas.request('db-conta-' + dono, { steal: true }, () => v === this.vez ? new Promise(f => { this.fim = f; }) : undefined)
      .catch(() => { if (v === this.vez) this.cai(dono === 'local'); });
  },
  larga() { this.vez++; if (this.fim) this.fim(); this.fim = null; },

  // a conta foi aberta em outro lugar: para o jogo sem gravar por cima do progresso de lá
  cai(local) {
    if (this.parado) return; this.parado = true; this.larga();
    writeSave = () => { }; Game.mode = 'title';
    CacaServidor.zera(); Nuvem.desliga(); Sfx.muted = true;
    this.aviso(local ? 'O jogo sem conta foi aberto em outra aba' : 'Sua conta foi aberta em outro lugar', local ? 'Só dá para jogar sem conta em uma aba por vez.' : 'Cada conta joga em um cliente por vez. O seu progresso continua no outro.', 'Jogar aqui');
  },

  inerte(on) { for (const e of document.getElementById('stage').children) if (e.id !== 'cli-aviso') e.inert = on; },
  aviso(titulo, texto, botao) {
    const d = document.createElement('div'); d.id = 'cli-aviso'; d.setAttribute('role', 'alertdialog');
    d.innerHTML = `<div><h2>${titulo}</h2><p>${texto}</p>${botao ? `<button>${botao}</button>` : ''}</div>`;
    d.addEventListener('keydown', e => e.stopPropagation());
    document.getElementById('stage').append(d); this.inerte(true);
    const b = d.querySelector('button'); if (b) { b.addEventListener('click', () => location.reload()); b.focus(); }
    return d;
  },
};
