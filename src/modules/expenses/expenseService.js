import { AppState } from '../../state/appState.js';

export const expenseService = {
  upsert(data) {
    const nowISO = new Date().toISOString();
    const idx = AppState.expenses.findIndex(x => x.id === data.id);
    if (idx !== -1) {
      const prev = AppState.expenses[idx];
      AppState.expenses[idx] = {
        ...prev,
        ...data,
        fechaCreacion: prev.fechaCreacion || data.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      };
    } else {
      AppState.expenses.push({
        ...data,
        fechaCreacion: data.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      });
    }
    AppState.saveCore();
  },

  remove(id) {
    AppState.expenses = AppState.expenses.filter(e => e.id !== id);
    AppState.saveCore();
  }
};
