-- Mercado entre contas, em teste (pedido do Sato, 2026-12-27): um jogador anuncia e outro compra, em Gold ou Rubi.
-- Usa a carteira e os itens do servidor. O saldo e os itens vêm de um kit de teste e serão apagados no reset do beta.

create table public.anuncios (
  id uuid primary key default gen_random_uuid(),
  item uuid not null unique references public.itens (id) on delete cascade,   -- o item continua do vendedor até a venda
  vendedor uuid not null references public.personagens (id) on delete cascade,
  moeda text not null check (moeda in ('gold', 'rubi')),
  preco bigint not null check (preco between 2 and 1000000000000),
  criado_em timestamptz not null default now()
);
create index anuncios_vendedor on public.anuncios (vendedor);
create index anuncios_hora on public.anuncios (criado_em desc);
create table public.vendas (
  id bigint generated always as identity primary key,
  item uuid not null, vendedor uuid not null, comprador uuid not null,        -- personagens
  dados jsonb not null,                                                       -- como o item era na hora da venda
  moeda text not null, preco bigint not null, taxa bigint not null,
  em timestamptz not null default now()
);
create index vendas_vendedor on public.vendas (vendedor, id desc);
create index vendas_comprador on public.vendas (comprador, id desc);
create table public.kits_teste (quem uuid primary key, em timestamptz not null default now()); -- personagem (itens e Gold) ou conta (Rubis)
alter table public.anuncios enable row level security;
alter table public.vendas enable row level security;
alter table public.kits_teste enable row level security;
revoke all on public.anuncios, public.vendas, public.kits_teste from public, anon, authenticated;

-- ---------- internas ----------
create function privado.meu_personagem(p_slot text) returns uuid language plpgsql stable set search_path = '' as $$
declare per uuid;
begin
  select p.id into per from public.personagens p where p.dono = auth.uid() and p.slot = p_slot;
  if per is null then raise exception 'Este personagem ainda não está na nuvem. Espere um pouco e tente de novo.'; end if;
  return per;
end $$;
create function privado.item_json(i public.itens) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', i.id, 'peca', i.peca, 'classe', i.classe, 'r', i.raridade, 't', i.tier, 'atributos', i.atributos, 'forja', i.forja, 'gasto', i.gasto)
$$;

-- ---------- o que o jogo chama ----------
-- abre o Mercado: entrega o kit de teste na primeira vez e devolve anúncios, saldo, itens e histórico
create function public.mercado_abrir(p_slot text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); eu uuid := auth.uid(); n int;
begin
  insert into public.kits_teste (quem) values (per) on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then
    perform privado.mover_gold(per, 1000000, 0, 'kit de teste');
    for i in 0..7 loop
      perform privado.criar_equipamento(per, 1 + floor(random() * 13)::int, (array[0, 0, 1, 1, 2, 2, 3, 4])[i + 1], 'kit de teste');
    end loop;
  end if;
  insert into public.kits_teste (quem) values (eu) on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform privado.mover_rubi(eu, 500, 'kit de teste'); end if;
  return jsonb_build_object(
    'gold', coalesce((select c.gold from public.carteiras c where c.personagem = per), 0),
    'rubi', coalesce((select r.saldo from public.rubis r where r.dono = eu), 0),
    'itens', coalesce((select jsonb_agg(privado.item_json(i) order by i.criado_em desc, i.id) from public.itens i
      where i.personagem = per and i.peca <> 'anel' and not i.equipado and not exists (select 1 from public.anuncios a where a.item = i.id)), '[]'),
    -- meu: deste personagem; minha: da mesma conta, por outro personagem (não dá para comprar)
    'anuncios', coalesce((select jsonb_agg(x.j) from (
      select jsonb_build_object('id', a.id, 'item', privado.item_json(i), 'moeda', a.moeda, 'preco', a.preco, 'vend', coalesce(f.apelido, 'Jogador'), 'meu', a.vendedor = per, 'minha', p.dono = eu) j
      from public.anuncios a join public.itens i on i.id = a.item join public.personagens p on p.id = a.vendedor left join public.perfis f on f.id = p.dono
      order by p.dono = eu desc, a.criado_em desc limit 300) x), '[]'),
    'vendas', coalesce((select jsonb_agg(x.j) from (
      select jsonb_build_object('id', v.id, 'item', v.dados, 'moeda', v.moeda, 'preco', v.preco, 'taxa', v.taxa, 'vendi', v.vendedor = per, 'em', v.em) j
      from public.vendas v where per in (v.vendedor, v.comprador) order by v.id desc limit 40) x), '[]'));
end $$;

create function public.mercado_anunciar(p_slot text, p_item uuid, p_moeda text, p_preco bigint) returns void language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot);
begin
  if p_moeda is null or p_moeda not in ('gold', 'rubi') then raise exception 'Moeda inválida'; end if;
  if p_preco is null or p_preco not between 2 and 1000000000000 then raise exception 'Preço inválido'; end if;
  perform 1 from public.itens i where i.id = p_item and i.personagem = per and not i.equipado for update;
  if not found then raise exception 'Este item não está mais com você'; end if;
  if exists (select 1 from public.anuncios a where a.item = p_item) then raise exception 'Este item já está anunciado'; end if;
  if (select count(*) from public.anuncios a where a.vendedor = per) >= 20 then raise exception 'Limite de 20 anúncios por personagem'; end if;
  insert into public.anuncios (item, vendedor, moeda, preco) values (p_item, per, p_moeda, p_preco);
end $$;

create function public.mercado_cancelar(p_slot text, p_anuncio uuid) returns void language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot);
begin
  delete from public.anuncios a where a.id = p_anuncio and a.vendedor = per;
  if not found then raise exception 'Este anúncio não existe mais'; end if;
end $$;

-- compra: tudo acontece junto, ou nada acontece. O preço e a moeda vistos na tela vão junto e precisam ser os mesmos
create function public.mercado_comprar(p_slot text, p_anuncio uuid, p_moeda text, p_preco bigint) returns void language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); eu uuid := auth.uid(); a public.anuncios; dono_v uuid; it public.itens; taxa bigint;
begin
  perform pg_advisory_xact_lock(20261227);                                    -- uma compra de cada vez
  select * into a from public.anuncios x where x.id = p_anuncio for update;
  if a.id is null then raise exception 'Este item já foi vendido ou retirado'; end if;
  if a.moeda is distinct from p_moeda or a.preco is distinct from p_preco then raise exception 'O preço mudou. Confira de novo.'; end if;
  select p.dono into dono_v from public.personagens p where p.id = a.vendedor;
  if dono_v = eu then raise exception 'Este anúncio é da sua própria conta'; end if;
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

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke execute on function public.mercado_abrir(text) from public, anon;
revoke execute on function public.mercado_anunciar(text, uuid, text, bigint) from public, anon;
revoke execute on function public.mercado_cancelar(text, uuid) from public, anon;
revoke execute on function public.mercado_comprar(text, uuid, text, bigint) from public, anon;
grant execute on function public.mercado_abrir(text) to authenticated;
grant execute on function public.mercado_anunciar(text, uuid, text, bigint) to authenticated;
grant execute on function public.mercado_cancelar(text, uuid) to authenticated;
grant execute on function public.mercado_comprar(text, uuid, text, bigint) to authenticated;
