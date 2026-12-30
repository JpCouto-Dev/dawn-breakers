-- O Gold passa a valer no servidor (pedido do Sato, 2026-12-30: "faz esse teste não, só coloca"). Sem a etapa de ensaio.
-- O jogo diz o que fez (comprou Status, forjou, vendeu, venceu o chefe...) e o servidor calcula o valor, confere e devolve o saldo.
-- Cada personagem é trazido do save uma única vez, na primeira vez que abre o jogo novo. Os saves de antes ficam em privado.saves_antes.
-- XP e nível continuam no save.

create table privado.saves_antes as select p.id personagem, p.dono, p.save, now() em from public.personagens p;
alter table privado.saves_antes add primary key (personagem);

-- ---------- números para ajustar o jogo ----------
-- multiplicadores gerais. Os de cada hunt ficam em privado.areas (gold_x, xp_x, drop_x). Valem na próxima vez que o jogador entra ou renova a hunt.
-- Preços: privado.precos_status, precos_pocao, precos_item. Chefes: privado.chefes e dificuldades_chefe
create table privado.balanco (chave text primary key, valor float8 not null check (valor >= 0), nota text not null);
insert into privado.balanco values ('gold', 1, 'Gold de todas as hunts'), ('xp', 1, 'XP de todas as hunts'), ('drop', 1, 'chance de item e de criatura rara em todas as hunts'),
  ('teste_aberto', 1, '1 = ADMIN pode dar Gold e itens. Passar para 0 no beta');
create function privado.bal(k text) returns float8 language sql stable set search_path = '' as $$ select b.valor from privado.balanco b where b.chave = k $$;
alter table privado.areas add column gold_x float8 not null default 1 check (gold_x >= 0), add column xp_x float8 not null default 1 check (xp_x >= 0), add column drop_x float8 not null default 1 check (drop_x > 0);
-- travados ao entrar na hunt, como o ritmo, para a agenda mostrada e o pagamento baterem
alter table public.relogios add column gold_x float8 not null default 1, add column xp_x float8 not null default 1, add column drop_x float8 not null default 1,
  add column forjas jsonb not null default '{}';                          -- Forja dos itens da caçada: { "número": [nível, Gold gasto] }

-- ---------- carteira ----------
create table privado.ouro (
  personagem uuid primary key references public.personagens (id) on delete cascade,
  gold bigint not null default 0 check (gold between 0 and 9000000000000000),
  pontos jsonb not null default '{}',                                     -- Status
  vestidos text[] not null default '{}',                                  -- s123 = caiu na caçada, m<uuid> = registro do Mercado, v12 = veio do save
  eco jsonb,                                                              -- { sala, gold }
  po boolean not null default false, escama boolean not null default false,
  desafios text[] not null default '{}', caixas text[] not null default '{}',
  dia jsonb not null default '{}',                                        -- { dia, pagas: [0,1,2], bau }
  n bigint not null default 68719476736,                                  -- itens de chefe: números longe dos da caçada
  desde timestamptz not null default now()
);
create table privado.itens_antigos (
  personagem uuid not null references public.personagens (id) on delete cascade, num bigint not null,
  peca text not null, tier int not null check (tier between 1 and 13), raridade int not null check (raridade between 0 and 4),
  forja int not null default 0, gasto bigint not null default 0, atributos jsonb not null default '[]', primary key (personagem, num)
);
create table privado.chefes_vencidos (personagem uuid not null references public.personagens (id) on delete cascade, chefe text not null, dif int not null, semana date not null, primary key (personagem, chefe, dif, semana));
alter table public.vendas add column creditada boolean not null default false;   -- o Gold da venda já entrou na carteira
insert into privado.origens_gold values ('caixa', 1, true);

create function privado.mover_ouro(per uuid, p_valor bigint, p_origem text, p_item uuid default null) returns bigint language plpgsql set search_path = '' as $$
declare o privado.origens_gold; s bigint; h timestamptz;
begin
  select * into o from privado.origens_gold q where q.origem = p_origem;
  if o.origem is null then raise exception 'Origem desconhecida'; end if;
  if p_valor is null or p_valor = 0 or sign(p_valor) = -o.sinal then raise exception 'Valor inválido para esta origem'; end if;
  select q.gold into s from privado.ouro q where q.personagem = per for update;
  if s is null then raise exception 'Atualize o jogo para continuar'; end if;
  if s + p_valor < 0 then raise exception 'Gold insuficiente'; end if;
  p_valor := least(p_valor, 9000000000000000 - s); if p_valor = 0 then return s; end if;
  update privado.ouro q set gold = q.gold + p_valor where q.personagem = per returning q.gold into s;
  h := case when o.agrupa then date_trunc('hour', now()) end;
  insert into public.movimentos as m (personagem, motivo, gold, item, saldo, hora) values (per, p_origem, p_valor, p_item, s, h)
    on conflict (personagem, motivo, hora, teste) where hora is not null do update set gold = m.gold + excluded.gold, saldo = excluded.saldo, vezes = m.vezes + 1, em = now();
  return s;
end $$;

-- ---------- peças ----------
-- acha a peça pelo código que o jogo manda, só se for deste personagem
create function privado.peca(per uuid, ref text, out peca text, out t int, out r int, out forja int, out gasto bigint, out atributos jsonb) language plpgsql stable set search_path = '' as $$
declare c bigint; j jsonb; f jsonb;
begin
  if ref ~ '^s[0-9]{1,18}$' then
    c := substr(ref, 2)::bigint; select q.forjas -> c::text into f from public.relogios q where q.personagem = per and c = any (q.mochila);
    if not found then return; end if;
    j := privado.item_do_numero(per, c); peca := j ->> 'peca'; t := (j ->> 't')::int; r := (j ->> 'r')::int; forja := coalesce((f ->> 0)::int, 0); gasto := coalesce((f ->> 1)::bigint, 0); atributos := j -> 'atributos';
  elsif ref ~ '^m[0-9a-f-]{36}$' then
    select i.peca, i.tier, i.raridade, i.forja, i.gasto, i.atributos into peca, t, r, forja, gasto, atributos from public.itens i
      where i.id::text = substr(ref, 2) and i.personagem = per and i.valendo and i.peca <> 'anel' and not exists (select 1 from public.anuncios a where a.item = i.id);
  elsif ref ~ '^v[0-9]{1,15}$' then
    select i.peca, i.tier, i.raridade, i.forja, i.gasto, i.atributos into peca, t, r, forja, gasto, atributos from privado.itens_antigos i where i.personagem = per and i.num = substr(ref, 2)::bigint;
  end if;
