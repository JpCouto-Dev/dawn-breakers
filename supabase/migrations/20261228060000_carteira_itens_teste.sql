-- Carteira de Gold no servidor, etapa 3 (ok do Sato, 2026-12-27): itens. Forja, venda, Auto Venda, mochila cheia e item de chefe, em modo de teste no ADMIN.
-- Itens, saldo e chefes desta etapa são de mentira: ficam em privado.carteiras_teste e privado.chefes_teste. Não lê nem muda a mochila, o save ou o Mercado.
-- O item é o mesmo número da caçada (privado.item_do_numero). Os de teste contam a partir de 2^36, para não revelarem os próximos itens de verdade.

-- valor de venda e preço de cada nível da Forja, copiados do jogo (Gear.baseValue e Gear.upCost em js/gear.js): custos[1] é o +1. Mudou no jogo: atualizar aqui
create table privado.precos_item (tier int, raridade int, valor bigint not null, custos bigint[] not null, primary key (tier, raridade));
insert into privado.precos_item (tier, raridade, valor, custos) values
  (1, 0, 20, '{30,42,59,82}'),
  (1, 1, 39, '{59,82,115,161,225,315}'),
  (1, 2, 72, '{108,151,212,296,415,581,813,1138}'),
  (1, 3, 135, '{203,284,397,556,778,1089,1525,2135,2988,4184}'),
  (1, 4, 259, '{389,544,761,1066,1492,2089,2925,4095,5733,8027,11238,15733}'),
  (2, 0, 34, '{51,71,100,140}'),
  (2, 1, 67, '{101,141,197,276,386,541}'),
  (2, 2, 123, '{185,258,362,506,709,992,1389,1945}'),
  (2, 3, 230, '{345,483,676,947,1325,1855,2598,3637,5091,7128}'),
  (2, 4, 441, '{662,926,1297,1815,2541,3558,4981,6973,9762,13667,19134,26788}'),
  (3, 0, 58, '{87,122,171,239}'),
  (3, 1, 113, '{170,237,332,465,651,912}'),
  (3, 2, 209, '{314,439,614,860,1204,1686,2361,3305}'),
  (3, 3, 391, '{587,821,1150,1609,2253,3154,4416,6183,8656,12118}'),
  (3, 4, 749, '{1124,1573,2202,3083,4316,6042,8459,11843,16580,23213,32498,45497}'),
  (4, 0, 98, '{147,206,288,403}'),
  (4, 1, 193, '{290,405,567,794,1112,1557}'),
  (4, 2, 355, '{533,746,1044,1461,2046,2864,4009,5613}'),
  (4, 3, 664, '{996,1394,1952,2733,3826,5357,7499,10499,14699,20578}'),
  (4, 4, 1273, '{1910,2673,3743,5240,7336,10270,14378,20129,28180,39452,55233,77326}'),
  (5, 0, 167, '{251,351,491,687}'),
  (5, 1, 327, '{491,687,961,1346,1884,2638}'),
  (5, 2, 603, '{905,1266,1773,2482,3475,4865,6810,9535}'),
  (5, 3, 1129, '{1694,2371,3319,4647,6506,9108,12751,17852,24992,34989}'),
  (5, 4, 2165, '{3248,4547,6365,8911,12476,17466,24452,34233,47926,67097,93935,131510}'),
  (6, 0, 284, '{426,596,835,1169}'),
  (6, 1, 557, '{836,1170,1638,2293,3210,4494}'),
  (6, 2, 1025, '{1538,2153,3013,4219,5906,8269,11577,16207}'),
  (6, 3, 1920, '{2880,4032,5645,7903,11064,15489,21685,30359,42503,59504}'),
  (6, 4, 3680, '{5520,7728,10819,15147,21206,29688,41563,58188,81464,114049,159669,223536}'),
  (7, 0, 483, '{725,1014,1420,1988}'),
  (7, 1, 946, '{1419,1987,2781,3894,5451,7632}'),
  (7, 2, 1743, '{2615,3660,5124,7174,10044,14061,19686,27560}'),
  (7, 3, 3263, '{4895,6852,9593,13431,18803,26324,36853,51595,72232,101125}'),
  (7, 4, 6256, '{9384,13138,18393,25750,36050,50469,70657,98920,138488,193883,271437,380011}'),
  (8, 0, 821, '{1232,1724,2414,3379}'),
  (8, 1, 1609, '{2414,3379,4730,6623,9272,12980}'),
  (8, 2, 2963, '{4445,6222,8711,12196,17074,23904,33465,46851}'),
  (8, 3, 5548, '{8322,11651,16311,22836,31970,44758,62661,87725,122815,171941}'),
  (8, 4, 10636, '{15954,22336,31270,43778,61289,85804,120126,168177,235447,329626,461477,646068}'),
  (9, 0, 1395, '{2093,2930,4101,5742}'),
  (9, 1, 2734, '{4101,5741,8038,11253,15754,22056}'),
  (9, 2, 5036, '{7554,10576,14806,20728,29019,40627,56878,79629}'),
  (9, 3, 9431, '{14147,19805,27727,38818,54345,76083,106517,149123,208772,292281}'),
  (9, 4, 18081, '{27122,37970,53158,74421,104190,145866,204212,285897,400256,560359,784502,1098303}'),
  (10, 0, 2372, '{3558,4981,6974,9763}'),
  (10, 1, 4649, '{6974,9763,13668,19135,26789,37505}'),
  (10, 2, 8562, '{12843,17980,25172,35241,49338,69073,96702,135383}'),
  (10, 3, 16033, '{24050,33669,47137,65992,92389,129344,181082,253514,354920,496888}'),
  (10, 4, 30738, '{46107,64550,90370,126518,177125,247975,347164,486030,680442,952619,1333666,1867133}'),
  (11, 0, 4032, '{6048,8467,11854,16596}'),
  (11, 1, 7903, '{11855,16596,23235,32529,45540,63756}'),
  (11, 2, 14555, '{21833,30565,42792,59908,83872,117420,164389,230144}'),
  (11, 3, 27256, '{40884,57238,80133,112186,157060,219884,307838,430973,603362,844706}'),
  (11, 4, 52255, '{78383,109736,153630,215082,301114,421560,590184,826257,1156760,1619464,2267250,3174150}'),
  (12, 0, 6854, '{10281,14393,20151,28211}'),
  (12, 1, 13435, '{20153,28214,39499,55298,77418,108385}'),
  (12, 2, 24744, '{37116,51962,72747,101846,142585,199619,279466,391253}'),
  (12, 3, 46336, '{69504,97306,136228,190719,267007,373809,523333,732666,1025732,1436025}'),
  (12, 4, 88833, '{133250,186549,261169,365637,511891,716648,1003307,1404630,1966482,2753074,3854304,5396025}'),
  (13, 0, 11652, '{17478,24469,34257,47960}'),
  (13, 1, 22839, '{34259,47962,67147,94005,131607,184250}'),
  (13, 2, 42065, '{63098,88337,123671,173140,242395,339353,475095,665133}'),
  (13, 3, 78771, '{118157,165419,231587,324221,453910,635474,889664,1245529,1743741,2441237}'),
  (13, 4, 151016, '{226524,317134,443987,621582,870215,1218300,1705621,2387869,3343016,4680223,6552312,9173237}');

