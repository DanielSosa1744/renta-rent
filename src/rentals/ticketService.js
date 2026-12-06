import { STORAGE_KEYS } from '../config/constants.js';
import { storageService } from '../storage/storageService.js';
import { formatFechaAR } from '../utils/dateUtils.js';
import { fmtMonto } from '../utils/currencyUtils.js';

const DEFAULT_TICKET_FOOTER = 'Ante cualquier consulta estamos disponibles durante toda su estadía';

export const ticketService = {
  obtenerPieTicket() {
    const raw = storageService.loadRaw(STORAGE_KEYS.TICKET_FOOTER, null);
    return raw !== null ? raw : DEFAULT_TICKET_FOOTER;
  },

  guardarPieTicket(texto) {
    storageService.save(STORAGE_KEYS.TICKET_FOOTER, String(texto ?? ''));
  },

  obtenerArchivoTickets() {
    const data = storageService.load(STORAGE_KEYS.TICKETS, []);
    return Array.isArray(data) ? data : [];
  },

  guardarTicketEnArchivo(numero, propiedad, huesped, fechaEntrada, texto, data = null) {
    const lista = this.obtenerArchivoTickets();
    const id = 'tkt_' + Date.now();
    lista.unshift({
      id,
      numero,
      propiedad,
      huesped: huesped || 'Sin especificar',
      fechaEntrada: formatFechaAR(fechaEntrada),
      fechaCreacion: new Date().toLocaleDateString('es-AR'),
      texto,
      data
    });
    storageService.save(STORAGE_KEYS.TICKETS, lista);
    return id;
  },

  actualizarTicketEnArchivo(id, texto, data = null) {
    if (!id) return;
    const lista = this.obtenerArchivoTickets();
    const idx = lista.findIndex(x => x.id === id);
    if (idx === -1) return;
    lista[idx].texto = texto;
    if (data !== null) lista[idx].data = data;
    storageService.save(STORAGE_KEYS.TICKETS, lista);
  },

  eliminarTicketArchivo(id) {
    const lista = this.obtenerArchivoTickets().filter(x => x.id !== id);
    storageService.save(STORAGE_KEYS.TICKETS, lista);
    return lista;
  },

  obtenerSiguienteNroTicket() {
    const current = parseInt(storageService.loadRaw(STORAGE_KEYS.TICKET_SEQ, '0'), 10) || 0;
    const seq = current + 1;
    storageService.save(STORAGE_KEYS.TICKET_SEQ, String(seq));
    return String(seq).padStart(6, '0');
  },

  obtenerFechaHoraTicket() {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
  },

  buildTicketText({ compNum, fechaHora, propNombre, propDireccion, huesped, cantHuespedes, noches, fechaEntrada, fechaSalida, canal, total, senaFinal, tipoPago, pieTicket }) {
    const modo = tipoPago || (total > 0 && senaFinal < total ? 'anticipo' : 'total');
    let pagoLines = [];
    if (modo === 'anticipo') {
      const anticipo = total > 0 ? Math.max(0, Math.min(total, senaFinal || 0)) : Math.max(0, senaFinal || 0);
      const restaFinal = Math.max(0, total - anticipo);
      pagoLines = [
        `Costo Total: ${fmtMonto(total)}`,
        `Seña / Anticipo: ${fmtMonto(anticipo)}`,
        `PAGADO`,
        ``,
        `Resta pagar: ${fmtMonto(restaFinal)}`,
        `PENDIENTE DE PAGO`
      ];
    } else if (modo === 'saldo') {
      const anticipoPrevio = (total > 0 && senaFinal > 0 && senaFinal < total) ? senaFinal : 0;
      const saldoRestante = Math.max(0, total - anticipoPrevio);
      pagoLines = [
        `Costo Total: ${fmtMonto(total)}`,
        anticipoPrevio > 0 ? `Anticipo previo: ${fmtMonto(anticipoPrevio)}` : null,
        `Saldo restante: ${fmtMonto(saldoRestante)}`,
        `PAGADO`
      ];
    } else {
      pagoLines = [
        `Costo Total: ${fmtMonto(total)}`,
        `Pago Total: ${fmtMonto(total)}`,
        `PAGADO`
      ];
    }

    const pie = (pieTicket !== undefined && pieTicket !== null ? String(pieTicket) : this.obtenerPieTicket()).trim();

    return [
      `*RentaRent*`,
      ``,
      `Alojamiento: ${propNombre || 'Propiedad'}`,
      propDireccion ? `Dirección: ${propDireccion}` : null,
      `----------------------------------------`,
      `COMPROBANTE DE RESERVA #${compNum}`,
      `${fechaHora}`,
      `Estado: Confirmado`,
      `----------------------------------------`,
      `Huésped: ${huesped || 'Sin especificar'}`,
      `Ocupación: ${cantHuespedes || 1} pers.`,
      `Noches: ${noches} ${noches === 1 ? 'noche' : 'noches'}`,
      ``,
      `Check-in: ${formatFechaAR(fechaEntrada)}`,
      `Check-out: ${formatFechaAR(fechaSalida)}`,
      `Canal: ${canal}`,
      `----------------------------------------`,
      ...pagoLines,
      pie ? `----------------------------------------` : null,
      pie || null
    ].filter(v => v !== null).join('\n');
  },

  renderTicketCanvas(texto) {
    const rawLines = texto.split('\n');
    const w = 420;
    const lineH = 24;
    const zigH = 12;

    let propNombre = '';
    let propDireccion = '';
    const bodyLines = [];
    let skippedFirstSep = false;

    rawLines.forEach((ln) => {
      const clean = ln.replace(/\*/g, '').trim();
      if (clean === 'RentaRent') return;
      if (clean.startsWith('Alojamiento:')) {
        propNombre = clean.substring('Alojamiento:'.length).trim();
        return;
      }
      if (clean.startsWith('Dirección:')) {
        propDireccion = clean.substring('Dirección:'.length).trim();
        return;
      }
      if (!skippedFirstSep && clean.startsWith('----') && (propNombre || propDireccion)) {
        skippedFirstSep = true;
        return;
      }
      if (bodyLines.length === 0 && !clean) return;
      bodyLines.push(clean);
    });

    const wrapText = (ctx, str, maxWidth) => {
      const words = str.split(/\s+/);
      const out = [];
      let line = '';
      words.forEach((word) => {
        const test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width > maxWidth && line) {
          out.push(line);
          line = word;
        } else {
          line = test;
        }
      });
      if (line) out.push(line);
      return out;
    };

    const hasPropBlock = Boolean(propNombre || propDireccion);
    const propBoxY = 74;
    const propBoxH = propDireccion ? 46 : 30;
    const startY = hasPropBlock ? propBoxY + propBoxH + 22 : 88;

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    mCtx.font = '12.5px sans-serif';

    let calcY = startY;
    let sepCount = 0;
    bodyLines.forEach((clean) => {
      if (!clean) { calcY += 8; return; }
      if (clean.startsWith('----')) {
        sepCount++;
        calcY += 14;
        return;
      }
      if (sepCount >= 3) {
        const wrapped = wrapText(mCtx, clean, w - 56);
        calcY += wrapped.length * 18;
      } else {
        calcY += lineH;
      }
    });

    const h = Math.max(400, calcY + 24);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // Fondo blanco limpio sin marca de agua ni zigzag
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    // Header: nuevo logo geométrico con fondo transparente a la izquierda en línea con RentaRent centrado
    ctx.save();
    ctx.translate(24, 14);
    ctx.scale(0.34, 0.34);
    ctx.fillStyle = '#4A7FA7';
    ctx.fillRect(20, 16, 11, 22);
    ctx.beginPath();
    ctx.moveTo(4, 50); ctx.lineTo(50, 10); ctx.lineTo(50, 24); ctx.lineTo(20, 50);
    ctx.lineTo(20, 78); ctx.lineTo(34, 78); ctx.lineTo(34, 90); ctx.lineTo(8, 90);
    ctx.lineTo(8, 50); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b3b5c';
    ctx.beginPath();
    ctx.moveTo(50, 10); ctx.lineTo(96, 50); ctx.lineTo(80, 50); ctx.lineTo(50, 24);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(80, 50); ctx.lineTo(92, 50); ctx.lineTo(92, 90); ctx.lineTo(40, 90);
    ctx.lineTo(40, 66); ctx.lineTo(52, 56); ctx.lineTo(52, 78); ctx.lineTo(80, 78);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.moveTo(30, 90); ctx.lineTo(30, 50); ctx.lineTo(50, 33); ctx.lineTo(66, 46);
    ctx.lineTo(40, 68); ctx.lineTo(40, 90); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFC64F';
    ctx.fillRect(60, 55, 14, 14);
    ctx.restore();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RentaRent', w / 2 + 8, 34);
    ctx.font = '9.5px sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText('ADMINISTRACIÓN Y GESTIÓN DE INMUEBLES', w / 2 + 8, 49);

    ctx.strokeStyle = '#1b3b5c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(24, 62);
    ctx.lineTo(w - 24, 62);
    ctx.stroke();

    // Bloque limpio de propiedad y dirección
    if (hasPropBlock) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(propNombre || 'Propiedad', w / 2, propBoxY + 18);
      if (propDireccion) {
        ctx.fillStyle = '#64748b';
        ctx.font = '12.5px sans-serif';
        ctx.fillText(propDireccion, w / 2, propBoxY + 36);
      }
    }

    let yPos = startY;
    let renderSepCount = 0;
    bodyLines.forEach((clean) => {
      if (!clean) { yPos += 8; return; }
      if (clean.startsWith('----')) {
        renderSepCount++;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(24, yPos - 6);
        ctx.lineTo(w - 24, yPos - 6);
        ctx.stroke();
        yPos += 14;
        return;
      }

      if (renderSepCount >= 3) {
        ctx.fillStyle = '#64748b';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        const wrapped = wrapText(ctx, clean, w - 56);
        wrapped.forEach((wLine) => {
          ctx.fillText(wLine, w / 2, yPos);
          yPos += 17;
        });
        return;
      }

      const isBold = clean.startsWith('COMPROBANTE') || clean.startsWith('FACTURA') || clean.startsWith('RECIBO') || clean.startsWith('Estado:') || clean.startsWith('Costo Total') || clean.startsWith('Pago Total') || clean.startsWith('Anticipo') || clean.startsWith('Seña') || clean.startsWith('Saldo restante') || clean === 'PAGADO' || clean.startsWith('Resta') || clean === 'PENDIENTE DE PAGO';
      ctx.font = (isBold ? 'bold ' : '') + '13.5px sans-serif';
      ctx.fillStyle = (clean === 'PAGADO' || clean.startsWith('Estado:'))
        ? '#047857'
        : (clean === 'PENDIENTE DE PAGO' ? '#b45309' : '#0f172a');

      const colonIdx = clean.indexOf(':');
      if (colonIdx > 0 && !clean.match(/^\d{2}-\d{2}-\d{4}/)) {
        const k = clean.substring(0, colonIdx + 1);
        const v = clean.substring(colonIdx + 1).trim();
        ctx.textAlign = 'left';
        ctx.fillStyle = '#475569';
        ctx.fillText(k, 26, yPos);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(v, w - 26, yPos);
      } else {
        ctx.textAlign = 'center';
        ctx.fillText(clean, w / 2, yPos);
      }
      yPos += lineH;
    });

    return canvas;
  }
};
