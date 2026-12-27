-- Anéis sorteados e guardados no servidor (ok do Sato, 2026-12-27): mesmas chances e preços do jogo, limite de 200, e dá para vender no Mercado.
-- O anel é um número só: n * 16 + elemento * 4 + raridade (elementos na ordem fogo, gelo, eletrico, sombrio; raridade 0 a 3).
-- A invocação paga com os Fragmentos Dourados que vieram do servidor (criaturas raras, Elite, tempo fora e anéis desfeitos). Os de tarefa, chefe e
-- ADMIN ainda são só do save: sem saldo aqui, o jogo invoca como antes e esse anel não vai para o Mercado.
create table privado.aneis (
  personagem uuid primary key references public.personagens (id) on delete cascade,
  n bigint not null default 0,
  bolsa bigint[] not null default '{}',
  gasto bigint not null default 0,   -- total já cobrado em invocações: o jogo compara com o que já descontou
  fora bigint not null default 0     -- total que o jogo já avisou ter gasto em transformações
);
alter table public.itens add column numero bigint;   -- número do anel antes de virar registro

create function privado.elemento_do_anel(num bigint) returns text language sql immutable set search_path = '' as $$
  select (array['fogo', 'gelo', 'eletrico', 'sombrio'])[((num / 4) % 4)::int + 1]
$$;
create function privado.devolve_anel(r int) returns int language sql immutable set search_path = '' as $$ select (array[1, 2, 5, 15])[r + 1] $$;

create or replace function privado.item_json(i public.itens) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', i.id, 'peca', i.peca, 'classe', i.classe, 'r', i.raridade, 't', i.tier, 'atributos', i.atributos, 'forja', i.forja, 'gasto', i.gasto)
    || case when i.peca = 'anel' then jsonb_build_object('el', i.elemento, 'num', i.numero) else '{}'::jsonb end
$$;

-- avisa o que saiu (vendidos devolvem Fragmentos, p_fora não), o total gasto em transformações, e invoca 0, 1 ou 10. Repetir o pedido não cobra nem devolve duas vezes
create function public.aneis(p_slot text, p_invocar int default 0, p_vendidos text[] default '{}', p_fora text[] default '{}', p_gasto bigint default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.abrir_relogio(p_slot); a privado.aneis; saldo bigint; x text; r int; custo int; novos bigint[] := '{}'; s float8; melhor int := 0; k int; falta boolean := false;
begin
  if p_invocar is null or p_invocar not in (0, 1, 10) then raise exception 'Invocação inválida'; end if;
  if coalesce(cardinality(p_vendidos), 0) + coalesce(cardinality(p_fora), 0) > 1000 then raise exception 'Anéis demais'; end if;
  insert into public.carteiras (personagem) values (per) on conflict do nothing;
  insert into privado.aneis (personagem) values (per) on conflict do nothing;
  select * into a from privado.aneis q where q.personagem = per for update;
  select c.dourados into saldo from public.carteiras c where c.personagem = per for update;
  if p_gasto > a.fora then saldo := greatest(0, saldo - (p_gasto - a.fora)); a.fora := p_gasto; end if;
  foreach x in array coalesce(p_vendidos, '{}') || coalesce(p_fora, '{}') loop
    r := null;
    if x ~ '^[0-9]{1,17}$' then
      if x::bigint = any (a.bolsa) then r := x::bigint % 4; a.bolsa := array_remove(a.bolsa, x::bigint); end if;
    else
      delete from public.itens i where i.id::text = x and i.personagem = per and i.peca = 'anel' and i.valendo and not exists (select 1 from public.anuncios q where q.item = i.id) returning i.raridade into r;
    end if;
    if r is not null and x = any (p_vendidos) then saldo := saldo + privado.devolve_anel(r); end if;
  end loop;
  update public.carteiras c set dourados = saldo, atualizado_em = now() where c.personagem = per;
  if p_invocar > 0 then
    if cardinality(a.bolsa) + (select count(*) from public.itens i where i.personagem = per and i.peca = 'anel' and i.valendo) + p_invocar > 200 then raise exception 'Bolsa de anéis cheia (200). Desfaça ou venda alguns.'; end if;
    custo := case p_invocar when 10 then 45 else 5 end;
    if saldo < custo then                                                     -- pode haver Fragmentos da caçada de agora ainda não pagos
      perform privado.acertar_no_meio(per); select c.dourados into saldo from public.carteiras c where c.personagem = per;
    end if;
    if saldo < custo then falta := true;
    else
      for k in 1..p_invocar loop
        s := random() * 100; r := case when s < 62 then 0 when s < 90 then 1 when s < 98.5 then 2 else 3 end;
        a.n := a.n + 1; melhor := greatest(melhor, r); novos := novos || (a.n * 16 + floor(random() * 4)::bigint * 4 + r);
      end loop;
      if p_invocar = 10 and melhor = 0 then k := 1 + floor(random() * 10)::int; novos[k] := novos[k] + 1; end if;   -- 10x garante uma Rara
      a.bolsa := a.bolsa || novos; a.gasto := a.gasto + custo;
      update public.carteiras c set dourados = c.dourados - custo, atualizado_em = now() where c.personagem = per;
    end if;
  end if;
  update privado.aneis q set n = a.n, bolsa = a.bolsa, gasto = a.gasto, fora = a.fora where q.personagem = per;
  return jsonb_build_object('bolsa', to_jsonb(a.bolsa), 'novos', to_jsonb(novos), 'gasto', a.gasto, 'falta', falta);
end $$;

create or replace function public.mercado_anunciar(p_slot text, p_item text, p_moeda text, p_preco bigint, p_forja int, p_gasto bigint) returns uuid language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.abrir_relogio(p_slot); num bigint; reg uuid; j jsonb;
begin
  if p_moeda is null or p_moeda not in ('gold', 'rubi') then raise exception 'Moeda inválida'; end if;
  if p_preco is null or p_preco not between 2 and 1000000000000 then raise exception 'Preço inválido'; end if;
  if p_forja is null or p_forja not between 0 and 12 or p_gasto is null or p_gasto < 0 then raise exception 'Item inválido'; end if;
  if (select count(*) from public.anuncios a where a.vendedor = per) >= 20 then raise exception 'Limite de 20 anúncios por personagem'; end if;
  if p_item ~ '^[0-9]{1,18}$' then
    num := p_item::bigint; perform privado.acertar_no_meio(per);                   -- paga o tempo: o item pode ter acabado de cair
    update public.relogios q set mochila = array_remove(q.mochila, num) where q.personagem = per and num = any (q.mochila);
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
    update public.itens i set forja = p_forja, gasto = p_gasto where i.id::text = p_item and i.personagem = per and i.valendo returning i.id into reg;
    if reg is null then raise exception 'Este item não está mais com você'; end if;
    if exists (select 1 from public.anuncios a where a.item = reg) then raise exception 'Este item já está anunciado'; end if;
  end if;
  insert into public.anuncios (item, vendedor, moeda, preco) values (reg, per, p_moeda, p_preco);
  return reg;
end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke all on privado.aneis from public, anon, authenticated;
revoke execute on function public.aneis(text, int, text[], text[], bigint) from public, anon;
grant execute on function public.aneis(text, int, text[], text[], bigint) to authenticated;
