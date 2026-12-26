'use strict';
// ============================================================
//  Notas das fases de teste (pedido do Sato, 2026-12-26). Botão "Avaliar fase" dentro da fase e as médias em ADMIN > Fases.
//  Vota quem tem conta (1 voto por conta) e quem não tem (1 por navegador, aparece como Visitante).
//  Banco: supabase/migrations/20261226150000_notas_das_fases.sql. Vale sozinho para toda sala de Cenarios.SALAS.
//  Arte mudou muito e as notas devem recomeçar: ponha notas: 2 (3, 4...) na sala, em ROOMS.
// ============================================================
const Notas = {
  MARCAS: { fundo: 'Fundo', chao: 'Chão e plataformas', enfeites: 'Enfeites', escuro: 'Muito escuro', travou: 'Travou' },
  medias: null, box: null,
  esc: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
  versao: id => ROOMS[id].notas || 1,
  nome: id => ROOMS[id].name.split(' · ')[1],
  media: v => Number(v).toFixed(1).replace('.', ','),
  estrelas: n => '★'.repeat(n) + '☆'.repeat(5 - n),
  // código deste navegador, só para reconhecer o voto de quem joga sem conta
  visitante() {
    let v = Store.get('db_visitante');
    if (!v) {
      const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
      v = [...b].map(x => x.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-'); Store.set('db_visitante', v);
    }
    return v;
  },
  async rpc(nome, dados) {
    const sb = Nuvem.cliente; if (!sb) throw new Error('sem conexão com o servidor');
    const { data, error } = await sb.rpc(nome, dados);
    if (error) throw new Error(/fetch|network/i.test(error.message) ? 'sem conexão com o servidor' : error.message);
    return data || [];
  },

  // ---------- fases em que este tester já entrou (guardado neste navegador) ----------
  // guarda a versão das notas: se elas recomeçam por causa de arte nova, a fase volta a contar como não visitada
  vistas() { try { return JSON.parse(Store.get('db_fases_vistas')) || {}; } catch (e) { return {}; } },
  viu(id) {
    const V = this.vistas(); if (!Cenarios.SALAS[id] || V[id] === this.versao(id)) return;
    V[id] = this.versao(id); Store.set('db_fases_vistas', JSON.stringify(V)); this.marca();
  },
  marca() {
    const V = this.vistas(), ids = Object.keys(Cenarios.SALAS), n = ids.filter(id => V[id] === this.versao(id)).length, c = document.getElementById('nf-conta'); if (!c) return;
    document.querySelectorAll('#p-admin [data-fase]').forEach(b => {
      const id = b.dataset.fase; if (!id) return;
      const s = V[id] === this.versao(id); b.classList.toggle('gold', !s); b.textContent = (s ? '✓ ' : 'Entrar: ') + this.nome(id); b.title = s ? 'Você já entrou nesta fase. Clique para entrar de novo' : 'Você ainda não entrou nesta fase';
    });
    c.innerHTML = `<b>Você entrou em ${n} de ${ids.length} fases${n === ids.length ? '. Viu todas!' : ''}</b><i><u style="width:${n / ids.length * 100}%"></u></i><small>✓ já entrou · dourado: falta entrar</small>`;
  },

  // ---------- botão dentro da fase ----------
  botao() {
    const b = document.createElement('button'); b.id = 'nf-abre'; b.className = 'hidden'; b.textContent = '★ Avaliar fase';
    b.addEventListener('click', () => { b.blur(); this.avaliar(World.id); });
    document.getElementById('stage').appendChild(b);
    setInterval(() => { const on = Game.mode === 'play' && Cenarios.emTeste(); b.classList.toggle('hidden', !on); if (on) this.viu(World.id); }, 300);
  },

  // ---------- janela ----------
  abre(html) {
    this.fecha();
    const o = this.box = document.createElement('div'); o.id = 'notas'; o.className = 'overlay';
    o.innerHTML = `<div class="rk-box nf-box" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
    o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-x]')) this.fecha(); });
    o.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); this.fecha(); } }); // digitar aqui não mexe o herói
    document.getElementById('stage').appendChild(o); o.firstChild.focus({ preventScroll: true });
    return o;
  },
  fecha() { if (this.box) { this.box.remove(); this.box = null; } },

  async avaliar(id) {
    if (!Cenarios.SALAS[id]) return;
    let nota = 0; const marcas = new Set();
    const o = this.abre(`<div class="tc-h">Avaliar fase</div><div class="nf-nome">${this.esc(this.nome(id))}</div>
      <div class="nf-est" role="group" aria-label="Nota">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" aria-label="${n} de 5">★</button>`).join('')}</div>
      <div class="nf-sub">O que chamou atenção? <small>(opcional)</small></div>
      <div class="tc-linha">${Object.entries(this.MARCAS).map(([k, t]) => `<button class="tc-btn" data-m="${k}" aria-pressed="false">${t}</button>`).join('')}</div>
      <textarea class="nf-txt" maxlength="140" rows="2" placeholder="Comentário curto (opcional, todos podem ler)"></textarea>
      <div class="nf-msg" role="status"></div>
      <div class="tc-linha"><button class="tc-btn gold" data-ok disabled>Enviar nota</button><button class="tc-btn" data-x>Fechar</button></div>
      <div class="nf-pe">${Nuvem.logado ? 'Você vota como ' + this.esc(Nuvem.apelido || 'sua conta') : 'Sem conta: você vota como Visitante'}. Dá para mudar depois.</div>`);
    const txt = o.querySelector('.nf-txt'), msg = o.querySelector('.nf-msg'), ok = o.querySelector('[data-ok]');
    let mexeu = false;
    const pinta = () => {
      o.querySelectorAll('[data-n]').forEach(b => { b.classList.toggle('on', +b.dataset.n <= nota); b.setAttribute('aria-pressed', +b.dataset.n === nota); });
      o.querySelectorAll('[data-m]').forEach(b => { const s = marcas.has(b.dataset.m); b.classList.toggle('gold', s); b.setAttribute('aria-pressed', s); });
      ok.disabled = !nota;
    };
    txt.addEventListener('input', () => { mexeu = true; });
    o.addEventListener('click', async e => {
      const n = e.target.closest('[data-n]'), m = e.target.closest('[data-m]');
      if (n) nota = +n.dataset.n; else if (m) marcas.has(m.dataset.m) ? marcas.delete(m.dataset.m) : marcas.add(m.dataset.m);
      if (n || m) { mexeu = true; Sfx.play('ui'); return pinta(); }
      if (!e.target.closest('[data-ok]') || !nota) return;
      ok.disabled = true; msg.textContent = 'Enviando...';
      try {
        await this.rpc('votar_fase', { p_fase: id, p_versao: this.versao(id), p_visitante: this.visitante(), p_nota: nota, p_marcas: [...marcas], p_comentario: txt.value });
        if (this.box === o) this.fecha();
        UI.toast(`Nota enviada: ${this.estrelas(nota)}. Obrigado!`, 'gold'); this.atualiza();
      } catch (err) { msg.textContent = 'Não deu para enviar: ' + err.message; ok.disabled = false; }
    });
    // já votou: abre com a nota de antes (se a pessoa ainda não mexeu)
    try {
      const [v] = await this.rpc('minha_nota_fase', { p_fase: id, p_versao: this.versao(id), p_visitante: this.visitante() });
      if (v && !mexeu) { nota = v.nota; v.marcas.forEach(k => marcas.add(k)); txt.value = v.comentario; ok.textContent = 'Mudar nota'; pinta(); }
    } catch (err) { /* sem conexão: o aviso aparece ao enviar */ }
  },

  // ---------- ADMIN > Fases: média em cada fase, a melhor em cima ----------
  admin() {
    const pg = document.querySelector('#p-admin [data-page="fase"]'); if (!pg) return;
    pg.querySelectorAll('[data-fase]').forEach(b => {
      if (!b.dataset.fase) return;
      const n = document.createElement('button'); n.className = 'ad-btn nf-media'; n.dataset.notas = b.dataset.fase; n.textContent = 'sem nota'; n.title = 'Ver as notas';
      b.after(n);
    });
    const c = document.createElement('div'); c.id = 'nf-conta'; pg.querySelector('legend').after(c); this.marca();
    pg.addEventListener('click', e => { const b = e.target.closest('[data-notas]'); if (b) { b.blur(); this.lista(b.dataset.notas); } });
    document.querySelector('#p-admin .ad-tab[data-tab="fase"]').addEventListener('click', () => this.atualiza());
  },
  async atualiza() {
    let L; try { L = await this.rpc('notas_fases'); } catch (e) { return; }
    const M = this.medias = {}; for (const r of L) if (ROOMS[r.fase] && r.versao === this.versao(r.fase)) M[r.fase] = r;
    const bs = [...document.querySelectorAll('#p-admin [data-notas]')]; if (!bs.length) return;
    for (const b of bs) { const r = M[b.dataset.notas]; b.textContent = r ? `★ ${this.media(r.media)} (${r.votos})` : 'sem nota'; }
    const ordem = Object.keys(Cenarios.SALAS), v = b => { const r = M[b.dataset.notas]; return r ? [+r.media, +r.votos] : [0, 0]; };
    const fim = document.querySelector('#p-admin [data-fase=""]').parentNode;
    bs.sort((a, b) => v(b)[0] - v(a)[0] || v(b)[1] - v(a)[1] || ordem.indexOf(a.dataset.notas) - ordem.indexOf(b.dataset.notas)).forEach(b => fim.before(b.parentNode));
  },
  async lista(id) {
    const o = this.abre(`<div class="tc-h">Notas da fase</div><div class="nf-nome">${this.esc(this.nome(id))}</div><div class="nf-lista">Carregando...</div>
      <div class="tc-linha"><button class="tc-btn" data-x>Fechar</button></div>`), c = o.querySelector('.nf-lista');
    try {
      const L = await this.rpc('votos_da_fase', { p_fase: id, p_versao: this.versao(id) });
      if (!L.length) { c.textContent = 'Ninguém deu nota ainda. Entre na fase e use o botão "Avaliar fase".'; return; }
      const cont = {}; for (const v of L) for (const m of v.marcas) cont[m] = (cont[m] || 0) + 1;
      const r = Object.entries(cont).sort((a, b) => b[1] - a[1]).map(([m, n]) => `${this.MARCAS[m] || this.esc(m)}: ${n}`).join(' · ');
      c.innerHTML = `<div class="nf-res"><b>★ ${this.media(L.reduce((s, v) => s + v.nota, 0) / L.length)}</b> em ${L.length}${L.length === 100 ? '+' : ''} ${L.length === 1 ? 'voto' : 'votos'}${r ? `<br><small>${r}</small>` : ''}</div>` +
        L.map(v => `<div class="nf-voto"><b>${this.esc(v.apelido)}</b> <span>${this.estrelas(v.nota)}</span>${v.marcas.length ? `<small>${v.marcas.map(m => this.MARCAS[m] || this.esc(m)).join(', ')}</small>` : ''}${v.comentario ? `<p>${this.esc(v.comentario)}</p>` : ''}</div>`).join('');
    } catch (e) { c.textContent = 'Não deu para carregar: ' + e.message; }
  },
};
Notas.botao(); Notas.admin();
