// ---------- nuvem (Supabase): conta, save na nuvem, chat online e ranking ----------
// O jogo continua funcionando sem conta, como antes (tudo no navegador). Com a conta:
//  - os personagens e o progresso sobem para o Supabase e descem em qualquer PC/celular
//    (vale o save mais novo, pela hora em que foi gravado: lastSeen);
//  - os canais Global, Trade, Help e Anúncios do chat passam a ser online (Local e Guilda continuam só neste PC);
//  - o ranking (tela de título) mostra os personagens de todas as contas.
// A chave abaixo é a "publishable": foi feita para ficar no navegador. Quem protege os dados são as regras (RLS) do banco.
const Nuvem = (() => {
  const URL_ = 'https://vjlkmpxjcelpvderjfym.supabase.co';
  const KEY = 'sb_publishable_1iUjWEzZsgyubofWGME-wg_JOpVRoBb';
  const CANAIS = ['global', 'trade', 'help', 'anuncios'];
  const SUBIR_CADA = 20000; // no máximo 1 envio do save a cada 20 s por personagem (e na hora de sair/trocar)
  // preferências que acompanham a conta (teclas, layout, som); saves, slots e chat não entram aqui
  const PREF = k => k.startsWith('musgo_') && !/^musgo_(save|slots|chat|online|last_)/.test(k);

  let sb = null, user = null, perfil = null, canal = null, sync = false;
  const fila = {}, ultimo = {};
  let prefsJSON = '';

  const ok = () => !!(sb && user);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const toast = (m, t) => { try { UI.toast(m, t || 'info'); } catch (e) { } };
  const erroPt = e => {
    const m = (e && (e.message || e.error_description || e)) + '';
    if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha errados';
    if (/Email not confirmed/i.test(m)) return 'Confirme o e-mail antes de entrar (veja sua caixa de entrada)';
    if (/already registered|already been registered/i.test(m)) return 'Este e-mail já tem conta. Use Entrar.';
    if (/Password should be at least/i.test(m)) return 'A senha precisa de pelo menos 6 caracteres';
    if (/rate limit|too many/i.test(m)) return 'Muitas tentativas. Espere um pouco e tente de novo.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão com o servidor';
    return m;
  };

  // ---------- conta ----------
  async function entrar(email, senha) {
    const { error } = await sb.auth.signInWithPassword({ email, password: senha });
    if (error) throw new Error(erroPt(error));
  }
  async function criar(email, senha, apelido) {
    apelido = String(apelido || '').trim();
    if (!/^[A-Za-z0-9_À-ÿ ]{3,14}$/.test(apelido)) throw new Error('Apelido: de 3 a 14 letras, números, espaço ou _');
    const { data: livre, error: e1 } = await sb.rpc('apelido_livre', { nome: apelido });
    if (e1) throw new Error(erroPt(e1));
    if (!livre) throw new Error('Esse apelido já está em uso');
    const { data, error } = await sb.auth.signUp({
      email, password: senha,
      options: { data: { apelido }, emailRedirectTo: location.origin + location.pathname },
    });
    if (error) throw new Error(erroPt(error));
    if (data.user && data.user.identities && !data.user.identities.length) throw new Error('Este e-mail já tem conta. Use Entrar.');
    return !data.session; // true = precisa confirmar o e-mail
  }
  async function sair() {
    subirTudo();
    await sb.auth.signOut();
  }

  // perfil (apelido): criado no primeiro login, com o apelido escolhido no cadastro
  async function garantirPerfil() {
    const { data } = await sb.from('perfis').select('apelido, admin').eq('id', user.id).maybeSingle();
    if (data) return (perfil = data);
    let nome = ((user.user_metadata || {}).apelido || '').trim() || 'Jogador';
    for (let i = 0; i < 5; i++) {
      const tenta = i ? (nome.slice(0, 11) + Math.floor(100 + Math.random() * 900)) : nome;
      const { data: p, error } = await sb.from('perfis').insert({ id: user.id, apelido: tenta }).select('apelido, admin').single();
      if (!error) return (perfil = p);
    }
    throw new Error('Não deu para criar o apelido');
  }

  // ---------- save na nuvem ----------
  const linha = (sl, i) => {
    const raw = Store.get(Slots.key(sl.id));
    let save = {}; try { save = raw ? JSON.parse(raw) : {}; } catch (e) { }
    return { dono: user.id, slot: sl.id, classe: sl.cls, nome: sl.name, ordem: i, save };
  };
  // junta o que está neste navegador com o que está na nuvem
  async function sincronizar() {
    if (!ok()) return;
    sync = true; pintar();
    try {
      const { data: nuvem, error } = await sb.from('personagens').select('slot, classe, nome, ordem, save').order('ordem');
      if (error) throw error;
      const jogando = typeof Game !== 'undefined' && Game.mode !== 'title';
      const local = new Map(Slots.list.map(s => [s.id, s]));
      let mudou = false;
      for (const c of nuvem) {
        if (!CLASSES[c.classe]) continue;
        const sl = local.get(c.slot);
        if (!sl) { // personagem que só existe na nuvem: desce para este navegador
          if (Slots.list.length >= MAX_SLOTS) continue;
          Slots.list.push({ id: c.slot, cls: c.classe, name: Slots.nomeNovo(c.classe, c.nome) });
          Store.set(Slots.key(c.slot), JSON.stringify(c.save)); mudou = true;
          continue;
        }
        if (jogando && c.slot === SLOT) continue; // o que está aberto agora é o que vale
        let loc = null; try { loc = JSON.parse(Store.get(Slots.key(c.slot)) || 'null'); } catch (e) { }
        const tN = (c.save && c.save.lastSeen) || 0, tL = (loc && loc.lastSeen) || 0;
        if (tN > tL) { Store.set(Slots.key(c.slot), JSON.stringify(c.save)); sl.name = Slots.nomeNovo(sl.cls, c.nome); mudou = true; }
      }
      if (mudou) Slots.save(true);
      // sobe tudo o que é mais novo aqui (ou que a nuvem ainda não tem)
      const nv = new Map(nuvem.map(c => [c.slot, c]));
      const subir = Slots.list.map(linha).filter(r => {
        const c = nv.get(r.slot); if (!c) return true;
        return ((r.save && r.save.lastSeen) || 0) > ((c.save && c.save.lastSeen) || 0) || c.nome !== r.nome || c.ordem !== r.ordem;
      });
      if (subir.length) { const { error: e2 } = await sb.from('personagens').upsert(subir, { onConflict: 'dono,slot' }); if (e2) throw e2; }
      await prefs();
      if (typeof Game === 'undefined' || Game.mode === 'title') try { UI.showTitle(); } catch (e) { }
      toast(subir.length || mudou ? 'Personagens sincronizados com a nuvem' : 'Personagens em dia com a nuvem');
    } catch (e) { toast('Nuvem: ' + erroPt(e), 'warn'); }
    sync = false; pintar();
  }
  // o jogo gravou (writeSave): agenda o envio deste personagem
  function salvou(id) {
    if (!ok() || !id || sync) return;
    if (fila[id]) return;
    const espera = Math.max(0, SUBIR_CADA - (Date.now() - (ultimo[id] || 0)));
    fila[id] = setTimeout(() => subir(id), espera);
  }
  async function subir(id) {
    clearTimeout(fila[id]); delete fila[id];
    if (!ok()) return;
    const i = Slots.list.findIndex(s => s.id === id); if (i < 0) return;
    ultimo[id] = Date.now();
    const { error } = await sb.from('personagens').upsert(linha(Slots.list[i], i), { onConflict: 'dono,slot' });
    if (error) console.warn('Nuvem: save não subiu', error.message);
  }
  function subirTudo() { for (const id of Object.keys(fila)) subir(id); if (ok() && SLOT && Game.mode !== 'title') subir(SLOT); }
  // criou, renomeou ou reordenou personagens
  function slotsMudaram() {
    if (!ok() || sync) return;
    const rows = Slots.list.map(linha);
    if (rows.length) sb.from('personagens').upsert(rows, { onConflict: 'dono,slot' }).then(({ error }) => error && console.warn('Nuvem:', error.message));
  }
  function apagou(id) {
    if (!ok()) return;
    sb.from('personagens').delete().eq('slot', id).then(({ error }) => error && toast('Nuvem: não apagou ' + error.message, 'warn'));
  }

  // preferências: se a nuvem tem e este navegador ainda não mexeu, usa as da nuvem; senão sobe as daqui
  function lerPrefs() { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && PREF(k)) o[k] = localStorage.getItem(k); } return o; }
  async function prefs() {
    const { data } = await sb.from('preferencias').select('dados').maybeSingle();
    const aqui = lerPrefs();
    if (data && data.dados && Object.keys(data.dados).length) {
      for (const k in data.dados) if (PREF(k) && typeof data.dados[k] === 'string' && !(k in aqui)) Store.set(k, data.dados[k]);
    }
    Input.loadKeys(); UI.refreshControls(); // teclas que vieram da conta já valem e aparecem na tela
    prefsJSON = JSON.stringify(lerPrefs());
    await sb.from('preferencias').upsert({ dono: user.id, dados: JSON.parse(prefsJSON) });
  }
  setInterval(() => { // a cada minuto, sobe as preferências se mudaram
    if (!ok() || sync) return;
    const j = JSON.stringify(lerPrefs()); if (j === prefsJSON) return;
    prefsJSON = j; sb.from('preferencias').upsert({ dono: user.id, dados: JSON.parse(j) });
  }, 60000);
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') subirTudo(); });
  addEventListener('pagehide', subirTudo);

  // ---------- chat ----------
  const chatOnline = ch => CANAIS.includes(ch);
  async function enviar(ch, texto) {
    if (!ok()) throw new Error('Entre na sua conta (tela inicial) para falar neste canal');
    if (!perfil) throw new Error('Sua conta ainda não tem apelido');
    const { error } = await sb.from('chat').insert({ canal: ch, texto: String(texto).slice(0, 120), apelido: perfil.apelido });
    if (error) throw new Error(erroPt(error));
  }
  async function ligarChat() {
    if (canal) { sb.removeChannel(canal); canal = null; }
    if (!ok() || typeof Chat === 'undefined') return;
    // últimas mensagens de cada canal
    for (const ch of CANAIS) {
      const { data } = await sb.from('chat').select('canal, apelido, texto, criado_em').eq('canal', ch).order('criado_em', { ascending: false }).limit(30);
      if (data) Chat.carregar(ch, data.reverse().map(m => ({ t: Date.parse(m.criado_em), who: m.apelido, txt: m.texto, sys: m.canal === 'anuncios' })));
    }
    canal = sb.channel('chat-jogo')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat' }, ({ new: m }) => {
        if (chatOnline(m.canal)) Chat.add(m.canal, m.apelido, m.texto, m.canal === 'anuncios', true);
      })
      .subscribe();
  }

  // ---------- ranking ----------
  async function ranking(por) {
    const { data, error } = await sb.rpc('ranking', { qtd: 50, por: por || 'nivel' });
    if (error) throw new Error(erroPt(error));
    return data || [];
  }

  // ---------- tela: caixa da conta no título + janela do ranking ----------
  let box;
  function montar() {
    const tb = document.querySelector('#title .t-list'); if (!tb || box) return;
    box = document.createElement('div'); box.id = 't-conta';
    tb.parentNode.insertBefore(box, tb);
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'abrir') { box.classList.add('aberta'); modo = 'entrar'; pintar(); }
      else if (a === 'fechar') { box.classList.remove('aberta'); pintar(); }
      else if (a === 'modo') { modo = modo === 'entrar' ? 'criar' : 'entrar'; pintar(); }
      else if (a === 'ok') enviarForm();
      else if (a === 'sair') sair().catch(err => toast(erroPt(err), 'warn'));
      else if (a === 'sync') sincronizar();
      else if (a === 'rank') abrirRanking();
    });
    box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); enviarForm(); } });
    pintar();
  }
  let modo = 'entrar', msg = '';
  function pintar() {
    if (!box) return;
    if (!sb) { box.innerHTML = '<div class="tc-linha tc-off">Nuvem indisponível (sem conexão)</div>'; return; }
    if (user) {
      box.classList.remove('aberta');
      box.innerHTML = `<div class="tc-linha"><span class="tc-dot on"></span> <b>${esc(perfil ? perfil.apelido : (user.email || ''))}</b>
        <small>${sync ? 'sincronizando...' : 'save na nuvem ligado'}</small>
        <button class="tc-btn" data-a="sync" title="Buscar e enviar os personagens agora">Sincronizar</button>
        <button class="tc-btn" data-a="rank">Ranking</button>
        <button class="tc-btn" data-a="sair">Sair</button></div>`;
      return;
    }
    if (!box.classList.contains('aberta')) {
      box.innerHTML = `<div class="tc-linha"><span class="tc-dot"></span> <small>Jogando sem conta (só neste navegador)</small>
        <button class="tc-btn gold" data-a="abrir">Entrar / Criar conta</button>
        <button class="tc-btn" data-a="rank">Ranking</button></div>`;
      return;
    }
    const criarM = modo === 'criar';
    box.innerHTML = `<div class="tc-form">
      <div class="tc-h">${criarM ? 'Criar conta' : 'Entrar na conta'}</div>
      ${criarM ? '<input id="tc-apelido" maxlength="14" placeholder="Apelido (aparece no chat e no ranking)" autocomplete="nickname" spellcheck="false">' : ''}
      <input id="tc-email" type="email" placeholder="E-mail" autocomplete="email" spellcheck="false">
      <input id="tc-senha" type="password" placeholder="Senha${criarM ? ' (mínimo 6)' : ''}" autocomplete="${criarM ? 'new-password' : 'current-password'}">
      <div class="tc-msg">${esc(msg)}</div>
      <div class="tc-linha">
        <button class="tc-btn gold" data-a="ok">${criarM ? 'Criar conta' : 'Entrar'}</button>
        <button class="tc-btn" data-a="modo">${criarM ? 'Já tenho conta' : 'Criar conta nova'}</button>
        <button class="tc-btn" data-a="fechar">Voltar</button>
      </div></div>`;
    msg = '';
  }
  async function enviarForm() {
    const v = id => ((document.getElementById(id) || {}).value || '').trim();
    const email = v('tc-email'), senha = (document.getElementById('tc-senha') || {}).value || '';
    const setMsg = t => { const m = box.querySelector('.tc-msg'); if (m) m.textContent = t; };
    if (!email || !senha) return setMsg('Preencha e-mail e senha');
    box.querySelectorAll('button').forEach(b => b.disabled = true); setMsg('Aguarde...');
    try {
      if (modo === 'criar') {
        const confirmar = await criar(email, senha, v('tc-apelido'));
        if (confirmar) { modo = 'entrar'; msg = 'Conta criada! Abra o e-mail que chegou, confirme e depois entre aqui.'; pintar(); return; }
      } else await entrar(email, senha);
    } catch (e) { setMsg(e.message); }
    box.querySelectorAll('button').forEach(b => b.disabled = false);
  }

  let rk;
  async function abrirRanking(por) {
    por = por || 'nivel';
    if (!rk) {
      rk = document.createElement('div'); rk.id = 'ranking'; rk.className = 'overlay';
      rk.addEventListener('click', e => {
        const b = e.target.closest('[data-por]'); if (b) return abrirRanking(b.dataset.por);
        if (e.target === rk || e.target.closest('[data-x]')) rk.remove();
      });
      rk.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); rk.remove(); } });
    }
    document.getElementById('stage').appendChild(rk);
    const tab = (id, n) => `<button class="tc-btn ${id === por ? 'gold' : ''}" data-por="${id}">${n}</button>`;
    rk.innerHTML = `<div class="rk-box"><div class="tc-h">Ranking</div>
      <div class="tc-linha">${tab('nivel', 'Nível')}${tab('kills', 'Abates')}${tab('chefes', 'Chefes')}</div>
      <div class="rk-list">Carregando...</div><button class="mbtn" data-x>Fechar</button></div>`;
    try {
      const L = await ranking(por);
      rk.querySelector('.rk-list').innerHTML = L.length ? `<table><tr><th>#</th><th>Personagem</th><th>Conta</th><th>Nível</th><th>Abates</th><th>Chefes</th></tr>` +
        L.map(r => `<tr class="${perfil && r.apelido === perfil.apelido ? 'eu' : ''}"><td>${r.posicao}</td><td>${(CLASSES[r.classe] || {}).icon || ''} ${esc(r.nome)}</td><td>${esc(r.apelido)}</td><td>${r.nivel}</td><td>${fmt(r.kills)}</td><td>${r.chefes}</td></tr>`).join('') + '</table>'
        : 'Ninguém no ranking ainda. Crie uma conta e jogue para aparecer aqui.';
    } catch (e) { rk.querySelector('.rk-list').textContent = 'Não deu para carregar: ' + e.message; }
  }

  // ---------- início ----------
  async function aoMudarSessao(u) {
    const antes = user && user.id;
    user = u || null;
    if (!user) { perfil = null; if (canal) { sb.removeChannel(canal); canal = null; } pintar(); return; }
    if (antes === user.id) return pintar();
    try { await garantirPerfil(); } catch (e) { toast(erroPt(e), 'warn'); }
    pintar();
    await sincronizar();
    ligarChat();
  }
  // o jogo se chamava Hollow JP: quem já estava logado passa para a chave nova sem precisar entrar de novo
  const CHAVE = 'dawnbreakers-auth', CHAVE_ANTIGA = 'hollowjp-auth';
  function migrarLogin() {
    try {
      for (const fim of ['', '-code-verifier', '-user']) {
        const v = localStorage.getItem(CHAVE_ANTIGA + fim);
        if (v === null) continue;
        if (localStorage.getItem(CHAVE + fim) === null) localStorage.setItem(CHAVE + fim, v);
        localStorage.removeItem(CHAVE_ANTIGA + fim);
      }
    } catch (e) { }
  }
  function iniciar() {
    migrarLogin();
    try {
      if (typeof supabase === 'undefined') throw new Error('biblioteca não carregou');
      sb = supabase.createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: CHAVE } });
    } catch (e) { console.warn('Nuvem desligada:', e.message); sb = null; }
    montar();
    if (!sb) return;
    // o evento chega dentro do cliente do Supabase: o trabalho pesado vai para fora dele (setTimeout), como pede a documentação
    sb.auth.onAuthStateChange((ev, s) => setTimeout(() => aoMudarSessao(s && s.user), 0));
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', iniciar); else iniciar();

  // logado, ou com o login guardado e ainda carregando
  const temConta = () => ok() || !!Store.get(CHAVE);

  return { temConta, salvou, slotsMudaram, apagou, chatOnline, enviar, sincronizar, abrirRanking, get logado() { return ok(); }, get cliente() { return sb; }, get uid() { return user && user.id; }, get apelido() { return perfil && perfil.apelido; } };
})();
