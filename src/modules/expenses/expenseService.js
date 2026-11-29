import { AppState } from '../state/appState.js';

export const expenseService = {
  upsert(data) {
    const idx = AppState.expenses.findIndex(x => x.id === data.id);
    if (idx !== -1) AppState.expenses[idx] = data;
    else AppState.expenses.push(data);
    AppState.saveCore();
  },

  remove(id) {
    AppState.expenses = AppState.expenses.filter(e => e.id !== id);
    AppState.saveCore();
  }
};
