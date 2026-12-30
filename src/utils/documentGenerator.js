import { fmtMonto } from './currencyUtils.js';
import { formatFechaAR } from './dateUtils.js';

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildInvoiceHtml(doc, settings = {}) {
  const owner = settings.owner || {};
  const fiscal = settings.fiscal || {};
  const print = settings.print || {};
  const total = Number(doc.importe || 0);
  const sena = Number(doc.sena || 0);
  const saldo = Math.max(0, total - sena);
  const esReembolso = Boolean(doc.tipoPago === 'reembolso' && doc.modalidad !== 'largo_plazo');
  const tipoBase = (doc.tipo || 'Comprobante').toUpperCase();
  const tipoLabel = esReembolso
    ? (tipoBase === 'TICKET' ? 'REEMBOLSO' : `${tipoBase} - REEMBOLSO`)
    : tipoBase;
  const letra = esReembolso ? 'R' : (tipoBase === 'FACTURA' ? 'C' : tipoBase.charAt(0));
  const estadoLabel = esReembolso && doc.estado !== 'Anulado' ? 'Reembolsado' : (doc.estado || 'Emitido');
  const montoLinea = esReembolso ? `-${fmtMonto(total)}` : fmtMonto(total);

  const mesPagoHtml = (doc.modalidad === 'largo_plazo' && doc.cuotaNumero && doc.cuotaTotal)
    ? (() => {
        const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
        const raw = String(doc.mesLabel || (String(doc.concepto || '').match(/\b(\d{4}-\d{2})\b/)?.[1]) || String(doc.fechaEmision || '').substring(0, 7)).trim();
        const m = raw.match(/^(\d{4})-(\d{2})/);
        if (!m) return raw;
        const nombre = meses[parseInt(m[2], 10) - 1];
        return nombre ? `${nombre} ${m[1]}` : `${m[2]}/${m[1]}`;
      })()
    : '';

  const stayRow = (doc.bookingId && doc.fechaEntrada && doc.fechaSalida)
    ? `<div><span>Estadía:</span> <strong>${formatFechaAR(doc.fechaEntrada)} al ${formatFechaAR(doc.fechaSalida)}</strong></div>`
    : '';

  return `
    <div style="max-width:760px; margin:0 auto; background:#fff; color:#0f172a; padding:32px; border:1px solid #cbd5e1; font-family:system-ui,-apple-system,sans-serif;">
      <div style="display:flex; justify-content:space-between; align-items:stretch; border-bottom:2px solid #1b3b5c; padding-bottom:16px; margin-bottom:18px; gap:16px;">
        <div style="flex:1;">
          <div style="font-size:1.35rem; font-weight:800; color:#1b3b5c;">${esc(owner.nombre || 'RentaRent')}</div>
          <div style="font-size:0.78rem; color:#475569; margin-top:2px;">Administración y Gestión de Inmuebles</div>
          ${owner.direccion ? `<div style="font-size:0.8rem; color:#334155; margin-top:6px;">${esc(owner.direccion)}</div>` : ''}
          ${(owner.telefono || owner.email) ? `<div style="font-size:0.8rem; color:#334155;">${esc([owner.telefono, owner.email].filter(Boolean).join(' • '))}</div>` : ''}
          ${fiscal.condicionIva ? `<div style="font-size:0.78rem; color:#475569; margin-top:4px;">Condición IVA: <strong>${esc(fiscal.condicionIva)}</strong></div>` : ''}
        </div>
        <div style="display:flex; align-items:center; justify-content:center; width:56px; border-left:1px solid #cbd5e1; border-right:1px solid #cbd5e1; font-size:1.6rem; font-weight:900; color:#1b3b5c;">
          ${esc(letra)}
        </div>
        <div style="flex:1; text-align:right;">
          <div style="font-size:1.05rem; font-weight:800; color:#1b3b5c;">${esc(tipoLabel)}</div>
          <div style="font-size:0.95rem; font-weight:700; margin-top:4px;">N° ${esc(doc.numero || '000001')}</div>
          <div style="font-size:0.82rem; color:#475569; margin-top:4px;">Fecha de Emisión: <strong>${formatFechaAR(doc.fechaEmision)}</strong></div>
          ${fiscal.cuit ? `<div style="font-size:0.78rem; color:#334155; margin-top:4px;">CUIT: ${esc(fiscal.cuit)}</div>` : ''}
          ${fiscal.ingresosBrutos ? `<div style="font-size:0.78rem; color:#334155;">IIBB: ${esc(fiscal.ingresosBrutos)}</div>` : ''}
        </div>
      </div>

      <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:12px 16px; margin-bottom:20px; display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:0.85rem;">
        <div><span>${doc.modalidad === 'largo_plazo' ? 'Inquilino:' : 'Cliente / Huésped:'}</span> <strong>${esc(doc.cliente || 'Consumidor Final')}</strong>${doc.clienteDni ? ` <span style="color:#475569;">(DNI ${esc(doc.clienteDni)})</span>` : ''}</div>
        <div><span>Estado:</span> <strong>${esc(estadoLabel)}</strong></div>
        ${doc.propiedadNombre ? `<div><span>${doc.modalidad === 'largo_plazo' ? 'Inmueble:' : 'Alojamiento:'}</span> <strong>${esc(doc.propiedadNombre)}</strong></div>` : ''}
        ${mesPagoHtml ? `<div><span>Pago correspondiente a mes:</span> <strong>${esc(mesPagoHtml)}</strong></div>` : (doc.canal ? `<div><span>Canal:</span> <strong>${esc(doc.canal)}</strong></div>` : '')}
        ${stayRow}
      </div>

      <table style="width:100%; border-collapse:collapse; margin-bottom:22px; font-size:0.88rem;">
        <thead>
          <tr style="background:#1b3b5c; color:#ffffff; text-align:left;">
            <th style="padding:9px 12px;">Concepto / Descripción</th>
            <th style="padding:9px 12px; text-align:right;">Importe</th>
          </tr>
        </thead>
        <tbody>
          <tr style="border-bottom:1px solid #e2e8f0;">
            <td style="padding:12px;">${esc(doc.concepto || (doc.propiedadNombre ? `Servicio de alojamiento — ${doc.propiedadNombre}` : 'Servicio de alojamiento'))}</td>
            <td style="padding:12px; text-align:right; font-weight:700;${esReembolso ? ' color:#dc2626;' : ''}">${montoLinea}</td>
          </tr>
        </tbody>
      </table>

      <div style="display:flex; flex-direction:column; align-items:flex-end; gap:5px; font-size:0.9rem; margin-bottom:24px;">
        <div>${esReembolso ? 'Total Reembolsado:' : (doc.tipo === 'Presupuesto' ? 'Total Presupuestado:' : 'Subtotal / Total:')} <strong${esReembolso ? ' style="color:#dc2626;"' : ''}>${montoLinea}</strong></div>
        ${sena > 0 && sena < total ? `<div>${doc.tipo === 'Presupuesto' ? 'Seña / Anticipo:' : 'Pagado / Seña:'} <strong style="color:#047857;">${fmtMonto(sena)}</strong></div>` : ''}
        ${saldo > 0 && (doc.tipoPago === 'anticipo' || (doc.tipo === 'Presupuesto' && sena > 0)) ? `<div>Saldo ${doc.tipo === 'Presupuesto' ? 'restante' : 'Pendiente'}: <strong style="color:#b45309;">${fmtMonto(saldo)}</strong></div>` : ''}
        ${doc.tipo !== 'Presupuesto' && doc.tipoPago === 'anticipo' ? '<div style="font-size:0.78rem; color:#475569; margin-top:4px;">La seña es no reembolsable en caso de cancelación por parte del huésped.</div>' : ''}
        ${doc.tipo === 'Presupuesto' ? '<div style="font-size:0.78rem; color:#b45309; font-weight:600; margin-top:4px;">Documento no fiscal — Este presupuesto no implica reserva y está sujeto a disponibilidad.</div>' : ''}
      </div>

      ${(doc.pieTicket || print.defaultFooter) ? `<div style="border-top:1px solid #e2e8f0; padding-top:12px; font-size:0.8rem; color:#64748b; text-align:center;">${esc(doc.pieTicket || print.defaultFooter)}</div>` : ''}
    </div>
  `;
}

export function printInvoiceMode(doc, settings = {}) {
  const body = buildInvoiceHtml(doc, settings);
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>${esc(doc.tipo || 'Factura')} ${esc(doc.numero || '')}</title><style>body{margin:24px;background:#f1f5f9;font-family:system-ui,sans-serif}@media print{body{margin:0;background:#fff}}</style></head><body>${body}<script>window.onload=function(){setTimeout(function(){window.print();},150);};<\/script></body></html>`;
  const win = window.open('', '_blank', 'width=860,height=740');
  if (win) {
    win.document.write(html);
    win.document.close();
    return;
  }
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Factura-${doc.numero || doc.id || 'comprobante'}.html`;
  a.click();
  URL.revokeObjectURL(url);
}
