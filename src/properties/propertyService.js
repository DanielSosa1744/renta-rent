import { AppState } from '../state/appState.js';
import { toLocalISO } from '../utils/dateUtils.js';

export const propertyService = {
  getById(id) {
    return AppState.properties.find(x => x.id === id) || null;
  },

  upsert(data) {
    const idx = AppState.properties.findIndex(p => p.id === data.id);
    if (idx !== -1) AppState.properties[idx] = data;
    else AppState.properties.push(data);
    AppState.saveCore();
  },

  removeCascade(id) {
    AppState.properties = AppState.properties.filter(p => p.id !== id);
    AppState.bookings = AppState.bookings.filter(b => b.propertyId !== id);
    AppState.expenses = AppState.expenses.filter(e => e.propertyId !== id);
    AppState.saveCore();
  },

  duplicate(id) {
    const p = this.getById(id);
    if (!p) return null;
    const copia = { ...p, id: 'prop_' + Date.now(), nombre: p.nombre + ' (Copia)' };
    AppState.properties.push(copia);
    AppState.saveCore();
    return copia;
  },

  toggleActive(id) {
    const p = this.getById(id);
    if (!p) return null;
    p.activa = (p.activa === false);
    AppState.saveCore();
    return p;
  },

  setBaseRate(id, val) {
    const p = this.getById(id);
    if (!p) return null;
    p.tarifaBase = Math.max(0, parseFloat(val) || 0);
    AppState.saveCore();
    return p;
  },

  addMonthlyPayment(propId, mes, monto, nota) {
    const p = this.getById(propId);
    if (!p) return null;
    if (!Array.isArray(p.pagosMensuales)) p.pagosMensuales = [];
    const payment = {
      id: 'pago_' + Date.now(),
      mes,
      monto,
      nota,
      fechaPago: toLocalISO()
    };
    p.pagosMensuales.push(payment);
    AppState.saveCore();
    return p;
  },

  removeMonthlyPayment(propId, pagoId) {
    const p = this.getById(propId);
    if (!p || !Array.isArray(p.pagosMensuales)) return null;
    p.pagosMensuales = p.pagosMensuales.filter(pg => pg.id !== pagoId);
    AppState.saveCore();
    return p;
  }
};
