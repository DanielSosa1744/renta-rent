import { AppState } from '../state/appState.js';
import { STORAGE_KEYS } from '../config/constants.js';
import { storageService } from '../storage/storageService.js';
import { rentalService } from '../rentals/rentalService.js';
import { ticketService } from '../rentals/ticketService.js';
import { toLocalISO, calcularNoches, formatFechaAR } from '../utils/dateUtils.js';
import { fmtMonto } from '../utils/currencyUtils.js';

export const DOCUMENT_TYPES = ['Ticket', 'Presupuesto', 'Factura', 'Recibo', 'Comprobante interno'];
export const DOCUMENT_STATES = ['Emitido', 'Pagado', 'Pendiente', 'Anulado'];

const MESES_NOMBRES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

function formatMesAnio(mesStr) {
  const s = String(mesStr || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})/);
  if (m) {
    const idx = parseInt(m[2], 10) - 1;
    const nombre = MESES_NOMBRES[idx];
    if (nombre) return `${nombre} ${m[1]}`;
    return `${m[2]}/${m[1]}`;
  }
  return s;
}

export const billingService = {
  getAll() {
    return Array.isArray(AppState.billingDocuments) ? AppState.billingDocuments : [];
  },

  getById(id) {
    return this.getAll().find(d => d.id === id) || null;
  },

  isRefund(doc) {
    return Boolean(doc && doc.tipoPago === 'reembolso' && doc.modalidad !== 'largo_plazo');
  },

  getRefundAmount(doc) {
    if (!this.isRefund(doc) || doc.estado === 'Anulado') return 0;
    return Math.max(0, Number(doc.importe || 0));
  },

  peekNextNumber(tipo = 'Ticket') {
    if (tipo === 'Ticket') {
      const seqRaw = parseInt(storageService.loadRaw(STORAGE_KEYS.TICKET_SEQ, '0'), 10) || 0;
      let maxDoc = 0;
      this.getAll().filter(d => d.tipo === 'Ticket').forEach(d => {
        const m = String(d.numero || '').match(/(\d+)$/);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxDoc) maxDoc = n;
        }
      });
      return String(Math.max(seqRaw, maxDoc) + 1).padStart(6, '0');
    }
    const pv = (AppState.settings?.fiscal?.puntoVenta || '0001').toString().padStart(4, '0');
    const sameType = this.getAll().filter(d => d.tipo === tipo);
    let maxSeq = 0;
    sameType.forEach(d => {
      const m = String(d.numero || '').match(/(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxSeq) maxSeq = n;
      }
    });
    return `${pv}-${String(maxSeq + 1).padStart(8, '0')}`;
  },

  getNextNumber(tipo = 'Ticket') {
    if (tipo === 'Ticket') {
      const nextNum = this.peekNextNumber('Ticket');
      storageService.save(STORAGE_KEYS.TICKET_SEQ, String(parseInt(nextNum, 10)));
      return nextNum;
    }
    return this.peekNextNumber(tipo);
  },

  buildDraftFromBooking(bookingId) {
    const b = AppState.bookings.find(x => x.id === bookingId);
    if (!b) return null;
    const p = AppState.properties.find(x => x.id === b.propertyId);
    const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
    const total = Number(b.costoTotal || b.importeCobrado || 0);
    const sena = Number(b.importeCobrado || 0);
    const tipoPago = total > 0 && sena < total ? 'anticipo' : 'total';
    const estado = total > 0 && sena >= total ? 'Pagado' : (sena > 0 ? 'Pendiente' : 'Emitido');

    return {
      tipo: 'Ticket',
      estado,
      fechaEmision: toLocalISO(),
      bookingId: b.id,
      propertyId: b.propertyId || '',
      propiedadNombre: p ? p.nombre : 'Alojamiento',
      propiedadDireccion: p ? (p.unidad ? `${p.direccion || ''}, ${p.unidad}` : (p.direccion || '')) : '',
      cliente: b.huesped || 'Huésped',
      cantHuespedes: Number(b.cantHuespedes || 1),
      canal: b.canal || 'Directo',
      fechaEntrada: b.fechaEntrada || '',
      fechaSalida: b.fechaSalida || '',
      concepto: `Estadía ${noches} noche${noches === 1 ? '' : 's'} en ${p ? p.nombre : 'Alojamiento'} (${formatFechaAR(b.fechaEntrada)} al ${formatFechaAR(b.fechaSalida)})`,
      importe: total,
      sena,
      tipoPago,
      pieTicket: ticketService.obtenerPieTicket()
    };
  },

  isLongTermMonthlyPayment(pg, prop) {
    if (!pg) return false;
    const nota = String(pg.nota || '').trim();
    if (/^(Depósito|Deposito|Adicional|Anticipo|Seña|Sena)/i.test(nota)) {
      return false;
    }
    const valorMensual = Number(prop?.valorMensual || 0);
    if (valorMensual > 0) {
      const monto = Number(pg.monto || 0);
      if (Math.abs(monto - valorMensual) > 0.01) {
        return false;
      }
    }
    return true;
  },

  countLongTermMonthlyPayments(prop) {
    const pagos = Array.isArray(prop?.pagosMensuales) ? prop.pagosMensuales : [];
    return pagos.filter(pg => this.isLongTermMonthlyPayment(pg, prop)).length;
  },

  buildDraftFromLongTerm(propId, pagoId = null) {
    const p = AppState.properties.find(x => x.id === propId);
    if (!p) return null;

    const cuotaTotal = Math.max(1, Number(p.mesesContrato || ((p.aniosContrato || 2) * 12) || 24));
    const pagos = Array.isArray(p.pagosMensuales) ? [...p.pagosMensuales] : [];
    const sortedAsc = pagos.sort((a, b) => (a.mes || '').localeCompare(b.mes || ''));
    const pagosMensualesValidos = sortedAsc.filter(pg => this.isLongTermMonthlyPayment(pg, p));

    let cuotaNumero = Math.min(cuotaTotal, pagosMensualesValidos.length + 1);
    let importe = Number(p.valorMensual || 0);
    let mesLabel = toLocalISO().substring(0, 7);
    let estado = 'Emitido';
    let concepto = `Alquiler ${cuotaNumero}/${cuotaTotal}`;

    if (pagoId) {
      const pg = sortedAsc.find(x => x.id === pagoId);
      if (pg) {
        importe = Number(pg.monto || p.valorMensual || 0);
        mesLabel = pg.mes || mesLabel;
        estado = 'Pagado';
        const esNotaNoMensual = Boolean(pg.nota && /^(Depósito|Deposito|Adicional|Anticipo|Seña|Sena)/i.test(pg.nota.trim()));
        if (this.isLongTermMonthlyPayment(pg, p)) {
          const idxMensual = pagosMensualesValidos.findIndex(x => x.id === pagoId);
          cuotaNumero = Math.min(cuotaTotal, (idxMensual !== -1 ? idxMensual : pagosMensualesValidos.length) + 1);
          concepto = `Alquiler ${cuotaNumero}/${cuotaTotal}`;
        } else {
          cuotaNumero = 0;
          concepto = esNotaNoMensual ? pg.nota : `Alquiler ${mesLabel}`;
        }
      }
    }

    const propDir = p.unidad ? `${p.direccion || ''}, ${p.unidad}`.replace(/^,\s*/, '') : (p.direccion || '');
    return {
      tipo: 'Ticket',
      estado,
      fechaEmision: toLocalISO(),
      bookingId: '',
      propertyId: p.id,
      modalidad: 'largo_plazo',
      cuotaNumero,
      cuotaTotal,
      depositoGarantia: Number(p.depositoGarantia || 0),
      valorMensual: Number(p.valorMensual || 0),
      mesLabel,
      clienteDni: p.inquilinoDni || '',
      propiedadNombre: p.nombre || 'Inmueble',
      propiedadDireccion: propDir,
      cliente: p.inquilinoNombre || 'Inquilino',
      cantHuespedes: 1,
      canal: 'Contrato Largo Plazo',
      fechaEntrada: '',
      fechaSalida: '',
      concepto,
      importe,
      sena: 0,
      tipoPago: 'total',
      pieTicket: ticketService.obtenerPieTicket()
    };
  },

  buildDocumentText(doc) {
    const isPresupuesto = doc.tipo === 'Presupuesto';

    if (!doc.bookingId) {
      const total = Number(doc.importe || 0);
      const senaFinal = Number(doc.sena || 0);
      const modo = doc.tipoPago || 'total';
      let pagoLines = [];
      if (isPresupuesto) {
        if (senaFinal > 0) {
          const anticipo = total > 0 ? Math.max(0, Math.min(total, senaFinal)) : Math.max(0, senaFinal);
          const resta = Math.max(0, total - anticipo);
          pagoLines = [
            `Total Presupuestado: ${fmtMonto(total)}`,
            `Seña / Anticipo: ${fmtMonto(anticipo)}`,
            `Saldo restante: ${fmtMonto(resta)}`,
            `DOCUMENTO NO FISCAL`,
            `NO IMPLICA RESERVA`
          ];
        } else {
          pagoLines = [
            `Total Presupuestado: ${fmtMonto(total)}`,
            `DOCUMENTO NO FISCAL`,
            `NO IMPLICA RESERVA`
          ];
        }
      } else if (modo === 'reembolso' && doc.modalidad !== 'largo_plazo') {
        const devuelto = Math.max(0, total);
        pagoLines = [
          `Monto reembolsado: -${fmtMonto(devuelto)}`,
          `REEMBOLSADO`
        ];
      } else if (modo === 'anticipo') {
        const anticipo = total > 0 ? Math.max(0, Math.min(total, senaFinal)) : Math.max(0, senaFinal);
        const resta = Math.max(0, total - anticipo);
        pagoLines = [
          `Costo Total: ${fmtMonto(total)}`,
          `Seña / Anticipo: ${fmtMonto(anticipo)}`,
          `PAGADO`,
          ``,
          `Resta pagar: ${fmtMonto(resta)}`,
          `PENDIENTE DE PAGO`
        ];
      } else if (modo === 'saldo') {
        const anticipoPrevio = (total > 0 && senaFinal > 0 && senaFinal < total) ? senaFinal : 0;
        const saldo = Math.max(0, total - anticipoPrevio);
        pagoLines = [
          `Costo Total: ${fmtMonto(total)}`,
          anticipoPrevio > 0 ? `Anticipo previo: ${fmtMonto(anticipoPrevio)}` : null,
          `Saldo restante: ${fmtMonto(saldo)}`,
          `PAGADO`
        ].filter(Boolean);
      } else {
        pagoLines = [
          `Pago Total: ${fmtMonto(total)}`,
          `PAGADO`
        ];
      }

      const pie = (doc.pieTicket !== undefined ? String(doc.pieTicket) : ticketService.obtenerPieTicket()).trim();
      const notaSena = (!isPresupuesto && modo === 'anticipo')
        ? 'La seña es no reembolsable en caso de cancelación por parte del huésped.'
        : '';
      const leyendaNoFiscal = (!isPresupuesto && doc.tipo !== 'Factura') ? 'Documento no fiscal' : '';
      const footerLines = [notaSena, pie, leyendaNoFiscal].filter(Boolean);
      const tituloBase = (doc.tipo || 'Comprobante').toUpperCase();
      const esReembolso = modo === 'reembolso' && doc.modalidad !== 'largo_plazo';
      const titulo = esReembolso
        ? (tituloBase === 'TICKET' ? 'COMPROBANTE DE REEMBOLSO' : `${tituloBase} - REEMBOLSO`)
        : tituloBase;
      const esLP = doc.modalidad === 'largo_plazo';
      const mesPagoRaw = doc.mesLabel || (String(doc.concepto || '').match(/\b(\d{4}-\d{2})\b/)?.[1]) || String(doc.fechaEmision || '').substring(0, 7);
      const mesPagoFmt = (esLP && doc.cuotaNumero && doc.cuotaTotal) ? formatMesAnio(mesPagoRaw) : '';
      const cuotaLine = mesPagoFmt ? `Pago correspondiente a mes: ${mesPagoFmt}` : null;
      const adminLines = ticketService.obtenerLineasAdminTicket();
      const estadoLine = esReembolso && doc.estado !== 'Anulado' ? 'Reembolsado' : (doc.estado || 'Emitido');
      return [
        `*RentaRent*`,
        ...(adminLines.length ? adminLines : [``]),
        doc.propiedadNombre ? `Alojamiento: ${doc.propiedadNombre}` : null,
        doc.propiedadDireccion ? `Dirección: ${doc.propiedadDireccion}` : null,
        `----------------------------------------`,
        `${titulo} #${doc.numero || '000001'}`,
        `${doc.fechaHora || ticketService.obtenerFechaHoraTicket()}`,
        `Estado: ${estadoLine}`,
        `----------------------------------------`,
        `${esLP ? 'Inquilino' : 'Cliente'}: ${doc.cliente || 'Consumidor Final'}`,
        doc.clienteDni ? `DNI: ${doc.clienteDni}` : null,
        cuotaLine,
        doc.concepto ? `Concepto: ${doc.concepto}` : null,
        `----------------------------------------`,
        ...pagoLines,
        footerLines.length ? `----------------------------------------` : null,
        ...footerLines
      ].filter(v => v !== null).join('\n');
    }

    const noches = (doc.fechaEntrada && doc.fechaSalida)
      ? Math.max(1, calcularNoches(doc.fechaEntrada, doc.fechaSalida))
      : 1;

    if (isPresupuesto) {
      const total = Number(doc.importe || 0);
      const senaFinal = Number(doc.sena || 0);
      const pie = (doc.pieTicket !== undefined ? String(doc.pieTicket) : ticketService.obtenerPieTicket()).trim();
      let pagoLines = [`Total Presupuestado: ${fmtMonto(total)}`];
      if (senaFinal > 0) {
        const anticipo = total > 0 ? Math.max(0, Math.min(total, senaFinal)) : Math.max(0, senaFinal);
        const resta = Math.max(0, total - anticipo);
        pagoLines.push(`Seña / Anticipo: ${fmtMonto(anticipo)}`, `Saldo restante: ${fmtMonto(resta)}`);
      }
      pagoLines.push(`DOCUMENTO NO FISCAL`, `NO IMPLICA RESERVA`);

      const adminLines = ticketService.obtenerLineasAdminTicket();

      return [
        `*RentaRent*`,
        ...(adminLines.length ? adminLines : [``]),
        `Alojamiento: ${doc.propiedadNombre || (AppState.settings?.owner?.nombre || 'RentaRent')}`,
        doc.propiedadDireccion ? `Dirección: ${doc.propiedadDireccion}` : null,
        `----------------------------------------`,
        `PRESUPUESTO #${doc.numero || '000001'}`,
        `${doc.fechaHora || ticketService.obtenerFechaHoraTicket()}`,
        `Estado: ${doc.estado || 'Emitido'}`,
        `----------------------------------------`,
        `Huésped: ${doc.cliente || 'Sin especificar'}`,
        `Ocupación: ${doc.cantHuespedes || 1} pers.`,
        `Noches: ${noches} ${noches === 1 ? 'noche' : 'noches'}`,
        ``,
        `Check-in: ${formatFechaAR(doc.fechaEntrada || doc.fechaEmision || toLocalISO())}`,
        `Check-out: ${formatFechaAR(doc.fechaSalida || doc.fechaEmision || toLocalISO())}`,
        `Canal: ${doc.canal || 'Directo'}`,
        `----------------------------------------`,
        ...pagoLines,
        pie ? `----------------------------------------` : null,
        pie || null
      ].filter(v => v !== null).join('\n');
    }

    const baseText = ticketService.buildTicketText({
      compNum: doc.numero || '000001',
      fechaHora: doc.fechaHora || ticketService.obtenerFechaHoraTicket(),
      propNombre: doc.propiedadNombre || (AppState.settings?.owner?.nombre || 'RentaRent'),
      propDireccion: doc.propiedadDireccion || (AppState.settings?.owner?.direccion || ''),
      huesped: doc.cliente || 'Sin especificar',
      cantHuespedes: doc.cantHuespedes || 1,
      noches,
      fechaEntrada: doc.fechaEntrada || doc.fechaEmision || toLocalISO(),
      fechaSalida: doc.fechaSalida || doc.fechaEmision || toLocalISO(),
      canal: doc.canal || 'Directo',
      total: Number(doc.importe || 0),
      senaFinal: Number(doc.sena || 0),
      tipoPago: doc.tipoPago || 'total',
      pieTicket: doc.pieTicket !== undefined ? doc.pieTicket : ticketService.obtenerPieTicket()
    });
    if (doc.tipo && doc.tipo !== 'Ticket') {
      if (this.isRefund(doc)) {
        return baseText.replace('COMPROBANTE DE REEMBOLSO', `${doc.tipo.toUpperCase()} - REEMBOLSO`);
      }
      return baseText.replace('COMPROBANTE DE RESERVA', `${doc.tipo.toUpperCase()}`);
    }
    return baseText;
  },

  upsert(data) {
    const nowISO = new Date().toISOString();
    const list = this.getAll();
    const idx = data.id ? list.findIndex(d => d.id === data.id) : -1;

    if (idx !== -1) {
      const prev = list[idx];
      const nextModalidad = data.modalidad !== undefined ? data.modalidad : (prev.modalidad || '');
      const rawTipoPago = data.tipoPago || prev.tipoPago || 'total';
      const safeTipoPago = (nextModalidad === 'largo_plazo' && rawTipoPago === 'reembolso') ? 'total' : rawTipoPago;
      const merged = {
        ...prev,
        ...data,
        tipoPago: safeTipoPago,
        contabilizarIngreso: (data.tipo || prev.tipo) !== 'Presupuesto' && !(data.bookingId ?? prev.bookingId),
        fechaCreacion: prev.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      };
      merged.texto = data.texto || this.buildDocumentText(merged);
      list[idx] = merged;
      AppState.saveBilling();
      this.syncBookingPayment(merged);
      return list[idx];
    }

    const tipo = DOCUMENT_TYPES.includes(data.tipo) ? data.tipo : 'Ticket';
    const modalidad = data.modalidad || '';
    const rawTipoPago = data.tipoPago || 'total';
    const tipoPago = (modalidad === 'largo_plazo' && rawTipoPago === 'reembolso') ? 'total' : rawTipoPago;
    const numero = data.numero || this.getNextNumber(tipo);
    const created = {
      id: data.id || `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      numero,
      fechaHora: data.fechaHora || ticketService.obtenerFechaHoraTicket(),
      tipo,
      estado: DOCUMENT_STATES.includes(data.estado) ? data.estado : 'Emitido',
      fechaEmision: data.fechaEmision || toLocalISO(),
      bookingId: data.bookingId || '',
      propertyId: data.propertyId || '',
      modalidad,
      cuotaNumero: Number(data.cuotaNumero || 0),
      cuotaTotal: Number(data.cuotaTotal || 0),
      mesLabel: data.mesLabel || '',
      clienteDni: data.clienteDni || '',
      propiedadNombre: data.propiedadNombre || '',
      propiedadDireccion: data.propiedadDireccion || '',
      cliente: data.cliente || 'Consumidor Final',
      cantHuespedes: Number(data.cantHuespedes || 1),
      canal: data.canal || 'Directo',
      fechaEntrada: data.fechaEntrada || '',
      fechaSalida: data.fechaSalida || '',
      concepto: data.concepto || '',
      importe: Number(data.importe || 0),
      sena: Number(data.sena || 0),
      tipoPago,
      pieTicket: data.pieTicket !== undefined ? data.pieTicket : ticketService.obtenerPieTicket(),
      contabilizarIngreso: tipo !== 'Presupuesto' && !data.bookingId,
      fechaCreacion: nowISO,
      fechaActualizacion: nowISO
    };
    created.texto = data.texto || this.buildDocumentText(created);
    AppState.billingDocuments.unshift(created);
    AppState.saveBilling();
    this.syncBookingPayment(created);
    return created;
  },

  syncBookingPayment(doc) {
    if (!doc || !doc.bookingId || doc.estado === 'Anulado' || doc.tipo === 'Presupuesto' || this.isRefund(doc)) return;
    const b = AppState.bookings.find(x => x.id === doc.bookingId);
    if (!b) return;

    const total = Math.max(0, Number(b.costoTotal || doc.importe || b.importeCobrado || 0));
    let nuevoCobrado = Number(b.importeCobrado || 0);

    if (doc.tipoPago === 'total' || doc.tipoPago === 'saldo') {
      nuevoCobrado = total;
    } else if (doc.tipoPago === 'anticipo') {
      const sena = Math.max(0, Number(doc.sena || 0));
      nuevoCobrado = total > 0 ? Math.min(total, sena) : sena;
    }

    if (nuevoCobrado !== b.importeCobrado || total !== b.costoTotal || b.requiereRevision) {
      rentalService.upsert({
        id: b.id,
        costoTotal: total,
        importeCobrado: nuevoCobrado,
        requiereRevision: false
      });
    }
  },

  duplicate(id) {
    const orig = this.getById(id);
    if (!orig) return null;
    const copy = {
      ...orig,
      id: undefined,
      numero: this.getNextNumber(orig.tipo),
      fechaHora: ticketService.obtenerFechaHoraTicket(),
      fechaEmision: toLocalISO(),
      estado: 'Emitido',
      texto: undefined
    };
    return this.upsert(copy);
  },

  remove(id) {
    AppState.billingDocuments = this.getAll().filter(d => d.id !== id);
    AppState.saveBilling();
  }
};
