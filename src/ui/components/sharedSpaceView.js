import { AppState } from '../../state/appState.js';
import { cloudSyncService } from '../../cloud/cloudSyncService.js';
import {
  sharedSpaceService,
  SHARED_POLICY_PRESETS,
  DEFAULT_HOST_COMMITMENT
} from '../../shared/sharedSpaceService.js';
import { formatFechaAR } from '../../utils/dateUtils.js';
import { fmtMonto } from '../../utils/currencyUtils.js';
import { mostrarAlerta } from './modalManager.js';
import { renderReservas } from './rentalsView.js';
import { renderDashboard } from './dashboardView.js';
import { renderFinanzasModulo } from './financeTableView.js';

const MODAL_ID = 'modal-shared-space-dynamic';

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SS_WEEKDAYS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const SS_MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function fmtFechaLargaES(iso) {
  if (!iso) return '-';
  const parts = String(iso).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3) return iso;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const wd = SS_WEEKDAYS_ES[dt.getUTCDay()];
  const dd = String(parts[2]).padStart(2, '0');
  const mm = SS_MONTHS_ES[parts[1] - 1];
  return `${wd} ${dd} de ${mm} ${parts[0]}`;
}

function fmtDateTimeAR(iso) {
  if (!iso) return '-';
  try {
    const d = new Date(iso);
    return d.toLocaleString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (_) {
    return iso;
  }
}

function ensureModalContainer() {
  let overlay = document.getElementById(MODAL_ID);
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = MODAL_ID;
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="modal-box" style="max-width:640px; width:96%; max-height:90vh; overflow-y:auto;" id="${MODAL_ID}-box"></div>`;
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeSharedModal();
    });
    document.body.appendChild(overlay);
  }
  return {
    overlay,
    box: document.getElementById(`${MODAL_ID}-box`)
  };
}

function openSharedModal(html) {
  const { overlay, box } = ensureModalContainer();
  box.innerHTML = html;
  overlay.classList.add('open');
}

export function closeSharedModal() {
  const overlay = document.getElementById(MODAL_ID);
  if (overlay) overlay.classList.remove('open');
}

function svgIcon(type) {
  const paths = {
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    video: '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>'
  };
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-0.18em;flex-shrink:0;">${paths[type] || ''}</svg>`;
}

function statusBadgeHtml(status) {
  const map = {
    propuesta: { bg: 'rgba(245,158,11,0.16)', border: 'rgba(245,158,11,0.45)', color: 'var(--accent-warning)', label: 'Esperando acuerdo del huésped' },
    acordado: { bg: 'rgba(74,127,167,0.18)', border: 'rgba(74,127,167,0.45)', color: 'var(--text-main)', label: 'Condiciones aceptadas · Falta seña' },
    comprobante_enviado: { bg: 'rgba(74,127,167,0.22)', border: 'rgba(74,127,167,0.5)', color: 'var(--text-main)', label: 'Transferencia informada · Verificar banco' },
    confirmada: { bg: 'rgba(16,185,129,0.16)', border: 'rgba(16,185,129,0.45)', color: 'var(--accent-primary)', label: 'Confirmada · Seña acreditada' },
    cancelada: { bg: 'rgba(239,68,68,0.14)', border: 'rgba(239,68,68,0.4)', color: 'var(--accent-danger)', label: 'Cancelada / Revocada' },
    expirada: { bg: 'rgba(148,163,184,0.18)', border: 'rgba(148,163,184,0.4)', color: 'var(--text-muted)', label: 'Bloqueo vencido' },
    suspendida: { bg: 'rgba(239,68,68,0.18)', border: 'rgba(239,68,68,0.45)', color: 'var(--accent-danger)', label: 'Suspendida por revisión' }
  };
  const cfg = map[status] || map.propuesta;
  return `<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:0.78rem;font-weight:700;background:${cfg.bg};border:1px solid ${cfg.border};color:${cfg.color};">${cfg.label}</span>`;
}

// ============================================================================
// 1. VERIFICACIÓN PRIVADA DE PROPIEDAD (PARA ACTIVAR ESPACIO COMPARTIDO)
// ============================================================================
export async function abrirVerificacionPropiedad(propertyId, returnBookingId = null) {
  const prop = AppState.properties.find(p => p.id === propertyId);
  if (!prop) return;

  if (!cloudSyncService.getUser()) {
    mostrarAlerta(
      'Para verificar tu propiedad y generar Espacios Compartidos necesitás iniciar sesión en tu cuenta de RentaRent.',
      'Iniciá sesión en la nube'
    );
    return;
  }

  openSharedModal(`
    <div class="modal-header">
      <h3 class="modal-title">${svgIcon('shield')} Espacio Compartido · ${escHtml(prop.nombre)}</h3>
      <button class="modal-close" onclick="closeSharedModal()">&times;</button>
    </div>
    <div style="padding:1.2rem;text-align:center;color:var(--text-muted);font-size:0.9rem;">Consultando estado de verificación...</div>
  `);

  const res = await sharedSpaceService.getPropertyVerification(propertyId);
  if (!res.ok) {
    openSharedModal(`
      <div class="modal-header">
        <h3 class="modal-title">No se pudo consultar la verificación</h3>
        <button class="modal-close" onclick="closeSharedModal()">&times;</button>
      </div>
      <p style="font-size:0.88rem;color:var(--text-muted);margin-bottom:1rem;">${escHtml(res.message)}</p>
      <button class="btn btn-secondary btn-full" onclick="closeSharedModal()">Cerrar</button>
    `);
    return;
  }

  const v = res.verification;

  // Estado: Pendiente de revisión
  if (v && v.status === 'pending') {
    openSharedModal(`
      <div class="modal-header">
        <h3 class="modal-title">${svgIcon('clock')} Verificación en revisión</h3>
        <button class="modal-close" onclick="closeSharedModal()">&times;</button>
      </div>
      <div class="surface-panel" style="padding:1rem;margin-bottom:1rem;font-size:0.88rem;line-height:1.5;">
        <div style="font-weight:700;color:#fbbf24;margin-bottom:0.4rem;">Recibimos tu solicitud para ${escHtml(prop.nombre)}</div>
        <div style="color:var(--text-muted);">
          Revisamos el video privado y la titularidad de tu cuenta en el día. Apenas se apruebe, el video se elimina automáticamente y vas a poder crear Espacios Compartidos en un toque.
        </div>
        <div style="margin-top:0.7rem;font-size:0.8rem;color:var(--text-muted);">
          Titular declarado: <strong style="color:var(--text-main);">${escHtml(v.owner_full_name)}</strong> · Alias/CBU: <strong style="color:var(--text-main);">${escHtml(v.bank_alias_or_cbu)}</strong>
        </div>
      </div>
      <button class="btn btn-primary btn-full" onclick="closeSharedModal()">Entendido</button>
    `);
    return;
  }

  // Estado: Suspendida
  if (v && v.status === 'suspended') {
    openSharedModal(`
      <div class="modal-header">
        <h3 class="modal-title">Propiedad en revisión de seguridad</h3>
        <button class="modal-close" onclick="closeSharedModal()">&times;</button>
      </div>
      <p style="font-size:0.88rem;color:var(--text-muted);margin-bottom:1rem;">
        Los Espacios Compartidos de este alojamiento fueron suspendidos preventivamente. Contactá a soporte de RentaRent para revisar el caso.
      </p>
      <button class="btn btn-secondary btn-full" onclick="closeSharedModal()">Cerrar</button>
    `);
    return;
  }

  const dailyCode = (v && v.verification_code) || sharedSpaceService.generateDailyVerificationCode();
  const isApproved = v && v.status === 'approved';
  const defaultPreset = (v && v.default_policy_preset) || 'moderada';
  const defaultPolicyText = (v && v.default_cancellation_policy) || SHARED_POLICY_PRESETS[defaultPreset]?.text || SHARED_POLICY_PRESETS.moderada.text;

  openSharedModal(`
    <div class="modal-header">
      <h3 class="modal-title">${svgIcon('shield')} ${isApproved ? 'Datos de Espacio Compartido' : 'Activar Espacio Compartido'}</h3>
      <button class="modal-close" onclick="closeSharedModal()">&times;</button>
    </div>

    ${isApproved ? `
      <div class="surface-panel" style="padding:0.8rem 1rem;margin-bottom:1rem;border-left:3px solid var(--accent-primary);font-size:0.83rem;color:var(--text-muted);">
        <strong style="color:#34d399;">Propiedad verificada</strong> el ${formatFechaAR((v.verified_at || '').slice(0, 10))}.
        Si modificás el titular o el Alias/CBU, se solicitará una nueva validación rápida para proteger a tus huéspedes.
      </div>
    ` : ''}

    ${v && v.status === 'rejected' ? `
      <div class="surface-panel" style="padding:0.8rem 1rem;margin-bottom:1rem;border-left:3px solid var(--accent-danger);font-size:0.83rem;color:#fca5a5;">
        <strong>Revisión anterior observada:</strong> ${escHtml(v.rejection_reason || 'Corregí los datos y volvé a enviar el video.')}
      </div>
    ` : ''}

    <form id="form-prop-verification" style="display:flex;flex-direction:column;gap:0.85rem;">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0.75rem;">
        <div class="form-group" style="margin:0;">
          <label class="form-label">Nombre y apellido real del titular *</label>
          <input type="text" id="verif-owner-name" class="form-input" required value="${escHtml(v?.owner_full_name || '')}" placeholder="Ej. Martín Sosa" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">CUIT / CUIL *</label>
          <input type="text" id="verif-owner-cuit" class="form-input" required value="${escHtml(v?.owner_cuit || '')}" placeholder="Ej. 20-31458921-4" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">WhatsApp de contacto *</label>
          <input type="tel" id="verif-owner-wa" class="form-input" required value="${escHtml(v?.owner_whatsapp || '')}" placeholder="Ej. +54 9 223 512-3456" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Banco o billetera *</label>
          <input type="text" id="verif-bank-name" class="form-input" required value="${escHtml(v?.bank_name || '')}" placeholder="Ej. Banco Galicia / Mercado Pago" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Alias o CBU (a tu nombre) *</label>
          <input type="text" id="verif-bank-alias" class="form-input" required value="${escHtml(v?.bank_alias_or_cbu || '')}" placeholder="Ej. nombre.apellido.depto" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Zona pública visible</label>
          <input type="text" id="verif-location" class="form-input" value="${escHtml(v?.public_location_label || prop.direccion || '')}" placeholder="Ej. Mar del Plata · Playa Grande" />
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0.75rem;">
        <div class="form-group" style="margin:0;">
          <label class="form-label">Link de Google Maps (opcional)</label>
          <input type="url" id="verif-maps" class="form-input" value="${escHtml(v?.google_maps_url || '')}" placeholder="https://maps.google.com/..." />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Instagram / Red social (opcional)</label>
          <input type="text" id="verif-social" class="form-input" value="${escHtml(v?.social_handle || '')}" placeholder="Ej. @mi.alojamiento" />
        </div>
      </div>

      <div class="surface-panel" style="padding:0.85rem;display:flex;flex-direction:column;gap:0.6rem;">
        <div style="font-size:0.82rem;font-weight:700;color:var(--text-main);">Regla base de cancelación (elegí en 1 toque)</div>
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap;" id="verif-preset-btns">
          ${Object.entries(SHARED_POLICY_PRESETS).map(([key, item]) => `
            <button type="button" class="btn btn-sm ${defaultPreset === key ? 'btn-primary' : 'btn-secondary'}" data-preset="${key}">
              ${escHtml(item.label)}
            </button>
          `).join('')}
        </div>
        <textarea id="verif-policy-text" class="form-input" rows="2" style="font-size:0.82rem;">${escHtml(defaultPolicyText)}</textarea>
      </div>

      ${!isApproved ? `
        <div class="surface-panel" style="padding:0.9rem;display:flex;flex-direction:column;gap:0.65rem;border:1px dashed rgba(255,198,79,0.5);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:0.84rem;font-weight:700;color:var(--text-main);">${svgIcon('video')} Video privado de verificación (20 seg)</span>
            <span style="font-size:0.82rem;font-weight:900;color:#ffd470;letter-spacing:0.06em;">Código: ${escHtml(dailyCode)}</span>
          </div>
          <div style="font-size:0.8rem;color:var(--text-muted);line-height:1.45;">
            1) Grabá en una sola toma entrando al alojamiento · 2) Decí en voz alta <strong>${escHtml(dailyCode)}</strong> · 3) Mostrá tu rostro 2 segundos.
            <br/><strong style="color:#6ee7b7;">Es 100% privado y se elimina automáticamente al aprobar.</strong>
          </div>
          <input type="file" id="verif-video-file" accept="video/*" capture="environment" class="form-input" style="padding:0.55rem;" required />
        </div>

        <div style="display:flex;flex-direction:column;gap:0.4rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <span style="font-size:0.8rem;font-weight:700;color:var(--text-main);">Política del sitio y Protección de datos</span>
            <span id="verif-scroll-hint" style="font-size:0.74rem;color:#fbbf24;font-weight:600;">Deslizá hasta el final para aceptar</span>
          </div>
          <div id="verif-policy-scroll" style="background:var(--bg-input);border:1px solid var(--border-strong);border-radius:10px;padding:0.9rem;max-height:165px;overflow-y:auto;font-size:0.82rem;color:var(--text-main);line-height:1.55;">
            <p style="margin-bottom:0.55rem;"><strong>1. Alcance:</strong> RentaRent ofrece un espacio compartido de registro y transparencia para acuerdos directos. No intermedia pagos ni cobra comisiones.</p>
            <p style="margin-bottom:0.55rem;"><strong>2. Verificación privada:</strong> El video y la titularidad bancaria se usan solo para validación interna y el video se elimina al aprobar la propiedad.</p>
            <p style="margin-bottom:0.7rem;"><strong>3. Veracidad y datos:</strong> Declarás que los datos del alojamiento y la cuenta son reales. Podés solicitar la eliminación de tu cuenta y datos en cualquier momento.</p>
            <label style="display:flex;align-items:flex-start;gap:8px;padding-top:0.6rem;border-top:1px dashed var(--border-strong);opacity:0.55;cursor:pointer;" id="verif-policy-chk-wrap">
              <input type="checkbox" id="verif-policy-chk" disabled style="margin-top:2px;" />
              <span style="color:var(--text-main);font-weight:700;">Leí y acepto la Política del sitio y Protección de datos.</span>
            </label>
          </div>
        </div>
      ` : ''}

      <div id="verif-error-msg" style="display:none;color:#fca5a5;font-size:0.82rem;font-weight:600;"></div>

      <div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:0.25rem;">
        <button type="button" class="btn btn-secondary" onclick="closeSharedModal()">Cancelar</button>
        <button type="submit" class="btn btn-primary" id="verif-submit-btn" ${!isApproved ? 'disabled' : ''}>
          ${isApproved ? 'Guardar cambios' : 'Enviar verificación privada'}
        </button>
      </div>
    </form>
  `);

  let selectedPreset = defaultPreset;
  const presetWrap = document.getElementById('verif-preset-btns');
  if (presetWrap) {
    presetWrap.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-preset]');
      if (!btn) return;
      selectedPreset = btn.dataset.preset;
      presetWrap.querySelectorAll('button').forEach(b => {
        b.className = `btn btn-sm ${b.dataset.preset === selectedPreset ? 'btn-primary' : 'btn-secondary'}`;
      });
      const ta = document.getElementById('verif-policy-text');
      if (ta && SHARED_POLICY_PRESETS[selectedPreset]) {
        ta.value = SHARED_POLICY_PRESETS[selectedPreset].text;
      }
    });
  }

  const scrollBox = document.getElementById('verif-policy-scroll');
  const policyChk = document.getElementById('verif-policy-chk');
  const submitBtn = document.getElementById('verif-submit-btn');
  if (scrollBox && policyChk && submitBtn) {
    scrollBox.addEventListener('scroll', () => {
      if (scrollBox.scrollTop + scrollBox.clientHeight >= scrollBox.scrollHeight - 10) {
        policyChk.disabled = false;
        const wrap = document.getElementById('verif-policy-chk-wrap');
        if (wrap) wrap.style.opacity = '1';
        const hint = document.getElementById('verif-scroll-hint');
        if (hint) {
          hint.textContent = 'Lectura completa · Marcá la casilla';
          hint.style.color = '#34d399';
        }
      }
    });
    policyChk.addEventListener('change', () => {
      submitBtn.disabled = !policyChk.checked;
    });
  }

  const form = document.getElementById('form-prop-verification');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const errEl = document.getElementById('verif-error-msg');
    errEl.style.display = 'none';
    submitBtn.disabled = true;
    const prevText = submitBtn.textContent;
    submitBtn.textContent = 'Enviando...';

    try {
      let videoPath = v?.verification_video_path || null;
      if (!isApproved) {
        const fileInp = document.getElementById('verif-video-file');
        const file = fileInp?.files?.[0];
        if (!file) {
          throw new Error('Grabá o seleccioná el video corto de verificación.');
        }
        submitBtn.textContent = 'Subiendo video privado...';
        const upRes = await sharedSpaceService.uploadVerificationVideo(propertyId, file);
        if (!upRes.ok) throw new Error(upRes.message);
        videoPath = upRes.path;
      }

      submitBtn.textContent = 'Guardando solicitud...';
      const saveRes = await sharedSpaceService.submitPropertyVerification(propertyId, {
        ownerFullName: document.getElementById('verif-owner-name').value,
        ownerCuit: document.getElementById('verif-owner-cuit').value,
        ownerWhatsapp: document.getElementById('verif-owner-wa').value,
        bankName: document.getElementById('verif-bank-name').value,
        bankAliasOrCbu: document.getElementById('verif-bank-alias').value,
        publicLocationLabel: document.getElementById('verif-location').value,
        googleMapsUrl: document.getElementById('verif-maps').value,
        socialHandle: document.getElementById('verif-social').value,
        defaultPolicyPreset: selectedPreset,
        defaultCancellationPolicy: document.getElementById('verif-policy-text').value,
        verificationCode: dailyCode,
        verificationVideoPath: videoPath
      });

      if (!saveRes.ok) throw new Error(saveRes.message);

      if (returnBookingId && saveRes.verification?.status === 'approved') {
        abrirEspacioCompartido(returnBookingId);
      } else {
        abrirVerificacionPropiedad(propertyId);
      }
    } catch (err) {
      errEl.textContent = err.message || 'No se pudo completar el envío.';
      errEl.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = prevText;
    }
  });
}

