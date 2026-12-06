import { AppState } from '../../state/appState.js';
import { billingService, DOCUMENT_TYPES, DOCUMENT_STATES } from '../../services/billingService.js';
import { ticketService } from '../../rentals/ticketService.js';
import { printInvoiceMode } from '../../utils/documentGenerator.js';
import { fmtMonto } from '../../utils/currencyUtils.js';
import { formatFechaAR, toLocalISO } from '../../utils/dateUtils.js';
import { mostrarAlerta, mostrarConfirmacion } from '../components/modalManager.js';

let editingDocId = null;
let selectedPreviewDocId = null;
let lastPreviewCanvas = null;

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
    contabilizarIngreso: Boolean(document.getElementById('bill-contabilizar')?.checked),
    bookingId: document.getElementById('bill-booking-id')?.value || '',
    propertyId: document.getElementById('bill-property-id')?.value || ''
  };
}

export function refreshBillingLivePreview() {
  const draft = selectedPreviewDocId
    ? billingService.getById(selectedPreviewDocId)
    : readFormDraft();
  if (!draft) return;

  const texto = draft.texto && selectedPreviewDocId
    ? draft.texto
    : billingService.buildDocumentText(draft);

  const txtEl = document.getElementById('bill-live-texto');
  if (txtEl) txtEl.value = texto;

  const imgEl = document.getElementById('bill-live-img');
  if (imgEl) {
    lastPreviewCanvas = ticketService.renderTicketCanvas(texto);
    imgEl.src = lastPreviewCanvas.toDataURL('image/png');
  }
}

