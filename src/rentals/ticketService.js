import { STORAGE_KEYS } from '../config/constants.js';
import { AppState } from '../state/appState.js';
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

  obtenerLineasAdminTicket() {
    const owner = (typeof AppState !== 'undefined' && AppState.settings?.owner) ? AppState.settings.owner : {};
    const fiscal = (typeof AppState !== 'undefined' && AppState.settings?.fiscal) ? AppState.settings.fiscal : {};
    const nombre = String(owner.nombre || '').trim();
    const cuit = String(fiscal.cuit || '').trim();
    const telefono = String(owner.telefono || '').trim();
    const email = String(owner.email || '').trim();
    const lines = [
      nombre ? `Nombre: ${nombre}` : null,
      cuit ? `CUIT: ${cuit}` : null,
      telefono ? `Teléfono: ${telefono}` : null,
      email ? `Email: ${email}` : null
    ].filter(Boolean);
    if (!lines.length) return [];
    return [
      `----------------------------------------`,
      ...lines,
      `----------------------------------------`
    ];
  },

  buildTicketText({ compNum, fechaHora, propNombre, propDireccion, huesped, cantHuespedes, noches, fechaEntrada, fechaSalida, canal, total, senaFinal, tipoPago, pieTicket }) {
    const modo = tipoPago || (total > 0 && senaFinal < total ? 'anticipo' : 'total');
    let pagoLines = [];
    if (modo === 'reembolso') {
      const devuelto = Math.max(0, total || 0);
      pagoLines = [
        `Monto reembolsado: -${fmtMonto(devuelto)}`,
        `REEMBOLSADO`
      ];
    } else if (modo === 'anticipo') {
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
        `Pago Total: ${fmtMonto(total)}`,
        `PAGADO`
      ];
    }

    const pie = (pieTicket !== undefined && pieTicket !== null ? String(pieTicket) : this.obtenerPieTicket()).trim();
    const notaSena = modo === 'anticipo' ? 'La seña es no reembolsable en caso de cancelación por parte del huésped.' : '';
    const footerLines = [notaSena, pie, 'Documento no fiscal'].filter(Boolean);

    const adminLines = this.obtenerLineasAdminTicket();
    const docTitle = modo === 'reembolso' ? `COMPROBANTE DE REEMBOLSO #${compNum}` : `COMPROBANTE DE RESERVA #${compNum}`;
    const docStatus = modo === 'reembolso' ? `Estado: Reembolsado` : `Estado: Confirmado`;

    return [
      `*RentaRent*`,
      ...(adminLines.length ? adminLines : [``]),
      `Alojamiento: ${propNombre || 'Propiedad'}`,
      propDireccion ? `Dirección: ${propDireccion}` : null,
      `----------------------------------------`,
      docTitle,
      `${fechaHora}`,
      docStatus,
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
      footerLines.length ? `----------------------------------------` : null,
      ...footerLines
    ].filter(v => v !== null).join('\n');
  },

  renderTicketCanvas(texto) {
    const rawLines = texto.split('\n');
    const w = 420;
    const lineH = 24;
    const zigH = 12;

    const adminPrefixes = ['Nombre:', 'CUIT:', 'Teléfono:', 'Email:'];
    const adminLines = [];
    let propNombre = '';
    let propDireccion = '';
    const bodyLines = [];
    let skippedFirstSep = false;
    let inHeaderArea = true;

    rawLines.forEach((ln) => {
      const clean = ln.replace(/\*/g, '').trim();
      if (clean === 'RentaRent') return;

      if (inHeaderArea) {
        if (!clean && adminLines.length === 0 && !propNombre && !propDireccion) return;
        const matchedAdmin = adminPrefixes.find(p => clean.startsWith(p));
        if (matchedAdmin) {
          adminLines.push({
            label: matchedAdmin,
            value: clean.substring(matchedAdmin.length).trim()
          });
          return;
        }
        if (clean.startsWith('----')) {
          if ((adminLines.length === 0 || adminLines.length > 0) && !propNombre && !propDireccion) {
            return;
          }
        }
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
          inHeaderArea = false;
          return;
        }
        inHeaderArea = false;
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

    const hasAdminBlock = adminLines.length > 0;
    const adminStartY = 82;
    const adminSepY = hasAdminBlock ? adminStartY + adminLines.length * 18 - 4 : 64;

    const hasPropBlock = Boolean(propNombre || propDireccion);
    const propBoxY = hasAdminBlock ? adminSepY + 14 : 78;
    const propBoxH = propDireccion ? 54 : 36;
    const startY = hasPropBlock ? propBoxY + propBoxH + 26 : (hasAdminBlock ? propBoxY + 14 : 94);

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    mCtx.font = '12.5px sans-serif';

    let calcY = startY;
    let sepCount = 0;
    bodyLines.forEach((clean) => {
      if (!clean) { calcY += 10; return; }
      if (clean.startsWith('----')) {
        sepCount++;
        calcY += 14;
        return;
      }
      if (sepCount >= 3) {
        const wrapped = wrapText(mCtx, clean, w - 56);
        calcY += wrapped.length * 18;
      } else {
        mCtx.font = 'bold 15px monospace';
        const colonIdx = clean.indexOf(':');
        if (colonIdx > 0 && !clean.match(/^\d{2}-\d{2}-\d{4}/)) {
          const k = clean.substring(0, colonIdx + 1);
          const v = clean.substring(colonIdx + 1).trim();
          if (mCtx.measureText(k).width + 12 + mCtx.measureText(v).width > w - 52) {
            const wrappedVal = wrapText(mCtx, clean, w - 52);
            calcY += wrappedVal.length * lineH;
          } else {
            calcY += lineH;
          }
        } else {
          calcY += lineH;
        }
      }
    });

    const h = Math.max(440, calcY + 24 + zigH);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    // Fondo 5% gris sin bordes
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h - zigH);
    const step = 14;
    for (let x = w; x > 0; x -= step) {
      ctx.lineTo(x - step / 2, h);
      ctx.lineTo(x - step, h - zigH);
    }
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.028)';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    for (let y = 140; y < h - 30; y += 140) {
      ctx.save();
      ctx.translate(w / 2, y);
      ctx.rotate(-0.35);
      ctx.fillText('RentaRent', 0, 0);
      ctx.restore();
    }
    ctx.restore();

    // Header: nuevo logo geométrico con fondo transparente a la izquierda en línea con RentaRent centrado
    ctx.save();
    ctx.translate(22, 13);
    ctx.scale(0.36, 0.36);
    // Chimenea + lado izquierdo (azul acero)
    ctx.fillStyle = '#4A7FA7';
    ctx.fillRect(20, 16, 11, 22);
    ctx.beginPath();
    ctx.moveTo(4, 50); ctx.lineTo(50, 10); ctx.lineTo(50, 24); ctx.lineTo(20, 50);
    ctx.lineTo(20, 78); ctx.lineTo(34, 78); ctx.lineTo(34, 90); ctx.lineTo(8, 90);
    ctx.lineTo(8, 50); ctx.closePath(); ctx.fill();
    // Lado derecho techo + pared (azul marino para contraste sobre fondo gris)
    ctx.fillStyle = '#1b3b5c';
    ctx.beginPath();
    ctx.moveTo(50, 10); ctx.lineTo(96, 50); ctx.lineTo(80, 50); ctx.lineTo(50, 24);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(80, 50); ctx.lineTo(92, 50); ctx.lineTo(92, 90); ctx.lineTo(40, 90);
    ctx.lineTo(40, 66); ctx.lineTo(52, 56); ctx.lineTo(52, 78); ctx.lineTo(80, 78);
    ctx.closePath(); ctx.fill();
    // Trazo verde esmeralda central
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.moveTo(30, 90); ctx.lineTo(30, 50); ctx.lineTo(50, 33); ctx.lineTo(66, 46);
    ctx.lineTo(40, 68); ctx.lineTo(40, 90); ctx.closePath(); ctx.fill();
    // Ventana dorada
    ctx.fillStyle = '#FFC64F';
    ctx.fillRect(60, 55, 14, 14);
    ctx.restore();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RentaRent', w / 2 + 8, 35);
    ctx.font = '9.5px sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('ADMINISTRACIÓN Y GESTIÓN DE INMUEBLES', w / 2 + 8, 50);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, 64);
    ctx.lineTo(w - 24, 64);
    ctx.stroke();

    if (hasAdminBlock) {
      let adminY = adminStartY;
      adminLines.forEach((item) => {
        ctx.font = '12.5px sans-serif';
        ctx.fillStyle = '#475569';
        ctx.textAlign = 'left';
        ctx.fillText(item.label, 26, adminY);

        ctx.font = 'bold 12.5px sans-serif';
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'right';
        ctx.fillText(item.value, w - 26, adminY);
        adminY += 18;
      });
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(24, adminSepY);
      ctx.lineTo(w - 24, adminSepY);
      ctx.stroke();
    }

    // Bloque destacado de propiedad y dirección (sin bordes)
    if (hasPropBlock) {
      const boxX = 24;
      const boxW = w - 48;
      const r = 8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(boxX + r, propBoxY);
      ctx.lineTo(boxX + boxW - r, propBoxY);
      ctx.quadraticCurveTo(boxX + boxW, propBoxY, boxX + boxW, propBoxY + r);
      ctx.lineTo(boxX + boxW, propBoxY + propBoxH - r);
      ctx.quadraticCurveTo(boxX + boxW, propBoxY + propBoxH, boxX + boxW - r, propBoxY + propBoxH);
      ctx.lineTo(boxX + r, propBoxY + propBoxH);
      ctx.quadraticCurveTo(boxX, propBoxY + propBoxH, boxX, propBoxY + propBoxH - r);
      ctx.lineTo(boxX, propBoxY + r);
      ctx.quadraticCurveTo(boxX, propBoxY, boxX + r, propBoxY);
      ctx.closePath();
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(propNombre || 'Propiedad', w / 2, propBoxY + 23);
      if (propDireccion) {
        ctx.fillStyle = '#475569';
        ctx.font = '12.5px sans-serif';
        ctx.fillText(propDireccion, w / 2, propBoxY + 42);
      }
    }

    let yPos = startY;
    let renderSepCount = 0;
    bodyLines.forEach((clean) => {
      if (!clean) { yPos += 10; return; }
      if (clean.startsWith('----')) {
        renderSepCount++;
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(24, yPos - 6);
        ctx.lineTo(w - 24, yPos - 6);
        ctx.stroke();
        yPos += 14;
        return;
      }

      if (renderSepCount >= 3) {
        ctx.fillStyle = '#475569';
        ctx.font = '12.5px sans-serif';
        ctx.textAlign = 'center';
        const wrapped = wrapText(ctx, clean, w - 56);
        wrapped.forEach((wLine) => {
          ctx.fillText(wLine, w / 2, yPos);
          yPos += 18;
        });
        return;
      }

      const isBold = clean.startsWith('COMPROBANTE') || clean.startsWith('PRESUPUESTO') || clean.startsWith('FACTURA') || clean.startsWith('RECIBO') || clean.startsWith('Estado:') || clean.startsWith('Costo Total') || clean.startsWith('Total Presupuestado') || clean.startsWith('Pago Total') || clean.startsWith('Anticipo') || clean.startsWith('Seña') || clean.startsWith('Saldo restante') || clean === 'PAGADO' || clean.startsWith('Resta Pagar') || clean.startsWith('Resta pagar') || clean === 'PENDIENTE DE PAGO' || clean === 'DOCUMENTO NO FISCAL' || clean === 'NO IMPLICA RESERVA';
      ctx.font = (isBold ? 'bold ' : '') + '15px monospace';
      ctx.fillStyle = (clean === 'PAGADO' || clean.startsWith('Estado:'))
        ? '#047857'
        : ((clean === 'PENDIENTE DE PAGO' || clean === 'NO IMPLICA RESERVA') ? '#b45309' : (clean === 'DOCUMENTO NO FISCAL' ? '#475569' : '#0f172a'));

      const colonIdx = clean.indexOf(':');
      if (colonIdx > 0 && !clean.match(/^\d{2}-\d{2}-\d{4}/)) {
        const k = clean.substring(0, colonIdx + 1);
        const v = clean.substring(colonIdx + 1).trim();
        if (ctx.measureText(k).width + 12 + ctx.measureText(v).width > w - 52) {
          const wrappedVal = wrapText(ctx, clean, w - 52);
          ctx.textAlign = 'left';
          wrappedVal.forEach((wLine) => {
            ctx.fillText(wLine, 26, yPos);
            yPos += lineH;
          });
          return;
        }
        ctx.textAlign = 'left';
        ctx.fillText(k, 26, yPos);
        ctx.textAlign = 'right';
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
