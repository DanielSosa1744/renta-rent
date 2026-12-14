import { AppState } from '../../state/appState.js';
import { propertyService } from '../../properties/propertyService.js';
import { formatFechaAR, toLocalISO } from '../../utils/dateUtils.js';
import { fmtMonto } from '../../utils/currencyUtils.js';
import { clearFormErrors, setFieldError } from '../../utils/formValidators.js';
import { cerrarModal, mostrarAlerta } from './modalManager.js';
import { poblarSelectsPropiedades, renderIfActive } from './tabRouter.js';
import { renderDashboard } from './dashboardView.js';
import { renderPropiedades } from './propertiesView.js';
import { renderReservas } from './rentalsView.js';
import { renderFinanzasModulo } from './financeTableView.js';

export function switchInquilinosSubtab(sub = 'reservas') {
  AppState.ui.inquilinosSubtab = sub;
  const btnRes = document.getElementById('btn-subtab-reservas');
  const btnCon = document.getElementById('btn-subtab-contratos');
  const wrapRes = document.getElementById('subtab-reservas-wrap');
  const wrapCon = document.getElementById('subtab-contratos-wrap');

  if (btnRes) btnRes.classList.toggle('active', sub === 'reservas');
  if (btnCon) btnCon.classList.toggle('active', sub === 'contratos');
  if (wrapRes) wrapRes.style.display = (sub === 'reservas') ? 'block' : 'none';
  if (wrapCon) wrapCon.style.display = (sub === 'contratos') ? 'block' : 'none';

  if (sub === 'contratos') renderContratosTab();
  else renderReservas();
}

