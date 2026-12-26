-- Notas das fases de teste (pedido do Sato, 2026-12-26): 1 a 5 estrelas, marcas e um comentário curto.
-- Vota quem tem conta e quem não tem. A tabela não é aberta para a API: tudo passa pelas 4 funções abaixo.
-- versao: quando a arte de uma fase muda bastante, o jogo passa a usar o número seguinte e as notas recomeçam do zero.
create table public.notas_fase (
  fase text not null check (fase ~ '^teste_[a-z0-9_]{2,40}$'),
  versao int not null default 1 check (versao between 1 and 999),
  quem text not null,                                                  -- 'c:' + conta, ou 'v:' + código do navegador (nunca é mostrado)
  dono uuid references auth.users (id) on delete cascade,              -- só de quem votou com conta
  nota int not null check (nota between 1 and 5),
  marcas text[] not null default '{}' check (marcas <@ array['fundo', 'chao', 'enfeites', 'escuro', 'travou']),
  comentario text not null default '' check (char_length(comentario) <= 140),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (fase, versao, quem)
);
create index notas_fase_hora on public.notas_fase (criado_em);
alter table public.notas_fase enable row level security;
revoke all on public.notas_fase from public, anon, authenticated;

-- dar ou mudar a nota
create function public.votar_fase(p_fase text, p_versao int, p_visitante uuid, p_nota int, p_marcas text[], p_comentario text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  eu uuid := auth.uid();
  chave text := case when eu is not null then 'c:' || eu else 'v:' || p_visitante end;
  txt text := left(btrim(regexp_replace(coalesce(p_comentario, ''), '[[:cntrl:]]+', ' ', 'g')), 140);
begin
  if chave is null then raise exception 'Não deu para identificar o seu voto'; end if;
  -- freio contra enxurrada de votos falsos (o voto sem conta vale por navegador)
  if eu is null and not exists (select 1 from public.notas_fase n where n.fase = p_fase and n.versao = p_versao and n.quem = chave)
     and (select count(*) from public.notas_fase n where n.dono is null and n.criado_em > now() - interval '1 minute') >= 20 then
    raise exception 'Muitos votos agora. Espere um minuto e tente de novo.';
  end if;
  -- votou sem conta neste navegador e depois entrou: o voto da conta fica no lugar
  if eu is not null and p_visitante is not null then
    delete from public.notas_fase n where n.fase = p_fase and n.versao = p_versao and n.quem = 'v:' || p_visitante;
  end if;
  insert into public.notas_fase as n (fase, versao, quem, dono, nota, marcas, comentario)
  values (p_fase, p_versao, chave, eu, p_nota, coalesce((select array_agg(distinct m) from unnest(p_marcas) m), '{}'), txt)
  on conflict (fase, versao, quem) do update
    set nota = excluded.nota, marcas = excluded.marcas, comentario = excluded.comentario, atualizado_em = now();
end $$;

-- a minha nota (para abrir a janela já preenchida)
create function public.minha_nota_fase(p_fase text, p_versao int, p_visitante uuid)
returns table (nota int, marcas text[], comentario text) language sql stable security definer set search_path = '' as $$
  select n.nota, n.marcas, n.comentario from public.notas_fase n
  where n.fase = p_fase and n.versao = p_versao and n.quem in ('c:' || auth.uid(), 'v:' || p_visitante)
  order by n.dono is null limit 1
$$;

-- média e votos de todas as fases
create function public.notas_fases()
returns table (fase text, versao int, media numeric, votos bigint) language sql stable security definer set search_path = '' as $$
  select n.fase, n.versao, round(avg(n.nota), 2), count(*) from public.notas_fase n group by n.fase, n.versao limit 500
$$;

-- os votos de uma fase, com comentário primeiro
create function public.votos_da_fase(p_fase text, p_versao int)
returns table (apelido text, nota int, marcas text[], comentario text, quando timestamptz) language sql stable security definer set search_path = '' as $$
  select coalesce(p.apelido, 'Visitante'), n.nota, n.marcas, n.comentario, n.atualizado_em
  from public.notas_fase n left join public.perfis p on p.id = n.dono
  where n.fase = p_fase and n.versao = p_versao
  order by n.comentario = '', n.atualizado_em desc limit 100
$$;

revoke execute on function public.votar_fase(text, int, uuid, int, text[], text) from public;
revoke execute on function public.minha_nota_fase(text, int, uuid) from public;
revoke execute on function public.notas_fases() from public;
revoke execute on function public.votos_da_fase(text, int) from public;
grant execute on function public.votar_fase(text, int, uuid, int, text[], text) to anon, authenticated;
grant execute on function public.minha_nota_fase(text, int, uuid) to anon, authenticated;
grant execute on function public.notas_fases() to anon, authenticated;
grant execute on function public.votos_da_fase(text, int) to anon, authenticated;
