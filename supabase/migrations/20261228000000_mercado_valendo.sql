-- Mercado valendo no jogo (pedido do Sato, 2026-12-27): sai do ADMIN e negocia os itens da mochila de verdade.
-- Itens: do servidor. O que caiu na caçada vira registro próprio ao ser anunciado, e assim não existe em dois lugares.
-- Rubis: carteira da conta, no servidor. Gold: ainda é do save (Forja, Status e loja gastam lá), por isso o jogo desconta na compra
-- e o vendedor recebe quando abre o Mercado (vendas.recebido). A Forja do item também vem do save. Isso muda quando os gastos vierem para cá.
-- Os itens, anúncios e vendas do período de teste ficam guardados, mas fora do Mercado (valendo = false).
alter table public.itens add column valendo boolean not null default false;
alter table public.vendas add column valendo boolean not null default false, add column recebido boolean not null default false;
create index vendas_a_receber on public.vendas (vendedor) where valendo and not recebido;

drop function public.mercado_abrir(text);
drop function public.mercado_anunciar(text, uuid, text, bigint);
drop function public.mercado_comprar(text, uuid, text, bigint);
drop function public.relogio_item(text, bigint, boolean);

-- anúncios, saldo em Rubis, itens que são do personagem e o Gold de vendas ainda não recebido
create function public.mercado_abrir(p_slot text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); eu uuid := auth.uid(); n int;
begin
  insert into public.kits_teste (quem) values (eu) on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then perform privado.mover_rubi(eu, 500, 'kit de teste'); end if;   -- até o beta, para dar para negociar em Rubi
  return jsonb_build_object(
    'rubi', coalesce((select r.saldo from public.rubis r where r.dono = eu), 0),
    'itens', coalesce((select jsonb_agg(privado.item_json(i) order by i.criado_em desc, i.id) from public.itens i
      where i.personagem = per and i.valendo and not exists (select 1 from public.anuncios a where a.item = i.id)), '[]'),
    'anuncios', coalesce((select jsonb_agg(x.j) from (
      select jsonb_build_object('id', a.id, 'item', privado.item_json(i), 'moeda', a.moeda, 'preco', a.preco, 'vend', coalesce(f.apelido, 'Jogador'), 'meu', a.vendedor = per, 'minha', p.dono = eu) j
      from public.anuncios a join public.itens i on i.id = a.item join public.personagens p on p.id = a.vendedor left join public.perfis f on f.id = p.dono
      where i.valendo order by p.dono = eu desc, a.criado_em desc limit 300) x), '[]'),
    'vendas', coalesce((select jsonb_agg(x.j) from (
      select jsonb_build_object('id', v.id, 'item', v.dados, 'moeda', v.moeda, 'preco', v.preco, 'taxa', v.taxa, 'vendi', v.vendedor = per, 'em', v.em) j
      from public.vendas v where v.valendo and per in (v.vendedor, v.comprador) order by v.id desc limit 40) x), '[]'),
    'receber', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'gold', v.preco - v.taxa) order by v.id) from public.vendas v
      where v.vendedor = per and v.valendo and not v.recebido and v.moeda = 'gold'), '[]'));
end $$;

-- o jogo já somou estas vendas no Gold do personagem
create function public.mercado_recebi(p_slot text, p_vendas bigint[]) returns void language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot);
begin update public.vendas v set recebido = true where v.vendedor = per and v.id = any (p_vendas); end $$;

-- p_item: o número do item que caiu na caçada, ou o registro (uuid) de um item comprado ou que já foi anunciado
create function public.mercado_anunciar(p_slot text, p_item text, p_moeda text, p_preco bigint, p_forja int, p_gasto bigint) returns uuid language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.abrir_relogio(p_slot); num bigint; reg uuid; j jsonb;
begin
  if p_moeda is null or p_moeda not in ('gold', 'rubi') then raise exception 'Moeda inválida'; end if;
  if p_preco is null or p_preco not between 2 and 1000000000000 then raise exception 'Preço inválido'; end if;
  if p_forja is null or p_forja not between 0 and 12 or p_gasto is null or p_gasto < 0 then raise exception 'Item inválido'; end if;
  if (select count(*) from public.anuncios a where a.vendedor = per) >= 20 then raise exception 'Limite de 20 anúncios por personagem'; end if;
  if p_item ~ '^[0-9]{1,18}$' then
    num := p_item::bigint; perform privado.acertar(per);                   -- paga o tempo: o item pode ter acabado de cair
    update public.relogios q set mochila = array_remove(q.mochila, num) where q.personagem = per and num = any (q.mochila);
    if not found then raise exception 'Este item não está mais com você'; end if;
    j := privado.item_do_numero(per, num);
    insert into public.itens (personagem, peca, classe, raridade, tier, atributos, forja, gasto, origem, valendo)
    values (per, j ->> 'peca', j ->> 'classe', (j ->> 'r')::int, (j ->> 't')::int, j -> 'atributos', p_forja, p_gasto, 'caçada', true) returning id into reg;
  else
    update public.itens i set forja = p_forja, gasto = p_gasto where i.id::text = p_item and i.personagem = per and i.valendo returning i.id into reg;
    if reg is null then raise exception 'Este item não está mais com você'; end if;
    if exists (select 1 from public.anuncios a where a.item = reg) then raise exception 'Este item já está anunciado'; end if;
  end if;
  insert into public.anuncios (item, vendedor, moeda, preco) values (reg, per, p_moeda, p_preco);
  return reg;
end $$;

-- itens comprados que o personagem vendeu ou descartou no jogo
create function public.mercado_sairam(p_slot text, p_itens uuid[]) returns void language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot);
begin delete from public.itens i where i.personagem = per and i.valendo and i.id = any (p_itens) and not exists (select 1 from public.anuncios a where a.item = i.id); end $$;

create function public.mercado_comprar(p_slot text, p_anuncio uuid, p_moeda text, p_preco bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); eu uuid := auth.uid(); a public.anuncios; dono_v uuid; it public.itens; taxa bigint;
begin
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
  end if;
  update public.itens set personagem = per where id = it.id;
  delete from public.anuncios x where x.id = a.id;
  insert into public.vendas (item, vendedor, comprador, dados, moeda, preco, taxa, valendo, recebido) values (it.id, a.vendedor, per, privado.item_json(it), a.moeda, a.preco, taxa, true, a.moeda = 'rubi');
  return privado.item_json(it);
end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke execute on function public.mercado_abrir(text), public.mercado_recebi(text, bigint[]), public.mercado_anunciar(text, text, text, bigint, int, bigint), public.mercado_sairam(text, uuid[]), public.mercado_comprar(text, uuid, text, bigint) from public, anon;
grant execute on function public.mercado_abrir(text), public.mercado_recebi(text, bigint[]), public.mercado_anunciar(text, text, text, bigint, int, bigint), public.mercado_sairam(text, uuid[]), public.mercado_comprar(text, uuid, text, bigint) to authenticated;