end $$;
create function privado.gravar_forja(per uuid, ref text, p_n int, p_gasto bigint) returns void language plpgsql set search_path = '' as $$
begin
  if ref ~ '^s' then update public.relogios q set forjas = q.forjas || jsonb_build_object(substr(ref, 2), jsonb_build_array(p_n, p_gasto)) where q.personagem = per;
  elsif ref ~ '^m' then update public.itens i set forja = p_n, gasto = p_gasto where i.id::text = substr(ref, 2) and i.personagem = per;
  else update privado.itens_antigos i set forja = p_n, gasto = p_gasto where i.personagem = per and i.num = substr(ref, 2)::bigint; end if;
end $$;
create function privado.tirar_peca(per uuid, ref text) returns void language plpgsql set search_path = '' as $$
begin
  if ref ~ '^s' then update public.relogios q set mochila = array_remove(q.mochila, substr(ref, 2)::bigint), forjas = q.forjas - substr(ref, 2) where q.personagem = per;
  elsif ref ~ '^m' then delete from public.itens i where i.id::text = substr(ref, 2) and i.personagem = per;
  else delete from privado.itens_antigos i where i.personagem = per and i.num = substr(ref, 2)::bigint; end if;
end $$;

-- bônus de Gold (Stats.fragMult e Stats.luck em js/game.js), só com peças que o personagem tem mesmo, uma de cada tipo
create function privado.bonus_de_ouro(per uuid, out mult float8, out sorte float8) language plpgsql stable set search_path = '' as $$
declare w privado.ouro; frt int; frag int; luck int;
begin
  select * into w from privado.ouro x where x.personagem = per; frt := coalesce((w.pontos ->> 'frt')::int, 0);
  select coalesce(sum(q.f), 0), coalesce(sum(q.l), 0) into frag, luck from (select distinct on (p.peca) privado.atributo_do_item(jsonb_build_object('atributos', p.atributos, 'forja', p.forja), 'frag') f,
    privado.atributo_do_item(jsonb_build_object('atributos', p.atributos, 'forja', p.forja), 'luck') l from unnest(w.vestidos) v, privado.peca(per, v) p where p.peca is not null order by p.peca) q;
  mult := (1 + frt * .1) * case when w.po then 1.25 else 1 end * case when w.escama then 1.15 else 1 end * (1 + frag / 100.0);
  sorte := least(1, least(60, frt) * .01 + luck / 100.0);
end $$;

