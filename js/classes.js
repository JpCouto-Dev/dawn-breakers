'use strict';
// ============================================================
//  Personagens: Guerreiro (por dentro, 'andarilho'; agulha, corpo a corpo), Arqueiro
//  (flechas) e Mago/Sacerdote (magia, que gasta Mana). Flechas e magias não acabam
//  (pedido do Sato, 2026-12-27). Cada personagem tem o próprio save.
// ============================================================

const CLASSES = {
  andarilho: { name: 'Guerreiro', icon: '🗡️', tag: 'Corpo a corpo', desc: 'Golpes rápidos de agulha, de perto. Não gasta nada para atacar.' },
  arqueiro: { name: 'Arqueiro', icon: '🏹', tag: 'Distância · flechas', desc: 'Atira flechas de longe, mirando sozinho. As flechas são infinitas.' },
  mago: { name: 'Mago', icon: '🔮', tag: 'Magia · Mana', desc: 'Orbes que perseguem o alvo e explodem em área. Cada magia gasta Mana.' },
  // por enquanto joga como o Mago (magia de luz); mais para frente vira o curandeiro do grupo
  sacerdote: { name: 'Sacerdote', icon: '✨', tag: 'Luz · Mana', desc: 'Esferas de luz que perseguem o alvo e explodem em área. Cada magia gasta Mana.' },
};
// ---------- personagens do jogador (até 10, qualquer classe, cada um com nome e save próprio) ----------
// SLOT = id do personagem em jogo; CLS = a classe dele. Os 3 saves antigos (um por classe) viram os
// primeiros personagens, com o id igual à classe, e continuam nas mesmas chaves.
const ULTIMO_DONO = 'db_ultimo_dono'; // id da última conta que entrou aqui (js/nuvem.js grava)
const SLOTS_KEY = 'musgo_slots', MAX_SLOTS = 10, NAME_MAX = 14;
const LEGACY_KEY = { andarilho: 'musgo_save_v2', arqueiro: 'musgo_save_v2_arqueiro', mago: 'musgo_save_v2_mago' };
// Cada conta tem a sua lista e os seus saves neste navegador (2026-12-28): as chaves ganham "@id da conta". Sem conta, ficam como sempre foram.
const Slots = {
  list: [], dono: '',
  k(chave, dono = this.dono) { return dono ? chave + '@' + dono : chave; },
  load() {
    try { const l = JSON.parse(Store.get(this.k(SLOTS_KEY)) || 'null'); if (Array.isArray(l)) this.list = l.filter(x => x && x.id && CLASSES[x.cls]).slice(0, MAX_SLOTS); for (const x of this.list) x.name = this.nomeNovo(x.cls, x.name); } catch (e) { }
    if (!Store.get(this.k(SLOTS_KEY))) { // primeira vez: traz os saves antigos
      if (!this.dono) for (const c in LEGACY_KEY) if (Store.get(LEGACY_KEY[c])) this.list.push({ id: c, cls: c, name: CLASSES[c].name });
      this.save(true);
    }
  },
  save(quiet) { Store.set(this.k(SLOTS_KEY), JSON.stringify(this.list)); if (!quiet && typeof Nuvem !== 'undefined') Nuvem.slotsMudaram(); },
  get(id = SLOT) { return this.list.find(x => x.id === id) || null; },
  // a classe Andarilho virou Guerreiro (pedido do usuário, 2026-12-16): quem usava o nome padrão antigo acompanha
  nomeNovo(cls, name) { return cls === 'andarilho' && name === 'Andarilho' ? CLASSES[cls].name : name; },
  key(id, dono) { return this.k(LEGACY_KEY[id] || 'musgo_save_v3_' + id, dono); },
  // entrou ou saiu de uma conta: troca a lista de personagens
  troca(dono) { this.dono = dono; this.list = []; this.load(); this.escolhe(); },
  escolhe() { const u = Store.get(this.k('musgo_last_slot')); setSlot(this.get(u) ? u : (this.list[0] || {}).id); },
  // visuais a baixar já no loading: [classe, save] dos personagens sem conta e dos da última conta que entrou neste navegador
  // (antes do login a lista dela ainda não está aberta: sem isto a skin e a cor só baixavam com a tela de personagens na frente)
  daAbertura() {
    let d = Store.get(ULTIMO_DONO); if (!d) try { d = JSON.parse(Store.get('dawnbreakers-auth')).user.id; } catch (e) { }
    const r = []; for (const dono of new Set(['', d || ''])) try {
      for (const x of JSON.parse(Store.get(this.k(SLOTS_KEY, dono)) || '[]')) if (x && x.id && CLASSES[x.cls]) try { const o = JSON.parse(Store.get(this.key(x.id, dono)) || 'null'); if (o) r.push([x.cls, o]); } catch (e) { }
    } catch (e) { }
    return r;
  },
  clean(name) { return String(name || '').replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX); },
  create(cls, name) {
    if (this.list.length >= MAX_SLOTS || !CLASSES[cls]) return null;
    let id = 'p' + Date.now().toString(36); while (this.get(id) || LEGACY_KEY[id]) id += 'x';
    const sl = { id, cls, name: this.clean(name) || CLASSES[cls].name };
    this.list.push(sl); this.save(); setSlot(id);
    return sl;
  },
  rename(id, name) { const sl = this.get(id), n = this.clean(name); if (sl && n) { sl.name = n; this.save(); } },
  remove(id) {
    const i = this.list.findIndex(x => x.id === id); if (i < 0) return;
    Store.del(this.key(id)); this.list.splice(i, 1); this.save(true);
    if (typeof Nuvem !== 'undefined') Nuvem.apagou(id);
    if (SLOT === id) setSlot(this.list[0] ? this.list[0].id : null);
  },
};
Slots.load();
let SLOT = null, CLS = 'andarilho';
function setSlot(id) {
  const sl = Slots.get(id);
  SLOT = sl ? sl.id : null; CLS = sl ? sl.cls : 'andarilho';
  Store.set(Slots.k('musgo_last_slot'), SLOT || '');
}
setSlot(Slots.get(Store.get('musgo_last_slot')) ? Store.get('musgo_last_slot') : Slots.get(Store.get('musgo_last_cls')) ? Store.get('musgo_last_cls') : (Slots.list[0] || {}).id);
function saveKey(id = SLOT) { return id ? Slots.key(id) : null; }

