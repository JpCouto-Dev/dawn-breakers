-- Carteira de Gold no servidor, etapa 5 (ok do Sato, 2026-12-28): Mercado. A compra confere o saldo, paga o vendedor e entrega o item numa operação só.
-- Modo de teste no ADMIN: anúncios, itens, Gold e Rubis de mentira. O Mercado de verdade (public.anuncios, public.itens, public.rubis) não muda.

-- item comprado: ganha um número novo do comprador e guarda de onde veio, porque a peça é remontada com o personagem e o número originais
create table privado.comprados_teste (personagem uuid not null references public.personagens (id) on delete cascade, num bigint not null, raiz uuid not null, raiz_num bigint not null, primary key (personagem, num));
create function privado.origem_do_item(per uuid, p_num bigint, out raiz uuid, out raiz_num bigint) language plpgsql stable set search_path = '' as $$
begin
  select q.raiz, q.raiz_num into raiz, raiz_num from privado.comprados_teste q where q.personagem = per and q.num = p_num;
  if raiz is null then raiz := per; raiz_num := p_num; end if;
end $$;
create function privado.item_da_carteira(per uuid, cod bigint) returns jsonb language sql stable set search_path = '' as $$
  select privado.item_do_numero(o.raiz, o.raiz_num * 65536 + cod % 65536) || jsonb_build_object('id', cod::text) from privado.origem_do_item(per, cod / 65536) o
$$;

create table privado.anuncios_teste (
  id uuid primary key default gen_random_uuid(),
  vendedor uuid references public.personagens (id) on delete cascade,     -- vazio = vendedor de mentira, para provar tudo com uma conta só
  para uuid references public.personagens (id) on delete cascade,         -- quem vê o anúncio do vendedor de mentira
  cod bigint not null, raiz uuid not null, raiz_num bigint not null,
  moeda text not null check (moeda in ('gold', 'rubi')), preco bigint not null check (preco between 2 and 1000000000000), em timestamptz not null default now(),
  check ((vendedor is null) = (para is not null))
);
create index anuncios_teste_vendedor on privado.anuncios_teste (vendedor);
create table privado.vendas_teste (id bigint generated always as identity primary key, item jsonb not null, vendedor uuid, comprador uuid, moeda text not null, preco bigint not null, taxa bigint not null, em timestamptz not null default now());
create index vendas_teste_vendedor on privado.vendas_teste (vendedor, id desc);
create index vendas_teste_comprador on privado.vendas_teste (comprador, id desc);
create table privado.rubis_teste (dono uuid primary key, saldo bigint not null default 500 check (saldo >= 0));   -- Rubi é por conta
create function privado.mover_rubi_teste(p_dono uuid, p_valor bigint) returns void language plpgsql set search_path = '' as $$
begin
  insert into privado.rubis_teste (dono) values (p_dono) on conflict do nothing;
  update privado.rubis_teste q set saldo = q.saldo + p_valor where q.dono = p_dono and q.saldo + p_valor >= 0;
  if not found then raise exception 'Rubis insuficientes'; end if;
end $$;

-- a compra. Tudo ou nada: qualquer recusa desfaz a operação inteira. comprador vazio = comprador de mentira
create function privado.fechar_venda(p_anuncio uuid, comprador uuid, p_moeda text, p_preco bigint) returns jsonb language plpgsql set search_path = '' as $$
declare a privado.anuncios_teste; taxa bigint; dono_v uuid; dono_c uuid; num bigint; j jsonb;
begin
  select * into a from privado.anuncios_teste q where q.id = p_anuncio for update;
  if a.id is null or a.para <> comprador then raise exception 'Este item já foi vendido ou retirado'; end if;
  if a.moeda is distinct from p_moeda or a.preco is distinct from p_preco then raise exception 'O preço mudou. Confira de novo.'; end if;
  select p.dono into dono_v from public.personagens p where p.id = a.vendedor; select p.dono into dono_c from public.personagens p where p.id = comprador;
  if dono_v = dono_c then raise exception 'Este anúncio é da sua própria conta'; end if;
  taxa := (a.preco + 9) / 10;                                             -- 10%, arredondada para cima. Sai do jogo
  if comprador is not null then
    if (select cardinality(q.mochila) from privado.carteiras_teste q where q.personagem = comprador) >= 200 then raise exception 'Mochila cheia'; end if;
    if a.moeda = 'gold' then perform privado.mover_carteira(comprador, -a.preco, 'mercado compra', true); else perform privado.mover_rubi_teste(dono_c, -a.preco); end if;
    update privado.carteiras_teste q set n = q.n + 1, mochila = q.mochila || (q.n * 65536 + a.cod % 65536) where q.personagem = comprador returning q.n - 1 into num;
    insert into privado.comprados_teste (personagem, num, raiz, raiz_num) values (comprador, num, a.raiz, a.raiz_num);
  end if;
  if a.vendedor is not null then
    if a.moeda = 'gold' then perform privado.mover_carteira(a.vendedor, a.preco - taxa, 'mercado venda', true); else perform privado.mover_rubi_teste(dono_v, a.preco - taxa); end if;
    delete from privado.comprados_teste q where q.personagem = a.vendedor and q.num = a.cod / 65536;
  end if;
  delete from privado.anuncios_teste q where q.id = a.id;
  j := privado.item_do_numero(a.raiz, a.raiz_num * 65536 + a.cod % 65536);
  insert into privado.vendas_teste (item, vendedor, comprador, moeda, preco, taxa) values (j, a.vendedor, comprador, a.moeda, a.preco, taxa);
  return jsonb_build_object('num', num, 'item', j, 'preco', a.preco, 'taxa', taxa, 'moeda', a.moeda);