-- ---------- a caçada paga na carteira ----------
create or replace function privado.somar_ganho(a jsonb, b jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select case when a is null then b else jsonb_build_object('marca', a -> 'marca') || (select jsonb_object_agg(k, coalesce((a ->> k)::numeric, 0) + coalesce((b ->> k)::numeric, 0))
    from unnest(array['segundos', 'fechado', 'mortes', 'gold', 'xp', 'dourados', 'itens', 'vendidos', 'valor', 'ouro', 'ouro_fora']) k) end
$$;
create or replace function privado.acertar(per uuid, p_mortes int default 0, p_segundos int default 0, p_bonus float8 default 0) returns jsonb language plpgsql set search_path = '' as $$
declare
  r public.relogios; a privado.areas; pr public.progresso; med record; x record; b record; agora timestamptz := clock_timestamp(); lig float8; des float8; mor float8; gold float8; xpg float8; dour int := 0;
  novos bigint[] := '{}'; todos bigint[]; vendidos bigint[] := '{}'; valor bigint := 0; excesso int; ganho bigint; ouro bigint := 0; fora bigint := 0; sobra float8; carteira boolean;
begin
  select * into r from public.relogios q where q.personagem = per for update;
  if r.personagem is null or r.sala is null then return null; end if;
  carteira := exists (select 1 from privado.ouro o where o.personagem = per);
  select * into a from privado.areas q where q.sala = r.sala;
  lig := greatest(0, extract(epoch from least(agora, r.ate) - r.desde)); des := greatest(0, extract(epoch from agora - greatest(r.ate, r.desde)));
  if des < 60 then des := 0; end if; des := least(des, 43200);
  select m.gold * r.gold_x gold, m.xp * r.xp_x xp into med from privado.media_area(a, r.dif) m;
  mor := lig * r.ritmo / 60 + p_bonus; gold := mor * med.gold; xpg := (mor + des * r.ritmo / 120) * med.xp;
  for x in select * from privado.itens_de(per, a, r.n, r.falta, mor * r.drop_x) loop
    if x.cod is null then r.n := x.prox; r.falta := x.sobra; exit; end if;
    novos := novos || x.cod;
    if x.especial = 1 then gold := gold + med.gold * 2; dour := dour + 3; elsif x.especial = 2 then gold := gold + med.gold * 4; dour := dour + 30; end if;
  end loop;
  -- limite de segurança: quem aplica os 200 da mochila é o jogo, que avisa o que saiu (p_fora)
  todos := r.mochila || novos; excesso := privado.na_mochila(per) + cardinality(novos) - 500;
  if excesso > 0 then
    select array_agg(c), sum(privado.valor_do_numero(c)) into vendidos, valor from (select c from unnest(todos) c order by (c / 16) % 16, c % 16, (c / 256) % 16, c limit excesso) q;
    todos := array(select c from unnest(todos) with ordinality u(c, o) where c <> all (vendidos) order by o);
  end if;
  if carteira then                                                       -- com os bônus; a Sorte entra como média, e o Elite paga sem ela
    select * into b from privado.bonus_de_ouro(per);
    sobra := gold * b.mult * (1 + case when p_bonus > 0 then 0 else b.sorte end) + r.resto; ouro := floor(sobra); sobra := sobra - ouro; fora := floor(des * r.ritmo / 120 * med.gold * b.mult);
    if ouro > 0 then perform privado.mover_ouro(per, ouro, case when p_bonus > 0 then 'elite' else 'hunt' end); end if;
    if fora > 0 then perform privado.mover_ouro(per, fora, 'tempo fora'); end if;
    if coalesce(valor, 0) > 0 then perform privado.mover_ouro(per, valor, 'venda'); end if;
    gold := gold + des * r.ritmo / 120 * med.gold;
  else
    gold := gold + des * r.ritmo / 120 * med.gold + r.resto; sobra := gold - floor(gold); ganho := floor(gold)::bigint + coalesce(valor, 0);
    update public.carteiras c set gold = c.gold + ganho, atualizado_em = agora where c.personagem = per;
  end if;
  update public.relogios q set desde = agora, n = r.n, falta = r.falta, resto = sobra, mochila = todos where q.personagem = per;
  if dour > 0 then update public.carteiras c set dourados = c.dourados + dour, atualizado_em = agora where c.personagem = per; end if;
  select * into pr from public.progresso q where q.personagem = per for update;
  pr.xp := pr.xp + xpg::numeric;
  while pr.xp >= privado.xp_do_nivel(pr.nivel) and pr.nivel < 100000 loop pr.xp := pr.xp - privado.xp_do_nivel(pr.nivel); pr.nivel := pr.nivel + 1; end loop;
  update public.progresso q set nivel = pr.nivel, xp = pr.xp, atualizado_em = agora where q.personagem = per;
  if lig > 0 then
    insert into privado.ritmos as t (personagem, sala, dif, nivel, seg_jogo, mortes_jogo, seg_servidor, mortes_servidor)
    values (per, r.sala, r.dif, pr.nivel, least(greatest(coalesce(p_segundos, 0), 0), lig + 5)::int, case when p_segundos > 0 then least(greatest(coalesce(p_mortes, 0), 0), 20000) else 0 end, lig, mor - p_bonus)
    on conflict (personagem, sala, dif, dia) do update set nivel = excluded.nivel, seg_jogo = t.seg_jogo + excluded.seg_jogo, mortes_jogo = t.mortes_jogo + excluded.mortes_jogo,
      seg_servidor = t.seg_servidor + excluded.seg_servidor, mortes_servidor = t.mortes_servidor + excluded.mortes_servidor;
  end if;
  return jsonb_build_object('marca', r.desde, 'segundos', round(lig), 'fechado', round(des), 'mortes', round(mor), 'gold', floor(gold), 'xp', round(xpg), 'dourados', dour, 'itens', cardinality(novos),
    'vendidos', coalesce(cardinality(vendidos), 0), 'valor', coalesce(valor, 0), 'ouro', ouro, 'ouro_fora', fora);
end $$;

create or replace function privado.resposta_cacada(per uuid) returns jsonb language plpgsql stable set search_path = '' as $$
declare r public.relogios; a privado.areas; med record; dura float8; el jsonb := '[]'; n bigint; em timestamptz;
begin
  select * into r from public.relogios q where q.personagem = per; select * into a from privado.areas q where q.sala = r.sala;
  select m.gold * r.gold_x gold, m.xp * r.xp_x xp into med from privado.media_area(a, r.dif) m; dura := greatest(0, extract(epoch from r.ate - r.desde)); n := r.elite_n; em := r.elite_em;
  while em < r.ate loop el := el || jsonb_build_object('n', n, 'em', round(extract(epoch from em - r.desde), 1), 'dura', 40); n := n + 1; em := em + privado.espera_elite(per, n); end loop;
  return privado.estado_relogio(per) || jsonb_build_object('marca', r.desde, 'gold_mob', med.gold, 'dura', round(dura), 'ritmo', r.ritmo, 'gold_min', r.ritmo * med.gold, 'xp_min', r.ritmo * med.xp, 'elites', el,
    'saldo', (select o.gold from privado.ouro o where o.personagem = per),
    'agenda', coalesce((select jsonb_agg(jsonb_build_object('em', round((i.na_morte * 60 / r.ritmo / r.drop_x)::numeric, 1), 'esp', i.especial, 'item', privado.item_do_numero(per, i.cod)) order by i.na_morte)
      from privado.itens_de(per, a, r.n, r.falta, dura * r.ritmo * r.drop_x / 60) i where i.cod is not null), '[]'));
end $$;

create or replace function public.relogio_cacar(p_slot text, p_sala text, p_dif int, p_sessao uuid, p_mortes int default 0, p_segundos int default 0, p_fora bigint[] default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid; a privado.areas; niv int; g jsonb; r public.relogios; o uuid; ligado boolean; agora timestamptz;
begin
  if p_sessao is null or p_dif is null or p_dif not between 0 and 2 then raise exception 'Caçada inválida'; end if;
  select * into a from privado.areas q where q.sala = p_sala;
  if a.sala is null then raise exception 'Caçada inválida'; end if;
  per := privado.abrir_relogio(p_slot);
  g := privado.juntar_aberto(per, privado.acertar(per, p_mortes, p_segundos));
  -- com a carteira, quem tira o item vendido é a própria venda (public.ouro), para ele não sumir antes de ser pago
  if not exists (select 1 from privado.ouro q where q.personagem = per) then perform privado.tirar_itens(per, p_fora); end if;
  -- só no teste: o nível do save também vale, porque o do servidor ainda sobe sem os bônus de XP
  select greatest(q.nivel, p.nivel) into niv from public.progresso q join public.personagens p on p.id = q.personagem where p.id = per;
  if niv < (case p_dif when 0 then a.nivel else 56 * p_dif + 4 * a.ordem end) then raise exception 'Nível insuficiente para esta área'; end if;
  -- um personagem por conta de cada vez: o outro recebe o que já ganhou e para
  for o in select q.personagem from public.relogios q join public.personagens p on p.id = q.personagem where p.dono = auth.uid() and q.personagem <> per and q.sala is not null loop
    perform privado.acertar(o); update public.relogios q set sala = null where q.personagem = o;
  end loop;
  select * into r from public.relogios q where q.personagem = per; agora := clock_timestamp();
  ligado := r.sala is not null and r.ate >= agora;
  update public.relogios q set sala = p_sala, dif = p_dif, sessao = p_sessao, ritmo = privado.ritmo(a, p_dif, niv), desde = agora, ate = agora + interval '35 minutes',
    gold_x = privado.bal('gold') * a.gold_x, xp_x = privado.bal('xp') * a.xp_x, drop_x = greatest(.0001, privado.bal('drop') * a.drop_x) where q.personagem = per;
  -- começou a caçar agora: o primeiro Elite ainda espera o intervalo inteiro. Já estava caçando: segue a sequência
  if ligado then perform privado.andar_elite(per); else update public.relogios q set elite_n = q.elite_n + 1, elite_em = agora + privado.espera_elite(per, q.elite_n + 1) where q.personagem = per; end if;
  return privado.resposta_cacada(per) || jsonb_build_object('ganho', g);
end $$;

-- igual à de antes; só separa os itens do Elite dos itens de chefe, que têm números muito maiores
create or replace function public.relogio_elite(p_slot text, p_sessao uuid, p_elite bigint, p_mortes int default 0, p_segundos int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.abrir_relogio(p_slot); r public.relogios; g jsonb; b jsonb; bonus float8; antes bigint;
begin
  select * into r from public.relogios q where q.personagem = per;
  if r.sala is null or r.sessao is distinct from p_sessao or r.ate < clock_timestamp() then raise exception 'A caçada não está valendo'; end if;
  perform privado.andar_elite(per); select * into r from public.relogios q where q.personagem = per;
  if p_elite is distinct from r.elite_n or clock_timestamp() < r.elite_em + interval '2 seconds' then raise exception 'Este Elite não está mais aqui'; end if;
  g := privado.juntar_aberto(per, privado.acertar(per, p_mortes, p_segundos)); select q.n into antes from public.relogios q where q.personagem = per;
  bonus := .15 * extract(epoch from privado.espera_elite(per, r.elite_n)) * r.ritmo / 60;
  b := privado.acertar(per, 0, 0, bonus);
  update public.relogios q set elite_n = q.elite_n + 1, elite_em = q.elite_em + privado.espera_elite(per, q.elite_n + 1), ate = q.desde + interval '35 minutes' where q.personagem = per;
  return privado.resposta_cacada(per) || jsonb_build_object('ganho', g, 'elite', b || jsonb_build_object('caiu', coalesce((select jsonb_agg(privado.item_do_numero(per, c)) from public.relogios q, unnest(q.mochila) c
    where q.personagem = per and c / 65536 >= antes and c / 65536 < 68719476736), '[]')));
end $$;

-- ---------- trazer o personagem do save, uma vez só ----------
create function privado.num(j jsonb) returns numeric language sql immutable set search_path = '' as $$ select case when jsonb_typeof(j) = 'number' then greatest(0, (j #>> '{}')::numeric) else 0 end $$;
create function privado.trazer_do_save(per uuid) returns boolean language plpgsql set search_path = '' as $$
declare s jsonb; g numeric; ab jsonb; it jsonb; k text; v jsonb; hoje text := to_char(now() at time zone 'America/Sao_Paulo', 'FMYYYY-FMMM-FMDD'); sem date := date_trunc('week', now() at time zone 'America/Sao_Paulo')::date; d int; pg jsonb; ref text; vest text[] := '{}'; x record; receb bigint;
begin
  if exists (select 1 from privado.ouro o where o.personagem = per) then return false; end if;
  perform privado.acertar_no_meio(per);                                  -- fecha a conta da caçada como era antes
  select p.save into s from public.personagens p where p.id = per; select q.aberto into ab from public.relogios q where q.personagem = per;
  g := floor(least(privado.num(s -> 'frags'), 9000000000000000));
  insert into privado.ouro (personagem, pontos, po, escama, desafios, eco, dia) values (per,
    coalesce((select jsonb_object_agg(p.atributo, least(cardinality(p.custos), floor(privado.num(s -> 'attr' -> p.atributo)))::int) from privado.precos_status p), '{}'),
    coalesce(s #>> '{items,po}', '') = 'true', coalesce(s #>> '{items,escama}', '') = 'true',
    coalesce((select array_agg(q) from jsonb_object_keys(case when jsonb_typeof(s -> 'challenges') = 'object' then s -> 'challenges' else '{}' end) q), '{}'),
    case when privado.num(s #> '{echo,frags}') >= 1 then jsonb_build_object('sala', s #> '{echo,room}', 'gold', floor(least(privado.num(s #> '{echo,frags}'), 9000000000000000))) end,
    case when s #>> '{daily,key}' = hoje and jsonb_typeof(s #> '{daily,tasks}') = 'array' then jsonb_build_object('dia', hoje, 'bau', coalesce(s #> '{daily,bonus}' = 'true', false),
      'pagas', (select coalesce(jsonb_agg(o - 1), '[]') from jsonb_array_elements(s #> '{daily,tasks}') with ordinality t(q, o) where q -> 'claimed' = 'true')) else '{}' end);
  -- peças: as do servidor só trazem a Forja; as que nasceram no jogo ganham registro
  for it in select e.value from jsonb_each(case when jsonb_typeof(s #> '{gear,equip}') = 'object' then s #> '{gear,equip}' else '{}' end) e union all select b from jsonb_array_elements(case when jsonb_typeof(s #> '{gear,bag}') = 'array' then s #> '{gear,bag}' else '[]' end) b loop
    if jsonb_typeof(it) <> 'object' or jsonb_typeof(it -> 'main') is distinct from 'object' then continue; end if;
    ref := case when it ? 'sv' then 's' || (it ->> 'sv') when it ? 'mk' then 'm' || (it ->> 'mk') else 'v' || (it ->> 'id') end;
    if ref ~ '^v[0-9]{1,15}$' and privado.num(it -> 't') between 1 and 13 and privado.num(it -> 'r') <= 4 then
      insert into privado.itens_antigos (personagem, num, peca, tier, raridade, atributos) values (per, substr(ref, 2)::bigint, it ->> 'slot', floor(privado.num(it -> 't')), floor(privado.num(it -> 'r')),
        jsonb_build_array(it -> 'main') || case when jsonb_typeof(it -> 'aff') = 'array' then it -> 'aff' else '[]' end) on conflict do nothing;
    end if;
    select * into x from privado.peca(per, ref);
    if x.peca is null then continue; end if;
    if privado.num(it -> 'up') >= 1 then perform privado.gravar_forja(per, ref, least(12, floor(privado.num(it -> 'up')))::int, floor(least(privado.num(it -> 'spent'), 1000000000000))::bigint); end if;
    if s #> array['gear', 'equip', x.peca] = it then vest := vest || ref; end if;
  end loop;
  update privado.ouro o set vestidos = vest where o.personagem = per;
  -- chefes: a semana de agora impede receber de novo; as antigas liberam as dificuldades
  for k, d in select c.chefe, z.dif from privado.chefes c, privado.dificuldades_chefe z loop
    ref := k || (array['', '@dificil', '@extreme'])[d + 1];
    if coalesce(s #> array['weekly', 'done', ref] = 'true', false) and s #>> '{weekly,key}' = to_char(sem, 'YYYY-MM-DD') then insert into privado.chefes_vencidos values (per, k, d, sem) on conflict do nothing; end if;
    if privado.num(case when d = 0 then s #> array['bossKills', k] else s #> array['bossKillsD', ref] end) >= 1 then insert into privado.chefes_vencidos values (per, k, d, date '2026-01-05') on conflict do nothing; end if;
  end loop;
  -- saldo: o do save, mais a caçada que ele ainda não tinha recebido, menos compras não descontadas, mais vendas não recebidas
  pg := case when jsonb_typeof(s #> '{mk,pg}') = 'array' then s #> '{mk,pg}' else '[]' end;
  select coalesce(sum(q.preco - q.taxa), 0) into receb from public.vendas q where q.vendedor = per and q.valendo and q.moeda = 'gold' and not q.recebido and not q.creditada and not pg @> to_jsonb(q.id);
  g := g + receb - coalesce((select sum(q.preco) from public.vendas q where q.comprador = per and q.valendo and q.moeda = 'gold' and not q.creditada and not pg @> to_jsonb(q.id)
    and exists (select 1 from public.itens i where i.id = q.item and i.personagem = per)), 0);
  g := g + floor(greatest(0, coalesce((ab ->> 'gold')::numeric, 0) - case when s #>> '{sv,marca}' = ab ->> 'marca' then privado.num(s #> '{sv,gold}') else 0 end) * (select b.mult::numeric from privado.bonus_de_ouro(per) b));
  update public.vendas q set creditada = true, recebido = true where q.vendedor = per and q.valendo and q.moeda = 'gold';
  if g >= 1 then perform privado.mover_ouro(per, least(g, 9000000000000000)::bigint, 'saldo inicial'); end if;
  update public.relogios q set resto = 0 where q.personagem = per;
  return true;
end $$;

-- ---------- o que o jogo chama ----------
create function privado.estado_ouro(per uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('saldo', o.gold, 'pontos', o.pontos, 'eco', o.eco,
    'forjas', coalesce((select jsonb_object_agg('s' || f.key, f.value) from public.relogios q, jsonb_each(q.forjas) f where q.personagem = per), '{}')
      || coalesce((select jsonb_object_agg('m' || i.id, jsonb_build_array(i.forja, i.gasto)) from public.itens i where i.personagem = per and i.valendo and i.forja > 0), '{}')
      || coalesce((select jsonb_object_agg('v' || i.num, jsonb_build_array(i.forja, i.gasto)) from privado.itens_antigos i where i.personagem = per and i.forja > 0), '{}'))
  from privado.ouro o where o.personagem = per
$$;

-- uma ação. Devolve o que o jogo precisa saber; recusa = erro, e só esta ação volta atrás
create function privado.agir(per uuid, i jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare tp text := i ->> 'tipo'; k text := i ->> 'id'; w privado.ouro; n int := 1; feito int := 0; custo bigint := 0; pr bigint[]; preco bigint; tem int; p record; v text; c privado.chefes; d privado.dificuldades_chefe; niv int; teto numeric; num bigint; cod bigint;
  a privado.areas; med record; b record; hoje text := to_char(now() at time zone 'America/Sao_Paulo', 'FMYYYY-FMMM-FMDD'); dd jsonb; sem date := date_trunc('week', now() at time zone 'America/Sao_Paulo')::date; hora float8; r jsonb;
begin
  select * into w from privado.ouro o where o.personagem = per for update;
  if tp in ('status', 'poção', 'forja') then
    if coalesce(i ->> 'n', '') !~ '^[0-9]{1,6}$' or (i ->> 'n')::int < 1 then raise exception 'Quantidade inválida'; end if; n := (i ->> 'n')::int;
  end if;
  if tp = 'status' then
    select x.custos into pr from privado.precos_status x where x.atributo = k; if pr is null then raise exception 'Atributo desconhecido'; end if;
    tem := coalesce((w.pontos ->> k)::int, 0);
    while feito < n and tem + feito < cardinality(pr) and custo + pr[tem + feito + 1] <= w.gold loop custo := custo + pr[tem + feito + 1]; feito := feito + 1; end loop;
    if feito > 0 then perform privado.mover_ouro(per, -custo, 'status'); update privado.ouro o set pontos = o.pontos || jsonb_build_object(k, tem + feito) where o.personagem = per; end if;
    return jsonb_build_object('feito', feito, 'custo', custo);
  elsif tp = 'poção' then
    select x.custo into preco from privado.precos_pocao x where x.id = k; if preco is null then raise exception 'Poção desconhecida'; end if;
    feito := least(n, w.gold / preco)::int; if feito > 0 then perform privado.mover_ouro(per, -feito * preco, 'poção'); end if;
    return jsonb_build_object('feito', feito, 'custo', feito * preco);
  elsif tp = 'forja' then
    select * into p from privado.peca(per, k); if p.peca is null then raise exception 'Este item não está mais com você'; end if;
    select x.custos into pr from privado.precos_item x where x.tier = p.t and x.raridade = p.r;
    while feito < n and p.forja + feito < cardinality(pr) and custo + pr[p.forja + feito + 1] <= w.gold loop custo := custo + pr[p.forja + feito + 1]; feito := feito + 1; end loop;
    if feito > 0 then perform privado.mover_ouro(per, -custo, 'forja'); perform privado.gravar_forja(per, k, p.forja + feito, p.gasto + custo); end if;
    return jsonb_build_object('feito', feito, 'custo', custo, 'forja', p.forja + feito, 'gasto', p.gasto + custo);
  elsif tp in ('venda', 'fora') then                                     -- fora = descartado, sem receber
    if jsonb_typeof(i -> 'ids') is distinct from 'array' or jsonb_array_length(i -> 'ids') not between 1 and 1000 then raise exception 'Lista de venda inválida'; end if;
    for v in select distinct q from jsonb_array_elements_text(i -> 'ids') q loop
      select * into p from privado.peca(per, v); if p.peca is null then continue; end if;
      select custo + x.valor + round(p.gasto / 2.0) into custo from privado.precos_item x where x.tier = p.t and x.raridade = p.r;
      perform privado.tirar_peca(per, v); feito := feito + 1;
    end loop;
    if tp = 'venda' and custo > 0 then perform privado.mover_ouro(per, custo, 'venda'); end if;
    return jsonb_build_object('feito', feito, 'custo', case when tp = 'venda' then -custo else 0 end);
  elsif tp = 'vestidos' then
    if jsonb_typeof(i -> 'ids') is distinct from 'array' or jsonb_array_length(i -> 'ids') > 12 then raise exception 'Lista inválida'; end if;
    update privado.ouro o set vestidos = array(select distinct q from jsonb_array_elements_text(i -> 'ids') q) where o.personagem = per; return '{}';
  elsif tp = 'morte' then                                                -- o Gold todo vai para o eco. Eco de outra área se perde
    if not exists (select 1 from privado.areas q where q.sala = k) then raise exception 'Área desconhecida'; end if;
    if w.gold > 0 then
      perform privado.mover_ouro(per, -w.gold, 'morte');
      update privado.ouro o set eco = jsonb_build_object('sala', k, 'gold', w.gold + case when w.eco ->> 'sala' = k then (w.eco ->> 'gold')::bigint else 0 end) where o.personagem = per;
    end if;
    return jsonb_build_object('custo', w.gold);
  elsif tp = 'eco' then
    if w.eco is null or w.eco ->> 'sala' is distinct from k then raise exception 'Nenhum eco para recuperar aqui'; end if;
    perform privado.mover_ouro(per, (w.eco ->> 'gold')::bigint, 'eco'); update privado.ouro o set eco = null where o.personagem = per;
    return jsonb_build_object('custo', -(w.eco ->> 'gold')::bigint);
  elsif tp in ('tarefa', 'baú') then                                     -- 3 tarefas e 1 baú por dia; o prêmio não passa do que o nível permite
    dd := case when w.dia ->> 'dia' = hoje then w.dia else jsonb_build_object('dia', hoje, 'pagas', '[]'::jsonb, 'bau', false) end;
    select x.nivel into niv from public.personagens x where x.id = per; select * into a from privado.areas q where q.nivel <= niv order by q.ordem desc limit 1;
    select * into med from privado.media_area(a, 0); select * into b from privado.bonus_de_ouro(per); hora := privado.ritmo(a, 0, niv) * 60 * med.gold * b.mult * (1 + b.sorte) * privado.bal('gold') * a.gold_x;
    if tp = 'tarefa' then
      if coalesce(k, '') !~ '^[0-2]$' or dd -> 'pagas' @> to_jsonb(k::int) then raise exception 'Esta tarefa já foi paga hoje'; end if;
      custo := least(floor(privado.num(i -> 'v')), greatest(50, ceil(hora * 1.5)))::bigint; dd := jsonb_set(dd, '{pagas}', dd -> 'pagas' || to_jsonb(k::int));
    else
      if (dd ->> 'bau')::boolean or jsonb_array_length(dd -> 'pagas') < 3 then raise exception 'O baú de hoje ainda não pode ser aberto'; end if;
      custo := least(floor(privado.num(i -> 'v')), greatest(100, ceil(hora * 3)))::bigint; dd := dd || '{"bau": true}';
    end if;
    if custo > 0 then perform privado.mover_ouro(per, custo, 'tarefa'); end if; update privado.ouro o set dia = dd where o.personagem = per;
    return jsonb_build_object('custo', -custo);
  elsif tp = 'caixa' then                                                -- só a Copa das Árvores tem caixas, uma vez cada
    select * into a from privado.areas q where q.caixas > 0 and starts_with(k, q.sala);
    if a.sala is null or k = any (w.caixas) or cardinality(w.caixas) >= a.caixas then raise exception 'Caixa já aberta'; end if;
    custo := round(5 * 1.7 ^ (a.tier - 1)); perform privado.mover_ouro(per, custo, 'caixa'); update privado.ouro o set caixas = o.caixas || k where o.personagem = per;
    return jsonb_build_object('custo', -custo);
  elsif tp = 'venci' then
    select * into c from privado.chefes x where x.chefe = k; select * into d from privado.dificuldades_chefe x where x.dif::text = i ->> 'dif';
    if c.chefe is null or d.dif is null then raise exception 'Chefe desconhecido'; end if;
    if d.dif > 0 and not exists (select 1 from privado.chefes_vencidos x where x.personagem = per and x.chefe = k and x.dif = d.dif - 1) then raise exception 'Vença a dificuldade anterior primeiro'; end if;
    if exists (select 1 from privado.chefes_vencidos x where x.personagem = per and x.chefe = k and x.dif = d.dif and x.semana = sem) then raise exception 'Este chefe já foi derrotado esta semana'; end if;
    -- a força que o servidor conhece, com folga grande (40 golpes por segundo), tem de vencer em 3 minutos
    select x.nivel into niv from public.personagens x where x.id = per;
    select (6 + 2 * coalesce((w.pontos ->> 'for')::int, 0) + floor(niv * .8) + coalesce(sum(q.d), 0)) * (1 + (coalesce(sum(q.g + q.h), 0) + 2 * coalesce((w.pontos ->> 'esp')::int, 0)) / 100.0) * 40 into teto from (
      select privado.atributo_do_item(j, 'dmg') d, privado.atributo_do_item(j, 'golpe') g, privado.atributo_do_item(j, 'hab') h from unnest(w.vestidos) q, privado.peca(per, q) z, lateral (select jsonb_build_object('atributos', z.atributos, 'forja', z.forja) j) y where z.peca is not null) q;
    if c.vida * d.vida / teto > 180 then raise exception 'Força insuficiente para este chefe'; end if;
    insert into privado.chefes_vencidos values (per, k, d.dif, sem);
    custo := c.gold * d.premio; perform privado.mover_ouro(per, custo, 'chefe');
    for v in select distinct q from jsonb_array_elements_text(case when jsonb_typeof(i -> 'desafios') = 'array' then i -> 'desafios' else '[]' end) q loop
      if v not in ('fast', 'nohit', 'noheal') or k || '_' || v = any (w.desafios) then continue; end if;
      preco := round(c.gold * case v when 'fast' then .5 when 'nohit' then .75 else .4 end); perform privado.mover_ouro(per, preco, 'desafio'); custo := custo + preco;
      update privado.ouro o set desafios = o.desafios || (k || '_' || v) where o.personagem = per;
    end loop;
    update privado.ouro o set n = o.n + 1, po = o.po or k = 'rainha', escama = o.escama or k = 'tarasca' where o.personagem = per returning o.n - 1 into num;
    cod := num * 65536 + 4096 + c.tier * 256 + privado.raridade_de(privado.fracao(privado.sorteio(per, num, 0), 2), d.minima, d.sorte) * 16;
    update public.relogios q set mochila = q.mochila || cod where q.personagem = per;
    return jsonb_build_object('custo', -custo, 'item', privado.item_do_numero(per, cod));
  elsif tp in ('admin', 'cria') then
    if privado.bal('teste_aberto') < 1 then raise exception 'O ADMIN está fechado'; end if;
    if tp = 'admin' then
      custo := floor(least(privado.num(i -> 'v'), 1000000000000000))::bigint; if custo > 0 then perform privado.mover_ouro(per, custo, 'admin'); end if;
      return jsonb_build_object('custo', -custo);
    end if;
    if k !~ '^v[0-9]{1,15}$' or jsonb_typeof(i -> 'atributos') is distinct from 'array' or jsonb_array_length(i -> 'atributos') > 6 or privado.num(i -> 'forja') > 12 then raise exception 'Item inválido'; end if;
    insert into privado.itens_antigos values (per, substr(k, 2)::bigint, i ->> 'peca', (i ->> 't')::int, (i ->> 'r')::int, floor(privado.num(i -> 'forja'))::int, 0, i -> 'atributos') on conflict do nothing;
    return '{}';
  end if;
  raise exception 'Ação desconhecida';
end $$;

-- abre a carteira (trazendo do save na primeira vez) e faz as ações em ordem. Cada uma tem número único: repetir não faz de novo
create function public.ouro(p_slot text, p_acoes jsonb default '[]') returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.abrir_relogio(p_slot); novo boolean; i jsonb; r jsonb; todas jsonb := '[]'; q privado.pedidos; u uuid; corpo text;
begin
  if jsonb_typeof(p_acoes) is distinct from 'array' or jsonb_array_length(p_acoes) > 200 then raise exception 'Lista inválida'; end if;
  novo := privado.trazer_do_save(per);
  if not novo then perform privado.acertar_no_meio(per); end if;         -- a caçada até aqui é paga antes, com os bônus que valiam
  if not novo then for i in select * from jsonb_array_elements(p_acoes) loop
    u := null; begin
      u := (i ->> 'u')::uuid; if u is null then raise exception 'Ação sem número'; end if; corpo := md5((i - 'u')::text);
      select * into q from privado.pedidos x where x.personagem = per and x.numero = u;
      if q.numero is not null then
        r := case when q.corpo = corpo then q.resposta || '{"repetido": true}' else '{"erro": "Este número já foi usado"}' end;
      else
        r := privado.agir(per, i); insert into privado.pedidos (personagem, numero, corpo, resposta) values (per, u, corpo, r);
      end if;
    exception when others then r := jsonb_build_object('erro', case when sqlstate = 'P0001' then sqlerrm else 'Ação inválida' end); end;
    todas := todas || (r || jsonb_build_object('u', i ->> 'u'));
  end loop; end if;
  delete from privado.pedidos x where x.personagem = per and x.em < now() - interval '30 days';
  return privado.estado_ouro(per) || jsonb_build_object('novo', novo, 'feitas', todas);
end $$;

-- ---------- Mercado: o Gold sai de um e entra no outro na mesma operação ----------
create or replace function public.mercado_comprar(p_slot text, p_anuncio uuid, p_moeda text, p_preco bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.abrir_relogio(p_slot); eu uuid := auth.uid(); a public.anuncios; dono_v uuid; it public.itens; taxa bigint; pago boolean := false;
begin
  if p_moeda = 'gold' then
    if not exists (select 1 from privado.ouro o where o.personagem = per) then raise exception 'Atualize o jogo para comprar em Gold'; end if;
    perform privado.acertar_no_meio(per);
  end if;
  perform pg_advisory_xact_lock(20261227);                                    -- uma compra de cada vez
  select * into a from public.anuncios x where x.id = p_anuncio for update;
  if a.id is null then raise exception 'Este item já foi vendido ou retirado'; end if;
  if a.moeda is distinct from p_moeda or a.preco is distinct from p_preco then raise exception 'O preço mudou. Confira de novo.'; end if;
  select p.dono into dono_v from public.personagens p where p.id = a.vendedor;
  if dono_v = eu then raise exception 'Este anúncio é da sua própria conta'; end if;
  select * into it from public.itens i where i.id = a.item and i.valendo for update;
  if it.id is null then raise exception 'Este item já foi vendido ou retirado'; end if;
  taxa := (a.preco + 9) / 10;                                                 -- 10%, arredondada para cima
  if a.moeda = 'rubi' then
    perform privado.mover_rubi(eu, -a.preco, 'compra no mercado', it.id);
    perform privado.mover_rubi(dono_v, a.preco - taxa, 'venda no mercado', it.id);
  else
    perform privado.mover_ouro(per, -a.preco, 'mercado compra', it.id);
    pago := exists (select 1 from privado.ouro o where o.personagem = a.vendedor);  -- vendedor que ainda não abriu o jogo novo recebe quando abrir
    if pago and a.preco > taxa then perform privado.mover_ouro(a.vendedor, a.preco - taxa, 'mercado venda', it.id); end if;
  end if;
  update public.itens set personagem = per where id = it.id;
  delete from public.anuncios x where x.id = a.id;
  insert into public.vendas (item, vendedor, comprador, dados, moeda, preco, taxa, valendo, recebido, creditada) values (it.id, a.vendedor, per, privado.item_json(it), a.moeda, a.preco, taxa, true, a.moeda = 'rubi', pago);
  return privado.item_json(it);
end $$;

-- a Forja do item anunciado agora é a do servidor; p_forja e p_gasto só valem para quem ainda não tem a carteira
create or replace function public.mercado_anunciar(p_slot text, p_item text, p_moeda text, p_preco bigint, p_forja int, p_gasto bigint) returns uuid language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.abrir_relogio(p_slot); num bigint; reg uuid; j jsonb; f jsonb; tem boolean := exists (select 1 from privado.ouro o where o.personagem = per);
begin
  if p_moeda is null or p_moeda not in ('gold', 'rubi') then raise exception 'Moeda inválida'; end if;
  if p_preco is null or p_preco not between 2 and 1000000000000 then raise exception 'Preço inválido'; end if;
  if p_forja is null or p_forja not between 0 and 12 or p_gasto is null or p_gasto < 0 then raise exception 'Item inválido'; end if;
  if (select count(*) from public.anuncios a where a.vendedor = per) >= 20 then raise exception 'Limite de 20 anúncios por personagem'; end if;
  if p_item ~ '^[0-9]{1,18}$' then
    num := p_item::bigint; perform privado.acertar_no_meio(per);                   -- paga o tempo: o item pode ter acabado de cair
    if tem then select q.forjas -> p_item into f from public.relogios q where q.personagem = per; p_forja := coalesce((f ->> 0)::int, 0); p_gasto := coalesce((f ->> 1)::bigint, 0); end if;
    update public.relogios q set mochila = array_remove(q.mochila, num), forjas = q.forjas - p_item where q.personagem = per and num = any (q.mochila);
    if not found then raise exception 'Este item não está mais com você'; end if;
    j := privado.item_do_numero(per, num);
    insert into public.itens (personagem, peca, classe, raridade, tier, atributos, forja, gasto, origem, valendo)
    values (per, j ->> 'peca', j ->> 'classe', (j ->> 'r')::int, (j ->> 't')::int, j -> 'atributos', p_forja, p_gasto, 'caçada', true) returning id into reg;
  elsif p_item ~ '^a[0-9]{1,17}$' then                                    -- anel invocado
    num := substr(p_item, 2)::bigint;
    update privado.aneis q set bolsa = array_remove(q.bolsa, num) where q.personagem = per and num = any (q.bolsa);
    if not found then raise exception 'Este item não está mais com você'; end if;
    insert into public.itens (personagem, peca, elemento, raridade, numero, origem, valendo)
    values (per, 'anel', privado.elemento_do_anel(num), num % 4, num, 'invocação', true) returning id into reg;
  else
    update public.itens i set forja = case when tem then i.forja else p_forja end, gasto = case when tem then i.gasto else p_gasto end where i.id::text = p_item and i.personagem = per and i.valendo returning i.id into reg;
    if reg is null then raise exception 'Este item não está mais com você'; end if;
    if exists (select 1 from public.anuncios a where a.item = reg) then raise exception 'Este item já está anunciado'; end if;
  end if;
  insert into public.anuncios (item, vendedor, moeda, preco) values (reg, per, p_moeda, p_preco);
  return reg;
end $$;

-- a janela de teste do ADMIN saiu do jogo: as funções dela ficam no banco, sem ninguém poder chamar
do $$ declare f regprocedure; begin for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'carteira\_teste%' loop
  execute format('revoke execute on function %s from public, anon, authenticated', f); end loop; end $$;
revoke execute on all functions in schema privado from public, anon, authenticated;
revoke all on privado.saves_antes, privado.balanco, privado.ouro, privado.itens_antigos, privado.chefes_vencidos from public, anon, authenticated;
revoke execute on function public.ouro(text, jsonb) from public, anon;
grant execute on function public.ouro(text, jsonb) to authenticated;