-- chefes (BOSSES em js/rooms.js) e dificuldades (BOSS_DIFFS em js/game.js): vida, tier do item, raridade mínima e sorte
create table privado.chefes (chefe text primary key, vida bigint not null, tier int not null);
insert into privado.chefes (chefe, vida, tier) values ('guardiao', 800, 3), ('rainha', 2400, 5), ('raiz', 6000, 7), ('grilo', 15000, 9), ('imperatriz', 7500, 11), ('colosso', 50000, 13), ('tarasca', 90000, 13);
create table privado.dificuldades_chefe (dif int primary key, vida numeric not null, minima int not null, sorte float8 not null);
insert into privado.dificuldades_chefe (dif, vida, minima, sorte) values (0, 1, 2, 1.5), (1, 2.5, 3, 1.8), (2, 6, 3, 2.6);

alter table privado.carteiras_teste
  add column mochila bigint[] not null default '{}',
  add column favoritos bigint[] not null default '{}',                                       -- números dos itens (sem tier, raridade e Forja, que podem mudar)
  add column auto_venda smallint not null default -1 check (auto_venda between -1 and 4),     -- vende ao cair até esta raridade; -1 = guarda tudo
  add column n bigint not null default 68719476736 + floor(random() * 1000000000)::bigint,   -- número do próximo item
  add column luta jsonb;                                                                      -- { chefe, dif, em, minimo }
