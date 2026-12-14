-- Hollow JP: banco inicial (contas, personagens na nuvem, chat online e ranking)
-- Toda tabela tem RLS: cada jogador só lê e escreve o que é dele; o chat é lido por todos os logados.

-- ---------- perfil (apelido da conta) ----------
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  apelido text not null check (char_length(apelido) between 3 and 14 and apelido ~ '^[A-Za-z0-9_À-ÿ ]+$'),
  admin boolean not null default false,
  criado_em timestamptz not null default now()
);
create unique index perfis_apelido_unico on public.perfis (lower(apelido));
alter table public.perfis enable row level security;
create policy "perfil: ver o próprio" on public.perfis for select to authenticated using (id = (select auth.uid()));
create policy "perfil: criar o próprio" on public.perfis for insert to authenticated with check (id = (select auth.uid()) and admin = false);
create policy "perfil: mudar o apelido" on public.perfis for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()) and admin = false);

-- ---------- personagens (os slots e o save de cada um) ----------
create table public.personagens (
  id uuid primary key default gen_random_uuid(),
  dono uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slot text not null check (char_length(slot) <= 40),
  classe text not null check (classe in ('andarilho', 'arqueiro', 'mago', 'sacerdote')),
  nome text not null check (char_length(nome) between 1 and 14),
  ordem smallint not null default 0,
  save jsonb not null default '{}'::jsonb check (pg_column_size(save) < 512000),
  -- copiados do save a cada gravação (gatilho abaixo), para o ranking não precisar abrir o save
  nivel int not null default 1,
  kills bigint not null default 0,
  chefes int not null default 0,
  atualizado_em timestamptz not null default now(),
  unique (dono, slot)
);
create index personagens_dono on public.personagens (dono);
create index personagens_ranking on public.personagens (nivel desc, kills desc);
alter table public.personagens enable row level security;
create policy "personagens: ver os meus" on public.personagens for select to authenticated using (dono = (select auth.uid()));
create policy "personagens: criar os meus" on public.personagens for insert to authenticated with check (dono = (select auth.uid()));
create policy "personagens: salvar os meus" on public.personagens for update to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));
create policy "personagens: apagar os meus" on public.personagens for delete to authenticated using (dono = (select auth.uid()));

-- máximo de 10 personagens por conta (igual ao jogo)
create function public.limite_personagens() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.personagens where dono = new.dono) >= 10 then
    raise exception 'Limite de 10 personagens por conta';
  end if;
  return new;
end $$;
create trigger personagens_limite before insert on public.personagens for each row execute function public.limite_personagens();

-- tira nível, kills e chefes do save e marca a hora
create function public.personagem_resumo() returns trigger language plpgsql set search_path = '' as $$
begin
  new.nivel := greatest(1, least(coalesce((new.save ->> 'level')::int, 1), 100000));
  new.kills := greatest(0, coalesce((new.save #>> '{stats,kills}')::bigint, 0));
  new.chefes := coalesce((select count(*) from jsonb_object_keys(coalesce(new.save -> 'bossKills', '{}'::jsonb))), 0);
  new.atualizado_em := now();
  return new;
exception when others then
  new.atualizado_em := now();
  return new;
end $$;
create trigger personagens_resumo before insert or update on public.personagens for each row execute function public.personagem_resumo();

-- ---------- preferências da conta (teclas, layout, som) ----------
create table public.preferencias (
  dono uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  dados jsonb not null default '{}'::jsonb check (pg_column_size(dados) < 64000),
  atualizado_em timestamptz not null default now()
);
alter table public.preferencias enable row level security;
create policy "preferências: as minhas" on public.preferencias for all to authenticated using (dono = (select auth.uid())) with check (dono = (select auth.uid()));

-- ---------- chat ----------
create table public.chat (
  id bigint generated always as identity primary key,
  canal text not null check (canal in ('global', 'trade', 'help', 'anuncios', 'privado')),
  autor uuid not null default auth.uid() references auth.users (id) on delete cascade,
  apelido text not null,
  para uuid references auth.users (id) on delete cascade, -- só no privado
  texto text not null check (char_length(texto) between 1 and 120),
  criado_em timestamptz not null default now()
);
create index chat_canal_hora on public.chat (canal, criado_em desc);
alter table public.chat enable row level security;
create policy "chat: ler" on public.chat for select to authenticated
  using (canal <> 'privado' or autor = (select auth.uid()) or para = (select auth.uid()));
create policy "chat: escrever" on public.chat for insert to authenticated
  with check (autor = (select auth.uid()) and (canal <> 'privado') = (para is null));

-- apelido vem do perfil (não dá para falar com o nome de outro), anúncios só admin, 1 mensagem a cada 2 s
create function public.chat_antes() returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.perfis;
begin
  select * into p from public.perfis where id = new.autor;
  if p.id is null then raise exception 'Crie um apelido antes de usar o chat'; end if;
  if new.canal = 'anuncios' and not p.admin then raise exception 'Só o sistema escreve em Anúncios'; end if;
  if exists (select 1 from public.chat where autor = new.autor and criado_em > now() - interval '2 seconds') then
    raise exception 'Calma: uma mensagem a cada 2 segundos';
  end if;
  new.apelido := p.apelido;
  new.criado_em := now();
  return new;
end $$;
create trigger chat_antes before insert on public.chat for each row execute function public.chat_antes();
revoke execute on function public.chat_antes() from public, anon, authenticated;

-- mensagens em tempo real
alter publication supabase_realtime add table public.chat;

-- ---------- ranking (público, só os campos do placar) ----------
create function public.ranking(qtd int default 50, por text default 'nivel')
returns table (posicao bigint, apelido text, nome text, classe text, nivel int, kills bigint, chefes int)
language sql stable security definer set search_path = '' as $$
  select row_number() over (order by case when por = 'kills' then c.kills when por = 'chefes' then c.chefes else c.nivel end desc, c.kills desc, c.atualizado_em),
         p.apelido, c.nome, c.classe, c.nivel, c.kills, c.chefes
  from public.personagens c join public.perfis p on p.id = c.dono
  order by 1
  limit least(greatest(qtd, 1), 100)
$$;
revoke execute on function public.ranking(int, text) from public;
grant execute on function public.ranking(int, text) to anon, authenticated;

-- apelido livre? (para a tela de cadastro)
create function public.apelido_livre(nome text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.perfis where lower(apelido) = lower(trim(nome)))
$$;
revoke execute on function public.apelido_livre(text) from public;
grant execute on function public.apelido_livre(text) to anon, authenticated;

-- ---------- acesso pela API do jogo ----------
-- o projeto não libera tabelas novas sozinho; aqui só o jogador logado chega nelas, e o RLS acima decide o que é dele
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.perfis to authenticated;
grant select, insert, update, delete on public.personagens to authenticated;
grant select, insert, update, delete on public.preferencias to authenticated;
grant select, insert on public.chat to authenticated;
revoke execute on function public.limite_personagens() from public, anon, authenticated;
revoke execute on function public.personagem_resumo() from public, anon, authenticated;
