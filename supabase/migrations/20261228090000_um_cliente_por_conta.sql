-- Uma conta joga em um cliente por vez (pedido do JP, 2026-12-28). Quem abre por último fica com a conta; o anterior descobre
-- na próxima conferida (cliente_vivo) e não consegue mais gravar personagem. O número do cliente é sorteado a cada abertura do jogo.
create table privado.clientes (
  conta uuid primary key references auth.users (id) on delete cascade,
  cliente uuid not null,
  desde timestamptz not null default now()
);

create function public.cliente_entrar(p_cliente uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_cliente is null then raise exception 'Entre na sua conta'; end if;
  insert into privado.clientes as c (conta, cliente) values (auth.uid(), p_cliente)
    on conflict (conta) do update set cliente = excluded.cliente, desde = now();
end $$;

create function public.cliente_vivo(p_cliente uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privado.clientes c where c.conta = auth.uid() and c.cliente = p_cliente)
$$;
revoke execute on function public.cliente_entrar(uuid), public.cliente_vivo(uuid) from public, anon;
grant execute on function public.cliente_entrar(uuid), public.cliente_vivo(uuid) to authenticated;

-- o jogo manda o número dele no cabeçalho x-cliente. Sem o cabeçalho (jogo ainda aberto na versão antiga) passa como antes
create function privado.confere_cliente() returns trigger language plpgsql security definer set search_path = '' as $$
declare meu text := nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-cliente';
begin
  if meu is not null and exists (select 1 from privado.clientes c where c.conta = new.dono and c.cliente::text <> meu) then
    raise exception 'Conta aberta em outro lugar';
  end if;
  return new;
end $$;
revoke execute on function privado.confere_cliente() from public, anon, authenticated;
create trigger personagens_cliente before insert or update on public.personagens for each row execute function privado.confere_cliente();
