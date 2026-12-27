-- Carteira de Gold no servidor, etapa 4 (ok do Sato, 2026-12-27): ganhos. Hunt, Elite, tempo fora, chefe, desafio, tarefa, caixas, morte e eco,
-- com os bônus de Gold, mais os itens vestidos. Modo de teste no ADMIN, com saldo de mentira: não mexe na caçada de verdade (public.relogios), no save ou no Gold do jogo.

alter table privado.carteiras_teste
  add column nivel int not null default 1,                                -- vem da tela só no teste; na virada é o de public.progresso
  add column vestidos bigint[] not null default '{}',
  add column hunt jsonb,                                                  -- { sala, dif, ritmo, desde, ate, elite_n, elite_em, ganho }
  add column falta float8,                                                -- quanto falta caçar para o próximo item
  add column resto float8 not null default 0,                             -- fração de Gold ainda não paga
  add column tempo_area jsonb not null default '{}',                      -- segundos caçados em cada área, para a média das caixas
  add column eco jsonb,                                                   -- { sala, gold }
  add column dia jsonb,                                                   -- tarefas e contagem de hoje
  add column espelho jsonb;                                               -- só na comparação com o jogo: os bônus do personagem de verdade
create table privado.desafios_teste (personagem uuid not null references public.personagens (id) on delete cascade, chefe text not null, tipo text not null, primary key (personagem, chefe, tipo));

-- prêmios, copiados do jogo: BOSSES em js/rooms.js, BOSS_DIFFS em js/game.js, CHALLENGE_TIME em js/quests.js. Mudou no jogo: atualizar aqui
alter table privado.chefes add column gold bigint not null default 0, add column rapido int not null default 0;
update privado.chefes c set gold = v.g, rapido = v.r from (values ('guardiao', 400, 5), ('rainha', 2000, 15), ('raiz', 7000, 15), ('grilo', 50000, 30), ('imperatriz', 150000, 60), ('colosso', 400000, 60), ('tarasca', 900000, 75)) v(c, g, r) where c.chefe = v.c;
alter table privado.dificuldades_chefe add column premio int not null default 1;
update privado.dificuldades_chefe d set premio = (array[1, 4, 12])[d.dif + 1];
-- caixas: só a Copa das Árvores tem, e cada uma vale uma vez por personagem
alter table privado.areas add column caixas int not null default 0;
update privado.areas set caixas = 5 where sala = 'copa';

-- bônus de Gold (Stats.fragMult e Stats.luck em js/game.js): Fortuna, itens vestidos, Pó de Mariposa (1ª vitória na Rainha) e Escama (1ª na Tarasca)
-- A Sorte dobra o Gold de um monstro; aqui ela entra como média: 10% de chance = 10% a mais no total
create function privado.bonus_de_gold(per uuid, out mult float8, out sorte float8) language plpgsql stable set search_path = '' as $$
declare w privado.carteiras_teste; frt int; frag int; luck int; po boolean; escama boolean;
begin
  select * into w from privado.carteiras_teste x where x.personagem = per;
  if w.espelho is not null then
    frt := (w.espelho ->> 'frt')::int; frag := (w.espelho ->> 'frag')::int; luck := (w.espelho ->> 'luck')::int; po := (w.espelho ->> 'po')::boolean; escama := (w.espelho ->> 'escama')::boolean;
  else
    frt := coalesce((w.pontos ->> 'frt')::int, 0);
    select coalesce(sum(privado.atributo_do_item(i, 'frag')), 0), coalesce(sum(privado.atributo_do_item(i, 'luck')), 0) into frag, luck from (select privado.item_do_numero(per, c) i from unnest(w.vestidos) c) q;
    po := exists (select 1 from privado.chefes_teste x where x.personagem = per and x.chefe = 'rainha'); escama := exists (select 1 from privado.chefes_teste x where x.personagem = per and x.chefe = 'tarasca');
  end if;
  mult := (1 + frt * .1) * case when po then 1.25 else 1 end * case when escama then 1.15 else 1 end * (1 + frag / 100.0);
  sorte := least(1, least(60, frt) * .01 + luck / 100.0);
end $$;

