-- Caçada no servidor, em teste (pedido do Sato, 2026-12-27). O jogo avisa o que derrotou, cerca de uma vez por minuto, e o servidor
-- confere, faz as contas, sorteia os drops e credita na carteira, nos itens e no progresso do servidor. O save do jogador não muda,
-- e tudo isto será apagado no reset do beta. Ainda sem os bônus de Status e itens (vêm junto com os gastos no servidor), chefes e ganho offline.

create table public.progresso (
  personagem uuid primary key references public.personagens (id) on delete cascade,
  nivel int not null default 1 check (nivel >= 1),
  xp numeric not null default 0 check (xp >= 0),
  folego numeric not null default 90,                                  -- mortes que ainda podem ser aceitas: enche 1,5 por segundo, até 900
  avisos uuid[] not null default '{}',                                  -- os últimos avisos aceitos: um aviso repetido não conta de novo
  atualizado_em timestamptz not null default now()
);
alter table public.progresso enable row level security;
revoke all on public.progresso from public, anon, authenticated;
grant select on public.progresso to authenticated;
create policy "progresso: ver o meu" on public.progresso for select to authenticated
  using (exists (select 1 from public.personagens p where p.id = personagem and p.dono = (select auth.uid())));

alter table public.cacadas add column xp_jogo numeric not null default 0, add column xp_servidor numeric not null default 0;
alter table privado.areas add column xp numeric not null default 1;    -- xpMul de js/rooms.js
update privado.areas a set xp = v.m from (values ('santuario', .8), ('copa', 1.1), ('cristal', .9), ('pantano', 1.06), ('ambar', .91), ('cidadela', .89), ('trono', .92)) v(s, m) where a.sala = v.s;

-- XP de um monstro sem os bônus do personagem (as raras dão o mesmo XP)
create function privado.xp_monstro(p_tipo int, p_tier int, p_dif int, p_mul numeric) returns numeric language sql immutable set search_path = '' as $$
  select round(round(round((array[4, 5, 5, 6, 10])[p_tipo] * 1.6 ^ (p_tier - 1)::numeric) * p_mul) * 1.6 ^ (13 * p_dif)::numeric)
$$;
-- XP para passar do nível (Stats.xpNeed)
create function privado.xp_do_nivel(l int) returns numeric language sql immutable set search_path = '' as $$
  select floor(30 * 1.42 ^ (least(l, 20) - 1)::numeric * 1.25 ^ greatest(0, least(l, 50) - 20)::numeric * 1.115 ^ greatest(0, l - 50)::numeric)
$$;

-- equipamentos na mochila; os que estão à venda contam, os vestidos e os anéis não
create function privado.na_mochila(p_personagem uuid) returns int language sql stable set search_path = '' as $$
  select count(*)::int from public.itens i where i.personagem = p_personagem and not i.equipado and i.peca <> 'anel'
$$;
-- mochila de 200: o que passar disso é vendido, do pior para o melhor. Item à venda no Mercado não é tocado
create function privado.limitar_mochila(p_personagem uuid, out vendidos int, out valor bigint) language plpgsql set search_path = '' as $$
declare sobra int := privado.na_mochila(p_personagem) - 200;
begin
  vendidos := 0; valor := 0;
  if sobra <= 0 then return; end if;
  with pior as (
    select i.id from public.itens i where i.personagem = p_personagem and not i.equipado and i.peca <> 'anel'
      and not exists (select 1 from public.anuncios a where a.item = i.id)
    order by i.raridade, i.forja, i.tier, i.criado_em limit sobra),
  fora as (delete from public.itens i using pior where i.id = pior.id returning i.raridade, i.tier, i.gasto)
  select count(*), coalesce(sum(round(20 * 1.7 ^ (tier - 1)::numeric * (array[1.0, 1.4, 1.9, 2.6, 3.6])[raridade + 1] ^ 2) + round(gasto / 2.0)), 0) into vendidos, valor from fora;
end $$;

create function privado.meu_progresso(per uuid) returns public.progresso language plpgsql set search_path = '' as $$
declare g public.progresso;
begin
  -- só no teste: começa no nível que está no save. No beta, todo mundo começa do 1
  insert into public.progresso (personagem, nivel) select p.id, least(p.nivel, 1000) from public.personagens p where p.id = per on conflict do nothing;
  insert into public.carteiras (personagem) values (per) on conflict do nothing;
  select * into g from public.progresso x where x.personagem = per for update;
  return g;