create table privado.chefes_teste (personagem uuid not null references public.personagens (id) on delete cascade, chefe text not null, dif int not null, semana date not null, primary key (personagem, chefe, dif, semana));

-- ---------- contas de um item ----------
create function privado.gasto_na_forja(cod bigint) returns bigint language sql stable set search_path = '' as $$
  select coalesce((select sum(c) from unnest(p.custos[1:(cod % 16)::int]) c), 0)::bigint from privado.precos_item p where p.tier = (cod / 256) % 16 and p.raridade = (cod / 16) % 16
$$;
-- venda: valor do item mais metade do que foi gasto na Forja (Gear.sellValue)
create function privado.venda_do_item(cod bigint) returns bigint language sql stable set search_path = '' as $$
  select p.valor + round(privado.gasto_na_forja(cod) / 2.0)::bigint from privado.precos_item p where p.tier = (cod / 256) % 16 and p.raridade = (cod / 16) % 16
$$;
-- soma de um atributo no item, já com a Forja (+12% por nível)
create function privado.atributo_do_item(i jsonb, p_k text) returns int language sql immutable set search_path = '' as $$
  select coalesce(sum(round((a ->> 'v')::numeric * (1 + .12 * (i ->> 'forja')::int))), 0)::int from jsonb_array_elements(i -> 'atributos') a where a ->> 'k' = p_k
$$;
-- nota que escolhe o pior item da mochila cheia (Gear.score; pesos de GEAR_STATS)
create function privado.nota_do_item(i jsonb) returns numeric language sql immutable set search_path = '' as $$
  select sum(round((a ->> 'v')::numeric * (1 + .12 * (i ->> 'forja')::int)) * case a ->> 'k' when 'hp' then 5 when 'block' then 1.5 when 'xp' then .8 when 'crit' then 1.5 when 'frag' then .6 when 'def' then 1.15 else 1 end)
  from jsonb_array_elements(i -> 'atributos') a
$$;
create function privado.item_para_o_jogo(per uuid, cod bigint) returns jsonb language sql stable set search_path = '' as $$
  select privado.item_do_numero(per, cod) || jsonb_build_object('num', cod / 65536, 'gasto', privado.gasto_na_forja(cod), 'valor', privado.venda_do_item(cod))
$$;

