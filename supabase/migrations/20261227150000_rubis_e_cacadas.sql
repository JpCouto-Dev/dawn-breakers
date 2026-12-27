-- Mercado (pedido do Sato, 2026-12-27): carteira de Rubis da conta, e a etapa 2 "escondida": o servidor refaz as contas
-- das caçadas ao lado do jogo, só para comparar. Aqui nada é creditado em carteiras, rubis ou itens.

-- ---------- Rubis (da conta, não do personagem) ----------
create table public.rubis (
  dono uuid primary key references auth.users (id) on delete cascade,
  saldo bigint not null default 0 check (saldo >= 0),
  atualizado_em timestamptz not null default now()
);
create table public.movimentos_rubi (
  id bigint generated always as identity primary key,
  dono uuid not null,
  motivo text not null check (char_length(motivo) between 1 and 40),
  valor bigint not null,
  item uuid,
  em timestamptz not null default now()
);
create index movimentos_rubi_dono on public.movimentos_rubi (dono, id desc);
alter table public.rubis enable row level security;
alter table public.movimentos_rubi enable row level security;
revoke all on public.rubis, public.movimentos_rubi from public, anon, authenticated;
grant select on public.rubis, public.movimentos_rubi to authenticated;
create policy "rubis: ver os meus" on public.rubis for select to authenticated using (dono = (select auth.uid()));
create policy "movimentos de rubi: ver os meus" on public.movimentos_rubi for select to authenticated using (dono = (select auth.uid()));

create function privado.mover_rubi(p_dono uuid, p_valor bigint, p_motivo text, p_item uuid default null)
returns bigint language plpgsql set search_path = '' as $$
declare s bigint;
begin
  insert into public.rubis (dono) values (p_dono) on conflict do nothing;
  update public.rubis set saldo = saldo + p_valor, atualizado_em = now() where dono = p_dono and saldo + p_valor >= 0 returning saldo into s;
  if not found then raise exception 'Rubis insuficientes'; end if;
  insert into public.movimentos_rubi (dono, motivo, valor, item) values (p_dono, p_motivo, p_valor, p_item);
  return s;
end $$;

-- ---------- áreas de caça (as mesmas de js/rooms.js) ----------
create table privado.areas (sala text primary key, ordem int not null, tier int not null, nivel int not null, raras numeric not null default 1);
insert into privado.areas (sala, ordem, tier, nivel, raras) values
  ('clareira', 0, 1, 1, 1), ('trilha', 1, 2, 4, 1), ('santuario', 2, 3, 8, 1), ('abismo', 3, 4, 12, 1), ('covil', 4, 5, 16, 1),
  ('copa', 5, 6, 20, 1), ('ventos', 6, 7, 24, 1), ('ruinas', 7, 8, 28, 1), ('cristal', 8, 9, 32, 1), ('pantano', 9, 10, 36, 1),
  ('ambar', 10, 11, 40, 1), ('cidadela', 11, 12, 44, 1), ('trono', 12, 13, 48, 5);

-- Gold de um monstro sem os bônus do personagem. p_tipo: 1 crawler, 2 flyer, 3 hopper, 4 wasp, 5 golem
create function privado.gold_monstro(p_tipo int, p_tier int, p_dif int) returns numeric language sql immutable set search_path = '' as $$
  select round(round((array[3, 4, 3.6, 4.4, 8])[p_tipo] * 1.7 ^ (p_tier - 1)::numeric) * 1.7 ^ (13 * p_dif)::numeric)
$$;

-- raridade sorteada (Gear.rollRarity): p_min = a menor possível, p_sorte aumenta a chance das altas
create function privado.sortear_raridade(p_min int default 0, p_sorte numeric default 1) returns int language plpgsql set search_path = '' as $$
declare chance numeric[] := array[60, 28, 9, 2.6, 0.4]; total numeric := 0; x numeric;
begin
  for i in p_min..4 loop total := total + chance[i + 1] * p_sorte ^ i; end loop;
  x := random()::numeric * total;
  for i in p_min..4 loop x := x - chance[i + 1] * p_sorte ^ i; if x <= 0 then return i; end if; end loop;
  return p_min;
end $$;

-- ---------- comparação: uma linha por personagem, área e dia ----------
create table public.cacadas (
  personagem uuid not null references public.personagens (id) on delete cascade,
  sala text not null, dif smallint not null, dia date not null default current_date,
  segundos bigint not null default 0, mortes bigint not null default 0, aceitas bigint not null default 0,
  gold_jogo numeric not null default 0, gold_servidor numeric not null default 0,
  dourados_jogo bigint not null default 0, dourados_servidor bigint not null default 0,
  drops_jogo bigint[] not null default '{0,0,0,0,0}', drops_servidor bigint[] not null default '{0,0,0,0,0}',
  maior_ritmo numeric not null default 0,                              -- maior número de mortes por minuto que o jogo informou
  atualizado_em timestamptz not null default now(),
  primary key (personagem, sala, dif, dia)
);
alter table public.cacadas enable row level security;
revoke all on public.cacadas from public, anon, authenticated;

