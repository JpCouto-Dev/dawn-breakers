-- Carteira de Gold no servidor, etapa 2 (ok do Sato, 2026-12-27): Status e poções, em modo de teste no ADMIN, com saldo de mentira.
-- O jogo diz só o que quer comprar; o preço sai daqui. O ponto de Status é gravado na mesma operação do pagamento.
-- Não lê nem muda os pontos do personagem, o save ou o Gold do jogo.

-- preço de cada ponto, copiado da conta do jogo (Stats.attrCost em js/game.js): custos[1] é o primeiro ponto. O tamanho da lista é o máximo de
-- pontos; em Força, Fortuna e Sabedoria, que não têm máximo, ela para onde o preço passa do limite da carteira. Mudou o preço no jogo: atualizar aqui
create table privado.precos_status (atributo text primary key, custos bigint[] not null);
insert into privado.precos_status (atributo, custos) values
  ('for', array[25, 31, 39, 48, 61, 76, 95, 119, 149, 186, 232, 291, 363, 454, 568, 710, 888, 1110, 1387, 1734, 2168, 2710, 3388, 4235, 5293, 6617, 8271, 10339, 12924, 16155, 20194, 25243, 31554, 39443, 49303, 61629, 77037, 96296, 120370, 150463, 188079, 235098, 293873, 367341, 459177, 573971, 717464, 896831, 1121038, 1401298, 1751623, 2189528, 2736911, 3421138, 4276423, 5345529, 6681911, 8352389, 10440487, 13050608, 16313261, 20391576, 25489470, 31861838, 39827297, 49784122, 62230152, 77787690, 97234613, 121543267, 151929083, 189911354, 237389193, 296736492, 370920615, 463650768, 579563461, 724454326, 905567907, 1131959884, 1414949856, 1768687320, 2210859150, 2763573937, 3454467422, 4318084277, 5397605346, 6747006683, 8433758354, 10542197943, 13177747429, 16472184286, 20590230357, 25737787947, 32172234934, 40215293667, 50269117084, 62836396355, 78545495444, 98181869305, 122727336632, 153409170790, 191761463488, 239701829360, 299627286700, 374534108375, 468167635469, 585209544336, 731511930420, 914389913025, 1142987391282, 1428734239102, 1785917798878, 2232397248598, 2790496560747, 3488120700934, 4360150876168, 5450188595210, 6812735744013, 8515919680016, 10644899600020, 13306124500025, 16632655625031, 20790819531289, 25988524414112, 32485655517640, 40607069397050, 50758836746312, 63448545932891, 79310682416114, 99138353020142, 123922941275178, 154903676593972, 193629595742465, 242036994678082, 302546243347603, 378182804184503, 472728505230629, 590910631538287, 738638289422858, 923297861778573, 1154122327223217, 1442652909029021, 1803316136286276, 2254145170357845, 2817681462947307, 3522101828684133, 4402627285855167, 5503284107318959, 6879105134148699, 8598881417685873]::bigint[]),
  ('agi', array[150, 285, 541, 1028, 1954, 3714, 7056, 13408, 25475, 48403, 91965]::bigint[]),
  ('pre', array[40, 49, 61, 76, 94, 117, 145, 180, 223, 277, 343, 426, 528, 655, 812, 1007, 1249, 1549, 1921, 2382, 2954, 3663, 4542, 5633, 6985, 8661, 10740, 13318, 16514, 20478, 25392, 31487, 39043, 48414, 60034, 74442, 92308, 114462, 141933, 175997, 218236, 270613, 335560, 416094, 515957, 639787, 793336, 983737, 1219834, 1512594]::bigint[]),
  ('vit', array[300, 780, 2028, 5272, 13709, 35644, 92674, 240954, 626481, 1628851]::bigint[]),
  ('esp', array[60, 78, 101, 131, 171, 222, 289, 376, 489, 636, 827, 1075, 1397, 1817, 2362, 3071, 3992, 5190, 6747, 8771, 11402, 14823, 19271, 25052, 32568]::bigint[]),
  ('frt', array[50, 75, 112, 168, 253, 379, 569, 854, 1281, 1922, 2883, 4324, 6487, 9730, 14596, 21894, 32842, 49263, 73894, 110841, 166262, 249394, 374091, 561137, 841705, 1262558, 1893837, 2840756, 4261134, 6391701, 9587552, 14381329, 21571994, 32357991, 48536986, 72805480, 109208220, 163812330, 245718496, 368577744, 552866616, 829299924, 1243949886, 1865924829, 2798887243, 4198330865, 6297496298, 9446244447, 14169366671, 21254050007, 31881075010, 47821612516, 71732418774, 107598628161, 161397942241, 242096913362, 363145370043, 544718055065, 817077082598, 1225615623897, 1838423435846, 2757635153769, 4136452730654, 6204679095982, 9307018643973, 13960527965960, 20940791948940, 31411187923411, 47116781885116, 70675172827675, 106012759241512, 159019138862268, 238528708293403, 357793062440105, 536689593660157, 805034390490236, 1207551585735354, 1811327378603031, 2716991067904547, 4075486601856821, 6113229902785232]::bigint[]),
  ('sab', array[50, 75, 112, 168, 253, 379, 569, 854, 1281, 1922, 2883, 4324, 6487, 9730, 14596, 21894, 32842, 49263, 73894, 110841, 166262, 249394, 374091, 561137, 841705, 1262558, 1893837, 2840756, 4261134, 6391701, 9587552, 14381329, 21571994, 32357991, 48536986, 72805480, 109208220, 163812330, 245718496, 368577744, 552866616, 829299924, 1243949886, 1865924829, 2798887243, 4198330865, 6297496298, 9446244447, 14169366671, 21254050007, 31881075010, 47821612516, 71732418774, 107598628161, 161397942241, 242096913362, 363145370043, 544718055065, 817077082598, 1225615623897, 1838423435846, 2757635153769, 4136452730654, 6204679095982, 9307018643973, 13960527965960, 20940791948940, 31411187923411, 47116781885116, 70675172827675, 106012759241512, 159019138862268, 238528708293403, 357793062440105, 536689593660157, 805034390490236, 1207551585735354, 1811327378603031, 2716991067904547, 4075486601856821, 6113229902785232]::bigint[]);