// ============================================================================
// 2. PLANILLA Y GESTIÓN DEL ESPACIO COMPARTIDO POR RESERVA
// ============================================================================
export async function abrirEspacioCompartido(bookingId) {
  const booking = AppState.bookings.find(b => b.id === bookingId);
  if (!booking) return;
  const prop = AppState.properties.find(p => p.id === booking.propertyId);
  if (!prop) return;

  if (!cloudSyncService.getUser()) {
    mostrarAlerta(
      'Para generar un enlace de Espacio Compartido para tu huésped necesitás tener sesión iniciada en la nube.',
      'Iniciá sesión en la nube'
    );
    return;
  }

  openSharedModal(`
    <div class="modal-header">
      <h3 class="modal-title">${svgIcon('link')} Espacio Compartido</h3>
      <button class="modal-close" onclick="closeSharedModal()">&times;</button>
    </div>
    <div style="padding:1.2rem;text-align:center;color:var(--text-muted);font-size:0.9rem;">Cargando Espacio Compartido...</div>
  `);

  const [verifRes, spaceRes] = await Promise.all([
    sharedSpaceService.getPropertyVerification(prop.id),
    sharedSpaceService.getSharedSpaceByBooking(booking.id)
  ]);

  if (!verifRes.ok) {
    mostrarAlerta(verifRes.message, 'Error');
    closeSharedModal();
    return;
  }

  const verif = verifRes.verification;

  // Si la propiedad todavía no está aprobada, guiar al propietario en 1 clic
  if (!verif || verif.status !== 'approved') {
    const isPending = verif && verif.status === 'pending';
    openSharedModal(`
      <div class="modal-header">
        <h3 class="modal-title">${svgIcon('shield')} Verificación requerida</h3>
        <button class="modal-close" onclick="closeSharedModal()">&times;</button>
      </div>
      <div class="surface-panel" style="padding:1rem;margin-bottom:1rem;font-size:0.88rem;line-height:1.5;color:var(--text-muted);">
        ${isPending
          ? `<strong style="color:#fbbf24;">${escHtml(prop.nombre)} está en revisión.</strong><br/>Apenas aprobemos tu video privado vas a poder generar Espacios Compartidos para todas sus reservas directas.`
          : `<strong style="color:var(--text-main);">Activá el Espacio Compartido para ${escHtml(prop.nombre)} (1 sola vez).</strong><br/>Para que el huésped confíe en el enlace, primero validamos la titularidad bancaria y un video privado de 20 segundos.`}
      </div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn btn-secondary" onclick="closeSharedModal()">Cerrar</button>
        ${!isPending ? `<button class="btn btn-primary" onclick="abrirVerificacionPropiedad('${prop.id}','${booking.id}')">Activar y verificar ahora →</button>` : ''}
      </div>
    `);
    return;
  }

  // Si ya existe el Espacio Compartido, mostrar estado en vivo + WhatsApp + confirmación de seña
  if (spaceRes.ok && spaceRes.space) {
    await renderExistingSpaceModal(spaceRes.space, booking, prop);
    return;
  }

  // Si todavía no existe, mostrar la planilla precargada para crearlo en 1 paso
  const totalDefault = Number(booking.costoTotal || booking.importeCobrado || 0);
  const pct = Number(verif.default_deposit_pct || 30);
  const depositDefault = totalDefault > 0 ? Math.round((totalDefault * pct) / 100) : 0;
  const policyText = verif.default_cancellation_policy || SHARED_POLICY_PRESETS.moderada.text;

  openSharedModal(`
    <div class="modal-header">
      <h3 class="modal-title">${svgIcon('link')} Crear Espacio Compartido</h3>
      <button class="modal-close" onclick="closeSharedModal()">&times;</button>
    </div>

    <div class="surface-panel" style="padding:0.8rem 1rem;margin-bottom:0.9rem;font-size:0.84rem;">
      <strong style="color:var(--text-main);">${escHtml(prop.nombre)}</strong> · ${escHtml(booking.huesped || 'Huésped')}
      <div style="color:var(--text-muted);margin-top:2px;">${fmtFechaLargaES(booking.fechaEntrada)} al ${fmtFechaLargaES(booking.fechaSalida)}</div>
    </div>

    <form id="form-create-shared-space" style="display:flex;flex-direction:column;gap:0.8rem;">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.7rem;">
        <div class="form-group" style="margin:0;">
          <label class="form-label">Moneda</label>
          <select id="ss-currency" class="form-input">
            <option value="ARS" selected>Pesos (ARS)</option>
            <option value="USD">Dólares (USD)</option>
          </select>
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Total acordado *</label>
          <input type="number" id="ss-total" class="form-input" min="0" step="any" required value="${totalDefault}" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Seña para confirmar *</label>
          <input type="number" id="ss-deposit" class="form-input" min="0" step="any" required value="${depositDefault}" />
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.7rem;">
        <div class="form-group" style="margin:0;">
          <label class="form-label">Check-in (hora)</label>
          <input type="time" id="ss-checkin" class="form-input" value="15:00" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Check-out (hora)</label>
          <input type="time" id="ss-checkout" class="form-input" value="10:00" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Bloqueo temporal</label>
          <select id="ss-lock-hours" class="form-input">
            <option value="12">12 horas</option>
            <option value="24" selected>24 horas</option>
            <option value="48">48 horas</option>
          </select>
        </div>
      </div>

      <div class="form-group" style="margin:0;">
        <label class="form-label">Incluido (separado por coma)</label>
        <input type="text" id="ss-included" class="form-input" placeholder="Ej. Ropa blanca, Wi-Fi, Cochera, Limpieza final" />
      </div>

      <div class="form-group" style="margin:0;">
        <label class="form-label">No incluido / Restricciones (opcional)</label>
        <input type="text" id="ss-excluded" class="form-input" placeholder="Ej. No se admiten mascotas" />
      </div>

      <div class="form-group" style="margin:0;">
        <label class="form-label">Regla de cancelación y no presentado</label>
        <textarea id="ss-policy" class="form-input" rows="2" style="font-size:0.82rem;">${escHtml(policyText)}</textarea>
      </div>

      <div id="ss-create-err" style="display:none;color:#fca5a5;font-size:0.82rem;font-weight:600;"></div>

      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button type="button" class="btn btn-secondary" onclick="closeSharedModal()">Cancelar</button>
        <button type="submit" class="btn btn-primary" id="ss-create-btn">Generar Espacio Compartido</button>
      </div>
    </form>
  `);

  document.getElementById('form-create-shared-space').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = document.getElementById('ss-create-btn');
    const errEl = document.getElementById('ss-create-err');
    errEl.style.display = 'none';
    btn.disabled = true;
    btn.textContent = 'Generando enlace...';

    const splitCsv = (str) => String(str || '').split(',').map(s => s.trim()).filter(Boolean);

    const res = await sharedSpaceService.createSharedSpace(booking, {
      currency: document.getElementById('ss-currency').value,
      totalAmount: Number(document.getElementById('ss-total').value) || 0,
      depositAmount: Number(document.getElementById('ss-deposit').value) || 0,
      checkInTime: document.getElementById('ss-checkin').value || '15:00',
      checkOutTime: document.getElementById('ss-checkout').value || '10:00',
      lockHours: Number(document.getElementById('ss-lock-hours').value) || 24,
      includedItems: splitCsv(document.getElementById('ss-included').value),
      excludedItems: splitCsv(document.getElementById('ss-excluded').value),
      cancellationPolicy: document.getElementById('ss-policy').value,
      hostCommitment: DEFAULT_HOST_COMMITMENT
    });

    if (!res.ok) {
      errEl.textContent = res.message || 'No se pudo crear el Espacio Compartido.';
      errEl.style.display = 'block';
      btn.disabled = false;
      btn.textContent = 'Generar Espacio Compartido';
      return;
    }

    await renderExistingSpaceModal(res.space, booking, prop);
  });
}

