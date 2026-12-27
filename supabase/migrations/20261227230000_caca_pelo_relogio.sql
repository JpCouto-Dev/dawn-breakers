-- Caçada pelo relógio do servidor, em teste (pedido do Sato, 2026-12-27). O jogo só diz em que hunt está. O servidor mede o tempo,
-- calcula monstros, Gold, XP e itens, e manda antes a agenda dos próximos itens, para eles caírem na hora na tela.
-- O item da mochila é só um número (8 bytes): com a chave secreta, o servidor remonta a peça inteira. O save do jogador não muda,
-- e tudo isto será apagado no reset do beta. Ainda sem bônus de Status e itens, chefes e bônus de jogar na mão.

-- sai o modelo anterior (o jogo informava as mortes a cada minuto)
drop function public.cacada_avisar(text, uuid, text, int, int, int[], numeric, numeric, int, int[]);
drop function public.cacada_ver(text);
drop function privado.limitar_mochila(uuid);

-- a chave dos sorteios. Se ela se perder ou mudar, os itens já caídos mudam: nunca apagar nem trocar esta linha
create table privado.chave (id boolean primary key default true check (id), valor bytea not null);
insert into privado.chave (valor) values (sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')));

-- monstros de cada mapa por tipo (js/rooms.js): 1 crawler, 2 flyer, 3 hopper, 4 wasp, 5 golem
alter table privado.areas add column mix int[] not null default '{1,1,1,1,1}';
update privado.areas a set mix = v.m from (values ('clareira', '{2,1,0,0,0}'::int[]), ('trilha', '{2,2,0,0,0}'), ('santuario', '{2,1,0,0,0}'), ('abismo', '{2,2,0,0,0}'),
  ('covil', '{2,2,0,0,0}'), ('copa', '{2,2,0,0,0}'), ('ventos', '{1,2,2,0,0}'), ('ruinas', '{1,0,2,2,0}'), ('cristal', '{0,1,2,1,1}'), ('pantano', '{1,1,1,1,1}'),
  ('ambar', '{1,0,1,2,1}'), ('cidadela', '{0,1,1,1,2}'), ('trono', '{0,0,1,2,2}')) v(s, m) where a.sala = v.s;

create table public.relogios (
  personagem uuid primary key references public.personagens (id) on delete cascade,
  sala text, dif smallint not null default 0,                           -- sala vazia = parado
  ritmo float8 not null default 0,                                      -- monstros por minuto, travado até a próxima agenda
  desde timestamptz not null default now(),                             -- até aqui já foi pago
  ate timestamptz not null default now(),                               -- fim da agenda; depois disso conta como jogo fechado
  sessao uuid,                                                          -- a aba que está jogando
  n bigint not null default 1,                                          -- número do próximo item
  falta float8 not null,                                                -- quanto falta caçar para ele cair
  resto float8 not null default 0,                                      -- fração de Gold que ainda não foi paga
  mochila bigint[] not null default '{}'                                -- cada item: número, regra, tier, raridade e Forja num bigint só
);
alter table public.relogios enable row level security;
revoke all on public.relogios from public, anon, authenticated;

-- só para comparar: monstros por minuto que o jogo viu e que o servidor calculou, por dia
create table privado.ritmos (
  personagem uuid not null references public.personagens (id) on delete cascade, sala text not null, dif smallint not null, dia date not null default current_date,
  nivel int not null, seg_jogo bigint not null default 0, mortes_jogo bigint not null default 0, seg_servidor float8 not null default 0, mortes_servidor float8 not null default 0,
  primary key (personagem, sala, dif, dia)
);

-- ---------- sorteio com a chave ----------
create function privado.sorteio(per uuid, p_n bigint, p_bloco int) returns bytea language sql stable set search_path = '' as $$
  select sha256(c.valor || sha256(c.valor || convert_to(per::text || ':' || p_n || ':' || p_bloco, 'UTF8'))) from privado.chave c
$$;
-- de 0 a menos de 1, tirado de 3 bytes do sorteio (i de 0 a 9)
create function privado.fracao(h bytea, i int) returns float8 language sql immutable set search_path = '' as $$
  select (get_byte(h, i * 3) * 65536 + get_byte(h, i * 3 + 1) * 256 + get_byte(h, i * 3 + 2)) / 16777216.0::float8
$$;
create function privado.falta_do_item(per uuid, p_n bigint) returns float8 language sql stable set search_path = '' as $$
  select -ln(1 - privado.fracao(privado.sorteio(per, p_n, 0), 0))
$$;
-- chance de um monstro soltar item: criatura rara sempre solta, monstro comum 1 em 120
create function privado.chance_item(p_raras numeric) returns float8 language sql immutable set search_path = '' as $$
  select (2.0 / 300 * p_raras + (1 - 2.0 / 300 * p_raras) / 120)::float8
$$;
create function privado.raridade_de(u float8, p_min int, p_sorte float8) returns int language plpgsql immutable set search_path = '' as $$
declare chance float8[] := array[60, 28, 9, 2.6, 0.4]; total float8 := 0; x float8;
begin
  for i in p_min..4 loop total := total + chance[i + 1] * p_sorte ^ i; end loop;
  x := u * total;
  for i in p_min..4 loop x := x - chance[i + 1] * p_sorte ^ i; if x < 0 then return i; end if; end loop;
  return 4;
end $$;

-- o número guardado: item * 65536 + regra * 4096 + tier * 256 + raridade * 16 + Forja
-- REGRA 1. Se a conta dos atributos ou das peças mudar, criar a regra 2 e deixar esta como está, senão os itens antigos mudam
create function privado.item_do_numero(per uuid, cod bigint) returns jsonb language plpgsql stable set search_path = '' as $$
declare
  num bigint := cod / 65536; t int := (cod / 256) % 16; r int := (cod / 16) % 16; h bytea := privado.sorteio(per, num, 0); hb bytea := privado.sorteio(per, num, 1); hv bytea := privado.sorteio(per, num, 2);
  peca text := (array['arma', 'armadura', 'escudo', 'capa', 'elmo', 'calca', 'bota', 'luva'])[1 + floor(privado.fracao(h, 3) * 8)::int];
  m numeric := (array[1.0, 1.4, 1.9, 2.6, 3.6])[r + 1] * case when peca in ('elmo', 'calca', 'bota', 'luva') then .5 else 1 end;
  principal text := case peca when 'arma' then 'dmg' when 'luva' then 'golpe' when 'armadura' then 'hp' when 'elmo' then 'def' when 'calca' then 'hp' when 'escudo' then 'block' when 'capa' then 'xp' when 'bota' then 'hab' end;
  lista jsonb := jsonb_build_array(jsonb_build_object('k', principal, 'v', greatest(1, privado.valor_atributo(principal, t, m)))); k text; v int; i int := 0;
begin
  if (cod / 4096) % 16 <> 1 then raise exception 'Regra de item desconhecida'; end if;
  for k in select a.k from unnest(array['dmg', 'hp', 'block', 'xp', 'crit', 'frag', 'luck', 'hab']) with ordinality a(k, o) where a.k <> principal order by privado.fracao(hb, a.o::int - 1), a.o limit r loop
    v := privado.valor_atributo(k, t, m * (.55 + privado.fracao(hv, i) * .3)::numeric); i := i + 1;
    if k = 'hp' then v := round(v * .6); end if;
    lista := lista || jsonb_build_object('k', k, 'v', greatest(1, v));
  end loop;
  return jsonb_build_object('id', cod::text, 'peca', peca, 'classe', case when peca = 'arma' then (array['andarilho', 'arqueiro', 'mago', 'sacerdote'])[1 + floor(privado.fracao(h, 4) * 4)::int] end,
    'r', r, 't', t, 'atributos', lista, 'forja', cod % 16, 'gasto', 0);
end $$;
create function privado.valor_do_numero(cod bigint) returns bigint language sql immutable set search_path = '' as $$
  select round(20 * 1.7 ^ ((cod / 256) % 16 - 1)::numeric * (array[1.0, 1.4, 1.9, 2.6, 3.6])[(cod / 16) % 16 + 1] ^ 2)::bigint
$$;

-- ---------- contas ----------
-- PROVISÓRIO, a aprovar com o Sato: 9 monstros por minuto para cada monstro do mapa, vezes a força (0,6 no nível da hunt, +0,025 por nível acima, até 1,1)
create function privado.ritmo(a privado.areas, p_dif int, p_nivel int) returns float8 language sql immutable set search_path = '' as $$
  select 9.0 * (select sum(q) from unnest(a.mix) q) * least(1.1, .6 + .025 * greatest(0, p_nivel - (case p_dif when 0 then a.nivel else 56 * p_dif + 4 * a.ordem end)))
$$;
-- Gold e XP médios de um monstro da área
create function privado.media_area(a privado.areas, p_dif int, out gold float8, out xp float8) language sql immutable set search_path = '' as $$
  select (sum(q * privado.gold_monstro(i::int, a.tier, p_dif)) / sum(q))::float8, (sum(q * privado.xp_monstro(i::int, a.tier, p_dif, a.xp)) / sum(q))::float8 from unnest(a.mix) with ordinality x(q, i)
$$;
-- os itens que caem em p_mortes monstros, a partir do item p_n. A mesma conta serve para mostrar a agenda e para pagar
create function privado.itens_de(per uuid, a privado.areas, p_n bigint, p_falta float8, p_mortes float8)
returns table (cod bigint, na_morte float8, especial smallint, prox bigint, sobra float8) language plpgsql stable set search_path = '' as $$
declare porm float8 := -ln(1 - privado.chance_item(a.raras)); corte float8 := (2.0 / 300 * a.raras)::float8 / privado.chance_item(a.raras); resta float8 := p_mortes * porm; h bytea; r int;
begin
  prox := p_n; sobra := p_falta; na_morte := 0;
  while sobra <= resta loop
    resta := resta - sobra; na_morte := na_morte + sobra / porm; h := privado.sorteio(per, prox, 0);
    if privado.fracao(h, 1) < corte then especial := case when privado.fracao(h, 5) < .5 then 1 else 2 end; r := privado.raridade_de(privado.fracao(h, 2), 1, 1.6);  -- 1 Dourado, 2 Celestial
    else especial := 0; r := privado.raridade_de(privado.fracao(h, 2), 0, 1); end if;
    cod := prox * 65536 + 4096 + a.tier * 256 + r * 16;
    prox := prox + 1; sobra := privado.falta_do_item(per, prox); return next;
  end loop;
  cod := null; especial := 0; sobra := sobra - resta; return next;       -- a última linha só traz o estado para continuar depois
end $$;

create or replace function privado.na_mochila(p_personagem uuid) returns int language sql stable set search_path = '' as $$
  select (select count(*)::int from public.itens i where i.personagem = p_personagem and not i.equipado and i.peca <> 'anel')
    + coalesce((select cardinality(r.mochila) from public.relogios r where r.personagem = p_personagem), 0)
$$;

-- paga o tempo que passou desde a última vez. Agenda valendo = ganho inteiro; depois dela = jogo fechado (metade do Gold e do XP, sem itens, até 12 h)
create function privado.acertar(per uuid, p_mortes int default 0, p_segundos int default 0) returns jsonb language plpgsql set search_path = '' as $$
declare
  r public.relogios; a privado.areas; pr public.progresso; med record; x record; agora timestamptz := clock_timestamp(); lig float8; des float8; mor float8; gold float8; xpg float8; dour int := 0;
  novos bigint[] := '{}'; todos bigint[]; vendidos bigint[] := '{}'; valor bigint := 0; excesso int; ganho bigint;
begin
  select * into r from public.relogios q where q.personagem = per for update;
  if r.personagem is null or r.sala is null then return null; end if;
  select * into a from privado.areas q where q.sala = r.sala;
  lig := greatest(0, extract(epoch from least(agora, r.ate) - r.desde)); des := greatest(0, extract(epoch from agora - greatest(r.ate, r.desde)));
  if des < 60 then des := 0; end if; des := least(des, 43200);
  select * into med from privado.media_area(a, r.dif);
  mor := lig * r.ritmo / 60; gold := (mor + des * r.ritmo / 120) * med.gold + r.resto; xpg := (mor + des * r.ritmo / 120) * med.xp;
  for x in select * from privado.itens_de(per, a, r.n, r.falta, mor) loop
    if x.cod is null then r.n := x.prox; r.falta := x.sobra; exit; end if;
    novos := novos || x.cod;
    if x.especial = 1 then gold := gold + med.gold * 2; dour := dour + 3; elsif x.especial = 2 then gold := gold + med.gold * 4; dour := dour + 30; end if;
  end loop;
  -- mochila de 200: o que passar disso é vendido, do pior para o melhor
  todos := r.mochila || novos; excesso := privado.na_mochila(per) + cardinality(novos) - 200;
  if excesso > 0 then
    select array_agg(c), sum(privado.valor_do_numero(c)) into vendidos, valor from (select c from unnest(todos) c order by (c / 16) % 16, c % 16, (c / 256) % 16, c limit excesso) q;
    todos := array(select c from unnest(todos) with ordinality u(c, o) where c <> all (vendidos) order by o);
  end if;
  ganho := floor(gold)::bigint + coalesce(valor, 0);
  update public.relogios q set desde = agora, n = r.n, falta = r.falta, resto = gold - floor(gold), mochila = todos where q.personagem = per;
  update public.carteiras c set gold = c.gold + ganho, dourados = c.dourados + dour, atualizado_em = agora where c.personagem = per;
  select * into pr from public.progresso q where q.personagem = per for update;
  pr.xp := pr.xp + xpg::numeric;
  while pr.xp >= privado.xp_do_nivel(pr.nivel) and pr.nivel < 100000 loop pr.xp := pr.xp - privado.xp_do_nivel(pr.nivel); pr.nivel := pr.nivel + 1; end loop;
  update public.progresso q set nivel = pr.nivel, xp = pr.xp, atualizado_em = agora where q.personagem = per;
  if lig > 0 then
    insert into privado.ritmos as t (personagem, sala, dif, nivel, seg_jogo, mortes_jogo, seg_servidor, mortes_servidor)
    values (per, r.sala, r.dif, pr.nivel, least(greatest(coalesce(p_segundos, 0), 0), lig + 5)::int, case when p_segundos > 0 then least(greatest(coalesce(p_mortes, 0), 0), 20000) else 0 end, lig, mor)
    on conflict (personagem, sala, dif, dia) do update set nivel = excluded.nivel, seg_jogo = t.seg_jogo + excluded.seg_jogo, mortes_jogo = t.mortes_jogo + excluded.mortes_jogo,
      seg_servidor = t.seg_servidor + excluded.seg_servidor, mortes_servidor = t.mortes_servidor + excluded.mortes_servidor;
  end if;
  return jsonb_build_object('segundos', round(lig), 'fechado', round(des), 'mortes', round(mor), 'gold', floor(gold), 'xp', round(xpg), 'dourados', dour, 'itens', cardinality(novos), 'vendidos', coalesce(cardinality(vendidos), 0), 'valor', coalesce(valor, 0));
end $$;

-- trava a conta inteira (um pedido por vez) e prepara as linhas do personagem
create function privado.abrir_relogio(p_slot text) returns uuid language plpgsql set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot);
begin
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  perform privado.meu_progresso(per);
  insert into public.relogios (personagem, falta) values (per, privado.falta_do_item(per, 1)) on conflict do nothing;
  return per;