-- ---------- tarefas do dia ----------
-- 3 tarefas sorteadas pelo servidor, com o prêmio travado na hora: meia hora da melhor área do nível; o baú, uma hora (Quests.ensure em js/quests.js)
create function privado.dia_teste(per uuid) returns jsonb language plpgsql set search_path = '' as $$
declare w privado.carteiras_teste; hoje date := (now() at time zone 'America/Sao_Paulo')::date; h bytea; a privado.areas; med record; b record; hora_g float8; hora_x float8; t jsonb := '[]'; k text; alvo int; meta numeric; d jsonb;
begin
  select * into w from privado.carteiras_teste x where x.personagem = per for update;
  if w.dia ->> 'dia' = hoje::text then return w.dia; end if;
  h := privado.sorteio(per, -(hoje - date '2026-01-01')::bigint - 1, 9);
  select * into a from privado.areas q where q.nivel <= w.nivel order by q.ordem desc limit 1; select * into med from privado.media_area(a, 0); select * into b from privado.bonus_de_gold(per);
  hora_g := privado.ritmo(a, 0, w.nivel) * 60 * med.gold * b.mult * (1 + b.sorte); hora_x := privado.ritmo(a, 0, w.nivel) * 60 * med.xp;
  for k in select q.k from unnest(array['kill', 'beast', 'rare', 'frags', 'xp', 'heal', 'hunt']) with ordinality q(k, o) order by privado.fracao(h, q.o::int - 1), q.o limit 3 loop
    alvo := null; if k = 'beast' then select o into alvo from unnest(a.mix) with ordinality m(q, o) where q > 0 order by privado.fracao(privado.sorteio(per, -(hoje - date '2026-01-01')::bigint - 1, 10), o::int), o limit 1; end if;
    meta := case k when 'kill' then 800 when 'beast' then 250 when 'rare' then 3 when 'frags' then greatest(200, round(hora_g::numeric * 1.5 / 100) * 100) when 'xp' then greatest(500, round(hora_x::numeric * 1.5 / 100) * 100) when 'heal' then 20 else 90 end;
    t := t || jsonb_build_object('tipo', k, 'alvo', alvo, 'meta', meta, 'premio', greatest(50, round(hora_g * .5)), 'pago', false);
  end loop;
  d := jsonb_build_object('dia', hoje, 'tarefas', t, 'bau', greatest(100, round(hora_g)), 'bau_pago', false, 'seg', 0, 'mortes', 0, 'gold', 0, 'xp', 0, 'raras', 0, 'bichos', '[0, 0, 0, 0, 0]'::jsonb);
  update privado.carteiras_teste x set dia = d where x.personagem = per; return d;
end $$;
-- quanto da tarefa já foi feito, pela contagem do servidor. A cura ele não vê: exige 20 minutos de caçada no dia
create function privado.feito_da_tarefa(d jsonb, t jsonb) returns numeric language sql immutable set search_path = '' as $$
  select least((t ->> 'meta')::numeric, floor(case t ->> 'tipo' when 'kill' then (d ->> 'mortes')::numeric when 'beast' then (d -> 'bichos' ->> ((t ->> 'alvo')::int - 1))::numeric when 'rare' then (d ->> 'raras')::numeric
    when 'frags' then (d ->> 'gold')::numeric when 'xp' then (d ->> 'xp')::numeric when 'heal' then (d ->> 'seg')::numeric / 60 else (d ->> 'seg')::numeric / 60 end))
$$;

-- ---------- a caçada ----------
-- a mesma conta de privado.acertar, agora com os bônus e passando pela carteira. p_elite: monstros a mais do Elite, pagos na hora e sem Sorte, como no jogo
create function privado.acertar_teste(per uuid, p_elite float8 default 0) returns jsonb language plpgsql set search_path = '' as $$
declare w privado.carteiras_teste; a privado.areas; med record; x record; b record; d jsonb; agora timestamptz := clock_timestamp(); desde timestamptz; ate timestamptz; rt float8; lig float8; des float8; mor float8; base float8; cx float8 := 0; s0 float8; g float8; v bigint := 0; fora bigint := 0; raras int := 0;
  novos bigint[] := '{}'; prox bigint; fal float8; r jsonb; it jsonb := '{"itens": [], "valor": 0}';