create table privado.precos_pocao (id text primary key, custo bigint not null check (custo > 0));
insert into privado.precos_pocao (id, custo) values ('vida', 1), ('essencia', 1);

alter table privado.carteiras_teste add column pontos jsonb not null default '{}';

-- lista de compras feita em ordem, numa operação só. Igual ao jogo: compra até onde o Gold e o máximo do atributo deixam
create function public.carteira_teste_lote(p_slot text, p_pedido uuid, p_itens jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot); c text := md5(p_itens::text); q privado.pedidos; w privado.carteiras_teste; i jsonb; k text; n int; feito int; custo bigint; pr bigint[]; preco bigint; tem int; r jsonb := '[]';
begin
  if p_pedido is null then raise exception 'Pedido sem número'; end if;
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) not between 1 and 100 then raise exception 'Lista inválida'; end if;
  perform pg_advisory_xact_lock(hashtextextended('carteira ' || per::text, 0));
  select * into q from privado.pedidos x where x.personagem = per and x.numero = p_pedido;
  if q.numero is not null then
    if q.corpo <> c then raise exception 'Este número já foi usado em outro pedido'; end if;
    return q.resposta || '{"repetido": true}';
  end if;
  insert into privado.carteiras_teste (personagem) values (per) on conflict do nothing;
  for i in select * from jsonb_array_elements(p_itens) loop
    if coalesce(i ->> 'n', '') !~ '^[0-9]{1,4}$' or (i ->> 'n')::int < 1 then raise exception 'Quantidade inválida'; end if;
    n := (i ->> 'n')::int; k := i ->> 'id'; feito := 0; custo := 0;
    select * into w from privado.carteiras_teste x where x.personagem = per for update;
    if i ->> 'tipo' = 'status' then
      select x.custos into pr from privado.precos_status x where x.atributo = k;
      if pr is null then raise exception 'Atributo desconhecido'; end if;
      tem := coalesce((w.pontos ->> k)::int, 0);
      while feito < n and tem + feito < cardinality(pr) and custo + pr[tem + feito + 1] <= w.gold loop custo := custo + pr[tem + feito + 1]; feito := feito + 1; end loop;
      if feito > 0 then
        perform privado.mover_carteira(per, -custo, 'status', true);
        update privado.carteiras_teste x set pontos = x.pontos || jsonb_build_object(k, tem + feito) where x.personagem = per;
      end if;
    elsif i ->> 'tipo' = 'poção' then
      select x.custo into preco from privado.precos_pocao x where x.id = k;
      if preco is null then raise exception 'Poção desconhecida'; end if;
      feito := least(n, w.gold / preco)::int; custo := feito * preco;
      if feito > 0 then perform privado.mover_carteira(per, -custo, 'poção', true); end if;
    else raise exception 'Compra desconhecida'; end if;
    r := r || jsonb_build_object('tipo', i ->> 'tipo', 'id', k, 'pediu', n, 'feito', feito, 'custo', custo);
  end loop;
  select jsonb_build_object('saldo', x.gold, 'pontos', x.pontos, 'itens', r, 'repetido', false) into r from privado.carteiras_teste x where x.personagem = per;
  insert into privado.pedidos (personagem, numero, corpo, resposta) values (per, p_pedido, c, r);
  delete from privado.pedidos x where x.personagem = per and x.em < now() - interval '30 days';
  return r;
end $$;

-- a tabela de preços, para a janela do ADMIN comparar com a conta do jogo
create function public.carteira_teste_precos() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('status', (select jsonb_object_agg(x.atributo, to_jsonb(x.custos)) from privado.precos_status x), 'poção', (select jsonb_object_agg(x.id, x.custo) from privado.precos_pocao x))
$$;

create or replace function public.carteira_teste_ver(p_slot text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare per uuid := privado.meu_personagem(p_slot);
begin
  return jsonb_build_object('saldo', coalesce((select q.gold from privado.carteiras_teste q where q.personagem = per), 0),
    'pontos', coalesce((select q.pontos from privado.carteiras_teste q where q.personagem = per), '{}'),
    'soma', coalesce((select sum(m.gold) from public.movimentos m where m.personagem = per and m.teste), 0),       -- tem de ser igual ao saldo
    'pedidos', (select count(*) from privado.pedidos q where q.personagem = per),
    'movimentos', coalesce((select jsonb_agg(to_jsonb(x)) from (select m.motivo, m.gold, m.saldo, m.vezes, m.em from public.movimentos m where m.personagem = per and m.teste order by m.em desc, m.id desc limit 30) x), '[]'));
end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke all on privado.precos_status, privado.precos_pocao from public, anon, authenticated;
revoke execute on function public.carteira_teste_lote(text, uuid, jsonb), public.carteira_teste_precos() from public, anon;
grant execute on function public.carteira_teste_lote(text, uuid, jsonb), public.carteira_teste_precos() to authenticated;
