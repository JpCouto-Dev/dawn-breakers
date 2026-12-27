-- Menos consumo (pedido do Sato, 2026-12-27): o Mercado baixa a lista uma vez e depois só o que mudou; o PVP deixa de avisar todo mundo.
-- mercado_abrir continua existindo para quem ainda está com o jogo da versão -20 aberto.

-- cada anúncio que entra ou sai ganha um número; o jogo diz até qual número já viu
create table privado.mercado_mudancas (n bigint generated always as identity primary key, anuncio uuid not null, em timestamptz not null default now());

-- antes de mexer em anúncios, entra na mesma fila das compras: assim os números saem em ordem e ninguém pula uma mudança
create function privado.mercado_fila() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform pg_advisory_xact_lock(20261227); return null; end $$;
create function privado.mercado_mudou() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into privado.mercado_mudancas (anuncio) values (case when tg_op = 'DELETE' then old.id else new.id end);
  delete from privado.mercado_mudancas m where m.em < now() - interval '1 day';
  return null;
end $$;
create trigger mercado_fila before insert or delete on public.anuncios for each statement execute function privado.mercado_fila();
create trigger mercado_mudou after insert or delete on public.anuncios for each row execute function privado.mercado_mudou();

-- p_desde: último número visto (nulo = manda a lista toda; -1 = não quer a lista). p_marca: resumo do que é do personagem, para não repetir o que não mudou
create function public.mercado_ver(p_slot text, p_desde bigint default null, p_marca text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); eu uuid := auth.uid(); topo bigint; todos boolean := false; ids uuid[]; an jsonb := '[]'; sairam jsonb := '[]'; meu jsonb; m text;
begin
  if not exists (select 1 from public.kits_teste k where k.quem = eu) then
    insert into public.kits_teste (quem) values (eu) on conflict do nothing;
    if found then perform privado.mover_rubi(eu, 500, 'kit de teste'); end if;   -- até o beta, para dar para negociar em Rubi
  end if;
  if p_desde is distinct from -1 then
    select coalesce(max(x.n), 0) into topo from privado.mercado_mudancas x;
    todos := p_desde is null or (p_desde <> topo and (not exists (select 1 from privado.mercado_mudancas x where x.n = p_desde)
      or (select count(*) from privado.mercado_mudancas x where x.n > p_desde and x.n <= topo) > 300));
    if not todos then select coalesce(array_agg(distinct x.anuncio), '{}') into ids from privado.mercado_mudancas x where x.n > p_desde and x.n <= topo; end if;
    if todos or cardinality(ids) > 0 then
      select coalesce(jsonb_agg(x.j), '[]') into an from (
        select jsonb_build_object('id', a.id, 'item', privado.item_json(i), 'moeda', a.moeda, 'preco', a.preco, 'vend', coalesce(f.apelido, 'Jogador'), 'minha', p.dono = eu) j
        from public.anuncios a join public.itens i on i.id = a.item join public.personagens p on p.id = a.vendedor left join public.perfis f on f.id = p.dono
        where i.valendo and a.vendedor <> per and (todos or a.id = any (ids)) order by a.criado_em desc limit 300) x;
    end if;
    if not todos then select coalesce(jsonb_agg(u), '[]') into sairam from unnest(ids) u where not exists (select 1 from public.anuncios a where a.id = u); end if;
  end if;
  meu := jsonb_build_object(
    'rubi', coalesce((select r.saldo from public.rubis r where r.dono = eu), 0),
    'itens', coalesce((select jsonb_agg(privado.item_json(i) order by i.criado_em desc, i.id) from public.itens i
      where i.personagem = per and i.valendo and not exists (select 1 from public.anuncios a where a.item = i.id)), '[]'),
    'anuncios', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'item', privado.item_json(i), 'moeda', a.moeda, 'preco', a.preco, 'meu', true) order by a.criado_em desc, a.id)
      from public.anuncios a join public.itens i on i.id = a.item where a.vendedor = per and i.valendo), '[]'),
    'vendas', coalesce((select jsonb_agg(x.j) from (
      select jsonb_build_object('id', v.id, 'item', v.dados, 'moeda', v.moeda, 'preco', v.preco, 'taxa', v.taxa, 'vendi', v.vendedor = per, 'em', v.em) j
      from public.vendas v where v.valendo and per in (v.vendedor, v.comprador) order by v.id desc limit 40) x), '[]'),
    'receber', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'gold', v.preco - v.taxa) order by v.id) from public.vendas v
      where v.vendedor = per and v.valendo and not v.recebido and v.moeda = 'gold'), '[]'));
  m := md5(meu::text);
  return jsonb_build_object('n', topo, 'todos', todos, 'anuncios', an, 'sairam', sairam, 'marca', m, 'meu', case when m is distinct from p_marca then meu end);
end $$;

-- quem está jogando agora (o save sobe a cada 20 s). A lista só é pedida com a janela do PVP aberta
create function public.pvp_online() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('uid', x.dono, 'apelido', x.apelido, 'nome', x.nome, 'cls', x.classe, 'nivel', x.nivel) order by x.nivel desc), '[]')
  from (select * from (select distinct on (p.dono) p.dono, f.apelido, p.nome, p.classe, p.nivel, p.atualizado_em from public.personagens p join public.perfis f on f.id = p.dono
    where auth.uid() is not null and p.dono <> auth.uid() and p.atualizado_em > now() - interval '75 seconds' order by p.dono, p.atualizado_em desc) y order by y.nivel desc limit 100) x
$$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke all on privado.mercado_mudancas from public, anon, authenticated;
revoke execute on function public.mercado_ver(text, bigint, text), public.pvp_online() from public, anon;
grant execute on function public.mercado_ver(text, bigint, text), public.pvp_online() to authenticated;
