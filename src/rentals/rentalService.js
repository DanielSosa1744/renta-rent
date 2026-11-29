import { AppState } from '../state/appState.js';
import { conflictoLargoPlazo } from '../properties/propertyValidations.js';

export const rentalService = {
  hasOverlap(propertyId, fechaEntrada, fechaSalida, excludeId = '') {
    return AppState.bookings.some(
      b => b.propertyId === propertyId && b.id !== excludeId && fechaEntrada < b.fechaSalida && fechaSalida > b.fechaEntrada
    );
  },

  validateBooking(propertyId, fechaEntrada, fechaSalida, excludeId = '') {
    if (!fechaEntrada || !fechaSalida || fechaSalida <= fechaEntrada) {
      return { ok: false, title: 'Fechas inválidas', message: 'La fecha de salida debe ser posterior a la fecha de entrada.' };
    }
    if (conflictoLargoPlazo(propertyId, fechaEntrada, fechaSalida)) {
      return {
        ok: false,
        title: 'Alojamiento alquilado',
        message: 'No se puede crear una reserva temporaria porque el alojamiento tiene un contrato de largo plazo vigente en esas fechas.'
      };
    }
    if (this.hasOverlap(propertyId, fechaEntrada, fechaSalida, excludeId)) {
      return { ok: false, title: 'Fechas ocupadas', message: 'Las fechas seleccionadas se superponen con otra reserva existente.' };
    }
    return { ok: true };
  },

  upsert(data) {
    const idx = AppState.bookings.findIndex(b => b.id === data.id);
    if (idx !== -1) AppState.bookings[idx] = data;
    else AppState.bookings.push(data);
    AppState.saveCore();
  },

  remove(id) {
    AppState.bookings = AppState.bookings.filter(b => b.id !== id);
    AppState.expenses.forEach(e => {
      if (e.bookingId === id) e.bookingId = '';
    });
    AppState.saveCore();
  }
};