end $$;
-- tranca as duas carteiras sempre na mesma ordem, para duas compras cruzadas não travarem uma na outra
create function privado.trancar_carteiras(a uuid, b uuid) returns void language plpgsql set search_path = '' as $$
declare x uuid;
begin for x in select distinct q from unnest(array[a, b]) q where q is not null order by q loop perform pg_advisory_xact_lock(hashtextextended('carteira ' || x::text, 0)); end loop; end $$;

create function public.carteira_teste_comprar(p_slot text, p_pedido uuid, p_anuncio uuid, p_moeda text, p_preco bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); corpo text := jsonb_build_array('comprar', p_anuncio, p_moeda, p_preco)::text; r jsonb;
begin
  perform privado.trancar_carteiras(per, (select q.vendedor from privado.anuncios_teste q where q.id = p_anuncio));
  r := privado.pedido_repetido(per, p_pedido, corpo); if r is not null then return r; end if;
  perform privado.acertar_teste(per);                                     -- o Gold da caçada até agora já conta para pagar
  return privado.guardar_pedido(per, p_pedido, corpo, privado.fechar_venda(p_anuncio, per, p_moeda, p_preco));
end $$;
-- só no teste, para provar com uma conta só: alguém de mentira anuncia um item para você ('anuncia') ou compra o seu ('compra')
create function public.carteira_teste_robo(p_slot text, p_faz text, p_anuncio uuid default null, p_moeda text default 'gold', p_preco bigint default 1000) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); a privado.anuncios_teste; robo uuid := '00000000-0000-0000-0000-000000000000'; num bigint := 68719476736 + floor(random() * 1000000000)::bigint; novo uuid;
begin
  perform privado.trancar_carteiras(per, null);
  insert into privado.carteiras_teste (personagem) values (per) on conflict do nothing;
  if p_faz = 'anuncia' then
    if (select count(*) from privado.anuncios_teste q where q.para = per) >= 20 then raise exception 'Limite de 20 anúncios'; end if;
    insert into privado.anuncios_teste (para, cod, raiz, raiz_num, moeda, preco) values (per, num * 65536 + 4096 + 9 * 256 + privado.raridade_de(random(), 1, 1) * 16, robo, num, p_moeda, p_preco) returning id into novo;
    return jsonb_build_object('anuncio', novo);
  end if;
  select * into a from privado.anuncios_teste q where q.id = p_anuncio and q.vendedor = per;
  if a.id is null then raise exception 'Este item já foi vendido ou retirado'; end if;
  return privado.fechar_venda(a.id, null, a.moeda, a.preco);
end $$;
create function public.carteira_teste_mercado(p_slot text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); eu uuid := auth.uid();
begin
  return jsonb_build_object('rubi', coalesce((select q.saldo from privado.rubis_teste q where q.dono = eu), 500),
    'anuncios', coalesce((select jsonb_agg(x.j) from (select jsonb_build_object('id', a.id, 'item', privado.item_do_numero(a.raiz, a.raiz_num * 65536 + a.cod % 65536) || jsonb_build_object('gasto', privado.gasto_na_forja(a.cod), 'num', a.cod / 65536), 'moeda', a.moeda, 'preco', a.preco,
        'vend', case when a.vendedor is null then 'Vendedor de mentira' else coalesce(f.apelido, 'Jogador') end, 'meu', a.vendedor is not distinct from per, 'minha', p.dono is not distinct from eu) j
      from privado.anuncios_teste a left join public.personagens p on p.id = a.vendedor left join public.perfis f on f.id = p.dono where a.para is null or a.para = per order by a.vendedor is not distinct from per desc, a.em desc limit 60) x), '[]'),
    'vendas', coalesce((select jsonb_agg(x.j) from (select jsonb_build_object('item', v.item, 'moeda', v.moeda, 'preco', v.preco, 'taxa', v.taxa, 'vendi', v.vendedor is not distinct from per, 'em', v.em) j from privado.vendas_teste v where per in (v.vendedor, v.comprador) order by v.id desc limit 10) x), '[]'));