const ARROW_MULT = .9;        // dano da flecha (x dano do personagem)
const ORB_MULT = 1.25;        // dano do orbe no alvo; vizinhos levam 60%
const ORB_SPLASH = .6, ORB_RADIUS = 28;
const SPELL_ESS = 8;          // Mana gasta por magia (acertos não devolvem Mana; recupera com poção)
const FALLBACK_MULT = .2;     // sem Mana: golpe de perto 5x mais fraco

const Cls = {
  ranged() { return CLS !== 'andarilho'; },
  // classes que lançam magia (orbe + Mana): Mago e Sacerdote
  caster(c = CLS) { return c === 'mago' || c === 'sacerdote'; },
  def() { return CLASSES[CLS]; },
  range() { return this.caster() ? 190 : 230; },
  cdExtra() { return (this.caster() ? 9 : CLS === 'arqueiro' ? 3 : 0) * 2; }, // x2: ver Stats.atkCD

  // magia precisa de Mana; flecha é infinita
  canShoot() { return this.ranged() && (!this.caster() || S.essence >= SPELL_ESS); },

  // inimigo mais próximo dentro do cone à frente (ou acima), com linha de visão
  target(p, foes, facing) {
    const R = this.range();
    let best = null, bd = 1e9;
    for (const e of foes) {
      if (e.dead || e.untargetable || this.doomed(e)) continue;
      const dx = e.cx - p.cx, dy = e.cy - p.cy, d = Math.hypot(dx, dy);
      if (d > R) continue;
      const up = Math.abs(dx) < 8 + e.w / 2 && dy < 0;
      const cone = Math.abs(dy) <= Math.abs(dx) * .9 + 10 && (facing === undefined || Math.sign(dx) === facing || Math.abs(dx) < 4);
      if (!up && !cone) continue;
      if (!this.los(p.cx, p.cy - 2, e.cx, e.y + e.h * .4)) continue;
      if (d < bd) { bd = d; best = { e, dir: Math.sign(dx) || p.facing, up: up && !cone }; }
    }
    return best;
  },
  // já há tiros no ar que bastam para matar este inimigo? (não gasta outro tiro nele)
  doomed(e) {
    if (e.isBoss || e.hp === undefined) return false;
    const per = Stats.dmg() * (this.caster() ? ORB_MULT : ARROW_MULT) * Stats.golpe() * .9;
    let dmg = 0; for (const s of Game.shots) if (!s.dead && s.target === e) dmg += per;
    return dmg > 0 && dmg >= e.hp;
  },
  los(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 3);
    for (let i = 1; i < n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      if (World.isSolid(Math.floor(x / T), Math.floor(y / T))) return false;
    }
    return true;
  },

  // ângulo de interceptação: onde o projétil (velocidade spd) encontra o alvo andando com a velocidade atual
  lead(x0, y0, e, spd) {
    const ex = e.cx, ey = e.y + e.h * .4, evx = e.kbT > 0 ? 0 : (e.vx || 0), evy = e.kbT > 0 ? 0 : (e.vy || 0);
    let tt = Math.hypot(ex - x0, ey - y0) / spd;
    for (let i = 0; i < 4; i++) { tt = Math.min(30, Math.hypot(ex + evx * tt - x0, ey + evy * tt - y0) / spd); }
    let px = ex + evx * tt, py = ey + evy * tt;
    // se o ponto previsto fica atrás de uma parede, mira no alvo mesmo
    if (!this.los(x0, y0, px, py)) { px = ex; py = ey; }
    return Math.atan2(py - y0, px - x0);
  },
  // dispara (chamado pelo Player no início do ataque)
  fire(p) {
    const kind = this.caster() ? 'orb' : 'arrow';
    const spd = kind === 'orb' ? 4.5 : 7;
    let vx, vy, tgt = null;
    const m = Hero.mao(p, p.atkDir), x0 = m.x, y0 = m.y; // sai da mão (antes saía do peito)
    // mira em qualquer ângulo: escolhe o alvo e mira onde ele VAI estar (não onde está agora)
    let t = null;
    if (p.atkDir === 'up') { t = this.target(p, Game.enemies); if (t && !(t.e.cy < p.cy)) t = null; }
    else if (p.atkDir === 'down') { t = this.target(p, Game.enemies); if (t && !(t.e.cy > p.cy)) t = null; }
    else t = this.target(p, Game.enemies, p.facing);
    if (t) {
      tgt = t.e;
      const a = this.lead(x0, y0, t.e, spd);
      vx = Math.cos(a) * spd; vy = Math.sin(a) * spd;
    } else if (p.atkDir === 'up') { vx = 0; vy = -spd; }
    else if (p.atkDir === 'down') { vx = 0; vy = spd; }
    else { vx = p.facing * spd; vy = 0; }
    if (kind === 'orb') S.essence = Math.max(0, S.essence - SPELL_ESS);
    UI.dirty = true;
    Game.shots.push(new Shot(kind, x0, y0, vx, vy, tgt));
    if (Game.pvp) Pvp.atirou(kind, x0, y0, vx, vy, !!tgt); // o outro jogador vê a flecha/magia
    Sfx.play(kind === 'orb' ? 'djump' : 'dash');
  },
};