begin
  select * into w from privado.carteiras_teste q where q.personagem = per for update;
  if w.hunt is null then return null; end if;
  d := privado.dia_teste(per);
  select * into a from privado.areas q where q.sala = w.hunt ->> 'sala'; select * into med from privado.media_area(a, (w.hunt ->> 'dif')::int); select * into b from privado.bonus_de_gold(per);
  desde := (w.hunt ->> 'desde')::timestamptz; ate := (w.hunt ->> 'ate')::timestamptz; rt := (w.hunt ->> 'ritmo')::float8;
  lig := greatest(0, extract(epoch from least(agora, ate) - desde)); des := greatest(0, extract(epoch from agora - greatest(ate, desde)));
  if des < 60 then des := 0; end if; des := least(des, 43200);
  mor := case when p_elite > 0 then p_elite else lig * rt / 60 end; base := mor * med.gold; prox := w.n; fal := coalesce(w.falta, privado.falta_do_item(per, w.n));
  for x in select * from privado.itens_de(per, a, prox, fal, mor) loop
    if x.cod is null then prox := x.prox; fal := x.sobra; exit; end if;
    novos := novos || x.cod;
    if x.especial > 0 then raras := raras + 1; base := base + med.gold * case x.especial when 1 then 2 else 4 end; end if;
  end loop;
  if p_elite > 0 then v := floor(base * b.mult);
  else
    -- média das caixas: o valor delas (Gold sem bônus, como no jogo) sai aos poucos na primeira hora em cada área, e acaba
    s0 := coalesce((w.tempo_area ->> a.sala)::float8, 0); cx := a.caixas * round(5 * 1.7 ^ (a.tier - 1)) * (least(3600, s0 + lig) - least(3600, s0)) / 3600;
    g := base * b.mult * (1 + b.sorte) + cx + w.resto; v := floor(g); fora := floor(des * rt / 120 * med.gold * b.mult);
    update privado.carteiras_teste q set resto = g - v, tempo_area = q.tempo_area || jsonb_build_object(a.sala, s0 + lig), hunt = q.hunt || jsonb_build_object('desde', agora, 'ate', greatest(ate, agora)) where q.personagem = per;
  end if;
  if v > 0 then perform privado.mover_carteira(per, v, case when p_elite > 0 then 'elite' else 'hunt' end, true); end if;
  if fora > 0 then perform privado.mover_carteira(per, fora, 'tempo fora', true); end if;
  update privado.carteiras_teste q set n = prox, falta = fal where q.personagem = per;
  if cardinality(novos) > 0 then it := privado.receber_itens(per, novos); end if;
  d := d || jsonb_build_object('seg', (d ->> 'seg')::float8 + case when p_elite > 0 then 0 else lig end, 'mortes', (d ->> 'mortes')::float8 + mor, 'gold', (d ->> 'gold')::bigint + v, 'xp', (d ->> 'xp')::float8 + mor * med.xp, 'raras', (d ->> 'raras')::int + raras,
    'bichos', (select jsonb_agg((d -> 'bichos' ->> (o::int - 1))::float8 + mor * q / (select sum(z) from unnest(a.mix) z) order by o) from unnest(a.mix) with ordinality m(q, o)));
  r := jsonb_build_object('segundos', round(lig::numeric, 1), 'fechado', round(des), 'mortes', round(mor::numeric, 1), 'gold', v, 'fora', fora, 'caixas', round(cx::numeric, 1), 'raras', raras, 'itens', jsonb_array_length(it -> 'itens'), 'vendidos', it -> 'valor');
  update privado.carteiras_teste q set dia = d, hunt = q.hunt || jsonb_build_object('total', coalesce((q.hunt ->> 'total')::bigint, 0) + case when p_elite > 0 then 0 else v end) where q.personagem = per;
  return r;
end $$;
create function privado.elite_teste(per uuid) returns jsonb language plpgsql set search_path = '' as $$
declare h jsonb; en bigint; em timestamptz; espera interval;
begin
  select q.hunt into h from privado.carteiras_teste q where q.personagem = per for update;
  if h is null or (h ->> 'ate')::timestamptz < clock_timestamp() then raise exception 'A caçada não está valendo'; end if;
  en := (h ->> 'elite_n')::bigint; em := (h ->> 'elite_em')::timestamptz;
  while em + interval '3 minutes' < clock_timestamp() loop en := en + 1; em := em + privado.espera_elite(per, en); end loop;
  if clock_timestamp() < em + interval '2 seconds' then raise exception 'Nenhum Elite agora'; end if;
  espera := privado.espera_elite(per, en);
  update privado.carteiras_teste q set hunt = q.hunt || jsonb_build_object('elite_n', en + 1, 'elite_em', em + privado.espera_elite(per, en + 1)) where q.personagem = per;
  return privado.acertar_teste(per, .15 * extract(epoch from espera) * (h ->> 'ritmo')::float8 / 60);