export function renderBilling() {
  const root = document.getElementById('billing-view-root');
  if (!root) return;

  const bookingsActivas = AppState.bookings
    .filter(b => b.estado !== 'cancelado')
    .sort((a, b) => (b.fechaEntrada || '').localeCompare(a.fechaEntrada || ''));

  const propMap = new Map(AppState.properties.map(p => [p.id, p]));
  const docs = billingService.getAll();

  const fTipo = document.getElementById('bill-filter-tipo')?.value || '';
  const fEstado = document.getElementById('bill-filter-estado')?.value || '';
  const fSearch = (document.getElementById('bill-filter-search')?.value || '').trim().toLowerCase();

  const filtered = docs.filter(d => {
    if (fTipo && d.tipo !== fTipo) return false;
    if (fEstado && d.estado !== fEstado) return false;
    if (fSearch) {
      const hay = `${d.numero} ${d.cliente} ${d.propiedadNombre} ${d.concepto || ''}`.toLowerCase();
      if (!hay.includes(fSearch)) return false;
    }
    return true;
  });

  root.innerHTML = `
    <div class="card">
      <div class="card-title">
        <span>🧾 Tickets y Facturación</span>
        <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" onclick="nuevoDocumentoManual()">+ Nuevo</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="switchTab('reservas')">&larr; Volver</button>
        </div>
      </div>

      <div class="billing-creator-box">
        <div class="form-row" style="align-items:flex-end;">
          <div class="form-group" style="flex:1; margin-bottom:0;">
            <label for="bill-from-booking-sel">Cargar desde reserva (opcional)</label>
            <select id="bill-from-booking-sel" class="form-control" onchange="if(this.value) precargarDocumentoDesdeReserva(this.value)">
              <option value="">-- Documento manual (sin reserva) --</option>
              ${bookingsActivas.map(b => {
                const p = propMap.get(b.propertyId);
                return `<option value="${b.id}">${b.huesped || 'Huésped'} • ${p ? p.nombre : 'Alojamiento'} (${formatFechaAR(b.fechaEntrada)})</option>`;
              }).join('')}
            </select>
          </div>
        </div>
      </div>

      <div class="billing-split-grid" style="margin-top:0.95rem;">
        <div id="bill-form-wrap">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.65rem;">
            <strong id="bill-form-title">${editingDocId ? 'Editar Documento' : 'Datos del Comprobante'}</strong>
            ${editingDocId ? '<button type="button" class="btn btn-secondary btn-sm" onclick="cancelarEdicionDocumento()">Cancelar edición</button>' : ''}
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="bill-tipo">Tipo</label>
              <select id="bill-tipo" class="form-control" onchange="selectedPreviewDocId=null; refreshBillingLivePreview()">
                ${DOCUMENT_TYPES.map(t => `<option value="${t}">${t}</option>`).join('')}
              </select>
            </div>
            <div class="form-group" style="flex:2;">
              <label for="bill-cliente">Huésped / Cliente *</label>
              <input type="text" id="bill-cliente" class="form-control" placeholder="Nombre o Razón Social" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="bill-tipo-pago">Pago</label>
              <select id="bill-tipo-pago" class="form-control" onchange="selectedPreviewDocId=null; toggleSenaBillingRow(); refreshBillingLivePreview()">
                <option value="total">Pago Total</option>
                <option value="anticipo">Anticipo / Seña</option>
                <option value="saldo">Saldo restante</option>
              </select>
            </div>
            <div class="form-group">
              <label for="bill-importe">Importe Total *</label>
              <input type="number" step="0.01" min="0" id="bill-importe" class="form-control" placeholder="0" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
            </div>
            <div class="form-group" id="bill-sena-wrap" style="display:none;">
              <label for="bill-sena">Seña / Pagado</label>
              <input type="number" step="0.01" min="0" id="bill-sena" class="form-control" placeholder="0" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
            </div>
          </div>
          <div class="form-group">
            <label for="bill-concepto">Concepto / Detalle</label>
            <input type="text" id="bill-concepto" class="form-control" placeholder="Descripción del servicio o adicional" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
          </div>

          <details style="margin-bottom:0.85rem; border:1px solid var(--border-color); border-radius:8px; padding:0.55rem 0.75rem;">
            <summary style="cursor:pointer; font-size:0.82rem; font-weight:600; color:var(--text-muted);">Más opciones (alojamiento, fecha, estado, pie, estadísticas)</summary>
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
              <div class="form-group">
                <label for="bill-pie">Pie de ticket</label>
                <input type="text" id="bill-pie" class="form-control" value="${ticketService.obtenerPieTicket().replace(/"/g, '&quot;')}" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
              </div>
              <div class="form-group" style="display:flex; align-items:center; gap:0.5rem; margin-bottom:0;">
                <input type="checkbox" id="bill-contabilizar" checked style="width:17px; height:17px;" />
                <label for="bill-contabilizar" style="margin:0; cursor:pointer; font-size:0.82rem;">Contabilizar como ingreso adicional en Estadísticas (solo sin reserva)</label>
              </div>
            </div>
          </details>
          <input type="hidden" id="bill-prop-dir" value="" />
          <input type="hidden" id="bill-cant-huesp" value="1" />
          <input type="hidden" id="bill-canal" value="Directo" />
          <input type="hidden" id="bill-entrada" value="" />
          <input type="hidden" id="bill-salida" value="" />
          <input type="hidden" id="bill-booking-id" value="" />
          <input type="hidden" id="bill-property-id" value="" />
          <div style="display:flex; justify-content:flex-end; gap:0.5rem;">
            <button type="button" class="btn btn-primary" onclick="guardarDocumentoBilling()">${editingDocId ? 'Guardar Cambios' : 'Guardar y Emitir'}</button>
          </div>
        </div>

        <div class="billing-preview-panel">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem; gap:0.4rem; flex-wrap:wrap;">
            <strong>Vista Previa</strong>
            <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" onclick="copiarTextoBilling()">Copiar</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="descargarImagenBilling()">PNG</button>
              <button type="button" class="btn btn-primary btn-sm" onclick="imprimirFacturaBilling()">🖨️ Modo Factura</button>
            </div>
          </div>
          <div style="background:#e2e8f0; border-radius:10px; padding:10px; text-align:center;">
            <img id="bill-live-img" alt="Vista previa de ticket" style="width:100%; max-width:340px; height:auto; display:block; margin:0 auto;" />
          </div>
          <textarea id="bill-live-texto" class="form-control" rows="8" readonly style="margin-top:0.65rem; font-family:monospace; font-size:0.78rem; line-height:1.4;"></textarea>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">
        <span>C) Historial Documental (${filtered.length})</span>
      </div>
      <div class="form-row" style="margin-bottom:0.85rem;">
        <div class="form-group">
          <input type="text" id="bill-filter-search" class="form-control" placeholder="Buscar por número, cliente o alojamiento..." value="${fSearch.replace(/"/g, '&quot;')}" oninput="renderBilling()" />
        </div>
        <div class="form-group">
          <select id="bill-filter-tipo" class="form-control" onchange="renderBilling()">
            <option value="">Todos los tipos</option>
            ${DOCUMENT_TYPES.map(t => `<option value="${t}" ${fTipo === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <select id="bill-filter-estado" class="form-control" onchange="renderBilling()">
            <option value="">Todos los estados</option>
            ${DOCUMENT_STATES.map(s => `<option value="${s}" ${fEstado === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="item-list">
        ${filtered.length === 0
          ? '<div class="empty-state">No hay documentos emitidos aún.</div>'
          : filtered.map(d => `
            <div class="list-card">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem; flex-wrap:wrap;">
                <div>
                  <div class="list-card-title">${d.tipo} #${d.numero} • ${d.cliente}</div>
                  <div class="list-card-sub">${formatFechaAR(d.fechaEmision)} • ${d.propiedadNombre || 'Manual'} • <strong>${fmtMonto(d.importe)}</strong> ${d.bookingId ? '<span class="status-badge" style="font-size:0.68rem;">Reserva</span>' : (d.contabilizarIngreso ? '<span class="status-badge" style="font-size:0.68rem;">+ Ingreso</span>' : '<span class="status-badge" style="font-size:0.68rem;opacity:0.7;">Solo comprobante</span>')}</div>
                </div>
                <span class="status-badge">${d.estado}</span>
              </div>
              <div style="display:flex; gap:0.35rem; flex-wrap:wrap; margin-top:0.6rem; justify-content:flex-end;">
                <button type="button" class="btn btn-secondary btn-sm" onclick="verDocumentoBilling('${d.id}')">Ver</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="imprimirFacturaBilling('${d.id}')">🖨️ Factura</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="editarDocumentoBilling('${d.id}')">Editar</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="duplicarDocumentoBilling('${d.id}')">Duplicar</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="descargarDocumentoBilling('${d.id}')">Descargar</button>
                <button type="button" class="btn btn-danger btn-sm" onclick="eliminarDocumentoBilling('${d.id}')">Eliminar</button>
              </div>
            </div>
          `).join('')}
      </div>
    </div>
  `;

  refreshBillingLivePreview();
}

export function toggleSenaBillingRow() {
  const tipoPago = document.getElementById('bill-tipo-pago')?.value || 'total';
  const wrap = document.getElementById('bill-sena-wrap');
  if (wrap) wrap.style.display = (tipoPago === 'anticipo' || tipoPago === 'saldo') ? 'block' : 'none';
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

  const sel = document.getElementById('bill-from-booking-sel');
  if (sel) sel.value = bookingId;
  document.getElementById('bill-tipo').value = draft.tipo;
  document.getElementById('bill-estado').value = draft.estado;
  document.getElementById('bill-fecha').value = draft.fechaEmision;
  document.getElementById('bill-cliente').value = draft.cliente;
  document.getElementById('bill-propiedad').value = draft.propiedadNombre;
  document.getElementById('bill-prop-dir').value = draft.propiedadDireccion;
  document.getElementById('bill-tipo-pago').value = draft.tipoPago;
  document.getElementById('bill-importe').value = draft.importe;
  document.getElementById('bill-sena').value = draft.sena;
  document.getElementById('bill-concepto').value = draft.concepto;
  document.getElementById('bill-pie').value = draft.pieTicket;
  document.getElementById('bill-cant-huesp').value = draft.cantHuespedes;
  document.getElementById('bill-canal').value = draft.canal;
  document.getElementById('bill-entrada').value = draft.fechaEntrada;
  document.getElementById('bill-salida').value = draft.fechaSalida;
  document.getElementById('bill-booking-id').value = draft.bookingId;
  document.getElementById('bill-property-id').value = draft.propertyId;
  const cb = document.getElementById('bill-contabilizar');
  if (cb) cb.checked = false;
  toggleSenaBillingRow();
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
  selectedPreviewDocId = saved.id;
  if (typeof window.poblarSelectsPropiedades === 'function') window.poblarSelectsPropiedades();
  if (typeof window.renderDashboard === 'function') window.renderDashboard();
  if (typeof window.renderReservas === 'function') window.renderReservas();
  if (typeof window.renderFinanzasModulo === 'function') window.renderFinanzasModulo();
  if (typeof window.renderGraficoDashboard === 'function') window.renderGraficoDashboard();
  renderBilling();
  mostrarAlerta(`${saved.tipo} #${saved.numero} guardado en el historial.`, 'Documento emitido');
}

export function editarDocumentoBilling(id) {
  const doc = billingService.getById(id);
  if (!doc) return;
  editingDocId = id;
  selectedPreviewDocId = null;
  renderBilling();
  document.getElementById('bill-tipo').value = doc.tipo;
  document.getElementById('bill-estado').value = doc.estado;
  document.getElementById('bill-fecha').value = doc.fechaEmision;
  document.getElementById('bill-cliente').value = doc.cliente;
  document.getElementById('bill-propiedad').value = doc.propiedadNombre || '';
  document.getElementById('bill-prop-dir').value = doc.propiedadDireccion || '';
  document.getElementById('bill-tipo-pago').value = doc.tipoPago || 'total';
  document.getElementById('bill-importe').value = doc.importe;
  document.getElementById('bill-sena').value = doc.sena || 0;
  document.getElementById('bill-concepto').value = doc.concepto || '';
  document.getElementById('bill-pie').value = doc.pieTicket || '';
  document.getElementById('bill-cant-huesp').value = doc.cantHuespedes || 1;
  document.getElementById('bill-canal').value = doc.canal || 'Directo';
  document.getElementById('bill-entrada').value = doc.fechaEntrada || '';
  document.getElementById('bill-salida').value = doc.fechaSalida || '';
  document.getElementById('bill-booking-id').value = doc.bookingId || '';
  document.getElementById('bill-property-id').value = doc.propertyId || '';
  const cb = document.getElementById('bill-contabilizar');
  if (cb) cb.checked = Boolean(doc.contabilizarIngreso);
  toggleSenaBillingRow();
  refreshBillingLivePreview();
  document.getElementById('bill-form-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function verDocumentoBilling(id) {
  selectedPreviewDocId = id;
  refreshBillingLivePreview();
  document.getElementById('bill-live-img')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

export function copiarTextoBilling() {
  const txt = document.getElementById('bill-live-texto')?.value || '';
  if (!txt) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => {
      mostrarAlerta('Texto del comprobante copiado al portapapeles.', 'Copiado');
    }).catch(() => {});
  }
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
  mostrarAlerta(`Se duplicó como ${dup.tipo} #${dup.numero}.`, 'Documento duplicado');
}

export function eliminarDocumentoBilling(id) {
  mostrarConfirmacion('¿Eliminar este documento del historial?', () => {
    if (selectedPreviewDocId === id) selectedPreviewDocId = null;
    if (editingDocId === id) editingDocId = null;
    billingService.remove(id);
    renderBilling();
  }, 'Eliminar documento');
}
