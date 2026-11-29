import { INVENTORY_CATEGORIES_ES } from '../config/constants.js';

export const inventoryService = {
  getCategoryLabel(category) {
    return INVENTORY_CATEGORIES_ES[category] || category;
  },

  normalizeItem(raw = {}, idx = 0) {
    return {
      itemId: raw.itemId || `inv_${idx + 1}`,
      name: (raw.name || '').trim(),
      category: raw.category || 'furniture',
      quantity: Math.max(1, parseInt(raw.quantity, 10) || 1),
      condition: raw.condition || 'Muy bueno',
      loaned: Boolean(raw.loaned),
      returnNoticeDays: Math.max(1, parseInt(raw.returnNoticeDays, 10) || 10)
    };
  },

  getLoanedItems(items = []) {
    return items.filter(x => x.loaned);
  },

  formatAnnexText(items = []) {
    if (!items || items.length === 0) return '';
    return '\n\nANEXO I — INVENTARIO DEL INMUEBLE Y BIENES EN COMODATO:\n' + items.map((it, i) =>
      `  ${i + 1}. ${it.name} (${this.getCategoryLabel(it.category)}) — Estado: ${it.condition}${it.loaned ? ' [COMODATO - restitución ' + it.returnNoticeDays + ' días]' : ''}`
    ).join('\n');
  },

  formatActInventoryText(items = []) {
    if (!items || items.length === 0) return '  (Sin ítems registrados en inventario)';
    return items.map((it, i) =>
      `  ${i + 1}. ${it.name} (${this.getCategoryLabel(it.category)}) — Estado: ${it.condition}${it.loaned ? ' [EN COMODATO - restitución ' + it.returnNoticeDays + 'd]' : ''}`
    ).join('\n');
  }
};
