import { AppState } from '../state/appState.js';
import { conflictoLargoPlazo } from '../properties/propertyValidations.js';
import { formatFechaAR } from '../utils/dateUtils.js';

export const rentalService = {
  getActiveBookingsForProperty(propertyId, excludeId = '') {
    return AppState.bookings.filter(
      b => b.propertyId === propertyId &&
        b.id !== excludeId &&
        b.estado !== 'cancelado'
    );
  },

  getOccupyingBookingOnDate(propertyId, dateStr, excludeId = '') {
    if (!propertyId || !dateStr) return null;
    return this.getActiveBookingsForProperty(propertyId, excludeId).find(
      b => dateStr >= b.fechaEntrada && dateStr < b.fechaSalida
    ) || null;
  },

  isNightOccupied(propertyId, dateStr, excludeId = '') {
    return Boolean(this.getOccupyingBookingOnDate(propertyId, dateStr, excludeId));
  },

  getConflictingBooking(propertyId, fechaEntrada, fechaSalida, excludeId = '') {
    if (!propertyId || !fechaEntrada || !fechaSalida) return null;
    return this.getActiveBookingsForProperty(propertyId, excludeId).find(
      b => fechaEntrada < b.fechaSalida && fechaSalida > b.fechaEntrada
    ) || null;
  },

  getMaxCheckoutDate(propertyId, fechaEntrada, excludeId = '') {
    if (!propertyId || !fechaEntrada) return null;
    const futureStarts = this.getActiveBookingsForProperty(propertyId, excludeId)
      .filter(b => b.fechaEntrada > fechaEntrada)
      .map(b => b.fechaEntrada)
      .sort();
    return futureStarts.length > 0 ? futureStarts[0] : null;
  },

  hasOverlap(propertyId, fechaEntrada, fechaSalida, excludeId = '') {
    return Boolean(this.getConflictingBooking(propertyId, fechaEntrada, fechaSalida, excludeId));
  },

  validateBooking(propertyId, fechaEntrada, fechaSalida, excludeId = '') {
    const p = AppState.properties.find(x => x.id === propertyId);
    if (!p) {
      return { ok: false, title: 'Alojamiento requerido', message: 'Seleccioná un alojamiento válido para la reserva.' };
    }
    if (p.estadoOperativo === 'archivado') {
      return { ok: false, title: 'Alojamiento archivado', message: 'No se pueden crear ni modificar reservas en un alojamiento archivado.' };
    }
    if (p.estadoOperativo === 'mantenimiento') {
      return { ok: false, title: 'Alojamiento en mantenimiento', message: 'Este alojamiento se encuentra en mantenimiento y no puede recibir reservas.' };
    }
    if (p.modalidad === 'largo_plazo') {
      return { ok: false, title: 'Alojamiento con contrato', message: 'No se pueden dar de alta reservas temporarias en un alojamiento que tiene un contrato vigente.' };
    }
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
    const existing = excludeId ? AppState.bookings.find(x => x.id === excludeId) : null;
    const sameDatesAndProp = existing && existing.propertyId === propertyId && existing.fechaEntrada === fechaEntrada && existing.fechaSalida === fechaSalida;
    if (!sameDatesAndProp) {
      const conflict = this.getConflictingBooking(propertyId, fechaEntrada, fechaSalida, excludeId);
      if (conflict) {
        const label = conflict.huesped || conflict.canal || 'Otra reserva';
        return {
          ok: false,
          title: 'Fechas ocupadas',
          message: `Las fechas seleccionadas se superponen con una reserva activa (${label}: ${formatFechaAR(conflict.fechaEntrada)} al ${formatFechaAR(conflict.fechaSalida)}).`
        };
      }
    }
    return { ok: true };
  },

  upsert(data) {
    const nowISO = new Date().toISOString();
    const idx = AppState.bookings.findIndex(b => b.id === data.id);
    if (idx !== -1) {
      const prev = AppState.bookings[idx];
      AppState.bookings[idx] = {
        ...prev,
        ...data,
        estado: data.estado || prev.estado || 'confirmada',
        fechaCreacion: prev.fechaCreacion || data.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      };
    } else {
      AppState.bookings.push({
        estado: 'confirmada',
        ...data,
        fechaCreacion: data.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      });
    }
    AppState.saveCore();
  },

  cancel(id) {
    const b = AppState.bookings.find(x => x.id === id);
    if (!b) return null;
    b.estado = 'cancelado';
    b.fechaActualizacion = new Date().toISOString();
    AppState.saveCore();
    return b;
  },

  remove(id) {
    AppState.bookings = AppState.bookings.filter(b => b.id !== id);
    AppState.expenses.forEach(e => {
      if (e.bookingId === id) {
        e.bookingId = '';
        e.fechaActualizacion = new Date().toISOString();
      }
    });
    AppState.saveCore();
  },

  getStatus(booking, hoyStr) {
    if (!booking) return { key: 'proximo', label: 'Próximo', badgeClass: 'status-proximo' };
    if (booking.estado === 'cancelado') {
      return { key: 'cancelado', label: 'Cancelado', badgeClass: 'status-cancelado' };
    }
    const hoy = hoyStr || '';
    if (hoy < booking.fechaEntrada) {
      return { key: 'proximo', label: 'Próximo', badgeClass: 'status-proximo' };
    }
    if (booking.fechaEntrada <= hoy && hoy < booking.fechaSalida) {
      return { key: 'en_curso', label: 'En Curso', badgeClass: 'status-encurso' };
    }
    return { key: 'finalizado', label: 'Finalizado', badgeClass: 'status-finalizado' };
  }
};