end $$;

-- ---------- as funções das etapas 3 e 4, agora sabendo remontar item comprado ----------
create or replace function privado.item_para_o_jogo(per uuid, cod bigint) returns jsonb language sql stable set search_path = '' as $$
  select privado.item_da_carteira(per, cod) || jsonb_build_object('num', cod / 65536, 'gasto', privado.gasto_na_forja(cod), 'valor', privado.venda_do_item(cod))
$$;
create or replace function privado.receber_itens(per uuid, novos bigint[]) returns jsonb language plpgsql set search_path = '' as $$
declare w privado.carteiras_teste; auto bigint[]; fica bigint[]; cheia bigint[] := '{}'; sobra int; v bigint := 0;
begin
  select * into w from privado.carteiras_teste x where x.personagem = per for update;
  auto := array(select c from unnest(novos) c where (c / 16) % 16 <= w.auto_venda);
  fica := array(select c from unnest(novos) with ordinality u(c, o) where (c / 16) % 16 > w.auto_venda order by o);
  sobra := cardinality(w.mochila) + cardinality(fica) - 200;
  if sobra > 0 then                                                      -- a nota só é calculada nas raridades mais baixas, onde está o corte
    cheia := array(with c as (select c, (c / 16) % 16 r, false novo from unnest(w.mochila) c where c / 65536 <> all (w.favoritos) union all select c, (c / 16) % 16, true from unnest(fica) c),
      corte as (select r from c order by r offset sobra - 1 limit 1), p as (select c.*, privado.nota_do_item(privado.item_da_carteira(per, c.c)) nota from c where c.r <= (select r from corte))
      select p.c from p order by p.r, p.nota, p.novo desc, p.c limit sobra);
  end if;
  update privado.carteiras_teste x set mochila = array(select c from unnest(w.mochila || fica) with ordinality u(c, o) where c <> all (cheia) order by o) where x.personagem = per;
  select coalesce(sum(privado.venda_do_item(c)), 0) into v from unnest(auto || cheia) c;
  if v > 0 then perform privado.mover_carteira(per, v, 'venda', true); end if;
  return jsonb_build_object('itens', (select coalesce(jsonb_agg(privado.item_para_o_jogo(per, c) order by o), '[]') from unnest(novos) with ordinality u(c, o)),
    'auto', cardinality(auto), 'cheia', cardinality(cheia), 'valor', v);
end $$;
create or replace function privado.bonus_de_gold(per uuid, out mult float8, out sorte float8) language plpgsql stable set search_path = '' as $$
declare w privado.carteiras_teste; frt int; frag int; luck int; po boolean; escama boolean;
begin
  select * into w from privado.carteiras_teste x where x.personagem = per;
  if w.espelho is not null then
    frt := (w.espelho ->> 'frt')::int; frag := (w.espelho ->> 'frag')::int; luck := (w.espelho ->> 'luck')::int; po := (w.espelho ->> 'po')::boolean; escama := (w.espelho ->> 'escama')::boolean;
  else
    frt := coalesce((w.pontos ->> 'frt')::int, 0);
    select coalesce(sum(privado.atributo_do_item(i, 'frag')), 0), coalesce(sum(privado.atributo_do_item(i, 'luck')), 0) into frag, luck from (select privado.item_da_carteira(per, c) i from unnest(w.vestidos) c) q;
    po := exists (select 1 from privado.chefes_teste x where x.personagem = per and x.chefe = 'rainha'); escama := exists (select 1 from privado.chefes_teste x where x.personagem = per and x.chefe = 'tarasca');
  end if;
  mult := (1 + frt * .1) * case when po then 1.25 else 1 end * case when escama then 1.15 else 1 end * (1 + frag / 100.0);
  sorte := least(1, least(60, frt) * .01 + luck / 100.0);