end $$;

create or replace function privado.teto_de_dano(per uuid, p_nivel int) returns numeric language sql stable set search_path = '' as $$
  with w as (select * from privado.carteiras_teste x where x.personagem = per),
  i as (select privado.item_do_numero(per, c) j from w, unnest(w.mochila || w.vestidos) c),
  m as (select max(privado.atributo_do_item(i.j, 'dmg')) d, max(privado.atributo_do_item(i.j, 'golpe')) g, max(privado.atributo_do_item(i.j, 'hab')) h from i group by i.j ->> 'peca')
  select (6 + 2 * coalesce((w.pontos ->> 'for')::int, 0) + floor(p_nivel * .8) + coalesce((select sum(d) from m), 0))
    * (1 + (coalesce((select sum(g) + sum(h) from m), 0) + 2 * coalesce((w.pontos ->> 'esp')::int, 0)) / 100.0) * 40 from w
$$;

create or replace function public.carteira_teste_lote(p_slot text, p_pedido uuid, p_itens jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); w privado.carteiras_teste; i jsonb; k text; tp text; n int; feito int; custo bigint; pr bigint[]; preco bigint; tem int; cod bigint; ids bigint[]; cods bigint[]; r jsonb; x1 jsonb; ddia jsonb; pago bigint;
begin
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) not between 1 and 100 then raise exception 'Lista inválida'; end if;
  r := privado.pedido_repetido(per, p_pedido, p_itens::text); if r is not null then return r; end if;
  perform privado.acertar_teste(per);                                    -- o tempo de caçada até aqui é pago antes, com os bônus que valiam
  r := '[]';
  for i in select * from jsonb_array_elements(p_itens) loop
    tp := i ->> 'tipo'; k := i ->> 'id'; feito := 0; custo := 0; x1 := '{}'; n := 1;
    if tp in ('status', 'poção', 'forja') or tp is null then
      if coalesce(i ->> 'n', '') !~ '^[0-9]{1,4}$' or (i ->> 'n')::int < 1 then raise exception 'Quantidade inválida'; end if;
      n := (i ->> 'n')::int;
    end if;
    if tp in ('forja', 'favorito', 'vestir', 'tirar', 'tarefa') and coalesce(k, '') !~ '^[0-9]{1,15}$' then raise exception 'Item inválido'; end if;
    select * into w from privado.carteiras_teste x where x.personagem = per for update;
    if tp = 'status' then
      select x.custos into pr from privado.precos_status x where x.atributo = k;
      if pr is null then raise exception 'Atributo desconhecido'; end if;
      tem := coalesce((w.pontos ->> k)::int, 0);
      while feito < n and tem + feito < cardinality(pr) and custo + pr[tem + feito + 1] <= w.gold loop custo := custo + pr[tem + feito + 1]; feito := feito + 1; end loop;
      if feito > 0 then
        perform privado.mover_carteira(per, -custo, 'status', true);
        update privado.carteiras_teste x set pontos = x.pontos || jsonb_build_object(k, tem + feito) where x.personagem = per;
      end if;
    elsif tp = 'poção' then
      select x.custo into preco from privado.precos_pocao x where x.id = k;
      if preco is null then raise exception 'Poção desconhecida'; end if;
      feito := least(n, w.gold / preco)::int; custo := feito * preco;
      if feito > 0 then perform privado.mover_carteira(per, -custo, 'poção', true); end if;
    elsif tp = 'forja' then
      select c into cod from unnest(w.mochila || w.vestidos) c where c / 65536 = k::bigint;
      if cod is null then raise exception 'Este item não está mais na mochila'; end if;
      select x.custos into pr from privado.precos_item x where x.tier = (cod / 256) % 16 and x.raridade = (cod / 16) % 16;
      tem := (cod % 16)::int;
      while feito < n and tem + feito < cardinality(pr) and custo + pr[tem + feito + 1] <= w.gold loop custo := custo + pr[tem + feito + 1]; feito := feito + 1; end loop;
      if feito > 0 then
        perform privado.mover_carteira(per, -custo, 'forja', true);
        update privado.carteiras_teste x set mochila = array_replace(x.mochila, cod, cod + feito), vestidos = array_replace(x.vestidos, cod, cod + feito) where x.personagem = per;
      end if;
      x1 := jsonb_build_object('item', privado.item_para_o_jogo(per, cod + feito));
    elsif tp = 'venda' then
      if jsonb_typeof(i -> 'ids') is distinct from 'array' or jsonb_array_length(i -> 'ids') not between 1 and 200 then raise exception 'Lista de venda inválida'; end if;
      if exists (select 1 from jsonb_array_elements_text(i -> 'ids') a where a !~ '^[0-9]{1,15}$') then raise exception 'Item inválido'; end if;
      ids := array(select distinct a::bigint from jsonb_array_elements_text(i -> 'ids') a);
      cods := array(select c from unnest(w.mochila) c where c / 65536 = any (ids));
      if cardinality(cods) <> jsonb_array_length(i -> 'ids') then raise exception 'Este item não está mais na mochila'; end if;
      if ids && w.favoritos then raise exception 'Item favorito não pode ser vendido'; end if;
      select sum(privado.venda_do_item(c)) into custo from unnest(cods) c;
      perform privado.mover_carteira(per, custo, 'venda', true);
      update privado.carteiras_teste x set mochila = array(select c from unnest(x.mochila) with ordinality u(c, o) where c <> all (cods) order by o) where x.personagem = per;
      feito := cardinality(cods); custo := -custo;
    elsif tp = 'favorito' then
      if not exists (select 1 from unnest(w.mochila) c where c / 65536 = k::bigint) then raise exception 'Este item não está mais na mochila'; end if;
      update privado.carteiras_teste x set favoritos = array_remove(x.favoritos, k::bigint) || case when i -> 'sim' = 'true' then array[k::bigint] else '{}' end where x.personagem = per;
      feito := 1;
    elsif tp = 'auto venda' then
      if coalesce(i ->> 'ate', '') !~ '^(-1|[0-4])$' then raise exception 'Regra de Auto Venda inválida'; end if;
      update privado.carteiras_teste x set auto_venda = (i ->> 'ate')::int where x.personagem = per; feito := 1;
    elsif tp = 'vestir' then                                             -- a peça trocada volta para a mochila, como no jogo
      select c into cod from unnest(w.mochila) c where c / 65536 = k::bigint;
      if cod is null then raise exception 'Este item não está mais na mochila'; end if;
      x1 := privado.item_do_numero(per, cod);
      if x1 ->> 'classe' <> (select p.classe from public.personagens p where p.id = per) then raise exception 'Esta arma é de outra classe'; end if;
      cods := array(select c from unnest(w.vestidos) c where privado.item_do_numero(per, c) ->> 'peca' = x1 ->> 'peca');
      update privado.carteiras_teste x set mochila = array_remove(x.mochila, cod) || cods, vestidos = array(select c from unnest(x.vestidos) c where c <> all (cods)) || cod where x.personagem = per;
      x1 := '{}'; feito := 1;
    elsif tp = 'tirar' then
      select c into cod from unnest(w.vestidos) c where c / 65536 = k::bigint;
      if cod is null then raise exception 'Este item não está vestido'; end if;
      if cardinality(w.mochila) >= 200 then raise exception 'Mochila cheia'; end if;
      update privado.carteiras_teste x set mochila = x.mochila || cod, vestidos = array_remove(x.vestidos, cod) where x.personagem = per; feito := 1;
    elsif tp = 'morte' then                                              -- o Gold todo vai para o eco. Eco de outra área se perde; o da mesma área acumula
      if w.hunt is null then raise exception 'Fora de uma hunt'; end if;
      if w.gold > 0 then
        perform privado.mover_carteira(per, -w.gold, 'morte', true); custo := w.gold; feito := 1;
        update privado.carteiras_teste x set eco = jsonb_build_object('sala', w.hunt -> 'sala', 'gold', w.gold + case when w.eco ->> 'sala' = w.hunt ->> 'sala' then (w.eco ->> 'gold')::bigint else 0 end) where x.personagem = per;
      end if;
    elsif tp = 'eco' then
      if w.eco is null then raise exception 'Nenhum eco para recuperar'; end if;
      if w.eco ->> 'sala' is distinct from w.hunt ->> 'sala' then raise exception 'O eco está em outra área'; end if;
      custo := -(w.eco ->> 'gold')::bigint; feito := 1; perform privado.mover_carteira(per, -custo, 'eco', true);
      update privado.carteiras_teste x set eco = null where x.personagem = per;
    elsif tp = 'tarefa' then                                             -- o servidor confere o quanto a pessoa caçou hoje
      ddia := privado.dia_teste(per); n := k::int;
      if ddia -> 'tarefas' -> n is null then raise exception 'Tarefa desconhecida'; end if;
      if (ddia -> 'tarefas' -> n ->> 'pago')::boolean then raise exception 'Esta tarefa já foi paga hoje'; end if;
      if privado.feito_da_tarefa(ddia, ddia -> 'tarefas' -> n) < (ddia -> 'tarefas' -> n ->> 'meta')::numeric then raise exception 'Tarefa ainda não concluída'; end if;
      k := n::text; pago := (ddia -> 'tarefas' -> n ->> 'premio')::bigint; perform privado.mover_carteira(per, pago, 'tarefa', true); custo := -pago; feito := 1;
      update privado.carteiras_teste x set dia = jsonb_set(ddia, array['tarefas', k, 'pago'], 'true') where x.personagem = per; n := 1;
    elsif tp = 'baú' then
      ddia := privado.dia_teste(per);
      if (ddia ->> 'bau_pago')::boolean then raise exception 'O baú de hoje já foi aberto'; end if;
      if exists (select 1 from jsonb_array_elements(ddia -> 'tarefas') q where not (q ->> 'pago')::boolean) then raise exception 'Receba as 3 tarefas antes'; end if;
      pago := (ddia ->> 'bau')::bigint; perform privado.mover_carteira(per, pago, 'tarefa', true); custo := -pago; feito := 1;
      update privado.carteiras_teste x set dia = ddia || '{"bau_pago": true}' where x.personagem = per;
    elsif tp = 'elite' then                                              -- um a cada 4 a 6 minutos, na hora marcada pelo servidor
      x1 := privado.elite_teste(per); custo := -(x1 ->> 'gold')::bigint; feito := 1;
    else raise exception 'Compra desconhecida'; end if;
    r := r || (jsonb_build_object('tipo', tp, 'id', k, 'pediu', n, 'feito', feito, 'custo', custo) || x1);
  end loop;
  return privado.guardar_pedido(per, p_pedido, p_itens::text, jsonb_build_object('pontos', (select x.pontos from privado.carteiras_teste x where x.personagem = per), 'itens', r));