// projétil do jogador
class Shot {
  constructor(kind, x, y, vx, vy, target) {
    Object.assign(this, { kind, x, y, vx, vy, target, dead: false, w: 4, h: 4, t: 0 });
    this.life = kind === 'orb' ? 52 : 40;
  }
  retarget() {
    const a = Math.atan2(this.vy, this.vx); let best = null, bd = 1e9;
    for (const e of Game.enemies) {
      if (e.dead || e.untargetable) continue;
      const dx = e.cx - this.x, dy = e.cy - this.y, d = Math.hypot(dx, dy);
      let da = Math.atan2(dy, dx) - a; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      if (d < 140 && Math.abs(da) < .9 && d < bd && Cls.los(this.x, this.y, e.cx, e.y + e.h * .4)) { bd = d; best = e; }
    }
    return best;
  }
  get cx() { return this.x; }
  get cy() { return this.y; }
  update() {
    this.t++;
    // o orbe persegue o alvo; a flecha só corrige um pouco a rota
    {
      // o alvo morreu com o tiro anterior: procura outro à frente do projétil
      if (this.target && (this.target.dead || this.target.untargetable)) this.target = this.retarget();
      const tg = this.target && !this.target.dead && !this.target.untargetable ? this.target : null;
      if (tg) {
        const spd = Math.hypot(this.vx, this.vy);
        const want = Cls.lead(this.x, this.y, tg, spd), cur = Math.atan2(this.vy, this.vx);
        let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        const turn = this.kind === 'orb' ? .09 : .035; // a flecha corrige pouco, o orbe persegue
        const a = cur + Math.max(-turn, Math.min(turn, d));
        this.vx = Math.cos(a) * spd; this.vy = Math.sin(a) * spd;
      }
    }
    // rastro de partículas tirado a pedido do usuário (atrapalhava a visão)
    this.x += this.vx; this.y += this.vy;
    if (--this.life <= 0) return this.end(null);
    if (World.isSolid(Math.floor(this.x / T), Math.floor(this.y / T))) return this.end(null);
    const box = { x: this.x - 3, y: this.y - 3, w: 6, h: 6 };
    for (const e of Game.enemies) {
      if (e.dead || e.untargetable || !overlap(box, e)) continue;
      return this.end(e);
    }
  }
  end(e) {
    this.dead = true;
    const dir = Math.sign(this.vx) || Game.player.facing;
    if (this.kind === 'arrow') {
      if (e) Game.hitEnemy(e, { mult: this.mult || ARROW_MULT * Stats.golpe(), critAdd: this.critAdd || 0, dir, ranged: true, angle: Math.atan2(this.vy, this.vx) });
      else FX.burst(this.x, this.y, 4, Rings.equipped() ? ['#8a6a48', '#c8b090'] : ['#7ec8ff', '#dff4ff'], { speed: 1.2, life: 12, glow: !Rings.equipped() });
      return;
    }
    // orbe: explode em área (só explode de verdade se acertar alguém ou parede)
    if (typeof Powers !== 'undefined' && Powers.ready) Powers.boom(this.x, this.y);
    FX.burst(this.x, this.y, e ? 22 : 10, Rings.equipped() ? [...RING_ELEMENTS[Rings.equipped().el].colors, '#ffffff'] : CLS === 'sacerdote' ? ['#ffd870', '#fff4c8', '#ffb030', '#ffffff'] : ['#7ec8ff', '#dff4ff', '#4a8cff', '#ffffff'], { speed: e ? 2.6 : 1.4, life: 26, grav: 0, glow: true });
    let first = true;
    for (const en of Game.enemies) {
      if (en.dead || en.untargetable) continue;
      const main = en === e;
      if (!main && Math.hypot(en.cx - this.x, en.cy - this.y) > ORB_RADIUS + en.w / 2) continue;
      Game.hitEnemy(en, { mult: ORB_MULT * (main ? 1 : ORB_SPLASH) * Stats.golpe(), dir: Math.sign(en.cx - this.x) || dir, ranged: true, noSoul: !first, angle: Math.atan2(en.cy - this.y, en.cx - this.x) });
      first = false;
    }
  }
  draw(c, X, Y, f) { Art.shot(c, this, X, Y, f); }
}