end $$;
create or replace function privado.teto_de_dano(per uuid, p_nivel int) returns numeric language sql stable set search_path = '' as $$
  with w as (select * from privado.carteiras_teste x where x.personagem = per),
  i as (select privado.item_da_carteira(per, c) j from w, unnest(w.mochila || w.vestidos) c),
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
    cod := null; tp := i ->> 'tipo'; k := i ->> 'id'; feito := 0; custo := 0; x1 := '{}'; n := 1;
    if tp in ('status', 'poção', 'forja') or tp is null then
      if coalesce(i ->> 'n', '') !~ '^[0-9]{1,4}$' or (i ->> 'n')::int < 1 then raise exception 'Quantidade inválida'; end if;
      n := (i ->> 'n')::int;
    end if;
    if tp in ('forja', 'favorito', 'vestir', 'tirar', 'tarefa', 'anunciar') and coalesce(k, '') !~ '^[0-9]{1,15}$' then raise exception 'Item inválido'; end if;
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
      x1 := privado.item_da_carteira(per, cod);
      if x1 ->> 'classe' <> (select p.classe from public.personagens p where p.id = per) then raise exception 'Esta arma é de outra classe'; end if;
      cods := array(select c from unnest(w.vestidos) c where privado.item_da_carteira(per, c) ->> 'peca' = x1 ->> 'peca');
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
    elsif tp = 'anunciar' then                                           -- o item sai da mochila e fica guardado no anúncio
      select c into cod from unnest(w.mochila) c where c / 65536 = k::bigint;
      if cod is null then raise exception 'Este item não está mais na mochila'; end if;
      if k::bigint = any (w.favoritos) then raise exception 'Item favorito não pode ser vendido'; end if;
      if coalesce(i ->> 'moeda', '') not in ('gold', 'rubi') then raise exception 'Moeda inválida'; end if;
      if coalesce(i ->> 'preco', '') !~ '^[0-9]{1,13}$' or (i ->> 'preco')::bigint not between 2 and 1000000000000 then raise exception 'Preço inválido'; end if;
      if (select count(*) from privado.anuncios_teste a where a.vendedor = per) >= 20 then raise exception 'Limite de 20 anúncios por personagem'; end if;
      update privado.carteiras_teste x set mochila = array_remove(x.mochila, cod) where x.personagem = per;
      insert into privado.anuncios_teste (vendedor, cod, raiz, raiz_num, moeda, preco) select per, cod, o.raiz, o.raiz_num, i ->> 'moeda', (i ->> 'preco')::bigint from privado.origem_do_item(per, k::bigint) o returning jsonb_build_object('anuncio', id) into x1;
      feito := 1;
    elsif tp = 'retirar' then
      if cardinality(w.mochila) >= 200 then raise exception 'Mochila cheia'; end if;
      delete from privado.anuncios_teste a where a.id::text = k and a.vendedor = per returning a.cod into cod;
      if cod is null then raise exception 'Este item já foi vendido ou retirado'; end if;
      update privado.carteiras_teste x set mochila = x.mochila || cod where x.personagem = per; feito := 1;
    else raise exception 'Compra desconhecida'; end if;
    r := r || (jsonb_build_object('tipo', tp, 'id', k, 'pediu', n, 'feito', feito, 'custo', custo) || x1);
  end loop;
  return privado.guardar_pedido(per, p_pedido, p_itens::text, jsonb_build_object('pontos', (select x.pontos from privado.carteiras_teste x where x.personagem = per), 'itens', r));
end $$;
create or replace function public.carteira_teste_zerar(p_slot text) returns void language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot);
begin
  perform pg_advisory_xact_lock(hashtextextended('carteira ' || per::text, 0));
  delete from privado.carteiras_teste q where q.personagem = per;
  delete from privado.chefes_teste q where q.personagem = per;
  delete from privado.desafios_teste q where q.personagem = per;
  delete from privado.anuncios_teste q where per in (q.vendedor, q.para);
  delete from privado.comprados_teste q where q.personagem = per;
  delete from privado.vendas_teste q where per in (q.vendedor, q.comprador);
  delete from privado.rubis_teste q where q.dono = auth.uid();
  delete from privado.pedidos q where q.personagem = per;
  delete from public.movimentos m where m.personagem = per and m.teste;
end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke all on privado.comprados_teste, privado.anuncios_teste, privado.vendas_teste, privado.rubis_teste from public, anon, authenticated;
revoke execute on function public.carteira_teste_comprar(text, uuid, uuid, text, bigint), public.carteira_teste_robo(text, text, uuid, text, bigint), public.carteira_teste_mercado(text) from public, anon;
grant execute on function public.carteira_teste_comprar(text, uuid, uuid, text, bigint), public.carteira_teste_robo(text, text, uuid, text, bigint), public.carteira_teste_mercado(text) to authenticated;