async function renderExistingSpaceModal(space, booking, prop) {
  const shareUrl = sharedSpaceService.buildShareUrl(space.share_token);
  const waUrl = sharedSpaceService.buildWhatsAppShareUrl(space, prop.nombre, space.guest_name);
  const proofUrl = space.proof_storage_path
    ? await sharedSpaceService.getProofSignedUrl(space.proof_storage_path)
    : null;

  const events = Array.isArray(space.events) ? space.events : [];
  const cur = space.currency === 'USD' ? 'USD ' : '$';

  openSharedModal(`
    <div class="modal-header">
      <h3 class="modal-title">${svgIcon('link')} Espacio Compartido ${escHtml(space.code)}</h3>
      <button class="modal-close" onclick="closeSharedModal()">&times;</button>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.85rem;">
      <div>
        <div style="font-weight:700;color:var(--text-main);">${escHtml(prop.nombre)} · ${escHtml(space.guest_name || booking.huesped)}</div>
        <div style="font-size:0.82rem;color:var(--text-muted);">${fmtFechaLargaES(booking.fechaEntrada)} al ${fmtFechaLargaES(booking.fechaSalida)}</div>
      </div>
      ${statusBadgeHtml(space.status)}
    </div>

    <div class="surface-panel" style="padding:0.85rem;margin-bottom:0.85rem;display:grid;grid-template-columns:repeat(3,1fr);gap:0.6rem;text-align:center;">
      <div>
        <div style="font-size:0.74rem;color:var(--text-muted);">Total</div>
        <div style="font-weight:800;color:var(--text-main);">${cur}${Number(space.total_amount || 0).toLocaleString('es-AR')}</div>
      </div>
      <div>
        <div style="font-size:0.74rem;color:var(--text-muted);">Seña</div>
        <div style="font-weight:800;color:${space.status === 'confirmada' ? 'var(--accent-primary)' : 'var(--accent-warning)'};">${cur}${Number(space.deposit_amount || 0).toLocaleString('es-AR')}</div>
      </div>
      <div>
        <div style="font-size:0.74rem;color:var(--text-muted);">Saldo</div>
        <div style="font-weight:800;color:var(--text-main);">${cur}${Number(space.balance_amount || 0).toLocaleString('es-AR')}</div>
      </div>
    </div>

    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.9rem;">
      <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-primary btn-sm" style="flex:1;">
        ${svgIcon('send')} Enviar por WhatsApp
      </a>
      <button type="button" class="btn btn-secondary btn-sm" id="ss-copy-link-btn">
        ${svgIcon('link')} Copiar enlace
      </button>
      <a href="${escHtml(shareUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">
        Ver como huésped
      </a>
    </div>

    ${(space.status === 'comprobante_enviado' || space.status === 'acordado') ? `
      <div class="surface-panel" style="padding:0.9rem;margin-bottom:0.9rem;border:1px solid var(--accent-primary);display:flex;flex-direction:column;gap:0.65rem;">
        <div style="font-weight:700;color:var(--text-main);font-size:0.88rem;">
          ${space.status === 'comprobante_enviado'
            ? (space.proof_filename ? 'Comprobante cargado por el huésped' : 'El huésped avisó que ya transfirió la seña')
            : 'Acuerdo aceptado · Pendiente de acreditación de seña'}
        </div>
        <div style="font-size:0.8rem;color:var(--text-muted);">
          ${space.proof_filename ? `Archivo: <strong style="color:var(--text-main);">${escHtml(space.proof_filename)}</strong> · ` : ''}
          Verificá siempre en tu banco o billetera que el dinero impactó antes de confirmar.
        </div>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          ${proofUrl ? `<a href="${escHtml(proofUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Ver comprobante</a>` : ''}
          <button type="button" class="btn btn-primary btn-sm" id="ss-confirm-deposit-btn">
            ${svgIcon('check')} Confirmar que recibí la seña
          </button>
          ${space.status === 'comprobante_enviado' ? `
            <button type="button" class="btn btn-danger btn-sm" id="ss-reject-deposit-btn">
              No recibí el dinero
            </button>
          ` : ''}
        </div>
      </div>
    ` : ''}

    ${space.status === 'confirmada' ? `
      <div class="surface-panel" style="padding:0.85rem;margin-bottom:0.9rem;border-left:4px solid var(--accent-primary);font-size:0.85rem;color:var(--text-main);">
        <strong style="color:var(--accent-primary);">Reserva confirmada.</strong> La seña fue acreditada y el huésped ya tiene su constancia compartida en el enlace.
      </div>
    ` : ''}

    <div class="surface-panel" style="padding:0.85rem;margin-bottom:0.9rem;">
      <div style="font-size:0.82rem;font-weight:700;color:var(--text-main);margin-bottom:0.45rem;">Historial compartido</div>
      <div style="display:flex;flex-direction:column;gap:0.35rem;font-size:0.78rem;color:var(--text-muted);">
        ${events.map(ev => `<div>• <strong>${fmtDateTimeAR(ev.at)}</strong> — ${escHtml(ev.label)}</div>`).join('')}
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
      ${space.status !== 'cancelada' && space.status !== 'confirmada'
        ? `<button type="button" class="btn btn-danger btn-sm" id="ss-revoke-btn">Revocar enlace</button>`
        : '<span></span>'}
      <button type="button" class="btn btn-secondary btn-sm" onclick="closeSharedModal()">Cerrar</button>
    </div>
  `);

  const copyBtn = document.getElementById('ss-copy-link-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(shareUrl);
        copyBtn.textContent = 'Enlace copiado';
        setTimeout(() => { copyBtn.innerHTML = `${svgIcon('link')} Copiar enlace`; }, 2000);
      } catch (_) {
        mostrarAlerta(shareUrl, 'Enlace del Espacio Compartido');
      }
    });
  }

  const confirmBtn = document.getElementById('ss-confirm-deposit-btn');
  if (confirmBtn) {
    confirmBtn.addEventListener('click', async () => {
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Confirmando...';
      const upd = await sharedSpaceService.confirmDepositReceived(space, booking);
      if (!upd.ok) {
        mostrarAlerta(upd.message, 'No se pudo confirmar');
        confirmBtn.disabled = false;
        confirmBtn.innerHTML = `${svgIcon('check')} Confirmar que recibí la seña`;
        return;
      }
      renderReservas();
      renderDashboard();
      renderFinanzasModulo();
      await renderExistingSpaceModal(upd.space, AppState.bookings.find(b => b.id === booking.id) || booking, prop);
    });
  }

  const rejectBtn = document.getElementById('ss-reject-deposit-btn');
  if (rejectBtn) {
    rejectBtn.addEventListener('click', async () => {
      rejectBtn.disabled = true;
      rejectBtn.textContent = 'Actualizando...';
      const rej = await sharedSpaceService.rejectDepositProof(space);
      if (!rej.ok) {
        mostrarAlerta(rej.message, 'Error');
        rejectBtn.disabled = false;
        rejectBtn.textContent = 'No recibí el dinero';
        return;
      }
      await renderExistingSpaceModal(rej.space, booking, prop);
    });
  }

  const revokeBtn = document.getElementById('ss-revoke-btn');
  if (revokeBtn) {
    revokeBtn.addEventListener('click', async () => {
      revokeBtn.disabled = true;
      const rev = await sharedSpaceService.revokeSharedSpace(space.id);
      if (!rev.ok) {
        mostrarAlerta(rev.message, 'Error');
        revokeBtn.disabled = false;
        return;
      }
      closeSharedModal();
    });
  }
}

