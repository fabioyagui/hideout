// O equipamento do Squire não vem no código do PoB. Aqui a página lembra o último que ele usou (neste navegador) e leva
// todas as peças de uma vez, em texto, para outro navegador ou endereço.
import { t } from './i18n.js';
import { h } from './dom.js';
import { hooks } from './state.js';
import { COMPANION_SLOTS } from './items.js';

const KEY = 'calc-ui:squire';
const CLASS_SLOT = { Helmets: 'Helmet', 'Body Armours': 'Body Armour', Gloves: 'Gloves', Boots: 'Boots' };
const copy = (items) => items.map(({ slot, text }) => ({ slot, text }));
const isSquire = (c) => /squire/i.test(c.skill);

/** O último equipamento guardado, ou null. */
export function recall() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || 'null');
    return Array.isArray(list) && list.length ? copy(list.filter((i) => COMPANION_SLOTS.includes(i.slot) && typeof i.text === 'string')) : null;
  } catch { return null; }
}

/** Guarda o equipamento da build. Vazio não apaga o que já estava guardado: é o caso de uma importação nova. */
export function remember(build) {
  const items = (build.companions || []).find(isSquire)?.items || [];
  if (items.length) try { localStorage.setItem(KEY, JSON.stringify(copy(items))); } catch { /* sem armazenamento */ }
}

export const toText = (items) => items.map((i) => `[${i.slot}]\n${i.text.trim()}`).join('\n\n');

/** Lê o texto de `toText`, ou vários Ctrl+C do jogo um embaixo do outro (o slot sai de "Item Class"). */
export function parse(text) {
  const out = new Map();
  const marked = COMPANION_SLOTS.some((s) => text.includes(`[${s}]`));
  const parts = marked ? text.split(new RegExp(`^\\[(${COMPANION_SLOTS.join('|')})\\][ \\t]*\\r?$`, 'm')).slice(1) : text.split(/^(?=Item Class:)/m);
  if (marked) for (let i = 0; i < parts.length; i += 2) { if (parts[i + 1]?.trim()) out.set(parts[i], parts[i + 1].trim()); }
  else for (const p of parts) {
    const name = /^Item Class:\s*(.+?)\s*$/m.exec(p)?.[1];
    if (!name) continue;
    const slot = CLASS_SLOT[name] || (/Mace|Sword|Axe|Shield|Buckler|Spear|Flail|Dagger|Claw|Sceptre|Wand|Stave|Staff|Bow|Quiver|Foci|Focus/.test(name) ? (out.has('Weapon 1') ? 'Weapon 2' : 'Weapon 1') : null);
    if (slot) out.set(slot, p.trim());
  }
  return [...out].map(([slot, txt]) => ({ slot, text: txt }));
}

/** Botões de levar e trazer todas as peças do Squire `c`; `done()` redesenha quem mostra as peças. */
export function kitBar(c, done) {
  const last = c.items.length ? null : recall();
  const note = h('p', { class: 'hint', role: 'status' });
  const area = h('textarea', { rows: 6, spellcheck: false, 'aria-label': t('Peças do Squire'), placeholder: '[Weapon 1]\n…' });
  const box = h('div', { class: 'kit-paste', hidden: true },
    h('p', { class: 'hint' }, t('Cole aqui o texto de "Copiar todas as peças", ou várias peças copiadas do jogo (Ctrl+C), uma embaixo da outra.')), area,
    h('button', { type: 'button', class: 'primary', onclick: () => {
      const got = parse(area.value);
      if (!got.length) { note.textContent = t('Não achei nenhuma peça neste texto.'); return; }
      wear([...c.items.filter((i) => !got.some((g) => g.slot === i.slot)), ...got]);
    } }, t('Equipar')));
  const wear = (items) => { c.items = items; hooks.changed(); done(); };
  return h('div', { class: 'kit' },
    h('div', { class: 'actions' },
      last ? h('button', { type: 'button', class: 'primary', onclick: () => wear(last) }, t`Usar o último equipamento (${last.length} peças)`) : null,
      h('button', { type: 'button', onclick: () => { box.hidden = !box.hidden; if (!box.hidden) area.focus(); } }, t('Colar várias peças')),
      c.items.length ? h('button', { type: 'button', onclick: async () => {
        const text = toText(c.items);
        try { await navigator.clipboard.writeText(text); note.textContent = t('Copiado. Na outra página, use "Colar várias peças".'); } catch {
          box.hidden = false; area.value = text; area.select(); note.textContent = t('Copie o texto abaixo.');
        }
      } }, t('Copiar todas as peças')) : null),
    note, box);
}
