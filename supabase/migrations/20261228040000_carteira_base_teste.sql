-- Carteira de Gold no servidor, etapa 1 (ok do Sato, 2026-12-27): a base, em modo de teste no ADMIN, com saldo de mentira.
-- Nada aqui mexe em public.carteiras, no save ou no jogo: tudo o que esta etapa grava leva teste = true e usa privado.carteiras_teste.
-- Plano: 1 base, 2 Status e poções, 3 itens e Forja, 4 ganhos, 5 Mercado, 6 ensaio da migração, 7 virada. Cada etapa só com o ok do Sato.

create table privado.carteiras_teste (
  personagem uuid primary key references public.personagens (id) on delete cascade,
  gold bigint not null default 0 check (gold between 0 and 9000000000000000)   -- até onde o navegador conta sem errar
);

-- de onde o Gold pode vir e para onde pode ir. sinal: 1 = só entra, -1 = só sai, 0 = os dois. agrupa = uma linha por hora no registro
create table privado.origens_gold (origem text primary key, sinal smallint not null check (sinal in (-1, 0, 1)), agrupa boolean not null);
insert into privado.origens_gold (origem, sinal, agrupa) values
  ('hunt', 1, true), ('elite', 1, true), ('tempo fora', 1, false), ('chefe', 1, false), ('tarefa', 1, false), ('desafio', 1, false),
  ('venda', 1, true), ('status', -1, true), ('forja', -1, true), ('poção', -1, true),
  ('mercado compra', -1, false), ('mercado venda', 1, false), ('morte', -1, false), ('eco', 1, false), ('saldo inicial', 1, false), ('admin', 0, false);

-- registro: o saldo que ficou, quantos movimentos a linha junta e a hora dela (só nas que juntam)
alter table public.movimentos add column saldo bigint, add column vezes int not null default 1, add column hora timestamptz, add column teste boolean not null default false;
create unique index movimentos_por_hora on public.movimentos (personagem, motivo, hora, teste) where hora is not null;

-- cada pedido do jogo tem um número único. Repetiu o número: devolve a resposta guardada e não faz nada de novo
create table privado.pedidos (
  personagem uuid not null references public.personagens (id) on delete cascade,
  numero uuid not null,
  corpo text not null,          -- resumo do que foi pedido: o mesmo número não serve para outra coisa
  resposta jsonb not null,
  em timestamptz not null default now(),
  primary key (personagem, numero)
);

-- única porta para o saldo de Gold: soma ou tira, registra e devolve o saldo. Sem saldo, dá erro e a operação inteira volta atrás
create function privado.mover_carteira(per uuid, p_valor bigint, p_origem text, p_teste boolean, p_item uuid default null) returns bigint language plpgsql set search_path = '' as $$
declare o privado.origens_gold; s bigint; h timestamptz;
begin
  if not p_teste then raise exception 'A carteira de verdade ainda não está ligada'; end if;                     -- sai na etapa 7
  select * into o from privado.origens_gold q where q.origem = p_origem;
  if o.origem is null then raise exception 'Origem desconhecida'; end if;
  if p_valor is null or p_valor = 0 or sign(p_valor) = -o.sinal then raise exception 'Valor inválido para esta origem'; end if;
  insert into privado.carteiras_teste (personagem) values (per) on conflict do nothing;
  select q.gold into s from privado.carteiras_teste q where q.personagem = per for update;
  if s + p_valor < 0 then raise exception 'Gold insuficiente'; end if;
  if s + p_valor > 9000000000000000 then raise exception 'Limite de Gold da carteira'; end if;
  update privado.carteiras_teste q set gold = q.gold + p_valor where q.personagem = per returning q.gold into s;
  h := case when o.agrupa then date_trunc('hour', now()) end;
  insert into public.movimentos as m (personagem, motivo, gold, item, saldo, hora, teste) values (per, p_origem, p_valor, p_item, s, h, p_teste)
    on conflict (personagem, motivo, hora, teste) where hora is not null do update set gold = m.gold + excluded.gold, saldo = excluded.saldo, vezes = m.vezes + 1, em = now();
  return s;
end $$;

-- ---------- o que a janela "Carteira (teste)" do ADMIN chama ----------
create function public.carteira_teste_ver(p_slot text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot);
begin
  return jsonb_build_object('saldo', coalesce((select q.gold from privado.carteiras_teste q where q.personagem = per), 0),
    'soma', coalesce((select sum(m.gold) from public.movimentos m where m.personagem = per and m.teste), 0),       -- tem de ser igual ao saldo
    'pedidos', (select count(*) from privado.pedidos q where q.personagem = per),
    'movimentos', coalesce((select jsonb_agg(to_jsonb(x)) from (select m.motivo, m.gold, m.saldo, m.vezes, m.em from public.movimentos m where m.personagem = per and m.teste order by m.em desc, m.id desc limit 30) x), '[]'));
end $$;

-- nesta etapa o valor vem da tela, porque é de mentira. Nas próximas, o jogo diz o que fez e o servidor calcula o preço
create function public.carteira_teste(p_slot text, p_pedido uuid, p_origem text, p_valor bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); c text := md5(jsonb_build_array(p_origem, p_valor)::text); q privado.pedidos; r jsonb;
begin
  if p_pedido is null then raise exception 'Pedido sem número'; end if;
  if p_valor is null or p_valor not between -1000000000000 and 1000000000000 then raise exception 'Valor inválido'; end if;
  perform pg_advisory_xact_lock(hashtextextended('carteira ' || per::text, 0));                                  -- um pedido do personagem de cada vez
  select * into q from privado.pedidos x where x.personagem = per and x.numero = p_pedido;
  if q.numero is not null then
    if q.corpo <> c then raise exception 'Este número já foi usado em outro pedido'; end if;
    return q.resposta || '{"repetido": true}';
  end if;
  r := jsonb_build_object('saldo', privado.mover_carteira(per, p_valor, p_origem, true), 'valor', p_valor, 'repetido', false);
  insert into privado.pedidos (personagem, numero, corpo, resposta) values (per, p_pedido, c, r);
  delete from privado.pedidos x where x.personagem = per and x.em < now() - interval '30 days';
  return r;
end $$;

create function public.carteira_teste_zerar(p_slot text) returns void language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot);
begin
  perform pg_advisory_xact_lock(hashtextextended('carteira ' || per::text, 0));
  delete from privado.carteiras_teste q where q.personagem = per;
  delete from privado.pedidos q where q.personagem = per;
  delete from public.movimentos m where m.personagem = per and m.teste;
end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke all on privado.carteiras_teste, privado.origens_gold, privado.pedidos from public, anon, authenticated;
revoke execute on function public.carteira_teste_ver(text), public.carteira_teste(text, uuid, text, bigint), public.carteira_teste_zerar(text) from public, anon;
grant execute on function public.carteira_teste_ver(text), public.carteira_teste(text, uuid, text, bigint), public.carteira_teste_zerar(text) to authenticated;
