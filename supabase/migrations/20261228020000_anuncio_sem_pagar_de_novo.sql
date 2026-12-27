-- Correção: anunciar um item no meio da caçada fechava a conta no servidor sem o jogo saber, e o trecho seguinte era pago de novo.
-- Agora o que foi pago no meio fica guardado em "aberto" e entra na próxima resposta com a marca que o jogo conhece.
alter table public.relogios add column aberto jsonb;

create function privado.somar_ganho(a jsonb, b jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select case when a is null then b else jsonb_build_object('marca', a -> 'marca') || (select jsonb_object_agg(k, coalesce((a ->> k)::numeric, 0) + coalesce((b ->> k)::numeric, 0))
    from unnest(array['segundos', 'fechado', 'mortes', 'gold', 'xp', 'dourados', 'itens', 'vendidos', 'valor']) k) end
$$;
-- paga o tempo até agora sem o jogo estar esperando a resposta. Os segundos não entram: foram jogados, não são tempo fora
create function privado.acertar_no_meio(per uuid, p_mortes int default 0, p_segundos int default 0) returns void language plpgsql set search_path = '' as $$
declare g jsonb := privado.acertar(per, p_mortes, p_segundos);
begin if g is not null then update public.relogios q set aberto = privado.somar_ganho(q.aberto, g || '{"segundos": 0}') where q.personagem = per; end if; end $$;
-- junta ao pagamento de agora o que ficou aberto; parou de caçar (nulo) = o jogo já recomeçou a conta
create function privado.juntar_aberto(per uuid, g jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare a jsonb;
begin
  select q.aberto into a from public.relogios q where q.personagem = per;
  if a is not null then update public.relogios q set aberto = null where q.personagem = per; end if;
  return case when g is null then null else privado.somar_ganho(a, g) end;
end $$;

create or replace function public.relogio_cacar(p_slot text, p_sala text, p_dif int, p_sessao uuid, p_mortes int default 0, p_segundos int default 0, p_fora bigint[] default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid; a privado.areas; niv int; g jsonb; r public.relogios; o uuid; ligado boolean; agora timestamptz;
begin
  if p_sessao is null or p_dif is null or p_dif not between 0 and 2 then raise exception 'Caçada inválida'; end if;
  select * into a from privado.areas q where q.sala = p_sala;
  if a.sala is null then raise exception 'Caçada inválida'; end if;
  per := privado.abrir_relogio(p_slot);
  g := privado.juntar_aberto(per, privado.acertar(per, p_mortes, p_segundos));
  perform privado.tirar_itens(per, p_fora);                             -- depois de pagar: um item vendido logo que caiu só entra na mochila agora
  -- só no teste: o nível do save também vale, porque o do servidor ainda sobe sem os bônus de XP
  select greatest(q.nivel, p.nivel) into niv from public.progresso q join public.personagens p on p.id = q.personagem where p.id = per;
  if niv < (case p_dif when 0 then a.nivel else 56 * p_dif + 4 * a.ordem end) then raise exception 'Nível insuficiente para esta área'; end if;
  -- um personagem por conta de cada vez: o outro recebe o que já ganhou e para
  for o in select q.personagem from public.relogios q join public.personagens p on p.id = q.personagem where p.dono = auth.uid() and q.personagem <> per and q.sala is not null loop
    perform privado.acertar(o); update public.relogios q set sala = null where q.personagem = o;
  end loop;
  select * into r from public.relogios q where q.personagem = per; agora := clock_timestamp();
  ligado := r.sala is not null and r.ate >= agora;
  update public.relogios q set sala = p_sala, dif = p_dif, sessao = p_sessao, ritmo = privado.ritmo(a, p_dif, niv), desde = agora, ate = agora + interval '35 minutes' where q.personagem = per;
  -- começou a caçar agora: o primeiro Elite ainda espera o intervalo inteiro. Já estava caçando: segue a sequência
  if ligado then perform privado.andar_elite(per); else update public.relogios q set elite_n = q.elite_n + 1, elite_em = agora + privado.espera_elite(per, q.elite_n + 1) where q.personagem = per; end if;
  return privado.resposta_cacada(per) || jsonb_build_object('ganho', g);
end $$;

create or replace function public.relogio_elite(p_slot text, p_sessao uuid, p_elite bigint, p_mortes int default 0, p_segundos int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.abrir_relogio(p_slot); r public.relogios; g jsonb; b jsonb; bonus float8; antes bigint;
begin
  select * into r from public.relogios q where q.personagem = per;
  if r.sala is null or r.sessao is distinct from p_sessao or r.ate < clock_timestamp() then raise exception 'A caçada não está valendo'; end if;
  perform privado.andar_elite(per); select * into r from public.relogios q where q.personagem = per;
  if p_elite is distinct from r.elite_n or clock_timestamp() < r.elite_em + interval '2 seconds' then raise exception 'Este Elite não está mais aqui'; end if;
  g := privado.juntar_aberto(per, privado.acertar(per, p_mortes, p_segundos)); select q.n into antes from public.relogios q where q.personagem = per;
  bonus := .15 * extract(epoch from privado.espera_elite(per, r.elite_n)) * r.ritmo / 60;
  b := privado.acertar(per, 0, 0, bonus);
  update public.relogios q set elite_n = q.elite_n + 1, elite_em = q.elite_em + privado.espera_elite(per, q.elite_n + 1), ate = q.desde + interval '35 minutes' where q.personagem = per;
  return privado.resposta_cacada(per) || jsonb_build_object('ganho', g, 'elite', b || jsonb_build_object('caiu', coalesce((select jsonb_agg(privado.item_do_numero(per, c)) from public.relogios q, unnest(q.mochila) c where q.personagem = per and c / 65536 >= antes), '[]')));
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
  else
    update public.itens i set forja = p_forja, gasto = p_gasto where i.id::text = p_item and i.personagem = per and i.valendo returning i.id into reg;
    if reg is null then raise exception 'Este item não está mais com você'; end if;
    if exists (select 1 from public.anuncios a where a.item = reg) then raise exception 'Este item já está anunciado'; end if;
  end if;
  insert into public.anuncios (item, vendedor, moeda, preco) values (reg, per, p_moeda, p_preco);
  return reg;
end $$;

-- fechou o jogo: o que foi pago até aqui também espera a volta com a mesma marca
create or replace function public.relogio_parar(p_slot text, p_sessao uuid, p_fechou boolean, p_mortes int default 0, p_segundos int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.abrir_relogio(p_slot);
begin
  if not exists (select 1 from public.relogios q where q.personagem = per and q.sessao = p_sessao and q.sala is not null) then return null; end if;
  perform privado.acertar_no_meio(per, p_mortes, p_segundos);
  update public.relogios q set ate = least(q.ate, clock_timestamp()), sala = case when p_fechou then q.sala end where q.personagem = per;
  return null;
end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
