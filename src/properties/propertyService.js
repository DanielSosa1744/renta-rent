import { AppState } from '../state/appState.js';
import { toLocalISO } from '../utils/dateUtils.js';

export const propertyService = {
  getById(id) {
    return AppState.properties.find(x => x.id === id) || null;
  },

  getVisibleProperties() {
    return AppState.properties.filter(p => p.estadoOperativo !== 'archivado');
  },

  getActiveProperties() {
    return AppState.properties.filter(p => p.estadoOperativo === 'activo');
  },

  getTemporarioAptProperties() {
    return AppState.properties.filter(p => p.estadoOperativo === 'activo' && p.modalidad !== 'largo_plazo');
  },

  getFeaturedProperties() {
    const visibles = this.getVisibleProperties();
    const favoritas = visibles.filter(p => Boolean(p.favorita));
    if (favoritas.length > 0) return favoritas;
    const activas = visibles.filter(p => p.estadoOperativo === 'activo');
    return activas.length > 0 ? activas : visibles;
  },

  toggleFavorite(id) {
    const p = this.getById(id);
    if (!p) return null;
    p.favorita = !Boolean(p.favorita);
    p.fechaActualizacion = new Date().toISOString();
    AppState.saveCore();
    return p;
  },

  upsert(data) {
    const nowISO = new Date().toISOString();
    const idx = AppState.properties.findIndex(p => p.id === data.id);
    if (idx !== -1) {
      const prev = AppState.properties[idx];
      const estadoOperativo = data.estadoOperativo || prev.estadoOperativo || 'activo';
      AppState.properties[idx] = {
        ...prev,
        ...data,
        estadoOperativo,
        activa: estadoOperativo === 'activo',
        fechaCreacion: prev.fechaCreacion || data.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      };
    } else {
      const estadoOperativo = data.estadoOperativo || 'activo';
      AppState.properties.push({
        ...data,
        estadoOperativo,
        activa: estadoOperativo === 'activo',
        contratosHistorial: Array.isArray(data.contratosHistorial) ? data.contratosHistorial : [],
        fechaCreacion: data.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      });
    }
    AppState.saveCore();
  },

  archive(id) {
    const p = this.getById(id);
    if (!p) return null;
    p.estadoOperativo = 'archivado';
    p.activa = false;
    p.fechaEliminacion = toLocalISO();
    p.fechaActualizacion = new Date().toISOString();
    AppState.saveCore();
    return p;
  },

  setEstadoOperativo(id, estado) {
    const p = this.getById(id);
    if (!p || !['activo', 'mantenimiento', 'archivado'].includes(estado)) return null;
    p.estadoOperativo = estado;
    p.activa = (estado === 'activo');
    p.fechaActualizacion = new Date().toISOString();
    if (estado === 'archivado') p.fechaEliminacion = toLocalISO();
    AppState.saveCore();
    return p;
  },

  toggleActive(id) {
    const p = this.getById(id);
    if (!p || p.estadoOperativo === 'archivado') return null;
    const next = p.estadoOperativo === 'activo' ? 'mantenimiento' : 'activo';
    return this.setEstadoOperativo(id, next);
  },

  setBaseRate(id, val) {
    const p = this.getById(id);
    if (!p) return null;
    p.tarifaBase = Math.max(0, parseFloat(val) || 0);
    p.fechaActualizacion = new Date().toISOString();
    AppState.saveCore();
    return p;
  },

  addMonthlyPayment(propId, mes, monto, nota) {
    const p = this.getById(propId);
    if (!p) return null;
    if (!Array.isArray(p.pagosMensuales)) p.pagosMensuales = [];
    const nowISO = new Date().toISOString();
    const payment = {
      id: 'pago_' + Date.now(),
      mes,
      monto,
      nota,
      fechaPago: toLocalISO(),
      fechaCreacion: nowISO,
      fechaActualizacion: nowISO
    };
    p.pagosMensuales.push(payment);
    p.fechaActualizacion = nowISO;
    AppState.saveCore();
    return p;
  },

  removeMonthlyPayment(propId, pagoId) {
    const p = this.getById(propId);
    if (!p || !Array.isArray(p.pagosMensuales)) return null;
    p.pagosMensuales = p.pagosMensuales.filter(pg => pg.id !== pagoId);
    p.fechaActualizacion = new Date().toISOString();
    AppState.saveCore();
    return p;
  },

  getAllMonthlyPayments(prop) {
    if (!prop) return [];
    const current = Array.isArray(prop.pagosMensuales) ? prop.pagosMensuales : [];
    const historical = Array.isArray(prop.contratosHistorial)
      ? prop.contratosHistorial.flatMap(c => (Array.isArray(c.pagosMensuales) ? c.pagosMensuales : []))
      : [];
    return [...historical, ...current];
  },

  rescindirContrato(propId, { fechaRescision, motivo, nota } = {}) {
    const p = this.getById(propId);
    if (!p || p.modalidad !== 'largo_plazo') return null;
    const nowISO = new Date().toISOString();
    if (!Array.isArray(p.contratosHistorial)) p.contratosHistorial = [];

    const snapshot = {
      id: 'con_' + Date.now(),
      propertyId: p.id,
      propertyNombre: p.nombre,
      inquilinoNombre: p.inquilinoNombre || '',
      inquilinoDni: p.inquilinoDni || '',
      inquilinoTel: p.inquilinoTel || '',
      inquilinoEmail: p.inquilinoEmail || '',
      valorMensual: p.valorMensual || 0,
      depositoGarantia: p.depositoGarantia || 0,
      ajusteFrecuencia: p.ajusteFrecuencia || 'Semestral',
      ajusteManual: p.ajusteManual || p.ajusteIndice || '',
      fechaInicioContrato: p.fechaInicioContrato || '',
      fechaFinContrato: p.fechaFinContrato || '',
      fechaRescision: fechaRescision || toLocalISO(),
      motivo: motivo || 'Acuerdo mutuo',
      nota: (nota || '').trim(),
      estado: 'rescindido',
      pagosMensuales: Array.isArray(p.pagosMensuales) ? p.pagosMensuales.map(pg => ({ ...pg })) : [],
      contractDocument: p.contractDocument ? JSON.parse(JSON.stringify(p.contractDocument)) : null,
      fechaCreacion: p.contractDocument?.metadata?.createdAt || p.fechaCreacion || nowISO,
      fechaActualizacion: nowISO
    };

    p.contratosHistorial.push(snapshot);
    p.modalidad = 'temporario';
    p.mesesContrato = 24;
    p.aniosContrato = 2;
    p.valorMensual = 0;
    p.fechaInicioContrato = '';
    p.fechaFinContrato = '';
    p.depositoGarantia = 0;
    p.ajusteManual = '';
    p.ajusteIndice = '';
    p.inquilinoNombre = '';
    p.inquilinoDni = '';
    p.inquilinoTel = '';
    p.inquilinoEmail = '';
    p.ingresoPotencial = 0;
    p.pagosMensuales = [];
    p.contractDocument = null;
    p.fechaActualizacion = nowISO;

    AppState.saveCore();
    return snapshot;
  },

  setGiftcardColor(id, color) {
    const p = this.getById(id);
    if (!p) return null;
    p.giftcardColor = typeof color === 'string' ? color.trim() : '';
    p.fechaActualizacion = new Date().toISOString();
    AppState.saveCore();
    return p;
  },

  reorderProperties(sourceId, targetId, mode = 'move') {
    if (!sourceId || !targetId || sourceId === targetId) return false;
    const fromIdx = AppState.properties.findIndex(p => p.id === sourceId);
    const toIdx = AppState.properties.findIndex(p => p.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return false;

    if (mode === 'swap') {
      const tmp = AppState.properties[fromIdx];
      AppState.properties[fromIdx] = AppState.properties[toIdx];
      AppState.properties[toIdx] = tmp;
    } else {
      const [moved] = AppState.properties.splice(fromIdx, 1);
      AppState.properties.splice(toIdx, 0, moved);
    }

    const nowISO = new Date().toISOString();
    AppState.properties.forEach((p, idx) => {
      p.giftcardOrder = idx;
      p.fechaActualizacion = nowISO;
    });
    AppState.saveCore();
    return true;
  }
};
