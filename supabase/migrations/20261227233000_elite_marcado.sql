-- Elite marcado, em teste (pedido do Sato, 2026-12-27): o primeiro bônus de jogar na mão. A cada 4 a 6 minutos de caçada o servidor marca um Elite,
-- que fica 40 segundos no mapa. Derrotou, o servidor paga 15% do que a hunt rendeu naquele intervalo, em Gold, XP e chance de item.
-- O jogo só diz "derrotei o Elite número tal": o servidor confere se ele existe, se está na hora e se ainda não foi pago.
-- Quem mentir ganha no máximo os mesmos 15% de quem derrota todos.
alter table public.relogios add column elite_n bigint not null default 1, add column elite_em timestamptz not null default now();

create function privado.espera_elite(per uuid, p_n bigint) returns interval language sql stable set search_path = '' as $$
  select make_interval(secs => 240 + 120 * privado.fracao(privado.sorteio(per, p_n, 3), 0))
$$;
-- passa para o próximo quando o de agora já foi embora (40 s no mapa e folga para o aviso chegar)
create function privado.andar_elite(per uuid) returns void language plpgsql set search_path = '' as $$
declare r public.relogios;
begin
  select * into r from public.relogios q where q.personagem = per for update;
  while r.elite_em + interval '3 minutes' < clock_timestamp() loop r.elite_n := r.elite_n + 1; r.elite_em := r.elite_em + privado.espera_elite(per, r.elite_n); end loop;
  update public.relogios q set elite_n = r.elite_n, elite_em = r.elite_em where q.personagem = per;
end $$;

-- igual à de 20261227230000, com p_bonus: monstros a mais, pagos junto
drop function privado.acertar(uuid, int, int);
create function privado.acertar(per uuid, p_mortes int default 0, p_segundos int default 0, p_bonus float8 default 0) returns jsonb language plpgsql set search_path = '' as $$
declare
  r public.relogios; a privado.areas; pr public.progresso; med record; x record; agora timestamptz := clock_timestamp(); lig float8; des float8; mor float8; gold float8; xpg float8; dour int := 0;
  novos bigint[] := '{}'; todos bigint[]; vendidos bigint[] := '{}'; valor bigint := 0; excesso int; ganho bigint;
begin
  select * into r from public.relogios q where q.personagem = per for update;
  if r.personagem is null or r.sala is null then return null; end if;
  select * into a from privado.areas q where q.sala = r.sala;
  lig := greatest(0, extract(epoch from least(agora, r.ate) - r.desde)); des := greatest(0, extract(epoch from agora - greatest(r.ate, r.desde)));
  if des < 60 then des := 0; end if; des := least(des, 43200);
  select * into med from privado.media_area(a, r.dif);
  mor := lig * r.ritmo / 60 + p_bonus; gold := (mor + des * r.ritmo / 120) * med.gold + r.resto; xpg := (mor + des * r.ritmo / 120) * med.xp;
  for x in select * from privado.itens_de(per, a, r.n, r.falta, mor) loop
    if x.cod is null then r.n := x.prox; r.falta := x.sobra; exit; end if;
    novos := novos || x.cod;
    if x.especial = 1 then gold := gold + med.gold * 2; dour := dour + 3; elsif x.especial = 2 then gold := gold + med.gold * 4; dour := dour + 30; end if;
  end loop;
  -- mochila de 200: o que passar disso é vendido, do pior para o melhor
  todos := r.mochila || novos; excesso := privado.na_mochila(per) + cardinality(novos) - 200;
  if excesso > 0 then
    select array_agg(c), sum(privado.valor_do_numero(c)) into vendidos, valor from (select c from unnest(todos) c order by (c / 16) % 16, c % 16, (c / 256) % 16, c limit excesso) q;
    todos := array(select c from unnest(todos) with ordinality u(c, o) where c <> all (vendidos) order by o);
  end if;
  ganho := floor(gold)::bigint + coalesce(valor, 0);
  update public.relogios q set desde = agora, n = r.n, falta = r.falta, resto = gold - floor(gold), mochila = todos where q.personagem = per;
  update public.carteiras c set gold = c.gold + ganho, dourados = c.dourados + dour, atualizado_em = agora where c.personagem = per;
  select * into pr from public.progresso q where q.personagem = per for update;
  pr.xp := pr.xp + xpg::numeric;
  while pr.xp >= privado.xp_do_nivel(pr.nivel) and pr.nivel < 100000 loop pr.xp := pr.xp - privado.xp_do_nivel(pr.nivel); pr.nivel := pr.nivel + 1; end loop;
  update public.progresso q set nivel = pr.nivel, xp = pr.xp, atualizado_em = agora where q.personagem = per;
  if lig > 0 then
    insert into privado.ritmos as t (personagem, sala, dif, nivel, seg_jogo, mortes_jogo, seg_servidor, mortes_servidor)
    values (per, r.sala, r.dif, pr.nivel, least(greatest(coalesce(p_segundos, 0), 0), lig + 5)::int, case when p_segundos > 0 then least(greatest(coalesce(p_mortes, 0), 0), 20000) else 0 end, lig, mor - p_bonus)
    on conflict (personagem, sala, dif, dia) do update set nivel = excluded.nivel, seg_jogo = t.seg_jogo + excluded.seg_jogo, mortes_jogo = t.mortes_jogo + excluded.mortes_jogo,
      seg_servidor = t.seg_servidor + excluded.seg_servidor, mortes_servidor = t.mortes_servidor + excluded.mortes_servidor;
  end if;
  return jsonb_build_object('segundos', round(lig), 'fechado', round(des), 'mortes', round(mor), 'gold', floor(gold), 'xp', round(xpg), 'dourados', dour, 'itens', cardinality(novos), 'vendidos', coalesce(cardinality(vendidos), 0), 'valor', coalesce(valor, 0));