export function renderContratosTab() {
  const vigEl = document.getElementById('contratos-vigentes-list');
  const arcEl = document.getElementById('contratos-archivados-list');
  const histEl = document.getElementById('contratos-historial-list');
  const mesActual = toLocalISO().substring(0, 7);

  if (vigEl) {
    const vigentes = propertyService.getVisibleProperties().filter(p => p.modalidad === 'largo_plazo');
    if (vigentes.length === 0) {
      vigEl.innerHTML = '<div class="empty-state" style="padding:1.5rem 1rem;">No hay contratos de largo plazo vigentes. Podés asignar uno editando un alojamiento en Mis Alojamientos.</div>';
    } else {
      vigEl.innerHTML = vigentes.map(p => {
        const meses = p.mesesContrato || ((p.aniosContrato || 2) * 12);
        const pagos = Array.isArray(p.pagosMensuales) ? p.pagosMensuales : [];
        const mesPagado = pagos.some(pg => pg.mes === mesActual);
        const totalCobrado = pagos.reduce((s, pg) => s + (pg.monto || 0), 0);
        const ajusteTxt = p.ajusteManual || p.ajusteIndice || 'Manual';
        const dirTxt = p.unidad ? `${p.direccion}, ${p.unidad}` : (p.direccion || '');
        return `
          <div class="list-card">
            <div class="list-card-header">
              <div>
                <div class="list-card-title">${p.nombre}</div>
                <div class="list-card-sub">${dirTxt}</div>
                <div class="list-card-sub" style="margin-top:0.2rem; color:var(--text-main); font-weight:600;">
                  Inquilino: ${p.inquilinoNombre || 'Sin asignar'}${p.inquilinoDni ? ' • DNI/CUIT: ' + p.inquilinoDni : ''}
                </div>
              </div>
              <span class="status-badge ${mesPagado ? 'status-finalizado' : 'status-proximo'}">${mesPagado ? 'Mes al día' : 'Mes pendiente'}</span>
            </div>
            <div class="profit-breakdown">
              <div class="profit-row"><span>Vigencia (${meses}m):</span><span>${p.fechaInicioContrato ? formatFechaAR(p.fechaInicioContrato) : '-'} → ${p.fechaFinContrato ? formatFechaAR(p.fechaFinContrato) : '-'}</span></div>
              <div class="profit-row"><span>Canon mensual:</span><strong>${fmtMonto(p.valorMensual || 0)}</strong></div>
              <div class="profit-row"><span>Ajuste:</span><span>${p.ajusteFrecuencia || 'Semestral'} (${ajusteTxt})</span></div>
              <div class="profit-row net"><span>Cobrado acumulado (${pagos.length} pagos):</span><span>${fmtMonto(totalCobrado)}</span></div>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:0.4rem; flex-wrap:wrap; margin-top:0.35rem;">
              <button type="button" class="btn btn-secondary btn-sm" onclick="abrirModalContratoLP('${p.id}')">Ver / Editar Contrato</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="abrirModalPropDetalle('${p.id}')">Cobros</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="abrirModalRescindirContrato('${p.id}')">Rescindir Contrato</button>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  if (arcEl) {
    const archivados = [];
    AppState.properties.forEach(p => {
      const arr = Array.isArray(p.contratosArchivados) ? p.contratosArchivados : [];
      arr.forEach(c => {
        archivados.push({
          ...c,
          propId: p.id,
          propNombre: p.nombre || c.propertyName || 'Alojamiento',
          inquilinoNombre: c.inquilinoNombre || p.inquilinoNombre || ''
        });
      });
    });
    (Array.isArray(AppState.freeContracts) ? AppState.freeContracts : []).forEach(c => {
      archivados.push({
        ...c,
        propId: '__free__',
        propNombre: c.propertyName || 'Contrato Libre',
        inquilinoNombre: c.inquilinoNombre || ''
      });
    });

    archivados.sort((a, b) => (b.lockedAt || b.updatedAt || '').localeCompare(a.lockedAt || a.updatedAt || ''));

    if (archivados.length === 0) {
      arcEl.innerHTML = '<div class="empty-state" style="padding:1.25rem 1rem;">No hay contratos bloqueados y archivados todavía.</div>';
    } else {
      arcEl.innerHTML = archivados.map(c => {
        const fechaArch = (c.lockedAt || c.updatedAt || '').substring(0, 10);
        return `
          <div class="list-card">
            <div class="list-card-header">
              <div>
                <div class="list-card-title">🔒 ${c.name || c.propNombre}</div>
                <div class="list-card-sub">${c.propNombre}${c.inquilinoNombre ? ' • Inquilino: ' + c.inquilinoNombre : ''}</div>
                <div class="list-card-sub">Archivado: ${fechaArch ? formatFechaAR(fechaArch) : '-'} • v${c.version || 1}</div>
              </div>
              <span class="status-badge status-finalizado">Bloqueado</span>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:0.4rem; flex-wrap:wrap; margin-top:0.45rem;">
              <button type="button" class="btn btn-primary btn-sm" onclick="abrirContratoArchivadoPDF('${c.propId}', '${c.archiveId}')">📄 Abrir PDF</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="modificarContratoArchivado('${c.propId}', '${c.archiveId}')">✏️ Modificar</button>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  if (histEl) {
    const historial = [];
    AppState.properties.forEach(p => {
      const arr = Array.isArray(p.contratosHistorial) ? p.contratosHistorial : [];
      arr.forEach(c => {
        historial.push({
          ...c,
          propNombre: p.nombre || c.propertyNombre || 'Alojamiento',
          propArchivada: p.estadoOperativo === 'archivado'
        });
      });
    });

    historial.sort((a, b) => (b.fechaRescision || b.fechaActualizacion || '').localeCompare(a.fechaRescision || a.fechaActualizacion || ''));

    if (historial.length === 0) {
      histEl.innerHTML = '<div class="empty-state" style="padding:1.25rem 1rem;">No hay contratos rescindidos o finalizados en el historial.</div>';
    } else {
      histEl.innerHTML = historial.map(c => {
        const pagos = Array.isArray(c.pagosMensuales) ? c.pagosMensuales : [];
        const totalCobrado = pagos.reduce((s, pg) => s + (pg.monto || 0), 0);
        return `
          <div class="list-card">
            <div class="list-card-header">
              <div>
                <div class="list-card-title">${c.propNombre}${c.propArchivada ? ' <span class="badge-archived">(Archivado)</span>' : ''}</div>
                <div class="list-card-sub">Inquilino: ${c.inquilinoNombre || 'Sin nombre'}${c.inquilinoDni ? ' (' + c.inquilinoDni + ')' : ''}</div>
                <div class="list-card-sub">Vigencia: ${c.fechaInicioContrato ? formatFechaAR(c.fechaInicioContrato) : '-'} → ${c.fechaFinContrato ? formatFechaAR(c.fechaFinContrato) : '-'}</div>
              </div>
              <span class="status-badge status-cancelado">Rescindido</span>
            </div>
            <div class="profit-breakdown">
              <div class="profit-row"><span>Fecha rescisión:</span><strong>${formatFechaAR(c.fechaRescision)}</strong></div>
              <div class="profit-row"><span>Motivo:</span><span>${c.motivo || 'Sin especificar'}</span></div>
              ${c.nota ? `<div class="profit-row"><span>Nota:</span><span>${c.nota}</span></div>` : ''}
              <div class="profit-row net"><span>Total cobrado (${pagos.length} pagos):</span><span>${fmtMonto(totalCobrado)}</span></div>
            </div>
          </div>
        `;
      }).join('');
    }
  }
}

export function abrirModalRescindirContrato(propId) {
  const p = propertyService.getById(propId);
  if (!p || p.modalidad !== 'largo_plazo') return;
  clearFormErrors('form-rescindir-contrato');
  document.getElementById('resc-prop-id').value = p.id;
  const infoEl = document.getElementById('resc-info');
  if (infoEl) {
    infoEl.innerHTML = `<strong>${p.nombre}</strong> &bull; Inquilino: <strong>${p.inquilinoNombre || 'Sin asignar'}</strong><br>Inicio del contrato: ${p.fechaInicioContrato ? formatFechaAR(p.fechaInicioContrato) : '-'}`;
  }
  const fechaEl = document.getElementById('resc-fecha');
  if (fechaEl) fechaEl.value = toLocalISO();
  const motEl = document.getElementById('resc-motivo');
  if (motEl) motEl.value = 'Acuerdo mutuo';
  const notaEl = document.getElementById('resc-nota');
  if (notaEl) notaEl.value = '';
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
  document.getElementById('modal-rescindir-contrato').classList.add('open');
}

export function confirmarRescisionContrato(e) {
  e.preventDefault();
  clearFormErrors('form-rescindir-contrato');
  const propId = document.getElementById('resc-prop-id').value;
  const fechaRescision = document.getElementById('resc-fecha').value;
  const motivo = document.getElementById('resc-motivo').value;
  const nota = document.getElementById('resc-nota').value.trim();

  const p = propertyService.getById(propId);
  if (!p || p.modalidad !== 'largo_plazo') {
    cerrarModal('modal-rescindir-contrato');
    return;
  }

  if (!fechaRescision) {
    setFieldError('resc-fecha', 'Seleccioná la fecha efectiva de rescisión.');
    return;
  }
  if (p.fechaInicioContrato && fechaRescision < p.fechaInicioContrato) {
    setFieldError('resc-fecha', 'La fecha de rescisión no puede ser anterior al inicio del contrato.');
    return;
  }

  propertyService.rescindirContrato(propId, { fechaRescision, motivo, nota });
  cerrarModal('modal-rescindir-contrato');
  poblarSelectsPropiedades();
  renderContratosTab();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
  renderIfActive('finanzas', renderFinanzasModulo);
  mostrarAlerta(`El contrato de "${p.nombre}" fue rescindido y archivado en el historial. El alojamiento quedó nuevamente disponible.`, 'Contrato Rescindido');
}