// ============================================================================
// 3. MODAL PLAN ANUAL MULTI-PROPIEDAD (2 O MÁS ALOJAMIENTOS)
// ============================================================================
export function abrirModalPlanAnual(currentCount = 1, maxAllowed = 1, userEmail = '') {
  const emailSubject = encodeURIComponent('Activar Plan Anual Multi-Propiedad en RentaRent');
  const emailBody = encodeURIComponent(
    `Hola, quiero activar el Plan Anual Multi-Propiedad en RentaRent.\n` +
    `Cuenta: ${userEmail || '(indicar correo de cuenta)'}\n` +
    `Plan de interés: Propietario (USD 39/año) / Administrador (USD 99/año)`
  );
  const mailtoHref = `mailto:danielsosa15@hotmail.com?subject=${emailSubject}&body=${emailBody}`;

  openSharedModal(`
    <div class="modal-header">
      <h3 class="modal-title">${svgIcon('shield')} Plan Anual Multi-Propiedad</h3>
      <button class="modal-close" onclick="closeSharedModal()">&times;</button>
    </div>

    <p style="font-size:0.88rem;color:var(--text-muted);line-height:1.5;margin-bottom:0.9rem;">
      Tu primera propiedad en <strong style="color:var(--text-main);">RentaRent</strong> es gratis y sin comisiones.
      Actualmente tenés <strong style="color:var(--text-main);">${currentCount} alojamiento(s)</strong> (límite actual: ${maxAllowed}).
      Para administrar <strong style="color:var(--text-main);">2 o más propiedades</strong> en la misma cuenta, elegí un abono anual:
    </p>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:0.75rem;margin-bottom:0.9rem;">
      <div class="surface-panel" style="padding:0.95rem;border:1.5px solid var(--accent-primary);">
        <div style="font-size:0.74rem;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:var(--accent-primary);">Plan Propietario</div>
        <div style="font-size:1.3rem;font-weight:900;color:var(--text-main);margin:4px 0;">USD 39 <span style="font-size:0.78rem;font-weight:600;color:var(--text-muted);">/ año</span></div>
        <div style="font-size:0.8rem;color:var(--text-muted);line-height:1.4;">Hasta <strong>5 propiedades</strong> · Espacios Compartidos, iCal y contabilidad completa.</div>
      </div>
      <div class="surface-panel" style="padding:0.95rem;">
        <div style="font-size:0.74rem;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:var(--accent-primary);">Plan Administrador</div>
        <div style="font-size:1.3rem;font-weight:900;color:var(--text-main);margin:4px 0;">USD 99 <span style="font-size:0.78rem;font-weight:600;color:var(--text-muted);">/ año</span></div>
        <div style="font-size:0.8rem;color:var(--text-muted);line-height:1.4;">Hasta <strong>20 propiedades</strong> · Ideal para gestores e inmobiliarias.</div>
      </div>
    </div>

    <div class="surface-panel" style="padding:0.85rem;margin-bottom:0.9rem;font-size:0.82rem;color:var(--text-main);display:flex;flex-direction:column;gap:0.45rem;">
      <div>${svgIcon('check')} <strong>0% de comisión</strong> en reservas directas y Espacios Compartidos verificados.</div>
      <div>${svgIcon('check')} <strong>1 solo pago anual</strong> (en dólares o equivalente en pesos por transferencia / Mercado Pago).</div>
    </div>

    <div style="font-size:0.8rem;color:var(--text-muted);border-left:3px solid var(--accent-primary);padding-left:0.7rem;margin-bottom:1rem;line-height:1.45;">
      Tu alojamiento actual, sus reservas y tus Espacios Compartidos siguen funcionando normalmente sin cambios.
    </div>

    <div style="display:flex;flex-direction:column;gap:0.55rem;">
      <a href="${mailtoHref}" class="btn btn-primary btn-full" style="text-decoration:none;">
        ${svgIcon('send')} Solicitar activación del Plan Anual
      </a>
      <button type="button" class="btn btn-secondary btn-full" onclick="closeSharedModal()">
        Seguir gratis con mi propiedad actual
      </button>
    </div>
  `);
}
