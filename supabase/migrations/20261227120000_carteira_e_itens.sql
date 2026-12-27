-- Etapa 1 do Mercado (pedido do Sato, 2026-12-27): carteira e itens de cada personagem guardados no servidor.
-- O jogador só LÊ o que é dele. Quem escreve são as funções do esquema "privado", que a API não alcança; as próximas
-- etapas (drop, gastos, mercado) vão chamá-las. Nada é copiado do save: o que está nele foi criado no navegador e não vale aqui.
create schema privado;
revoke all on schema privado from public, anon, authenticated;

-- ---------- carteira ----------
create table public.carteiras (
  personagem uuid primary key references public.personagens (id) on delete cascade,
  gold bigint not null default 0 check (gold >= 0),
  dourados bigint not null default 0 check (dourados >= 0),            -- Fragmentos Dourados
  atualizado_em timestamptz not null default now()
);

-- ---------- itens (equipamentos e anéis) ----------
create table public.itens (
  id uuid primary key default gen_random_uuid(),                       -- número único: um item nunca existe duas vezes
  personagem uuid not null references public.personagens (id) on delete cascade,
  peca text not null check (peca in ('arma', 'armadura', 'escudo', 'capa', 'anel')),
  classe text check (classe in ('andarilho', 'arqueiro', 'mago', 'sacerdote')),
  elemento text check (elemento in ('fogo', 'gelo', 'eletrico', 'sombrio')),
  raridade smallint not null check (raridade between 0 and 4),         -- posição em RARITIES; nos anéis, em RING_RARITIES
  tier smallint not null default 1 check (tier between 1 and 13),
  atributos jsonb not null default '[]'::jsonb,                        -- [{ "k": "dmg", "v": 12 }, ...]; o primeiro é o principal
  forja smallint not null default 0 check (forja between 0 and 12),
  gasto bigint not null default 0 check (gasto >= 0),                  -- Gold gasto na Forja
  equipado boolean not null default false,
  origem text not null,
  criado_em timestamptz not null default now(),
  check ((peca = 'arma') = (classe is not null)),
  check ((peca = 'anel') = (elemento is not null)),
  check (peca <> 'anel' or raridade <= 3)
);
create index itens_personagem on public.itens (personagem);
create unique index itens_um_equipado on public.itens (personagem, peca) where equipado;

-- ---------- registro de tudo que entra e sai (fica mesmo se o personagem for apagado) ----------
create table public.movimentos (
  id bigint generated always as identity primary key,
  personagem uuid not null,
  motivo text not null check (char_length(motivo) between 1 and 40),
  gold bigint not null default 0,
  dourados bigint not null default 0,
  item uuid,
  em timestamptz not null default now()
);
create index movimentos_personagem on public.movimentos (personagem, id desc);

-- ---------- quem pode ver ----------
alter table public.carteiras enable row level security;
alter table public.itens enable row level security;
alter table public.movimentos enable row level security;
revoke all on public.carteiras, public.itens, public.movimentos from public, anon, authenticated;
grant select on public.carteiras, public.itens, public.movimentos to authenticated;
create policy "carteira: ver a minha" on public.carteiras for select to authenticated
  using (exists (select 1 from public.personagens p where p.id = personagem and p.dono = (select auth.uid())));
create policy "itens: ver os meus" on public.itens for select to authenticated
  using (exists (select 1 from public.personagens p where p.id = personagem and p.dono = (select auth.uid())));
create policy "movimentos: ver os meus" on public.movimentos for select to authenticated
  using (exists (select 1 from public.personagens p where p.id = personagem and p.dono = (select auth.uid())));

-- ---------- funções internas ----------
-- soma ou tira Gold e Fragmentos Dourados. Sem saldo, dá erro e nada muda
create function privado.mover_gold(p_personagem uuid, p_gold bigint, p_dourados bigint, p_motivo text, p_item uuid default null)
returns public.carteiras language plpgsql set search_path = '' as $$
declare c public.carteiras;
begin
  insert into public.carteiras (personagem) values (p_personagem) on conflict do nothing;
  update public.carteiras set gold = gold + p_gold, dourados = dourados + p_dourados, atualizado_em = now()
    where personagem = p_personagem and gold + p_gold >= 0 and dourados + p_dourados >= 0 returning * into c;
  if not found then raise exception 'Saldo insuficiente'; end if;
  insert into public.movimentos (personagem, motivo, gold, dourados, item) values (p_personagem, p_motivo, p_gold, p_dourados, p_item);
  return c;
end $$;

-- valor de um atributo: as mesmas contas de GEAR_STATS em js/gear.js (t = tier, m = multiplicador da raridade)
create function privado.valor_atributo(k text, t numeric, m numeric) returns int language sql immutable set search_path = '' as $$
  select case k
    when 'dmg' then greatest(1, round((1 + t * 1.1) * m))
    when 'hp' then greatest(1, round((.5 + t * .22) * m * .55))
    when 'block' then round((2 + t * .5) * m)
    when 'xp' then round((2 + t * .8) * m)
    when 'crit' then round((1 + t * .25) * m)
    when 'frag' then round((2 + t * .9) * m)
    when 'luck' then round((1 + t * .3) * m)
  end::int
$$;

-- cria um equipamento com os bônus sorteados aqui (Gear.make em js/gear.js). Sem peça ou classe, sorteia
create function privado.criar_equipamento(p_personagem uuid, p_tier int, p_raridade int, p_origem text, p_peca text default null, p_classe text default null)
returns public.itens language plpgsql set search_path = '' as $$
declare
  peca text := coalesce(p_peca, (array['arma', 'armadura', 'escudo', 'capa'])[1 + floor(random() * 4)::int]);
  t int := greatest(1, least(13, p_tier));
  m numeric := (array[1.0, 1.4, 1.9, 2.6, 3.6])[p_raridade + 1];
  principal text := case peca when 'arma' then 'dmg' when 'armadura' then 'hp' when 'escudo' then 'block' when 'capa' then 'xp' end;
  lista jsonb; k text; v int; novo public.itens;
begin
  if principal is null or m is null then raise exception 'Equipamento inválido'; end if;
  lista := jsonb_build_array(jsonb_build_object('k', principal, 'v', privado.valor_atributo(principal, t, m)));
  for k in select a from unnest(array['dmg', 'hp', 'block', 'xp', 'crit', 'frag', 'luck']) a where a <> principal order by random() limit p_raridade loop
    v := privado.valor_atributo(k, t, m * (.55 + random() * .3)::numeric);
    if k = 'hp' then v := round(v * .6); end if;
    lista := lista || jsonb_build_object('k', k, 'v', greatest(1, v));
  end loop;
  insert into public.itens (personagem, peca, classe, raridade, tier, atributos, origem)
  values (p_personagem, peca, case when peca = 'arma' then coalesce(p_classe, (array['andarilho', 'arqueiro', 'mago', 'sacerdote'])[1 + floor(random() * 4)::int]) end,
          p_raridade, t, lista, p_origem) returning * into novo;
  insert into public.movimentos (personagem, motivo, item) values (p_personagem, p_origem, novo.id);
  return novo;
end $$;

-- cria um anel
create function privado.criar_anel(p_personagem uuid, p_elemento text, p_raridade int, p_origem text)
returns public.itens language plpgsql set search_path = '' as $$
declare novo public.itens;
begin
  insert into public.itens (personagem, peca, elemento, raridade, origem) values (p_personagem, 'anel', p_elemento, p_raridade, p_origem) returning * into novo;
  insert into public.movimentos (personagem, motivo, item) values (p_personagem, p_origem, novo.id);
  return novo;
end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