-- itens que acabaram de cair: a Auto Venda vende primeiro; o que passar de 200 na mochila é vendido do pior para o melhor. Favorito nunca é vendido
create function privado.receber_itens(per uuid, novos bigint[]) returns jsonb language plpgsql set search_path = '' as $$
declare w privado.carteiras_teste; auto bigint[]; fica bigint[]; cheia bigint[] := '{}'; sobra int; v bigint := 0;
begin
  select * into w from privado.carteiras_teste x where x.personagem = per for update;
  auto := array(select c from unnest(novos) c where (c / 16) % 16 <= w.auto_venda);
  fica := array(select c from unnest(novos) with ordinality u(c, o) where (c / 16) % 16 > w.auto_venda order by o);
  sobra := cardinality(w.mochila) + cardinality(fica) - 200;
  if sobra > 0 then                                                      -- a nota só é calculada nas raridades mais baixas, onde está o corte
    cheia := array(with c as (select c, (c / 16) % 16 r, false novo from unnest(w.mochila) c where c / 65536 <> all (w.favoritos) union all select c, (c / 16) % 16, true from unnest(fica) c),
      corte as (select r from c order by r offset sobra - 1 limit 1), p as (select c.*, privado.nota_do_item(privado.item_do_numero(per, c.c)) nota from c where c.r <= (select r from corte))
      select p.c from p order by p.r, p.nota, p.novo desc, p.c limit sobra);
  end if;
  update privado.carteiras_teste x set mochila = array(select c from unnest(w.mochila || fica) with ordinality u(c, o) where c <> all (cheia) order by o) where x.personagem = per;
  select coalesce(sum(privado.venda_do_item(c)), 0) into v from unnest(auto || cheia) c;
  if v > 0 then perform privado.mover_carteira(per, v, 'venda', true); end if;
  return jsonb_build_object('itens', (select coalesce(jsonb_agg(privado.item_para_o_jogo(per, c) order by o), '[]') from unnest(novos) with ordinality u(c, o)),
    'auto', cardinality(auto), 'cheia', cardinality(cheia), 'valor', v);
end $$;

-- ---------- pedidos com número único ----------
-- tranca o personagem e devolve a resposta guardada, se este número já foi atendido
create function privado.pedido_repetido(per uuid, p_pedido uuid, p_corpo text) returns jsonb language plpgsql set search_path = '' as $$
declare q privado.pedidos;
begin
  if p_pedido is null then raise exception 'Pedido sem número'; end if;
  perform pg_advisory_xact_lock(hashtextextended('carteira ' || per::text, 0));
  insert into privado.carteiras_teste (personagem) values (per) on conflict do nothing;
  select * into q from privado.pedidos x where x.personagem = per and x.numero = p_pedido;
  if q.numero is null then return null; end if;
  if q.corpo <> md5(p_corpo) then raise exception 'Este número já foi usado em outro pedido'; end if;
  return q.resposta || '{"repetido": true}';
end $$;
create function privado.guardar_pedido(per uuid, p_pedido uuid, p_corpo text, r jsonb) returns jsonb language plpgsql set search_path = '' as $$
begin
  r := r || jsonb_build_object('repetido', false, 'saldo', (select x.gold from privado.carteiras_teste x where x.personagem = per));
  insert into privado.pedidos (personagem, numero, corpo, resposta) values (per, p_pedido, md5(p_corpo), r);
  delete from privado.pedidos x where x.personagem = per and x.em < now() - interval '30 days';
  return r;
end $$;