end $$;

-- entra numa hunt (ou renova): paga o tempo que passou e começa a contar de novo. Sem sala, só para. O nível e o espelho vêm da tela só no teste
create function public.carteira_teste_hunt(p_slot text, p_sala text, p_dif int, p_nivel int, p_espelho jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); a privado.areas; g jsonb; en bigint; agora timestamptz; tot bigint; h jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('carteira ' || per::text, 0));
  insert into privado.carteiras_teste (personagem) values (per) on conflict do nothing;
  g := privado.acertar_teste(per); agora := clock_timestamp(); select q.hunt into h from privado.carteiras_teste q where q.personagem = per; tot := coalesce((h ->> 'total')::bigint, 0);
  if p_sala is null then update privado.carteiras_teste q set hunt = null, espelho = null where q.personagem = per; return jsonb_build_object('ganho', g, 'total', tot); end if;
  select * into a from privado.areas q where q.sala = p_sala;
  if a.sala is null or p_dif is null or p_dif not between 0 and 2 or p_nivel is null or p_nivel not between 1 and 10000 then raise exception 'Caçada inválida'; end if;
  if p_nivel < (case p_dif when 0 then a.nivel else 56 * p_dif + 4 * a.ordem end) then raise exception 'Nível insuficiente para esta área'; end if;
  if p_espelho is not null and not (coalesce(p_espelho ->> 'frt', '') ~ '^[0-9]{1,4}$' and coalesce(p_espelho ->> 'frag', '') ~ '^[0-9]{1,6}$' and coalesce(p_espelho ->> 'luck', '') ~ '^[0-9]{1,6}$' and jsonb_typeof(p_espelho -> 'po') = 'boolean' and jsonb_typeof(p_espelho -> 'escama') = 'boolean') then raise exception 'Comparação inválida'; end if;
  en := 68719476736 + floor(random() * 1000000000)::bigint;
  update privado.carteiras_teste q set nivel = p_nivel, espelho = p_espelho, hunt = jsonb_build_object('sala', p_sala, 'dif', p_dif, 'ritmo', privado.ritmo(a, p_dif, p_nivel), 'desde', agora, 'ate', agora + interval '35 minutes', 'total', 0)
    || case when h ->> 'sala' = p_sala and (h ->> 'dif')::int = p_dif and (h ->> 'ate')::timestamptz > agora then jsonb_build_object('elite_n', h -> 'elite_n', 'elite_em', h -> 'elite_em') else jsonb_build_object('elite_n', en, 'elite_em', agora + privado.espera_elite(per, en)) end where q.personagem = per;
  return jsonb_build_object('ganho', g, 'total', tot);