-- o jogo informa cerca de um minuto de caçada. p_mortes por tipo de monstro; Gold sem os bônus do personagem
create function public.informar_cacada(p_slot text, p_sala text, p_dif int, p_segundos int, p_mortes int[], p_gold numeric, p_dourados int, p_drops int[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  per uuid; niv int; ult timestamptz; a privado.areas;
  total int; livre int; seg int; aceitas int := 0; gold numeric := 0; dour int := 0; dr bigint[] := '{0,0,0,0,0}'; r int; x numeric; g numeric;
begin
  select p.id, p.nivel into per, niv from public.personagens p where p.dono = auth.uid() and p.slot = p_slot;
  select * into a from privado.areas where sala = p_sala;
  if per is null or a.sala is null or p_dif is null or p_dif not between 0 and 2 then return; end if;
  if coalesce(array_length(p_mortes, 1), 0) <> 5 or coalesce(array_length(p_drops, 1), 0) <> 5 or array_position(p_mortes, null) is not null or array_position(p_drops, null) is not null
     or 0 > any (p_mortes) or 600 < any (p_mortes) or 0 > any (p_drops) or 600 < any (p_drops)
     or p_gold is null or not (p_gold between 0 and 1e15) or p_dourados is null or p_dourados not between 0 and 20000 then raise exception 'Caçada inválida'; end if;
  if niv < (case p_dif when 0 then a.nivel else 56 * p_dif + 4 * a.ordem end) then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(per::text, 0));
  -- limite: no máximo 1 morte por segundo de relógio do servidor desde o último aviso (até 2 minutos)
  select max(c.atualizado_em) into ult from public.cacadas c where c.personagem = per;
  livre := floor(least(120, coalesce(extract(epoch from clock_timestamp() - ult), 60)));
  seg := greatest(1, least(coalesce(p_segundos, 60), 120));
  if livre < 5 then return; end if;                                    -- avisos seguidos demais não contam
  select sum(m) into total from unnest(p_mortes) m;
  for tipo in 1..5 loop
    g := privado.gold_monstro(tipo, a.tier, p_dif);
    for i in 1..p_mortes[tipo] loop
      exit when aceitas >= livre;
      aceitas := aceitas + 1;
      x := random()::numeric / a.raras;
      if x < 2.0 / 300 then                                            -- criatura rara: Dourado ou Celestial
        if x < 1.0 / 300 then gold := gold + g * 3; dour := dour + 3; else gold := gold + g * 5; dour := dour + 30; end if;
        r := privado.sortear_raridade(1, 1.6); dr[r + 1] := dr[r + 1] + 1;
      else
        gold := gold + g;
        if random() < 1.0 / 120 then r := privado.sortear_raridade(); dr[r + 1] := dr[r + 1] + 1; end if;
      end if;
    end loop;
  end loop;
  insert into public.cacadas as c (personagem, sala, dif, segundos, mortes, aceitas, gold_jogo, gold_servidor, dourados_jogo, dourados_servidor, drops_jogo, drops_servidor, maior_ritmo, atualizado_em)
  values (per, p_sala, p_dif, seg, total, aceitas, p_gold, gold, p_dourados, dour, p_drops, dr, round(total * 60.0 / seg, 1), clock_timestamp())
  on conflict (personagem, sala, dif, dia) do update set
    segundos = c.segundos + excluded.segundos, mortes = c.mortes + excluded.mortes, aceitas = c.aceitas + excluded.aceitas,
    gold_jogo = c.gold_jogo + excluded.gold_jogo, gold_servidor = c.gold_servidor + excluded.gold_servidor,
    dourados_jogo = c.dourados_jogo + excluded.dourados_jogo, dourados_servidor = c.dourados_servidor + excluded.dourados_servidor,
    drops_jogo = (select array_agg(c.drops_jogo[n] + excluded.drops_jogo[n] order by n) from generate_series(1, 5) n),
    drops_servidor = (select array_agg(c.drops_servidor[n] + excluded.drops_servidor[n] order by n) from generate_series(1, 5) n),
    maior_ritmo = greatest(c.maior_ritmo, excluded.maior_ritmo), atualizado_em = excluded.atualizado_em;
end $$;

-- o total por área, sem nomes nem contas
create function public.comparar_cacadas()
returns table (sala text, dif smallint, personagens bigint, horas numeric, mortes numeric, aceitas numeric, gold_jogo numeric, gold_servidor numeric,
  dourados_jogo numeric, dourados_servidor numeric, drops_jogo numeric, drops_servidor numeric, maior_ritmo numeric)
language sql stable security definer set search_path = '' as $$
  select c.sala, c.dif, count(distinct c.personagem), round(sum(c.segundos) / 3600.0, 2), sum(c.mortes), sum(c.aceitas), sum(c.gold_jogo), sum(c.gold_servidor),
    sum(c.dourados_jogo), sum(c.dourados_servidor), sum((select sum(d) from unnest(c.drops_jogo) d)), sum((select sum(d) from unnest(c.drops_servidor) d)), max(c.maior_ritmo)
  from public.cacadas c group by c.sala, c.dif order by c.dif, min((select a.ordem from privado.areas a where a.sala = c.sala))
$$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke execute on function public.informar_cacada(text, text, int, int, int[], numeric, int, int[]) from public, anon;
grant execute on function public.informar_cacada(text, text, int, int, int[], numeric, int, int[]) to authenticated;
revoke execute on function public.comparar_cacadas() from public;
grant execute on function public.comparar_cacadas() to anon, authenticated;