-- ---------- lista de compras, agora com Forja, venda, favorito e Auto Venda ----------
create or replace function public.carteira_teste_lote(p_slot text, p_pedido uuid, p_itens jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); w privado.carteiras_teste; i jsonb; k text; tp text; n int; feito int; custo bigint; pr bigint[]; preco bigint; tem int; cod bigint; ids bigint[]; cods bigint[]; r jsonb; x1 jsonb;
begin
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) not between 1 and 100 then raise exception 'Lista inválida'; end if;
  r := privado.pedido_repetido(per, p_pedido, p_itens::text); if r is not null then return r; end if;
  r := '[]';
  for i in select * from jsonb_array_elements(p_itens) loop
    tp := i ->> 'tipo'; k := i ->> 'id'; feito := 0; custo := 0; x1 := '{}'; n := 1;
    if tp in ('status', 'poção', 'forja') or tp is null then
      if coalesce(i ->> 'n', '') !~ '^[0-9]{1,4}$' or (i ->> 'n')::int < 1 then raise exception 'Quantidade inválida'; end if;
      n := (i ->> 'n')::int;
    end if;
    if tp in ('forja', 'favorito') and coalesce(k, '') !~ '^[0-9]{1,15}$' then raise exception 'Item inválido'; end if;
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
      select c into cod from unnest(w.mochila) c where c / 65536 = k::bigint;
      if cod is null then raise exception 'Este item não está mais na mochila'; end if;
      select x.custos into pr from privado.precos_item x where x.tier = (cod / 256) % 16 and x.raridade = (cod / 16) % 16;
      tem := (cod % 16)::int;
      while feito < n and tem + feito < cardinality(pr) and custo + pr[tem + feito + 1] <= w.gold loop custo := custo + pr[tem + feito + 1]; feito := feito + 1; end loop;
      if feito > 0 then
        perform privado.mover_carteira(per, -custo, 'forja', true);
        update privado.carteiras_teste x set mochila = array_replace(x.mochila, cod, cod + feito) where x.personagem = per;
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
    else raise exception 'Compra desconhecida'; end if;
    r := r || (jsonb_build_object('tipo', tp, 'id', k, 'pediu', n, 'feito', feito, 'custo', custo) || x1);
  end loop;
  return privado.guardar_pedido(per, p_pedido, p_itens::text, jsonb_build_object('pontos', (select x.pontos from privado.carteiras_teste x where x.personagem = per), 'itens', r));
end $$;

-- ---------- itens caindo (só no teste: no jogo eles vêm da caçada) ----------
create function public.carteira_teste_caem(p_slot text, p_pedido uuid, p_n int, p_tier int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); corpo text := jsonb_build_array('caem', p_n, p_tier)::text; r jsonb; n0 bigint; novos bigint[];
begin
  if p_n is null or p_tier is null or p_n not between 1 and 200 or p_tier not between 1 and 13 then raise exception 'Quantidade inválida'; end if;
  r := privado.pedido_repetido(per, p_pedido, corpo); if r is not null then return r; end if;
  update privado.carteiras_teste x set n = x.n + p_n where x.personagem = per returning x.n - p_n into n0;
  novos := array(select (n0 + g) * 65536 + 4096 + p_tier * 256 + privado.raridade_de(privado.fracao(privado.sorteio(per, n0 + g, 0), 2), 0, 1) * 16 from generate_series(0, p_n - 1) g);
  return privado.guardar_pedido(per, p_pedido, corpo, privado.receber_itens(per, novos));
end $$;

-- ---------- chefe: a luta começa e termina no servidor ----------
-- teto de dano por segundo com o que o servidor conhece: nível, Status e a melhor peça de cada tipo. A folga é grande (40 golpes por segundo) para nunca recusar luta honesta
create function privado.teto_de_dano(per uuid, p_nivel int) returns numeric language sql stable set search_path = '' as $$
  with w as (select * from privado.carteiras_teste x where x.personagem = per),
  i as (select privado.item_do_numero(per, c) j from w, unnest(w.mochila) c),
  m as (select max(privado.atributo_do_item(i.j, 'dmg')) d, max(privado.atributo_do_item(i.j, 'golpe')) g, max(privado.atributo_do_item(i.j, 'hab')) h from i group by i.j ->> 'peca')
  select (6 + 2 * coalesce((w.pontos ->> 'for')::int, 0) + floor(p_nivel * .8) + coalesce((select sum(d) from m), 0))
    * (1 + (coalesce((select sum(g) + sum(h) from m), 0) + 2 * coalesce((w.pontos ->> 'esp')::int, 0)) / 100.0) * 40 from w
$$;
-- o nível vem da tela só nesta etapa, porque é de mentira. Na virada, é o do servidor (public.progresso)
create function public.carteira_teste_chefe(p_slot text, p_chefe text, p_dif int, p_nivel int) returns jsonb language plpgsql security definer set search_path = '' as $$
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
  update privado.carteiras_teste x set luta = jsonb_build_object('chefe', p_chefe, 'dif', p_dif, 'em', now(), 'minimo', minimo) where x.personagem = per;
  return jsonb_build_object('vida', c.vida * d.vida, 'teto', round(teto), 'minimo', minimo);