end $$;
-- só no teste: finge que passou tempo, para não precisar esperar 30 minutos ou 8 horas. Sai na virada
create function public.carteira_teste_adiantar(p_slot text, p_segundos int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); s interval := make_interval(secs => p_segundos); h jsonb;
begin
  if p_segundos is null or p_segundos not between 1 and 200000 then raise exception 'Tempo inválido'; end if;
  perform pg_advisory_xact_lock(hashtextextended('carteira ' || per::text, 0));
  select q.hunt into h from privado.carteiras_teste q where q.personagem = per for update;
  if h is null then raise exception 'Fora de uma hunt'; end if;
  update privado.carteiras_teste q set hunt = h || jsonb_build_object('desde', (h ->> 'desde')::timestamptz - s, 'ate', (h ->> 'ate')::timestamptz - s, 'elite_em', (h ->> 'elite_em')::timestamptz - s) where q.personagem = per;
  return privado.acertar_teste(per);
end $$;

create or replace function public.carteira_teste_chefe(p_slot text, p_chefe text, p_dif int, p_nivel int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); c privado.chefes; d privado.dificuldades_chefe; teto numeric; minimo int; sem date := date_trunc('week', now() at time zone 'America/Sao_Paulo')::date;
begin
  select * into c from privado.chefes x where x.chefe = p_chefe; select * into d from privado.dificuldades_chefe x where x.dif = p_dif;
  if c.chefe is null or d.dif is null then raise exception 'Chefe desconhecido'; end if;
  if p_nivel is null or p_nivel not between 1 and 10000 then raise exception 'Nível inválido'; end if;
  perform pg_advisory_xact_lock(hashtextextended('carteira ' || per::text, 0));
  insert into privado.carteiras_teste (personagem) values (per) on conflict do nothing;
  if p_dif > 0 and not exists (select 1 from privado.chefes_teste x where x.personagem = per and x.chefe = p_chefe and x.dif = p_dif - 1) then raise exception 'Vença a dificuldade anterior primeiro'; end if;
  if exists (select 1 from privado.chefes_teste x where x.personagem = per and x.chefe = p_chefe and x.dif = p_dif and x.semana = sem) then raise exception 'Este chefe já foi derrotado esta semana'; end if;
  teto := privado.teto_de_dano(per, p_nivel); minimo := greatest(5, ceil(c.vida * d.vida / teto));
  if minimo > 180 then raise exception 'Força insuficiente para este chefe'; end if;        -- com a folga do teto, 3 minutos aqui são mais de 6 numa luta de verdade
  update privado.carteiras_teste x set nivel = p_nivel, luta = jsonb_build_object('chefe', p_chefe, 'dif', p_dif, 'em', now(), 'minimo', minimo) where x.personagem = per;
  return jsonb_build_object('vida', c.vida * d.vida, 'teto', round(teto), 'minimo', minimo);