end $$;
create function privado.resumo_servidor(per uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('nivel', g.nivel, 'xp', g.xp, 'falta', privado.xp_do_nivel(g.nivel), 'gold', c.gold, 'dourados', c.dourados, 'itens', privado.na_mochila(per))
  from public.progresso g join public.carteiras c on c.personagem = g.personagem where g.personagem = per
$$;

-- o aviso do jogo. p_mortes por tipo de monstro; p_gold, p_xp, p_dourados e p_drops são o que o jogo calculou, só para comparar
create function public.cacada_avisar(p_slot text, p_aviso uuid, p_sala text, p_dif int, p_segundos int, p_mortes int[], p_gold numeric, p_xp numeric, p_dourados int, p_drops int[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  per uuid := privado.meu_personagem(p_slot); pr public.progresso; a privado.areas; niv int; mel int; vend record;
  total int; livre int; seg int; aceitas int := 0; gold numeric := 0; xpg numeric := 0; dour int := 0; dr bigint[] := '{0,0,0,0,0}'; r int; x numeric; g numeric; ex numeric; cai boolean;
  novos jsonb := '[]'; it public.itens; agora timestamptz; ganho bigint;
begin
  if p_aviso is null or p_dif is null or p_dif not between 0 and 2
     or coalesce(array_length(p_mortes, 1), 0) <> 5 or coalesce(array_length(p_drops, 1), 0) <> 5 or array_position(p_mortes, null) is not null or array_position(p_drops, null) is not null
     or 0 > any (p_mortes) or 600 < any (p_mortes) or 0 > any (p_drops) or 600 < any (p_drops)
     or p_gold is null or not (p_gold between 0 and 1e30) or p_xp is null or not (p_xp between 0 and 1e30)
     or p_dourados is null or p_dourados not between 0 and 20000 then raise exception 'Caçada inválida'; end if;
  select * into a from privado.areas where sala = p_sala;
  if a.sala is null then raise exception 'Caçada inválida'; end if;
  perform pg_advisory_xact_lock(hashtextextended(per::text, 0));
  pr := privado.meu_progresso(per); agora := clock_timestamp();
  if p_aviso = any (pr.avisos) then return privado.resumo_servidor(per) || jsonb_build_object('repetido', true); end if;
  -- só no teste: o nível do save também abre a área, porque o do servidor ainda sobe sem os bônus de XP
  select greatest(pr.nivel, p.nivel) into niv from public.personagens p where p.id = per;
  if niv < (case p_dif when 0 then a.nivel else 56 * p_dif + 4 * a.ordem end) then raise exception 'Nível insuficiente para esta área'; end if;
  pr.folego := least(900, pr.folego + greatest(0, extract(epoch from agora - pr.atualizado_em)) * 1.5);
  livre := floor(pr.folego); seg := greatest(1, least(coalesce(p_segundos, 60), 120));
  select sum(m) into total from unnest(p_mortes) m;
  for tipo in 1..5 loop
    g := privado.gold_monstro(tipo, a.tier, p_dif); ex := privado.xp_monstro(tipo, a.tier, p_dif, a.xp);
    for i in 1..p_mortes[tipo] loop
      exit when aceitas >= livre;
      aceitas := aceitas + 1; xpg := xpg + ex; cai := false;
      x := random()::numeric / a.raras;
      if x < 2.0 / 300 then                                            -- criatura rara: Dourado ou Celestial
        if x < 1.0 / 300 then gold := gold + g * 3; dour := dour + 3; else gold := gold + g * 5; dour := dour + 30; end if;
        r := privado.sortear_raridade(1, 1.6); cai := true;
      else
        gold := gold + g;
        if random() < 1.0 / 120 then r := privado.sortear_raridade(); cai := true; end if;
      end if;
      if cai then
        dr[r + 1] := dr[r + 1] + 1;
        it := privado.criar_equipamento(per, a.tier, r, 'caçada'); novos := novos || privado.item_json(it);
      end if;
    end loop;
  end loop;
  select * into vend from privado.limitar_mochila(per);
  ganho := round(gold)::bigint + vend.valor;
  update public.carteiras c set gold = c.gold + ganho, dourados = c.dourados + dour, atualizado_em = agora where c.personagem = per;
  mel := pr.nivel; pr.xp := pr.xp + xpg;
  while pr.xp >= privado.xp_do_nivel(mel) and mel < 100000 loop pr.xp := pr.xp - privado.xp_do_nivel(mel); mel := mel + 1; end loop;
  update public.progresso set nivel = mel, xp = pr.xp, folego = pr.folego - aceitas, avisos = (array[p_aviso] || pr.avisos)[1:20], atualizado_em = agora where personagem = per;
  insert into public.cacadas as c (personagem, sala, dif, segundos, mortes, aceitas, gold_jogo, gold_servidor, xp_jogo, xp_servidor, dourados_jogo, dourados_servidor, drops_jogo, drops_servidor, maior_ritmo, atualizado_em)
  values (per, p_sala, p_dif, seg, total, aceitas, p_gold, gold, p_xp, xpg, p_dourados, dour, p_drops, dr, case when seg >= 30 then round(total * 60.0 / seg, 1) else 0 end, agora)
  on conflict (personagem, sala, dif, dia) do update set
    segundos = c.segundos + excluded.segundos, mortes = c.mortes + excluded.mortes, aceitas = c.aceitas + excluded.aceitas,
    gold_jogo = c.gold_jogo + excluded.gold_jogo, gold_servidor = c.gold_servidor + excluded.gold_servidor,
    xp_jogo = c.xp_jogo + excluded.xp_jogo, xp_servidor = c.xp_servidor + excluded.xp_servidor,
    dourados_jogo = c.dourados_jogo + excluded.dourados_jogo, dourados_servidor = c.dourados_servidor + excluded.dourados_servidor,
    drops_jogo = (select array_agg(c.drops_jogo[n] + excluded.drops_jogo[n] order by n) from generate_series(1, 5) n),
    drops_servidor = (select array_agg(c.drops_servidor[n] + excluded.drops_servidor[n] order by n) from generate_series(1, 5) n),
    maior_ritmo = greatest(c.maior_ritmo, excluded.maior_ritmo), atualizado_em = excluded.atualizado_em;
  return privado.resumo_servidor(per) || jsonb_build_object('ganho', jsonb_build_object('mortes', total, 'aceitas', aceitas, 'gold', gold, 'xp', xpg, 'dourados', dour,
    'itens', novos, 'vendidos', vend.vendidos, 'valor', vend.valor));
end $$;

-- a janela de teste: saldo do servidor, a comparação de hoje e os últimos drops
create function public.cacada_ver(p_slot text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot);
begin
  perform privado.meu_progresso(per);
  return privado.resumo_servidor(per) || jsonb_build_object(
    'hoje', (select jsonb_build_object('segundos', coalesce(sum(c.segundos), 0), 'mortes', coalesce(sum(c.mortes), 0), 'aceitas', coalesce(sum(c.aceitas), 0),
        'gold', jsonb_build_array(coalesce(sum(c.gold_jogo), 0), coalesce(sum(c.gold_servidor), 0)), 'xp', jsonb_build_array(coalesce(sum(c.xp_jogo), 0), coalesce(sum(c.xp_servidor), 0)),
        'dourados', jsonb_build_array(coalesce(sum(c.dourados_jogo), 0), coalesce(sum(c.dourados_servidor), 0)),
        'drops', jsonb_build_array(coalesce(sum((select sum(d) from unnest(c.drops_jogo) d)), 0), coalesce(sum((select sum(d) from unnest(c.drops_servidor) d)), 0)))
      from public.cacadas c where c.personagem = per and c.dia = current_date and c.xp_servidor > 0),
    'drops', coalesce((select jsonb_agg(x.j) from (select privado.item_json(i) || jsonb_build_object('em', i.criado_em) j from public.itens i
      where i.personagem = per and i.origem = 'caçada' order by i.criado_em desc, i.id limit 30) x), '[]'));
end $$;

-- compra no Mercado: igual à de 20261227170000, e agora respeita a mochila de 200
create or replace function public.mercado_comprar(p_slot text, p_anuncio uuid, p_moeda text, p_preco bigint) returns void language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); eu uuid := auth.uid(); a public.anuncios; dono_v uuid; it public.itens; taxa bigint;
begin
  perform pg_advisory_xact_lock(20261227);                                    -- uma compra de cada vez
  select * into a from public.anuncios x where x.id = p_anuncio for update;
  if a.id is null then raise exception 'Este item já foi vendido ou retirado'; end if;
  if a.moeda is distinct from p_moeda or a.preco is distinct from p_preco then raise exception 'O preço mudou. Confira de novo.'; end if;
  select p.dono into dono_v from public.personagens p where p.id = a.vendedor;
  if dono_v = eu then raise exception 'Este anúncio é da sua própria conta'; end if;
  if privado.na_mochila(per) >= 200 then raise exception 'Sua mochila está cheia (200 itens). Venda algo antes.'; end if;
  select * into it from public.itens i where i.id = a.item for update;
  taxa := (a.preco + 9) / 10;                                                 -- 10%, arredondada para cima
  if a.moeda = 'gold' then
    perform privado.mover_gold(per, -a.preco, 0, 'compra no mercado', it.id);
    perform privado.mover_gold(a.vendedor, a.preco - taxa, 0, 'venda no mercado', it.id);
  else
    perform privado.mover_rubi(eu, -a.preco, 'compra no mercado', it.id);
    perform privado.mover_rubi(dono_v, a.preco - taxa, 'venda no mercado', it.id);
  end if;
  update public.itens set personagem = per where id = it.id;
  delete from public.anuncios x where x.id = a.id;
  insert into public.vendas (item, vendedor, comprador, dados, moeda, preco, taxa) values (it.id, a.vendedor, per, privado.item_json(it), a.moeda, a.preco, taxa);
end $$;

drop function public.informar_cacada(text, text, int, int, int[], numeric, int, int[]);   -- só comparava; cacada_avisar entrou no lugar
revoke execute on all functions in schema privado from public, anon, authenticated;
revoke execute on function public.cacada_avisar(text, uuid, text, int, int, int[], numeric, numeric, int, int[]) from public, anon;
revoke execute on function public.cacada_ver(text) from public, anon;
grant execute on function public.cacada_avisar(text, uuid, text, int, int, int[], numeric, numeric, int, int[]) to authenticated;
grant execute on function public.cacada_ver(text) to authenticated;