end $$;
create function privado.estado_relogio(per uuid) returns jsonb language sql stable set search_path = '' as $$
  select privado.resumo_servidor(per) || jsonb_build_object('sala', r.sala, 'dif', r.dif,
    'mochila', coalesce((select jsonb_agg(privado.item_do_numero(per, c) order by o desc) from (select c, o from unnest(r.mochila) with ordinality u(c, o) order by o desc limit 60) q), '[]'))
  from public.relogios r where r.personagem = per
$$;

-- ---------- o que o jogo chama ----------
-- entrou na hunt, trocou de área ou a agenda está acabando: paga o que passou e manda a agenda dos próximos 35 minutos
create function public.relogio_cacar(p_slot text, p_sala text, p_dif int, p_sessao uuid, p_mortes int default 0, p_segundos int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid; a privado.areas; niv int; g jsonb; r public.relogios; med record; o uuid; dura int := 2100;
begin
  if p_sessao is null or p_dif is null or p_dif not between 0 and 2 then raise exception 'Caçada inválida'; end if;
  select * into a from privado.areas q where q.sala = p_sala;
  if a.sala is null then raise exception 'Caçada inválida'; end if;
  per := privado.abrir_relogio(p_slot);
  g := privado.acertar(per, p_mortes, p_segundos);
  -- só no teste: o nível do save também vale, porque o do servidor ainda sobe sem os bônus de XP
  select greatest(q.nivel, p.nivel) into niv from public.progresso q join public.personagens p on p.id = q.personagem where p.id = per;
  if niv < (case p_dif when 0 then a.nivel else 56 * p_dif + 4 * a.ordem end) then raise exception 'Nível insuficiente para esta área'; end if;
  -- um personagem por conta de cada vez: o outro recebe o que já ganhou e para
  for o in select q.personagem from public.relogios q join public.personagens p on p.id = q.personagem where p.dono = auth.uid() and q.personagem <> per and q.sala is not null loop
    perform privado.acertar(o); update public.relogios q set sala = null where q.personagem = o;
  end loop;
  update public.relogios q set sala = p_sala, dif = p_dif, sessao = p_sessao, ritmo = privado.ritmo(a, p_dif, niv), desde = clock_timestamp(), ate = clock_timestamp() + make_interval(secs => dura)
    where q.personagem = per returning * into r;
  select * into med from privado.media_area(a, p_dif);
  return privado.estado_relogio(per) || jsonb_build_object('ganho', g, 'dura', dura, 'ritmo', r.ritmo, 'gold_min', r.ritmo * med.gold, 'xp_min', r.ritmo * med.xp,
    'agenda', coalesce((select jsonb_agg(jsonb_build_object('em', round((i.na_morte * 60 / r.ritmo)::numeric, 1), 'item', privado.item_do_numero(per, i.cod)) order by i.na_morte)
      from privado.itens_de(per, a, r.n, r.falta, dura * r.ritmo / 60) i where i.cod is not null), '[]'));
end $$;

-- saiu da hunt (para tudo) ou fechou o jogo (passa a contar como jogo fechado). Aba antiga não mexe na nova
create function public.relogio_parar(p_slot text, p_sessao uuid, p_fechou boolean, p_mortes int default 0, p_segundos int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.abrir_relogio(p_slot); g jsonb;
begin
  if not exists (select 1 from public.relogios q where q.personagem = per and q.sessao = p_sessao and q.sala is not null) then return null; end if;
  g := privado.acertar(per, p_mortes, p_segundos);
  update public.relogios q set ate = least(q.ate, clock_timestamp()), sala = case when p_fechou then q.sala end where q.personagem = per;
  return jsonb_build_object('ganho', g);
end $$;

create function public.relogio_ver(p_slot text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.abrir_relogio(p_slot);
begin return privado.estado_relogio(per); end $$;

-- vende um item por Gold, ou leva para o Mercado, onde ele ganha registro próprio. Vale para o que acabou de cair: o tempo é pago antes
create function public.relogio_item(p_slot text, p_item bigint, p_mercado boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.abrir_relogio(p_slot); j jsonb; g jsonb; novo uuid;
begin
  g := privado.acertar(per);
  update public.relogios q set mochila = array_remove(q.mochila, p_item) where q.personagem = per and p_item = any (q.mochila);
  if not found then raise exception 'Este item não está mais na mochila'; end if;
  if p_mercado then
    j := privado.item_do_numero(per, p_item);
    insert into public.itens (personagem, peca, classe, raridade, tier, atributos, forja, origem)
    values (per, j ->> 'peca', j ->> 'classe', (j ->> 'r')::int, (j ->> 't')::int, j -> 'atributos', (j ->> 'forja')::int, 'caçada') returning id into novo;
  else perform privado.mover_gold(per, privado.valor_do_numero(p_item), 0, 'venda de item'); end if;
  return privado.estado_relogio(per) || jsonb_build_object('ganho', g, 'mercado', novo);
end $$;

-- comparação por área, sem nomes nem contas
create function public.comparar_ritmos() returns table (sala text, dif smallint, personagens bigint, nivel_medio numeric, horas numeric, jogo_por_min numeric, servidor_por_min numeric)
language sql stable security definer set search_path = '' as $$
  select t.sala, t.dif, count(distinct t.personagem), round(avg(t.nivel)), round(sum(t.seg_jogo) / 3600.0, 2), round(sum(t.mortes_jogo) * 60.0 / nullif(sum(t.seg_jogo), 0), 1),
    round((sum(t.mortes_servidor) * 60 / nullif(sum(t.seg_servidor), 0))::numeric, 1) from privado.ritmos t group by t.sala, t.dif order by t.dif, min((select a.ordem from privado.areas a where a.sala = t.sala))
$$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke execute on function public.relogio_cacar(text, text, int, uuid, int, int), public.relogio_parar(text, uuid, boolean, int, int), public.relogio_ver(text), public.relogio_item(text, bigint, boolean), public.comparar_ritmos() from public, anon;
grant execute on function public.relogio_cacar(text, text, int, uuid, int, int), public.relogio_parar(text, uuid, boolean, int, int), public.relogio_ver(text), public.relogio_item(text, bigint, boolean) to authenticated;
grant execute on function public.comparar_ritmos() to anon, authenticated;