end $$;
create function public.carteira_teste_venci(p_slot text, p_pedido uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); l jsonb; r jsonb; passou float8; c privado.chefes; d privado.dificuldades_chefe; num bigint;
begin
  r := privado.pedido_repetido(per, p_pedido, 'venci'); if r is not null then return r; end if;
  select x.luta into l from privado.carteiras_teste x where x.personagem = per for update;
  if l is null then raise exception 'Nenhuma luta aberta'; end if;
  passou := extract(epoch from clock_timestamp() - (l ->> 'em')::timestamptz);
  if passou < (l ->> 'minimo')::int then raise exception 'Vitória rápida demais para a sua força'; end if;
  if passou > 3600 then raise exception 'Esta luta passou do tempo. Comece de novo'; end if;
  select * into c from privado.chefes x where x.chefe = l ->> 'chefe'; select * into d from privado.dificuldades_chefe x where x.dif = (l ->> 'dif')::int;
  insert into privado.chefes_teste (personagem, chefe, dif, semana) values (per, c.chefe, d.dif, date_trunc('week', (l ->> 'em')::timestamptz at time zone 'America/Sao_Paulo')::date);
  update privado.carteiras_teste x set luta = null, n = x.n + 1 where x.personagem = per returning x.n - 1 into num;
  r := privado.receber_itens(per, array[num * 65536 + 4096 + c.tier * 256 + privado.raridade_de(privado.fracao(privado.sorteio(per, num, 0), 2), d.minima, d.sorte) * 16]);
  return privado.guardar_pedido(per, p_pedido, 'venci', r || jsonb_build_object('segundos', round(passou::numeric, 1)));
end $$;

-- ---------- o que a janela mostra ----------
create function public.carteira_teste_mochila(p_slot text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot);
begin
  return coalesce((select jsonb_build_object('auto', x.auto_venda, 'favoritos', to_jsonb(x.favoritos), 'luta', x.luta,
    'itens', (select coalesce(jsonb_agg(privado.item_para_o_jogo(per, c) order by o), '[]') from unnest(x.mochila) with ordinality u(c, o))) from privado.carteiras_teste x where x.personagem = per),
    '{"auto": -1, "favoritos": [], "luta": null, "itens": []}');
end $$;
create or replace function public.carteira_teste_precos() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('status', (select jsonb_object_agg(x.atributo, to_jsonb(x.custos)) from privado.precos_status x), 'poção', (select jsonb_object_agg(x.id, x.custo) from privado.precos_pocao x),
    'item', (select jsonb_agg(to_jsonb(x)) from privado.precos_item x), 'chefe', (select jsonb_agg(to_jsonb(x)) from privado.chefes x), 'dificuldade', (select jsonb_agg(to_jsonb(x) order by x.dif) from privado.dificuldades_chefe x))
$$;
create or replace function public.carteira_teste_zerar(p_slot text) returns void language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot);
begin
  perform pg_advisory_xact_lock(hashtextextended('carteira ' || per::text, 0));
  delete from privado.carteiras_teste q where q.personagem = per;
  delete from privado.chefes_teste q where q.personagem = per;
  delete from privado.pedidos q where q.personagem = per;
  delete from public.movimentos m where m.personagem = per and m.teste;
end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke all on privado.precos_item, privado.chefes, privado.dificuldades_chefe, privado.chefes_teste from public, anon, authenticated;
revoke execute on function public.carteira_teste_caem(text, uuid, int, int), public.carteira_teste_chefe(text, text, int, int), public.carteira_teste_venci(text, uuid), public.carteira_teste_mochila(text) from public, anon;
grant execute on function public.carteira_teste_caem(text, uuid, int, int), public.carteira_teste_chefe(text, text, int, int), public.carteira_teste_venci(text, uuid), public.carteira_teste_mochila(text) to authenticated;