end $$;
drop function public.carteira_teste_venci(text, uuid);
create function public.carteira_teste_venci(p_slot text, p_pedido uuid, p_desafios text[] default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); l jsonb; r jsonb; passou float8; c privado.chefes; d privado.dificuldades_chefe; num bigint; premio bigint; corpo text := 'venci' || case when p_desafios = '{}' then '' else p_desafios::text end; k text; v bigint; feitos jsonb := '[]';
begin
  r := privado.pedido_repetido(per, p_pedido, corpo); if r is not null then return r; end if;
  select x.luta into l from privado.carteiras_teste x where x.personagem = per for update;
  if l is null then raise exception 'Nenhuma luta aberta'; end if;
  passou := extract(epoch from clock_timestamp() - (l ->> 'em')::timestamptz);
  if passou < (l ->> 'minimo')::int then raise exception 'Vitória rápida demais para a sua força'; end if;
  if passou > 3600 then raise exception 'Esta luta passou do tempo. Comece de novo'; end if;
  select * into c from privado.chefes x where x.chefe = l ->> 'chefe'; select * into d from privado.dificuldades_chefe x where x.dif = (l ->> 'dif')::int;
  if p_desafios is null or exists (select 1 from unnest(p_desafios) q where q is null or q not in ('fast', 'nohit', 'noheal')) then raise exception 'Desafio desconhecido'; end if;
  perform privado.acertar_teste(per);                                    -- a primeira vitória pode dar relíquia de Gold: a caçada até aqui é paga antes
  insert into privado.chefes_teste (personagem, chefe, dif, semana) values (per, c.chefe, d.dif, date_trunc('week', (l ->> 'em')::timestamptz at time zone 'America/Sao_Paulo')::date);
  update privado.carteiras_teste x set luta = null, n = x.n + 1 where x.personagem = per returning x.n - 1 into num;
  premio := c.gold * d.premio; perform privado.mover_carteira(per, premio, 'chefe', true);
  -- desafios: uma vez na vida cada. O de tempo é conferido no relógio do servidor (15 s de folga para a entrada e o rugido)
  for k in select distinct q from unnest(p_desafios) q loop
    if k = 'fast' and passou > c.rapido + 15 then continue; end if;
    insert into privado.desafios_teste (personagem, chefe, tipo) values (per, c.chefe, k) on conflict do nothing;
    if found then v := round(c.gold * case k when 'fast' then .5 when 'nohit' then .75 else .4 end); perform privado.mover_carteira(per, v, 'desafio', true); feitos := feitos || jsonb_build_object('tipo', k, 'gold', v); end if;
  end loop;
  r := privado.receber_itens(per, array[num * 65536 + 4096 + c.tier * 256 + privado.raridade_de(privado.fracao(privado.sorteio(per, num, 0), 2), d.minima, d.sorte) * 16]);
  return privado.guardar_pedido(per, p_pedido, corpo, r || jsonb_build_object('premio', premio, 'desafios', feitos, 'segundos', round(passou::numeric, 1)));
