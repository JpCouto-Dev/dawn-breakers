-- Peças novas (pedido do Sato, 2026-12-27): elmo, calça, bota, luva e amuleto. Dão metade dos atributos (peso em GEAR_SLOTS, js/gear.js).
alter table public.itens drop constraint itens_peca_check;
alter table public.itens add constraint itens_peca_check check (peca in ('arma', 'armadura', 'escudo', 'capa', 'elmo', 'calca', 'bota', 'luva', 'amuleto', 'anel'));

-- igual à versão de 20261227120000, com as peças novas no sorteio
create or replace function privado.criar_equipamento(p_personagem uuid, p_tier int, p_raridade int, p_origem text, p_peca text default null, p_classe text default null)
returns public.itens language plpgsql set search_path = '' as $$
declare
  peca text := coalesce(p_peca, (array['arma', 'armadura', 'escudo', 'capa', 'elmo', 'calca', 'bota', 'luva', 'amuleto'])[1 + floor(random() * 9)::int]);
  t int := greatest(1, least(13, p_tier));
  m numeric := (array[1.0, 1.4, 1.9, 2.6, 3.6])[p_raridade + 1] * case when peca in ('elmo', 'calca', 'bota', 'luva', 'amuleto') then .5 else 1 end;
  principal text := case peca when 'arma' then 'dmg' when 'luva' then 'dmg' when 'armadura' then 'hp' when 'elmo' then 'hp' when 'calca' then 'hp'
    when 'escudo' then 'block' when 'capa' then 'xp' when 'bota' then 'frag' when 'amuleto' then 'crit' end;
  lista jsonb; k text; v int; novo public.itens;
begin
  if principal is null or m is null then raise exception 'Equipamento inválido'; end if;
  lista := jsonb_build_array(jsonb_build_object('k', principal, 'v', greatest(1, privado.valor_atributo(principal, t, m))));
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
revoke execute on all functions in schema privado from public, anon, authenticated;
