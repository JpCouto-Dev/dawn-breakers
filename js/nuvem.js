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

  let sb = null, user = null, guardada = null, liberado = false, meusLocais = false, perfil = null, canal = null, sync = false;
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
    if (/should be different from the old/i.test(m)) return 'A senha nova precisa ser diferente da antiga';
    if (/session missing|session_not_found|session from session_id/i.test(m)) return 'O link venceu. Volte ao login e peça outro.';
    if (/you can only request this after/i.test(m)) return 'O link acabou de ser pedido. Espere um minuto para pedir outro.';
    if (/rate limit|too many/i.test(m)) return 'Muitas tentativas. Espere um pouco e tente de novo.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão com o servidor';
    return m;
  };

  // ---------- conta ----------
  // Toda abertura do jogo passa pela tela de login (js/entrada.js). A sessão guardada neste navegador fica em "guardada"
  // e só vale depois do Entrar (liberado). "Salvar senha" guarda a sessão, nunca a senha: sem a caixinha, a sessão
  // vive só na memória e some ao fechar ou recarregar a página.
  // As chaves não começam com musgo_ para não subirem com as preferências da conta.
  // Cada aba tem a sua sessão (ram), para 4 contas poderem jogar no mesmo navegador. No disco (CHAVE) fica só a do último
  // Entrar com a caixinha marcada; na tela de login a aba lê direto do disco, porque outra aba pode ter renovado.
  const LEMBRA = 'db_login_salvar', EMAIL = 'db_login_email', SOLTOS = 'db_soltos_de' /* conta dona dos personagens de antes da separação */, ram = {};
  const lembra = () => Store.get(LEMBRA) === '1';
  const cofre = {
    disco: k => CHAVE + k.slice(ABA.length),
    // o que está no disco é desta aba? (antes do Entrar, sim)
    minha(v) { return !liberado || quem(v).id === quem(Store.get(CHAVE)).id; },
    getItem(k) { return k in ram ? ram[k] : Store.get(this.disco(k)); },
    setItem(k, v) {
      const guarda = lembra();
      if (guarda && (k !== ABA || this.minha(v))) Store.set(this.disco(k), v);
      if (liberado || !guarda) ram[k] = v; else delete ram[k];
    },
    removeItem(k) { if (this.minha(ram[ABA])) Store.del(this.disco(k)); delete ram[k]; },
  };
  const quem = v => { try { return JSON.parse(v).user || {}; } catch (e) { return {}; } };
  function lembrar(sim) {
    const v = cofre.getItem(ABA); Store.set(LEMBRA, sim ? '1' : '0');
    if (sim) { if (v) Store.set(CHAVE, v); if (!liberado) delete ram[ABA]; } else { Store.del(CHAVE); if (v) ram[ABA] = v; }
  }
  function libera(u) {
    recupera = linkRuim = false; // entrou: o link do e-mail já cumpriu o papel
    if (!(ABA in ram)) ram[ABA] = Store.get(CHAVE);
    if (!Store.get(SOLTOS)) Store.set(SOLTOS, Store.get(EMAIL) || u.email || ''); meusLocais = Store.get(SOLTOS) === u.email;
    liberado = true; Store.set(EMAIL, u.email || ''); sb.auth.startAutoRefresh(); aoMudarSessao(u);
  }
  async function entrar(email, senha) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password: senha });
    if (error) throw new Error(erroPt(error));
    libera(data.user);
  }
  // Entrar com a senha salva
  async function retomar() {
    const { data, error } = await sb.auth.getSession();
    if (error) throw new Error(erroPt(error));
    if (!data.session) { guardada = null; Entrada.guardou(); throw new Error('O login salvo venceu. Digite a senha de novo.'); }
    if (guardada && data.session.user.id !== guardada.id) { // outra aba salvou outra conta depois que esta tela abriu
      guardada = data.session.user; Entrada.guardou(); throw new Error('O login salvo agora é de outra conta. Digite a senha.');
    }
    libera(data.session.user);
  }
  // Esqueceu a senha: o link do e-mail volta para o jogo com uma sessão no endereço (type=recovery), que o cliente do
  // Supabase guarda ao abrir. Lido aqui antes, porque ele limpa o endereço.
  const link = new URLSearchParams(location.hash.slice(1));
  let recupera = link.get('type') === 'recovery' && link.has('access_token'), linkRuim = link.has('error_code');
  async function esqueci(email) {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) throw new Error(erroPt(error));
  }
  async function novaSenha(senha) {
    const { data, error } = await sb.auth.updateUser({ password: senha });
    if (error) throw new Error(erroPt(error));
    libera(data.user);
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
    if (!Store.get(EMAIL)) Store.set(EMAIL, email); // já tinha outra conta aqui: os personagens deste navegador continuam sendo dela
    if (data.session) libera(data.user);
    return !data.session; // true = precisa confirmar o e-mail
  }
  async function sair() {
    const envios = subirTudo();
    if (lembra()) { if (ram[ABA]) Store.set(CHAVE, ram[ABA]); delete ram[ABA]; sb.auth.stopAutoRefresh(); liberado = false; solta(); } // senha salva: volta para o login, sem esquecer a conta
    else { await envios; const { error } = await sb.auth.signOut({ scope: 'local' }); if (error) throw error; } // só este navegador
    Entrada.abre();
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
  // personagens que estavam soltos neste navegador (de antes da separação por conta, ou de quem jogou sem conta) passam para a conta:
  // os que ela já tem na nuvem, os criados sem conta (pedido do Sato, 2026-12-29) e, se era ela a conta usada aqui antes da separação (SOLTOS), os outros também.
  // Se há um jogo sem conta aberto em outra aba, fica para depois
  // Depois de SEPAROU, quem está na lista solta só pode ter sido criado sem conta (a hora da criação está no id, ver Slots.create);
  // os mais antigos podem ser de outra conta que ainda não voltou a entrar aqui
  const SEPAROU = 1798513132000, semConta = id => /^p[0-9a-z]{8,}$/.test(id) && parseInt(id.slice(1), 36) > SEPAROU;
  async function adotar(nuvem) {
    const dono = Slots.dono; if (!dono) return false;
    const faz = () => {
      let L = []; try { L = JSON.parse(Store.get(SLOTS_KEY)) || []; } catch (e) { }
      const vem = Array.isArray(L) ? L.filter(s => s && CLASSES[s.cls] && (meusLocais || semConta(s.id) || nuvem.some(c => c.slot === s.id))) : [], foi = new Set(), cheia = [], novos = [];
      if (!vem.length) return false;
      if (Store.get('db_antes_de_separar') === null) { // cópia de segurança, uma vez só
        const o = { [SLOTS_KEY]: Store.get(SLOTS_KEY) }; for (const s of L) o[Slots.key(s.id, '')] = Store.get(Slots.key(s.id, ''));
        Store.set('db_antes_de_separar', JSON.stringify(o));
      }
      const hora = v => { try { return JSON.parse(v).lastSeen || 0; } catch (e) { return 0; } };
      for (const s of vem) {
        const de = Slots.key(s.id, ''), para = Slots.key(s.id), v = Store.get(de), sl = Slots.get(s.id);
        // vaga para o que já é da conta na nuvem e ainda não desceu
        if (!sl && Slots.list.length + nuvem.filter(c => c.slot !== s.id && !Slots.get(c.slot)).length >= MAX_SLOTS) { cheia.push(s.name); continue; }
        if (v && (!sl || hora(v) > hora(Store.get(para)))) { Store.set(para, v); if (Store.get(para) !== v) continue; } // sem espaço no navegador: fica onde estava
        if (!sl) { Slots.list.push(s); if (!nuvem.some(c => c.slot === s.id)) novos.push(s.name); }
        foi.add(s.id);
      }
      const nomes = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1] : a[0];
      if (cheia.length) toast(`Sua conta já tem ${MAX_SLOTS} personagens: ${nomes(cheia)} ${cheia.length > 1 ? 'continuam' : 'continua'} no modo sem conta`, 'warn');
      if (!foi.size) return false;
      if (novos.length) toast(`${nomes(novos)} ${novos.length > 1 ? 'agora são' : 'agora é'} da sua conta`);
      Slots.save(true);
      for (const k of ['musgo_last_slot', 'musgo_online']) if (foi.has(Store.get(k))) { Store.set(Slots.k(k), Store.get(k)); Store.del(k); }
      Store.set(SLOTS_KEY, JSON.stringify(L.filter(s => !foi.has(s.id)))); for (const id of foi) Store.del(Slots.key(id, ''));
      return true;
    };
    return Clientes.travas ? Clientes.travas.request('db-conta-local', { ifAvailable: true }, t => t && Slots.dono === dono ? faz() : false) : faz();
  }
  // junta o que está neste navegador com o que está na nuvem
  async function sincronizar() {
    if (!ok()) return;
    sync = true; pintar();
    try {
      const { data: nuvem, error } = await sb.from('personagens').select('slot, classe, nome, ordem, save').order('ordem');
      if (error) throw error;
      if (!ok()) return;
      if (await adotar(nuvem)) Slots.escolhe();
      if (!ok()) return;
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
      if (!Slots.get()) Slots.escolhe();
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
    if (error && /aberta em outro lugar/.test(error.message)) return Clientes.cai();
    if (error) console.warn('Nuvem: save não subiu', error.message);
  }
  function subirTudo() { const L = Object.keys(fila).map(subir); if (ok() && SLOT && Game.mode !== 'title') L.push(subir(SLOT)); return Promise.allSettled(L); }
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
    const tb = document.querySelector('#title .tp-topo'); if (!tb || box) return;
    box = document.createElement('div'); box.id = 't-conta';
    tb.prepend(box);
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'abrir') Entrada.abre(); // tela de login: js/entrada.js
      else if (a === 'sair') sair().catch(err => toast(erroPt(err), 'warn'));
      else if (a === 'sync') sincronizar();
      else if (a === 'rank') abrirRanking();
    });
    pintar();
  }
  function pintar() {
    if (!box) return;
    if (!sb) { box.innerHTML = '<div class="tc-linha tc-off">Nuvem indisponível (sem conexão)</div>'; return; }
    if (user) {
      box.innerHTML = `<div class="tc-linha"><span class="tc-dot on"></span> <b>${esc(perfil ? perfil.apelido : (user.email || ''))}</b>
        <small>${sync ? 'sincronizando...' : 'save na nuvem ligado'}</small>
        <button class="tc-btn" data-a="sync" title="Buscar e enviar os personagens agora">Sincronizar</button>
        <button class="tc-btn" data-a="rank">Ranking</button>
        <button class="tc-btn" data-a="sair">Sair</button></div>`;
      return;
    }
    box.innerHTML = `<div class="tc-linha"><span class="tc-dot"></span> <small>Jogando sem conta (só neste navegador)</small>
      <button class="tc-btn gold" data-a="abrir">Entrar / Criar conta</button>
      <button class="tc-btn" data-a="rank">Ranking</button></div>`;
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

  // ---------- um cliente por conta (js/clientes.js), entre navegadores e PCs ----------
  let entrou = false;
  async function tomaConta() {
    const { error } = await sb.rpc('cliente_entrar', { p_cliente: Clientes.id });
    entrou = !error; if (error) console.warn('Nuvem: não registrou este cliente', error.message);
  }
  setInterval(async () => {
    if (!ok()) return;
    const u = user.id; if (!entrou) return tomaConta();
    const { data, error } = await sb.rpc('cliente_vivo', { p_cliente: Clientes.id });
    if (!error && data === false && user && user.id === u && entrou) Clientes.cai();
  }, 20000);
  // a conta foi para outro cliente: esta aba larga tudo sem encerrar a sessão, que pode ser a mesma de lá
  function desliga() {
    for (const id in fila) { clearTimeout(fila[id]); delete fila[id]; }
    if (!sb) return; sb.auth.stopAutoRefresh(); liberado = false; entrou = false; user = perfil = null; if (canal) { sb.removeChannel(canal); canal = null; }
  }

  // ---------- início ----------
  // saiu da conta: some a lista dela e volta a de quem joga sem conta
  function solta() {
    if (user) {
      if (Game.mode !== 'title') { writeSave(); UI.togglePause(false); Game.mode = 'title'; Entrada.abre(); toast('Seu login venceu. Entre de novo.', 'warn'); }
      for (const id in fila) { clearTimeout(fila[id]); delete fila[id]; }
      Clientes.larga(); entrou = false; Slots.troca(''); UI.showTitle();
    }
    user = perfil = null; if (canal) { sb.removeChannel(canal); canal = null; } pintar(); }
  async function aoMudarSessao(u) {
    guardada = u || null;
    if (Clientes.parado) return;
    if (!u) { liberado = false; delete ram[ABA]; solta(); }
    if (!liberado) return Entrada.guardou(); // espera o Entrar
    const antes = user && user.id;
    user = u;
    Entrada.fecha();
    if (antes === user.id) return pintar();
    Clientes.conta(user.id); Slots.troca(user.id); UI.showTitle();
    await tomaConta(); if (!ok()) return;
    try { await garantirPerfil(); } catch (e) { toast(erroPt(e), 'warn'); }
    pintar();
    await sincronizar();
    ligarChat();
  }
  // o jogo se chamava Hollow JP: quem já estava logado passa para a chave nova sem precisar entrar de novo
  const CHAVE = 'dawnbreakers-auth', ABA = CHAVE + '-' + Clientes.id, CHAVE_ANTIGA = 'hollowjp-auth';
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
    if (linkRuim) history.replaceState(history.state, '', location.pathname + location.search); // recarregar não repete o aviso
    migrarLogin();
    if (Store.get(LEMBRA) === null) Store.set(LEMBRA, Store.get(CHAVE) ? '1' : '0'); // quem já estava conectado continua salvo
    if (!Store.get(EMAIL) && quem(Store.get(CHAVE)).email) Store.set(EMAIL, quem(Store.get(CHAVE)).email);
    if (!lembra()) Store.del(CHAVE);
    try {
      if (typeof supabase === 'undefined') throw new Error('biblioteca não carregou');
      sb = supabase.createClient(URL_, KEY, { // a sessão só se renova sozinha depois do Entrar (libera); x-cliente: o banco recusa save de quem perdeu a conta para outro cliente
        auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: true, storageKey: ABA, storage: cofre },
        global: { fetch: (url, o = {}) => { if (!String(url).includes('/rest/v1/')) return fetch(url, o); const headers = new Headers(o.headers); headers.set('x-cliente', Clientes.id); return fetch(url, { ...o, headers }); } },
      });
    } catch (e) { console.warn('Nuvem desligada:', e.message); sb = null; }
    montar();
    if (!sb) return;
    // o evento chega dentro do cliente do Supabase: o trabalho pesado vai para fora dele (setTimeout), como pede a documentação
    sb.auth.onAuthStateChange((ev, s) => setTimeout(() => aoMudarSessao(s && s.user), 0));
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', iniciar); else iniciar();

  return { entrar, retomar, esqueci, novaSenha, get recupera() { return recupera; }, get linkRuim() { return linkRuim; }, lembrar, get lembra() { return lembra(); }, get guardado() { return guardada && guardada.email || ''; }, get ultimoEmail() { return Store.get(EMAIL) || ''; }, criar, salvou, slotsMudaram, apagou, chatOnline, enviar, sincronizar, abrirRanking, get logado() { return ok(); }, desliga, get cliente() { return sb; }, get uid() { return user && user.id; }, get apelido() { return perfil && perfil.apelido; } };
})();