end $$;

create function public.carteira_teste_ganhos(p_slot text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); w privado.carteiras_teste; b record; d jsonb; g float8; a privado.areas;
begin
  insert into privado.carteiras_teste (personagem) values (per) on conflict do nothing;
  d := privado.dia_teste(per); select * into w from privado.carteiras_teste q where q.personagem = per; select * into b from privado.bonus_de_gold(per);
  if w.hunt is not null then select * into a from privado.areas q where q.sala = w.hunt ->> 'sala'; select m.gold into g from privado.media_area(a, (w.hunt ->> 'dif')::int) m; end if;
  return jsonb_build_object('mult', b.mult, 'sorte', b.sorte, 'eco', w.eco, 'hunt', w.hunt || jsonb_build_object('gold_min', (w.hunt ->> 'ritmo')::float8 * g * b.mult * (1 + b.sorte), 'elite_falta', extract(epoch from (w.hunt ->> 'elite_em')::timestamptz - clock_timestamp())),
    'vestidos', (select coalesce(jsonb_agg(privado.item_para_o_jogo(per, c) order by o), '[]') from unnest(w.vestidos) with ordinality u(c, o)),
    'dia', d || jsonb_build_object('tarefas', (select jsonb_agg(t || jsonb_build_object('feito', privado.feito_da_tarefa(d, t)) order by o) from jsonb_array_elements(d -> 'tarefas') with ordinality q(t, o))),
    'desafios', (select coalesce(jsonb_agg(x.chefe || '_' || x.tipo), '[]') from privado.desafios_teste x where x.personagem = per));
end $$;

create or replace function public.carteira_teste_zerar(p_slot text) returns void language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot);
begin
  perform pg_advisory_xact_lock(hashtextextended('carteira ' || per::text, 0));
  delete from privado.carteiras_teste q where q.personagem = per;
  delete from privado.chefes_teste q where q.personagem = per;
  delete from privado.desafios_teste q where q.personagem = per;
  delete from privado.pedidos q where q.personagem = per;
  delete from public.movimentos m where m.personagem = per and m.teste;
end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke all on privado.desafios_teste from public, anon, authenticated;
revoke execute on function public.carteira_teste_hunt(text, text, int, int, jsonb), public.carteira_teste_adiantar(text, int), public.carteira_teste_venci(text, uuid, text[]), public.carteira_teste_ganhos(text) from public, anon;
grant execute on function public.carteira_teste_hunt(text, text, int, int, jsonb), public.carteira_teste_adiantar(text, int), public.carteira_teste_venci(text, uuid, text[]), public.carteira_teste_ganhos(text) to authenticated;
