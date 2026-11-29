import { AppState } from '../state/appState.js';

export const guestService = {
  listAll() {
    const map = new Map();
    AppState.bookings.forEach(b => {
      const name = (b.huesped || '').trim();
      if (!name) return;
      if (!map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), { name, type: 'TEMPORARY_GUEST', email: '', dni: '' });
      }
    });
    AppState.properties.forEach(p => {
      const name = (p.inquilinoNombre || '').trim();
      if (!name) return;
      map.set(name.toLowerCase(), {
        name,
        type: 'LONG_TERM_TENANT',
        dni: p.inquilinoDni || '',
        email: p.inquilinoEmail || '',
        phone: p.inquilinoTel || ''
      });
    });
    return Array.from(map.values());
  }
};
