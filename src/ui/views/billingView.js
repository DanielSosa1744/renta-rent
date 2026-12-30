import { AppState } from '../../state/appState.js';
import { billingService, DOCUMENT_TYPES, DOCUMENT_STATES } from '../../services/billingService.js';
import { propertyService } from '../../properties/propertyService.js';
import { ticketService } from '../../rentals/ticketService.js';
import { printInvoiceMode } from '../../utils/documentGenerator.js';
import { fmtMonto } from '../../utils/currencyUtils.js';
import { formatFechaAR, toLocalISO } from '../../utils/dateUtils.js';
import { mostrarAlerta, mostrarConfirmacion } from '../components/modalManager.js';

let editingDocId = null;
let selectedPreviewDocId = null;
let lastPreviewCanvas = null;
let activeMobilePane = 'crear';
let lastNonBudgetFormat = 'Ticket';
let pendingRehacerLP = null;

function readFormDraft() {
  const tipo = document.getElementById('bill-tipo')?.value || 'Ticket';
  const estado = document.getElementById('bill-estado')?.value || 'Emitido';
  const fechaEmision = document.getElementById('bill-fecha')?.value || toLocalISO();
  const cliente = (document.getElementById('bill-cliente')?.value || '').trim();
  const propiedadNombre = (document.getElementById('bill-propiedad')?.value || '').trim();
  const propiedadDireccion = (document.getElementById('bill-prop-dir')?.value || '').trim();
  const importe = Math.max(0, parseFloat(document.getElementById('bill-importe')?.value || '0') || 0);
  const sena = Math.max(0, parseFloat(document.getElementById('bill-sena')?.value || '0') || 0);
  const tipoPago = document.getElementById('bill-tipo-pago')?.value || 'total';
  const pieTicket = document.getElementById('bill-pie')?.value ?? ticketService.obtenerPieTicket();

  return {
    id: editingDocId || undefined,
    numero: editingDocId ? (billingService.getById(editingDocId)?.numero || billingService.peekNextNumber(tipo)) : billingService.peekNextNumber(tipo),
    tipo,
    estado,
    fechaEmision,
    cliente: cliente || 'Huésped',
    propiedadNombre: propiedadNombre || 'Alojamiento',
    propiedadDireccion,
    cantHuespedes: Number(document.getElementById('bill-cant-huesp')?.value || 1),
    canal: document.getElementById('bill-canal')?.value || 'Directo',
    fechaEntrada: document.getElementById('bill-entrada')?.value || fechaEmision,
    fechaSalida: document.getElementById('bill-salida')?.value || fechaEmision,
    concepto: (document.getElementById('bill-concepto')?.value || '').trim(),
    importe,
    sena,
    tipoPago,
    pieTicket,
    bookingId: document.getElementById('bill-booking-id')?.value || '',
    propertyId: document.getElementById('bill-property-id')?.value || '',
    modalidad: document.getElementById('bill-modalidad')?.value || '',
    cuotaNumero: Number(document.getElementById('bill-cuota-num')?.value || 0),
    cuotaTotal: Number(document.getElementById('bill-cuota-total')?.value || 0),
    mesLabel: document.getElementById('bill-lp-mes-label')?.value || '',
    clienteDni: document.getElementById('bill-cliente-dni')?.value || ''
  };
}

export function refreshBillingLivePreview() {
  const doc = selectedPreviewDocId
    ? billingService.getById(selectedPreviewDocId)
    : readFormDraft();
  if (!doc) return;

  const texto = doc.texto && selectedPreviewDocId
    ? doc.texto
    : billingService.buildDocumentText(doc);

  const titleEl = document.getElementById('bill-modal-title');
  if (titleEl) {
    titleEl.textContent = `${doc.tipo || 'Comprobante'} #${doc.numero || '000001'}`;
  }

  const txtEl = document.getElementById('bill-modal-texto');
  if (txtEl) txtEl.value = texto;

  const imgEl = document.getElementById('bill-modal-img');
  if (imgEl) {
    lastPreviewCanvas = ticketService.renderTicketCanvas(texto);
    imgEl.src = lastPreviewCanvas.toDataURL('image/png');
  }
}

export function abrirModalTicketBilling(docId, lpContext = null) {
  if (!docId) return;
  selectedPreviewDocId = docId;
  pendingRehacerLP = lpContext || null;
  refreshBillingLivePreview();
  const modal = document.getElementById('modal-billing-ticket');
  if (modal) modal.classList.add('open');
}

function escBillingHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderBillingHistory() {
  const histRoot = document.getElementById('billing-history-root');
  if (!histRoot) return;

  if (!document.getElementById('billing-history-pane')) {
    histRoot.innerHTML = `
      <div id="billing-history-pane" class="card">
        <div class="card-title">
          <span id="bill-history-title">🧾 Historial de Tickets y Comprobantes</span>
        </div>
        <div class="form-row" style="margin-bottom:0.75rem;">
          <div class="form-group" style="margin-bottom:0; flex:2;">
            <input type="text" id="bill-filter-search" class="form-control" placeholder="Buscar por número, cliente, alojamiento o concepto..." oninput="renderBillingHistory()" />
          </div>
          <div class="form-group" style="margin-bottom:0; flex:1; min-width:130px;">
            <select id="bill-filter-tipo" class="form-control" onchange="renderBillingHistory()">
              <option value="">Todos los tipos</option>
              ${DOCUMENT_TYPES.map(t => `<option value="${escBillingHtml(t)}">${escBillingHtml(t)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group" style="margin-bottom:0; flex:1; min-width:130px;">
            <select id="bill-filter-estado" class="form-control" onchange="renderBillingHistory()">
              <option value="">Todos los estados</option>
              ${DOCUMENT_STATES.map(s => `<option value="${escBillingHtml(s)}">${escBillingHtml(s)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div id="bill-history-summary" style="font-size:0.82rem; margin-bottom:0.65rem; color:var(--text-muted);"></div>
        <div class="excel-table-wrap">
          <table class="excel-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>N°</th>
                <th>Tipo</th>
                <th>Estado</th>
                <th>Cliente</th>
                <th>Alojamiento</th>
                <th>Concepto</th>
                <th>Origen</th>
                <th style="text-align:right;">Importe</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="bill-history-tbody"></tbody>
          </table>
        </div>
      </div>
    `;
  }

  const docs = billingService.getAll();
  const fTipo = document.getElementById('bill-filter-tipo')?.value || '';
  const fEstado = document.getElementById('bill-filter-estado')?.value || '';
  const fSearch = (document.getElementById('bill-filter-search')?.value || '').trim().toLowerCase();

  const filtered = docs.filter(d => {
    if (fTipo && d.tipo !== fTipo) return false;
    if (fEstado && d.estado !== fEstado) return false;
    if (fSearch) {
      const hay = `${d.numero || ''} ${d.cliente || ''} ${d.propiedadNombre || ''} ${d.concepto || ''} ${d.tipo || ''} ${d.estado || ''}`.toLowerCase();
      if (!hay.includes(fSearch)) return false;
    }
    return true;
  });

  const titleEl = document.getElementById('bill-history-title');
  if (titleEl) {
    titleEl.textContent = `🧾 Historial de Tickets y Comprobantes (${filtered.length})`;
  }

  const summaryEl = document.getElementById('bill-history-summary');
  if (summaryEl) {
    const totalComprobantes = filtered
      .filter(d => !billingService.isRefund(d) && d.estado !== 'Anulado')
      .reduce((s, d) => s + Number(d.importe || 0), 0);
    const totalReembolsos = filtered
      .filter(d => billingService.isRefund(d) && d.estado !== 'Anulado')
      .reduce((s, d) => s + Number(d.importe || 0), 0);
    summaryEl.innerHTML = `Documentos: <strong>${filtered.length}</strong> | Total emitido: <strong style="color:var(--color-income);">${fmtMonto(totalComprobantes)}</strong>${totalReembolsos > 0 ? ` | Reembolsos: <strong style="color:var(--color-expense);">-${fmtMonto(totalReembolsos)}</strong>` : ''}`;
  }

  const tbody = document.getElementById('bill-history-tbody');
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;color:var(--text-muted);padding:1rem;">No hay documentos emitidos para los filtros seleccionados.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(d => {
    const esReembolso = billingService.isRefund(d);
    const montoTxt = esReembolso ? `-${fmtMonto(d.importe)}` : fmtMonto(d.importe);
    const montoStyle = esReembolso ? 'color:var(--color-expense, #ef4444); font-weight:700;' : 'font-weight:700;';
    const estadoTxt = esReembolso && d.estado !== 'Anulado' ? 'Reembolsado' : (d.estado || '-');
    const origenTxt = esReembolso
      ? 'Reembolso'
      : (d.bookingId ? 'Reserva' : (d.tipo !== 'Presupuesto' && d.estado !== 'Anulado' ? 'Contabilizado' : 'Manual'));
    const safeId = escBillingHtml(d.id);
    return `
      <tr>
        <td>${escBillingHtml(formatFechaAR(d.fechaEmision))}</td>
        <td>#${escBillingHtml(d.numero || '')}</td>
        <td>${escBillingHtml(d.tipo || '-')}</td>
        <td><span class="status-badge" style="font-size:0.68rem;${esReembolso && d.estado !== 'Anulado' ? ' color:var(--color-expense, #ef4444);' : ''}">${escBillingHtml(estadoTxt)}</span></td>
        <td>${escBillingHtml(d.cliente || '-')}</td>
        <td>${escBillingHtml(d.propiedadNombre || 'Manual')}</td>
        <td style="max-width:220px; overflow:hidden; text-overflow:ellipsis;" title="${escBillingHtml(d.concepto || '')}">${escBillingHtml(d.concepto || '-')}</td>
        <td><span class="status-badge" style="font-size:0.68rem;${esReembolso ? ' color:var(--color-expense, #ef4444);' : ''}">${escBillingHtml(origenTxt)}</span></td>
        <td style="text-align:right; ${montoStyle}">${escBillingHtml(montoTxt)}</td>
        <td>
          <div style="display:flex; gap:0.25rem; flex-wrap:nowrap;">
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem; font-size:0.7rem;" onclick="verDocumentoBilling('${safeId}')" title="Ver comprobante">Ver</button>
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem; font-size:0.7rem;" onclick="imprimirFacturaBilling('${safeId}')" title="Imprimir factura">🖨️</button>
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem; font-size:0.7rem;" onclick="editarDocumentoBilling('${safeId}')" title="Editar">Editar</button>
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem; font-size:0.7rem;" onclick="duplicarDocumentoBilling('${safeId}')" title="Duplicar">Dup.</button>
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem; font-size:0.7rem;" onclick="descargarDocumentoBilling('${safeId}')" title="Descargar PNG">⬇️</button>
            <button type="button" class="btn btn-danger btn-sm" style="padding:0.2rem 0.45rem; font-size:0.7rem;" onclick="eliminarDocumentoBilling('${safeId}')" title="Eliminar">X</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

export function renderBilling() {
  const root = document.getElementById('billing-view-root');
  if (!root) return;

  const bookingsActivas = AppState.bookings
    .filter(b => b.estado !== 'cancelado')
    .sort((a, b) => (b.fechaEntrada || '').localeCompare(a.fechaEntrada || ''));

  const propertiesLP = AppState.properties
    .filter(p => p.modalidad === 'largo_plazo' && p.estadoOperativo !== 'archivado')
    .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));

  const propMap = new Map(AppState.properties.map(p => [p.id, p]));

  root.innerHTML = `
    <div id="billing-create-pane" class="card">
      <div class="card-title">
        <span>🧾 Tickets y Facturación</span>
        <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="nuevoDocumentoManual()">Limpiar</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="switchTab('reservas')">&larr; Volver</button>
        </div>
      </div>

      <div class="billing-creator-box">
        <div class="form-row" style="align-items:flex-end;">
          <div class="form-group" style="flex:1; margin-bottom:0;">
            <label for="bill-from-booking-sel">Cargar desde reserva o alquiler (opcional)</label>
            <select id="bill-from-booking-sel" class="form-control" onchange="if(this.value){ if(this.value.startsWith('lp:')){ precargarDocumentoDesdeLargoPlazo(this.value.slice(3)); } else { precargarDocumentoDesdeReserva(this.value); } }">
              <option value="">-- Documento manual (sin reserva) --</option>
              ${propertiesLP.length > 0 ? `<optgroup label="Alquileres Largo Plazo">
                ${propertiesLP.map(p => {
                  const totalM = p.mesesContrato || ((p.aniosContrato || 2) * 12) || 24;
                  const proxM = Math.min(totalM, billingService.countLongTermMonthlyPayments(p) + 1);
                  return `<option value="lp:${p.id}">${p.inquilinoNombre || 'Inquilino'} • ${p.nombre} (Mes ${proxM}/${totalM})</option>`;
                }).join('')}
              </optgroup>` : ''}
              ${bookingsActivas.length > 0 ? `<optgroup label="Reservas Temporarias">
                ${bookingsActivas.map(b => {
                  const p = propMap.get(b.propertyId);
                  return `<option value="${b.id}">${b.huesped || 'Huésped'} • ${p ? p.nombre : 'Alojamiento'} (${formatFechaAR(b.fechaEntrada)})</option>`;
                }).join('')}
              </optgroup>` : ''}
            </select>
          </div>
        </div>
      </div>

      <div style="margin-top:0.95rem;">
        <div id="bill-form-wrap">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.65rem;">
            <strong id="bill-form-title">${editingDocId ? 'Editar Documento' : '1. Elegí qué emitir'}</strong>
            ${editingDocId ? '<button type="button" class="btn btn-secondary btn-sm" onclick="cancelarEdicionDocumento()">Cancelar edición</button>' : ''}
          </div>

          <div class="billing-quick-bar">
            <div>
              <span class="billing-pill-label">Motivo</span>
              <div class="billing-pill-group">
                <button type="button" class="billing-pill" data-bill-mode="presupuesto" onclick="seleccionarModoRapidoBilling('presupuesto')">Presupuesto</button>
                <button type="button" class="billing-pill" data-bill-mode="anticipo" onclick="seleccionarModoRapidoBilling('anticipo')">Seña</button>
                <button type="button" class="billing-pill" data-bill-mode="saldo" onclick="seleccionarModoRapidoBilling('saldo')">Saldo</button>
                <button type="button" class="billing-pill active" data-bill-mode="total" onclick="seleccionarModoRapidoBilling('total')">Pago Total</button>
                <button type="button" class="billing-pill" data-bill-mode="reembolso" onclick="seleccionarModoRapidoBilling('reembolso')">Reembolso</button>
              </div>
            </div>
            <div id="bill-format-wrap">
              <span class="billing-pill-label">Formato</span>
              <div class="billing-pill-group two-cols">
                <button type="button" class="billing-pill active" data-bill-format="Ticket" onclick="seleccionarFormatoBilling('Ticket')">🧾 Ticket</button>
                <button type="button" class="billing-pill" data-bill-format="Factura" onclick="seleccionarFormatoBilling('Factura')">📄 Factura</button>
              </div>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group" style="flex:2;">
              <label for="bill-cliente">Huésped / Cliente *</label>
              <input type="text" id="bill-cliente" class="form-control" placeholder="Nombre o Razón Social" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="bill-importe">Importe Total *</label>
              <input type="number" step="0.01" min="0" id="bill-importe" class="form-control" placeholder="0" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
            </div>
            <div class="form-group" id="bill-sena-wrap" style="display:none;">
              <label for="bill-sena">Seña / Pagado</label>
              <input type="number" step="0.01" min="0" id="bill-sena" class="form-control" placeholder="0" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
            </div>
          </div>
          <div class="form-row" id="bill-lp-cuota-wrap" style="display:none; align-items:flex-end;">
            <div class="form-group">
              <label for="bill-lp-tipo-concepto">Tipo de cobro (Largo Plazo)</label>
              <select id="bill-lp-tipo-concepto" class="form-control" onchange="onCambioTipoConceptoLP()">
                <option value="mensual">Alquiler mensual</option>
                <option value="deposito">Depósito de garantía</option>
                <option value="adicional">Adicional / Libre edición</option>
              </select>
            </div>
            <div class="form-group" id="bill-lp-mes-col">
              <label for="bill-cuota-num-input">Mes de pago</label>
              <div style="display:flex; align-items:center; gap:0.45rem;">
                <input type="number" min="1" id="bill-cuota-num-input" class="form-control" style="max-width:90px;" value="1" oninput="onCambioCuotaLargoPlazo()" />
                <span style="font-weight:700; color:var(--text-muted);">/ <span id="bill-cuota-total-label">24</span></span>
              </div>
            </div>
          </div>
          <div class="form-group">
            <label for="bill-concepto">Concepto / Detalle</label>
            <input type="text" id="bill-concepto" class="form-control" placeholder="Ej: Estadía 3 noches, Depto Centro" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
          </div>

          <details style="margin-bottom:0.85rem; border:1px solid var(--border-color); border-radius:8px; padding:0.55rem 0.75rem;">
            <summary style="cursor:pointer; font-size:0.82rem; font-weight:600; color:var(--text-muted);">Más opciones (alojamiento, fecha, estado, pie)</summary>
            <div style="margin-top:0.65rem;">
              <div class="form-row">
                <div class="form-group">
                  <label for="bill-propiedad">Alojamiento</label>
                  <input type="text" id="bill-propiedad" class="form-control" placeholder="Ej: Depto Centro 2B" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
                </div>
                <div class="form-group">
                  <label for="bill-estado">Estado</label>
                  <select id="bill-estado" class="form-control">
                    ${DOCUMENT_STATES.map(s => `<option value="${s}">${s}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label for="bill-fecha">Fecha</label>
                  <input type="date" id="bill-fecha" class="form-control" value="${toLocalISO()}" oninput="refreshBillingLivePreview()" />
                </div>
              </div>
              <div class="form-group" style="margin-bottom:0;">
                <label for="bill-pie">Pie de ticket</label>
                <input type="text" id="bill-pie" class="form-control" value="${ticketService.obtenerPieTicket().replace(/"/g, '&quot;')}" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
              </div>
            </div>
          </details>
          <input type="hidden" id="bill-tipo" value="Ticket" />
          <input type="hidden" id="bill-tipo-pago" value="total" />
          <input type="hidden" id="bill-prop-dir" value="" />
          <input type="hidden" id="bill-cant-huesp" value="1" />
          <input type="hidden" id="bill-canal" value="Directo" />
          <input type="hidden" id="bill-entrada" value="" />
          <input type="hidden" id="bill-salida" value="" />
          <input type="hidden" id="bill-booking-id" value="" />
          <input type="hidden" id="bill-property-id" value="" />
          <input type="hidden" id="bill-modalidad" value="" />
          <input type="hidden" id="bill-cuota-num" value="0" />
          <input type="hidden" id="bill-cuota-total" value="0" />
          <input type="hidden" id="bill-cliente-dni" value="" />
          <input type="hidden" id="bill-lp-deposito" value="0" />
          <input type="hidden" id="bill-lp-mensual" value="0" />
          <input type="hidden" id="bill-lp-mes-label" value="" />
          <div style="display:flex; justify-content:flex-end; gap:0.5rem;">
            <button type="button" class="btn btn-primary" style="width:100%;" onclick="guardarDocumentoBilling()">${editingDocId ? 'Guardar Cambios' : 'Generar Comprobante'}</button>
          </div>
        </div>
      </div>
    </div>
  `;

  syncBillingQuickPills();
  refreshBillingLivePreview();
}

export function switchBillingMobilePane(pane) {
  activeMobilePane = pane === 'historial' ? 'historial' : 'crear';
  const createPane = document.getElementById('billing-create-pane');
  const historyPane = document.getElementById('billing-history-pane');
  const tabCrear = document.getElementById('bill-mob-tab-crear');
  const tabHist = document.getElementById('bill-mob-tab-historial');
  if (createPane) createPane.classList.toggle('billing-pane-hidden-mobile', activeMobilePane !== 'crear');
  if (historyPane) historyPane.classList.toggle('billing-pane-hidden-mobile', activeMobilePane !== 'historial');
  if (tabCrear) tabCrear.classList.toggle('active', activeMobilePane === 'crear');
  if (tabHist) tabHist.classList.toggle('active', activeMobilePane === 'historial');
}

export function syncBillingQuickPills() {
  const tipo = document.getElementById('bill-tipo')?.value || 'Ticket';
  const tipoPagoEl = document.getElementById('bill-tipo-pago');
  const isLP = document.getElementById('bill-modalidad')?.value === 'largo_plazo';
  if (isLP && tipoPagoEl && tipoPagoEl.value === 'reembolso') {
    tipoPagoEl.value = 'total';
  }
  const tipoPago = tipoPagoEl?.value || 'total';
  if (tipo === 'Ticket' || tipo === 'Factura') {
    lastNonBudgetFormat = tipo;
  }
  const activeMode = tipo === 'Presupuesto' ? 'presupuesto' : tipoPago;

  document.querySelectorAll('[data-bill-mode]').forEach((btn) => {
    if (btn.dataset.billMode === 'reembolso') {
      btn.style.display = isLP ? 'none' : '';
    }
    btn.classList.toggle('active', btn.dataset.billMode === activeMode);
  });

  const importeLabel = document.querySelector('label[for="bill-importe"]');
  if (importeLabel) {
    importeLabel.textContent = (tipoPago === 'reembolso' && !isLP && tipo !== 'Presupuesto')
      ? 'Importe a reembolsar *'
      : 'Importe Total *';
  }

  const formatWrap = document.getElementById('bill-format-wrap');
  if (formatWrap) {
    formatWrap.style.display = tipo === 'Presupuesto' ? 'none' : 'block';
  }
  document.querySelectorAll('[data-bill-format]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.billFormat === tipo);
  });
}

export function seleccionarModoRapidoBilling(modo) {
  const tipoEl = document.getElementById('bill-tipo');
  const pagoEl = document.getElementById('bill-tipo-pago');
  if (!tipoEl || !pagoEl) return;
  const isLP = document.getElementById('bill-modalidad')?.value === 'largo_plazo';

  if (modo === 'presupuesto') {
    tipoEl.value = 'Presupuesto';
    pagoEl.value = 'total';
    const senaEl = document.getElementById('bill-sena');
    if (senaEl && !editingDocId) senaEl.value = '';
  } else {
    if (tipoEl.value === 'Presupuesto') {
      tipoEl.value = lastNonBudgetFormat || 'Ticket';
    }
    if (modo === 'reembolso' && !isLP) {
      pagoEl.value = 'reembolso';
    } else {
      pagoEl.value = (modo === 'anticipo' || modo === 'saldo') ? modo : 'total';
    }
  }
  selectedPreviewDocId = null;
  toggleSenaBillingRow();
  syncBillingQuickPills();
  refreshBillingLivePreview();
}

export function seleccionarFormatoBilling(formato) {
  const tipoEl = document.getElementById('bill-tipo');
  if (!tipoEl) return;
  lastNonBudgetFormat = formato === 'Factura' ? 'Factura' : 'Ticket';
  tipoEl.value = lastNonBudgetFormat;
  selectedPreviewDocId = null;
  syncBillingQuickPills();
  refreshBillingLivePreview();
}

export function toggleSenaBillingRow() {
  const tipo = document.getElementById('bill-tipo')?.value || 'Ticket';
  const tipoPago = document.getElementById('bill-tipo-pago')?.value || 'total';
  const wrap = document.getElementById('bill-sena-wrap');
  const label = document.querySelector('label[for="bill-sena"]');
  const inp = document.getElementById('bill-sena');
  const isPresupuesto = tipo === 'Presupuesto';
  if (wrap) wrap.style.display = (isPresupuesto || tipoPago === 'anticipo' || tipoPago === 'saldo') ? 'block' : 'none';
  if (label) label.textContent = isPresupuesto ? 'Seña / Anticipo (opcional)' : 'Seña / Pagado';
  if (inp) inp.placeholder = isPresupuesto ? 'Opcional' : '0';
}

function applyDraftToForm(draft, selectorVal = '') {
  const sel = document.getElementById('bill-from-booking-sel');
  if (sel && selectorVal) sel.value = selectorVal;
  document.getElementById('bill-tipo').value = draft.tipo;
  document.getElementById('bill-estado').value = draft.estado;
  document.getElementById('bill-fecha').value = draft.fechaEmision;
  document.getElementById('bill-cliente').value = draft.cliente;
  document.getElementById('bill-propiedad').value = draft.propiedadNombre;
  document.getElementById('bill-prop-dir').value = draft.propiedadDireccion;
  document.getElementById('bill-tipo-pago').value = draft.tipoPago;
  document.getElementById('bill-importe').value = draft.importe;
  document.getElementById('bill-sena').value = (draft.tipo === 'Presupuesto' && !Number(draft.sena || 0)) ? '' : draft.sena;
  document.getElementById('bill-concepto').value = draft.concepto;
  document.getElementById('bill-pie').value = draft.pieTicket;
  document.getElementById('bill-cant-huesp').value = draft.cantHuespedes;
  document.getElementById('bill-canal').value = draft.canal;
  document.getElementById('bill-entrada').value = draft.fechaEntrada;
  document.getElementById('bill-salida').value = draft.fechaSalida;
  document.getElementById('bill-booking-id').value = draft.bookingId;
  document.getElementById('bill-property-id').value = draft.propertyId;
  document.getElementById('bill-modalidad').value = draft.modalidad || '';
  document.getElementById('bill-cuota-num').value = draft.cuotaNumero || 0;
  document.getElementById('bill-cuota-total').value = draft.cuotaTotal || 0;
  document.getElementById('bill-cliente-dni').value = draft.clienteDni || '';
  const depEl = document.getElementById('bill-lp-deposito');
  const menEl = document.getElementById('bill-lp-mensual');
  const mesLblEl = document.getElementById('bill-lp-mes-label');
  if (depEl) depEl.value = String(draft.depositoGarantia || 0);
  if (menEl) menEl.value = String(draft.valorMensual || draft.importe || 0);
  if (mesLblEl) mesLblEl.value = String(draft.mesLabel || toLocalISO().substring(0, 7));

  const lpWrap = document.getElementById('bill-lp-cuota-wrap');
  if (lpWrap) {
    const isLP = draft.modalidad === 'largo_plazo';
    lpWrap.style.display = isLP ? 'flex' : 'none';
    if (isLP) {
      const tipoSel = document.getElementById('bill-lp-tipo-concepto');
      const mesCol = document.getElementById('bill-lp-mes-col');
      const numInp = document.getElementById('bill-cuota-num-input');
      const totLbl = document.getElementById('bill-cuota-total-label');
      let tipoConcepto = 'mensual';
      if (!draft.cuotaNumero) {
        tipoConcepto = /Depósito/i.test(draft.concepto || '') ? 'deposito' : 'adicional';
      }
      if (tipoSel) tipoSel.value = tipoConcepto;
      if (mesCol) mesCol.style.display = tipoConcepto === 'mensual' ? 'block' : 'none';
      if (numInp) {
        numInp.max = String(draft.cuotaTotal || 24);
        numInp.value = String(draft.cuotaNumero || 1);
      }
      if (totLbl) totLbl.textContent = String(draft.cuotaTotal || 24);
    }
  }

  toggleSenaBillingRow();
  syncBillingQuickPills();
  refreshBillingLivePreview();
}

export function precargarDocumentoDesdeReserva(bookingIdArg) {
  const bookingId = bookingIdArg || document.getElementById('bill-from-booking-sel')?.value;
  if (!bookingId) {
    mostrarAlerta('Seleccioná una reserva para precargar sus datos.', 'Reserva requerida');
    return;
  }
  const draft = billingService.buildDraftFromBooking(bookingId);
  if (!draft) return;
  editingDocId = null;
  selectedPreviewDocId = null;
  applyDraftToForm(draft, bookingId);
}

export function precargarDocumentoDesdeLargoPlazo(propId, pagoId = null) {
  if (!propId) return;
  const draft = billingService.buildDraftFromLongTerm(propId, pagoId);
  if (!draft) return;
  editingDocId = null;
  selectedPreviewDocId = null;
  activeMobilePane = 'crear';
  switchBillingMobilePane('crear');
  applyDraftToForm(draft, `lp:${propId}`);
}

export function onCambioTipoConceptoLP() {
  const tipo = document.getElementById('bill-lp-tipo-concepto')?.value || 'mensual';
  const mesCol = document.getElementById('bill-lp-mes-col');
  const cuotaNumEl = document.getElementById('bill-cuota-num');
  const numInp = document.getElementById('bill-cuota-num-input');
  const importeEl = document.getElementById('bill-importe');
  const conceptoEl = document.getElementById('bill-concepto');
  const dep = parseFloat(document.getElementById('bill-lp-deposito')?.value || '0') || 0;
  const men = parseFloat(document.getElementById('bill-lp-mensual')?.value || '0') || 0;
  const mesLbl = document.getElementById('bill-lp-mes-label')?.value || toLocalISO().substring(0, 7);

  if (mesCol) mesCol.style.display = tipo === 'mensual' ? 'block' : 'none';
  if (tipo === 'mensual') {
    const tot = Math.max(1, Number(document.getElementById('bill-cuota-total')?.value || 24));
    const num = Math.max(1, Math.min(tot, parseInt(numInp?.value || '1', 10) || 1));
    if (cuotaNumEl) cuotaNumEl.value = String(num);
    if (importeEl && men > 0) importeEl.value = men;
    if (conceptoEl) conceptoEl.value = `Alquiler ${num}/${tot}`;
  } else if (tipo === 'deposito') {
    if (cuotaNumEl) cuotaNumEl.value = '0';
    if (importeEl && dep > 0) importeEl.value = dep;
    if (conceptoEl) conceptoEl.value = 'Depósito de garantía';
  } else {
    if (cuotaNumEl) cuotaNumEl.value = '0';
    if (conceptoEl) {
      conceptoEl.value = '';
      conceptoEl.focus();
    }
  }
  selectedPreviewDocId = null;
  refreshBillingLivePreview();
}

export function onCambioCuotaLargoPlazo() {
  const numInp = document.getElementById('bill-cuota-num-input');
  const tot = Math.max(1, Number(document.getElementById('bill-cuota-total')?.value || 24));
  const num = Math.max(1, Math.min(tot, parseInt(numInp?.value || '1', 10) || 1));
  document.getElementById('bill-cuota-num').value = String(num);
  const conceptoEl = document.getElementById('bill-concepto');
  if (conceptoEl && /^Alquiler\s+\d+\/\d+$/i.test(conceptoEl.value.trim())) {
    conceptoEl.value = `Alquiler ${num}/${tot}`;
  }
  selectedPreviewDocId = null;
  refreshBillingLivePreview();
}

export function nuevoDocumentoManual() {
  editingDocId = null;
  selectedPreviewDocId = null;
  renderBilling();
}

export function cancelarEdicionDocumento() {
  editingDocId = null;
  selectedPreviewDocId = null;
  renderBilling();
}

export function guardarDocumentoBilling() {
  const cliente = (document.getElementById('bill-cliente')?.value || '').trim();
  const importe = parseFloat(document.getElementById('bill-importe')?.value || '0');
  if (!cliente) {
    mostrarAlerta('Ingresá el nombre del cliente o huésped.', 'Campo requerido');
    return;
  }
  if (!Number.isFinite(importe) || importe < 0) {
    mostrarAlerta('Ingresá un importe válido.', 'Importe inválido');
    return;
  }

  const pie = document.getElementById('bill-pie')?.value ?? '';
  ticketService.guardarPieTicket(pie);

  const draft = readFormDraft();
  const saved = billingService.upsert(draft);
  editingDocId = null;
  if (typeof window.poblarSelectsPropiedades === 'function') window.poblarSelectsPropiedades();
  if (typeof window.renderDashboard === 'function') window.renderDashboard();
  if (typeof window.renderReservas === 'function') window.renderReservas();
  if (typeof window.renderFinanzasModulo === 'function') window.renderFinanzasModulo();
  if (typeof window.renderGraficoDashboard === 'function') window.renderGraficoDashboard();
  renderBilling();
  renderBillingHistory();
  abrirModalTicketBilling(saved.id);
}

export function rehacerDocumentoBilling() {
  const docId = selectedPreviewDocId;
  const doc = docId ? billingService.getById(docId) : null;
  const lpCtx = pendingRehacerLP;
  pendingRehacerLP = null;

  if (docId) {
    billingService.remove(docId);
  }
  selectedPreviewDocId = null;
  editingDocId = null;
  if (typeof window.cerrarModal === 'function') window.cerrarModal('modal-billing-ticket');
  renderBillingHistory();

  if (lpCtx && lpCtx.propId && lpCtx.pagoId) {
    const p = propertyService.removeMonthlyPayment(lpCtx.propId, lpCtx.pagoId);
    if (p) {
      if (typeof window.renderDetalleLargoPlazo === 'function') window.renderDetalleLargoPlazo(p);
      if (typeof window.renderGiftcards === 'function') window.renderGiftcards();
      if (typeof window.renderPropiedades === 'function') window.renderPropiedades();
    }
    const tipoSel = document.getElementById('lp-pago-tipo');
    const mesInp = document.getElementById('lp-pago-mes');
    const montoInp = document.getElementById('lp-pago-monto');
    const notaInp = document.getElementById('lp-pago-nota');
    if (tipoSel && lpCtx.tipo) tipoSel.value = lpCtx.tipo;
    if (mesInp && lpCtx.mes) mesInp.value = lpCtx.mes;
    if (montoInp && lpCtx.monto !== undefined) montoInp.value = lpCtx.monto;
    if (notaInp && lpCtx.notaRaw !== undefined) notaInp.value = lpCtx.notaRaw;
    return;
  }

  if (typeof window.switchTab === 'function') window.switchTab('billing');
  renderBilling();
  if (doc) {
    applyDraftToForm(doc);
  }
  document.getElementById('bill-form-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function editarDocumentoBilling(id) {
  const doc = billingService.getById(id);
  if (!doc) return;
  if (typeof window.switchTab === 'function') window.switchTab('billing');
  editingDocId = id;
  selectedPreviewDocId = null;
  renderBilling();
  applyDraftToForm(doc);
  document.getElementById('bill-form-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function verDocumentoBilling(id) {
  abrirModalTicketBilling(id);
}

export function copiarTextoBilling(btnEl) {
  const txt = document.getElementById('bill-modal-texto')?.value || '';
  if (!txt) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => {
      if (btnEl) {
        const orig = btnEl.textContent;
        btnEl.textContent = '✓ Texto copiado';
        setTimeout(() => { btnEl.textContent = orig; }, 1800);
      } else {
        mostrarAlerta('Texto copiado al portapapeles.', 'Copiado');
      }
    }).catch(() => {});
  }
}

function canvasToPngBlobSync(canvas) {
  const dataUrl = canvas.toDataURL('image/png');
  const parts = dataUrl.split(',');
  const mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/png';
  const bin = atob(parts[1] || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export function copiarImagenBilling(btnEl) {
  const canvas = lastPreviewCanvas;
  if (!canvas) return;
  const filename = `RentaRent-Comprobante-${toLocalISO()}.png`;
  const setLabel = (label) => {
    if (!btnEl) return;
    const orig = btnEl.textContent;
    btnEl.textContent = label;
    setTimeout(() => { btnEl.textContent = orig; }, 2000);
  };

  let blob;
  try {
    blob = canvasToPngBlobSync(canvas);
  } catch {
    descargarImagenBilling();
    setLabel('✓ PNG descargado');
    return;
  }

  const file = new File([blob], filename, { type: 'image/png' });
  const canShareFile = Boolean(navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && window.innerWidth < 900);

  if (isMobile && canShareFile) {
    navigator.share({ files: [file], title: 'Comprobante RentaRent' })
      .then(() => setLabel('✓ Imagen compartida'))
      .catch((err) => {
        if (err && err.name === 'AbortError') return;
        descargarImagenBilling();
        setLabel('✓ PNG descargado');
      });
    return;
  }

  if (navigator.clipboard && window.ClipboardItem) {
    navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      .then(() => setLabel('✓ Imagen copiada'))
      .catch(() => {
        if (canShareFile) {
          navigator.share({ files: [file], title: 'Comprobante RentaRent' }).catch(() => {});
        } else {
          descargarImagenBilling();
          setLabel('✓ PNG descargado');
        }
      });
  } else if (canShareFile) {
    navigator.share({ files: [file], title: 'Comprobante RentaRent' }).catch(() => {});
  } else {
    descargarImagenBilling();
    setLabel('✓ PNG descargado');
  }
}

export function enviarWhatsappBilling() {
  const txt = document.getElementById('bill-modal-texto')?.value || '';
  if (!txt) return;
  window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
}

export function descargarImagenBilling(docId) {
  let canvas = lastPreviewCanvas;
  let filename = `RentaRent-Comprobante-${toLocalISO()}.png`;
  if (docId) {
    const doc = billingService.getById(docId);
    if (!doc) return;
    canvas = ticketService.renderTicketCanvas(doc.texto || billingService.buildDocumentText(doc));
    filename = `RentaRent-${doc.tipo}-${doc.numero}.png`;
  }
  if (!canvas) return;
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function descargarDocumentoBilling(id) {
  descargarImagenBilling(id);
}

export function imprimirFacturaBilling(docId) {
  const doc = docId
    ? billingService.getById(docId)
    : (selectedPreviewDocId ? billingService.getById(selectedPreviewDocId) : readFormDraft());
  if (!doc) return;
  printInvoiceMode(doc, AppState.settings || {});
}

export function duplicarDocumentoBilling(id) {
  const dup = billingService.duplicate(id);
  if (!dup) return;
  selectedPreviewDocId = dup.id;
  renderBilling();
  renderBillingHistory();
  mostrarAlerta(`Se duplicó como ${dup.tipo} #${dup.numero}.`, 'Documento duplicado');
}

export function eliminarDocumentoBilling(id) {
  mostrarConfirmacion('¿Eliminar este documento del historial?', () => {
    if (selectedPreviewDocId === id) selectedPreviewDocId = null;
    if (editingDocId === id) editingDocId = null;
    billingService.remove(id);
    renderBilling();
    renderBillingHistory();
  }, 'Eliminar documento');
}
