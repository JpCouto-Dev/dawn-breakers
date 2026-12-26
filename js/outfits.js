'use strict';
// ============================================================
//  Outfit de cada personagem: fica em Slots.list[i].outfit.
//  Os outfits do jogo (prancha própria) estão em js/skins.js. A LIST daqui é a dos
//  escolhidos na criação do personagem, vazia desde 2026-12-12.
// ============================================================
const Outfits = {
  LIST: {},
  // outfit do personagem atual (ou de um personagem do título)
  of(slot) { const sl = slot || (typeof Slots !== 'undefined' && Slots.get()); return (sl && sl.outfit) || ''; },
  key(cls, outfit) { return outfit && this.LIST[cls] && this.LIST[cls].some(o => o.id === outfit) ? outfit : ''; },
};
