-- Atributo Habilidade (pedido do Sato, 2026-12-27): força das habilidades Q e E. É o principal da luva, no lugar de Dano, e entra nos bônus extras.
create or replace function privado.valor_atributo(k text, t numeric, m numeric) returns int language sql immutable set search_path = '' as $$
  select case k
    when 'dmg' then greatest(1, round((1 + t * 1.1) * m))
    when 'hp' then greatest(1, round((.5 + t * .22) * m * .55))
    when 'block' then round((2 + t * .5) * m)
    when 'xp' then round((2 + t * .8) * m)
    when 'crit' then round((1 + t * .25) * m)
    when 'frag' then round((2 + t * .9) * m)
    when 'luck' then round((1 + t * .3) * m)
    when 'hab' then round((2 + t * .8) * m)
  end::int
$$;

-- igual à versão de 20261227190000, com Habilidade na luva e no sorteio dos bônus
create or replace function privado.criar_equipamento(p_personagem uuid, p_tier int, p_raridade int, p_origem text, p_peca text default null, p_classe text default null)
returns public.itens language plpgsql set search_path = '' as $$
declare
  peca text := coalesce(p_peca, (array['arma', 'armadura', 'escudo', 'capa', 'elmo', 'calca', 'bota', 'luva', 'amuleto'])[1 + floor(random() * 9)::int]);
  t int := greatest(1, least(13, p_tier));
  m numeric := (array[1.0, 1.4, 1.9, 2.6, 3.6])[p_raridade + 1] * case when peca in ('elmo', 'calca', 'bota', 'luva', 'amuleto') then .5 else 1 end;
  principal text := case peca when 'arma' then 'dmg' when 'luva' then 'hab' when 'armadura' then 'hp' when 'elmo' then 'hp' when 'calca' then 'hp'
    when 'escudo' then 'block' when 'capa' then 'xp' when 'bota' then 'frag' when 'amuleto' then 'crit' end;
  lista jsonb; k text; v int; novo public.itens;
begin
  if principal is null or m is null then raise exception 'Equipamento inválido'; end if;
  lista := jsonb_build_array(jsonb_build_object('k', principal, 'v', greatest(1, privado.valor_atributo(principal, t, m))));
  for k in select a from unnest(array['dmg', 'hp', 'block', 'xp', 'crit', 'frag', 'luck', 'hab']) a where a <> principal order by random() limit p_raridade loop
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

-- as luvas criadas com Dano passam a ter Habilidade
update public.itens set atributos = jsonb_set(atributos, '{0}', jsonb_build_object('k', 'hab', 'v',
    greatest(1, privado.valor_atributo('hab', tier, (array[1.0, 1.4, 1.9, 2.6, 3.6])[raridade + 1] * .5))))
  where peca = 'luva' and atributos -> 0 ->> 'k' = 'dmg';
revoke execute on all functions in schema privado from public, anon, authenticated;