end $$;

-- o que o jogo recebe: estado, agenda dos itens e dos Elites a partir de agora
create function privado.resposta_cacada(per uuid) returns jsonb language plpgsql stable set search_path = '' as $$
declare r public.relogios; a privado.areas; med record; dura float8; el jsonb := '[]'; n bigint; em timestamptz;
begin
  select * into r from public.relogios q where q.personagem = per; select * into a from privado.areas q where q.sala = r.sala;
  select * into med from privado.media_area(a, r.dif); dura := greatest(0, extract(epoch from r.ate - r.desde)); n := r.elite_n; em := r.elite_em;
  while em < r.ate loop el := el || jsonb_build_object('n', n, 'em', round(extract(epoch from em - r.desde), 1), 'dura', 40); n := n + 1; em := em + privado.espera_elite(per, n); end loop;
  return privado.estado_relogio(per) || jsonb_build_object('dura', round(dura), 'ritmo', r.ritmo, 'gold_min', r.ritmo * med.gold, 'xp_min', r.ritmo * med.xp, 'elites', el,
    'agenda', coalesce((select jsonb_agg(jsonb_build_object('em', round((i.na_morte * 60 / r.ritmo)::numeric, 1), 'item', privado.item_do_numero(per, i.cod)) order by i.na_morte)
      from privado.itens_de(per, a, r.n, r.falta, dura * r.ritmo / 60) i where i.cod is not null), '[]'));
end $$;

-- entrou na hunt, trocou de área ou a agenda está acabando
create or replace function public.relogio_cacar(p_slot text, p_sala text, p_dif int, p_sessao uuid, p_mortes int default 0, p_segundos int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid; a privado.areas; niv int; g jsonb; r public.relogios; o uuid; ligado boolean; agora timestamptz;
begin
  if p_sessao is null or p_dif is null or p_dif not between 0 and 2 then raise exception 'Caçada inválida'; end if;
  select * into a from privado.areas q where q.sala = p_sala;
  if a.sala is null then raise exception 'Caçada inválida'; end if;
  per := privado.abrir_relogio(p_slot);
  g := privado.acertar(per, p_mortes, p_segundos);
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

-- derrotou o Elite: paga o tempo que passou e o bônus. A agenda anda junto, por isso volta uma nova
create function public.relogio_elite(p_slot text, p_sessao uuid, p_elite bigint, p_mortes int default 0, p_segundos int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.abrir_relogio(p_slot); r public.relogios; g jsonb; b jsonb; bonus float8; antes bigint;
begin
  select * into r from public.relogios q where q.personagem = per;
  if r.sala is null or r.sessao is distinct from p_sessao or r.ate < clock_timestamp() then raise exception 'A caçada não está valendo'; end if;
  perform privado.andar_elite(per); select * into r from public.relogios q where q.personagem = per;
  if p_elite is distinct from r.elite_n or clock_timestamp() < r.elite_em + interval '2 seconds' then raise exception 'Este Elite não está mais aqui'; end if;
  g := privado.acertar(per, p_mortes, p_segundos); select q.n into antes from public.relogios q where q.personagem = per;
  bonus := .15 * extract(epoch from privado.espera_elite(per, r.elite_n)) * r.ritmo / 60;
  b := privado.acertar(per, 0, 0, bonus);
  update public.relogios q set elite_n = q.elite_n + 1, elite_em = q.elite_em + privado.espera_elite(per, q.elite_n + 1), ate = q.desde + interval '35 minutes' where q.personagem = per;
  return privado.resposta_cacada(per) || jsonb_build_object('ganho', g, 'elite', b || jsonb_build_object('caiu', coalesce((select jsonb_agg(privado.item_do_numero(per, c)) from public.relogios q, unnest(q.mochila) c where q.personagem = per and c / 65536 >= antes), '[]')));
end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke execute on function public.relogio_elite(text, uuid, bigint, int, int) from public, anon;
grant execute on function public.relogio_elite(text, uuid, bigint, int, int) to authenticated;
