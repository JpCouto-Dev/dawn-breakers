'use strict';
// ============================================================
//  Catálogo da Loja (pedido do Sato em 2026-12-19): ÚNICO lugar com pacotes, planos, preços padrão e textos.
//  Nenhum valor em real aparece no jogo (Sato, 2026-12-19): tudo é em Rubi, e 1 Rubi = 1 real na página de fora.
//  O preço próprio de cada outfit continua em SKINS (js/skins.js) e o dos
//  suprimentos em POTIONS (js/ui.js) e SUPPLIES (js/classes.js): aqui só se lê de lá, sem copiar valor.
// ============================================================
const LOJA = {
  // ---------- Rubis (Rubi da Aurora, a moeda cash) ----------
  // Página de fora do jogo onde se adiciona Rubi. Ainda não existe: vazio = o botão avisa "em breve".
  // Quando existir, é só pôr o endereço aqui ('https://...')
  paginaRubis: '',
  // FORA DE USO desde 2026-12-19: pacotes com preço em real (centavos); a janela não mostra mais. gemas = tamanho do monte no desenho ----------
  rubis: [
    { id: 'rubi-50', nome: 'Punhado de Rubis', qtd: 50, reais: 499, bonus: 0, gemas: 3 },
    { id: 'rubi-120', nome: 'Bolsa de Rubis', qtd: 120, reais: 999, bonus: 20, gemas: 5, destaque: true },
    { id: 'rubi-320', nome: 'Baú de Rubis', qtd: 320, reais: 2499, bonus: 28, gemas: 8, destaque: true, selo: 'Popular' },
    { id: 'rubi-700', nome: 'Cofre de Rubis', qtd: 700, reais: 4999, bonus: 40, gemas: 11, destaque: true },
    { id: 'rubi-1500', nome: 'Tesouro de Rubis', qtd: 1500, reais: 9999, bonus: 50, gemas: 15 },
  ],

  // ---------- VIP da Aurora ----------
  // Os benefícios são só ilustrativos por enquanto (decisão do Sato, 2026-12-19): nenhum está ligado no jogo.
  vip: {
    nome: 'VIP da Aurora', mensal: 20, promo: 10, anual: 150, diasTeste: 3, // em Rubis
    curtos: [['watch', 'Offline 24h'], ['people', '2º personagem'], ['cog', 'Automação inteligente']],
    beneficios: [
      ['watch', 'Farm offline por 24 horas, com rendimento total'],
      ['people', 'Segundo personagem farmando em expedição'],
      ['cog', 'Automação inteligente'],
      ['book', '5 presets de build e automação'],
      ['chest', 'Auto Venda avançada: +15% de Fragmentos nas vendas'],
      ['target', 'Radar e prioridade de raros'],
      ['ghost', 'Eco protegido, com recuperação automática'],
      ['skull', '1 tentativa extra de boss por semana'],
      ['scroll', 'Troca de 1 tarefa diária por dia'],
      ['gift', 'Resgate automático e baú VIP diário'],
      ['bars', '+20% de XP e +20% de Fragmentos'],
      ['spark', 'Transformação 20% mais barata e 50% mais longa'],
      ['hammer', '10% de desconto na Loja e na Forja'],
      ['ruby', '10 Rubis por dia ao entrar'],
      ['ring', '1 invocação de anel grátis por dia'], // no lugar de "mochila maior": a mochila já não tem limite
      ['crown', 'Selo, moldura e aura VIP enquanto estiver ativo'],
    ],
    vencimento: 'Você não perde itens, personagens, Rubis já recebidos nem progresso. A expedição, o offline ampliado, os presets extras e os cosméticos VIP são desativados. Suas configurações continuam salvas.',
  },

  // preço de um plano em Rubis; promo = ainda não usou o primeiro mês com desconto
  precoVip(plano, promo) { return { mensal: promo ? this.vip.promo : this.vip.mensal, anual: this.vip.anual }[plano] || 0; },

  // ---------- Outfits: preço padrão em Rubis, só para outfit sem preço próprio em SKINS ----------
  outfit: { simples: 100, tema: 250, formas: 400, bundle: 700 },
  // preço de um outfit, ou null se o cadastro estiver errado (a Loja mostra "Preço indisponível" e não vende)
  precoOutfit(s) {
    if (s.preco === undefined) return s.formas ? this.outfit.formas : s.simples ? this.outfit.simples : this.outfit.tema;
    return Number.isInteger(s.preco) && s.preco > 0 ? s.preco : null;
  },

  // ---------- Suprimentos: preço e quantidade vêm da lógica que já existe ----------
  // munição: 1 unidade da Loja = 1 pacote de ARROW_PACK
  suprimentos: [
    { id: 'vida', pocao: true, icone: 'potion' },
    { id: 'essencia', pocao: true, icone: 'potblue' },
    { id: 'flechas', icone: 'quiver', classes: ['arqueiro'], so: 'Só o Arqueiro usa' },
    { id: 'cargas', icone: 'crystal', classes: ['mago', 'sacerdote'], so: 'Só o Mago e o Sacerdote usam' },
  ],
  SUP_MAX: 9999, // por compra, o mesmo limite que as poções já tinham
  // situação de um suprimento para o personagem atual
  sup(id) {
    const c = this.suprimentos.find(x => x.id === id);
    if (c.pocao) {
      const pt = POTIONS.find(x => x.id === id);
      return { id, icone: c.icone, usa: true, nome: pt.name, desc: pt.desc, preco: pt.cost, por: 1, tem: (S.potions && S.potions[id]) || 0, pocao: true };
    }
    const usa = c.classes.includes(CLS), cls = usa ? CLS : c.classes[0], sp = SUPPLIES[cls];
    return { id, icone: c.icone, usa, so: c.so, nome: sp.name, desc: sp.desc, preco: Cls.packCost(cls), por: ARROW_PACK, tem: usa ? S.ammo || 0 : 0 };
  },
  // compra pela mesma função de antes (buyPotion / Cls.buyAmmo). true = comprou
  compraSup(id, q) {
    const s = this.sup(id), f0 = S.frags;
    if (!s.usa || !(q >= 1) || q > this.SUP_MAX || S.frags < s.preco * q) return false;
    if (s.pocao) { potQty[id] = q; buyPotion(id); } else Cls.buyAmmo(q);
    return S.frags < f0;
  },
};
