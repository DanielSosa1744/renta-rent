import { STORAGE_KEYS, TRIAL_DAYS } from '../../config/constants.js';
import { storageService } from '../../storage/storageService.js';

let deferredInstallPrompt = null;

function isPwaInstalled() {
  return (
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true ||
    document.referrer.includes('android-app://')
  );
}

function dismissPwaPrompt() {
  try { sessionStorage.setItem('rr_pwa_prompt_dismissed', '1'); } catch (_) {}
  const existing = document.getElementById('pwa-install-prompt-overlay');
  if (existing) existing.remove();
}

function mostrarPromptInstalacionPWA(force = false) {
  if (isPwaInstalled()) return;
  if (!force) {
    try {
      if (sessionStorage.getItem('rr_pwa_prompt_dismissed') === '1') return;
    } catch (_) {}
  }
  if (document.getElementById('cr-license-overlay')) return;

  const promptEvt = deferredInstallPrompt || window.__deferredInstallPrompt;
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isMobile = /Android|iPhone|iPad|iPod|MiuiBrowser|XiaoMi/i.test(ua);
  if (!promptEvt && !isMobile && !force) return;

  const existing = document.getElementById('pwa-install-prompt-overlay');
  if (existing) {
    if (promptEvt && !existing.dataset.hasNativePrompt) {
      existing.remove();
    } else {
      return;
    }
  }

  const overlay = document.createElement('div');
  overlay.id = 'pwa-install-prompt-overlay';
  if (promptEvt) overlay.dataset.hasNativePrompt = '1';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99990;background:rgba(10,25,49,0.78);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:20px;';

  const bodyHtml = promptEvt
    ? `
      <p style="color:#B3CFE5;font-size:0.9rem;line-height:1.45;margin-bottom:18px;">
        Instalá <strong>RentaRent</strong> en tu dispositivo para acceder más rápido, usarla en pantalla completa y tenerla siempre a mano.
      </p>
      <button type="button" id="pwa-prompt-install-btn" style="width:100%;padding:12px 16px;border-radius:12px;border:none;background:#10b981;color:#fff;font-size:0.95rem;font-weight:700;cursor:pointer;margin-bottom:8px;">Instalar aplicación</button>
      <button type="button" id="pwa-prompt-later-btn" style="width:100%;padding:10px 16px;border-radius:12px;border:1px solid rgba(179,207,229,0.25);background:transparent;color:#B3CFE5;font-size:0.85rem;cursor:pointer;">Ahora no</button>
    `
    : `
      <p style="color:#B3CFE5;font-size:0.86rem;line-height:1.5;margin-bottom:16px;text-align:left;">
        Para instalar <strong>RentaRent</strong> en tu dispositivo:<br><br>
        ${isIOS
          ? '• En <strong>Safari (iPhone/iPad)</strong>: tocá el botón <strong>Compartir</strong> y elegí <strong>"Agregar a pantalla de inicio"</strong>.'
          : '• En <strong>Chrome (Android / Xiaomi)</strong>: tocá el menú <strong>⋮</strong> → <strong>"Instalar aplicación"</strong> (o <em>"Agregar a la pantalla principal"</em>).<br>• En <strong>Navegador Mi (MIUI)</strong>: tocá <strong>☰</strong> → <strong>"Agregar a pantalla de inicio"</strong>.<br><span style="display:block;margin-top:8px;font-size:0.78rem;opacity:0.9;">Tip MIUI: si no crea el ícono, habilitá <strong>"Accesos directos de pantalla de inicio"</strong> en los permisos de tu navegador.</span>'}
      </p>
      <button type="button" id="pwa-prompt-later-btn" style="width:100%;padding:11px 16px;border-radius:12px;border:none;background:#4A7FA7;color:#fff;font-size:0.9rem;font-weight:700;cursor:pointer;">Entendido</button>
    `;

  overlay.innerHTML = `
    <div style="background:#1A3D63;border:1px solid rgba(179,207,229,0.24);border-radius:20px;padding:24px 22px;max-width:360px;width:100%;text-align:center;box-shadow:0 18px 40px rgba(0,0,0,0.5);">
      <img src="./icon-192.png" alt="RentaRent" style="width:60px;height:60px;border-radius:14px;margin:0 auto 12px;display:block;box-shadow:0 6px 16px rgba(0,0,0,0.35);" />
      <h2 style="color:#F6FAFD;font-size:1.2rem;margin:0 0 8px;font-weight:800;">Instalar RentaRent</h2>
      ${bodyHtml}
    </div>
  `;

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) dismissPwaPrompt();
  });

  document.body.appendChild(overlay);

  const laterBtn = document.getElementById('pwa-prompt-later-btn');
  if (laterBtn) laterBtn.addEventListener('click', dismissPwaPrompt);

  const installBtn = document.getElementById('pwa-prompt-install-btn');
  if (installBtn && promptEvt) {
    installBtn.addEventListener('click', () => {
      promptEvt.prompt();
      promptEvt.userChoice.then((choice) => {
        deferredInstallPrompt = null;
        window.__deferredInstallPrompt = null;
        if (choice && choice.outcome === 'accepted') {
          const headerBtn = document.getElementById('install-pwa-btn');
          if (headerBtn) headerBtn.style.display = 'none';
          const el = document.getElementById('pwa-install-prompt-overlay');
          if (el) el.remove();
        } else {
          dismissPwaPrompt();
        }
      }).catch(() => {
        dismissPwaPrompt();
      });
    });
  }
}

function scheduleDefaultPwaPrompt(customDelay) {
  const delay = typeof customDelay === 'number'
    ? customDelay
    : (document.getElementById('app-intro-overlay') ? 850 : 200);
  setTimeout(() => {
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', () => mostrarPromptInstalacionPWA(false), { once: true });
    } else {
      mostrarPromptInstalacionPWA(false);
    }
  }, delay);
}

function mostrarModalLicencia(bloqueado, remainingDays, deviceId) {
  if (document.getElementById('cr-license-overlay')) return;
  const overlay = document.createElement('div');
  overlay.id = 'cr-license-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(10,25,49,0.96);display:flex;align-items:center;justify-content:center;padding:20px;';
  overlay.innerHTML = `
    <div style="background:#1A3D63;border:1px solid rgba(179,207,229,0.22);border-radius:20px;padding:28px 24px;max-width:380px;width:100%;text-align:center;box-shadow:0 16px 36px rgba(0,0,0,0.55);">
      <h2 style="color:#F6FAFD;font-size:1.25rem;margin-bottom:8px;font-weight:800;">Activación RentaRent</h2>
      <p style="color:#B3CFE5;font-size:0.88rem;margin-bottom:14px;">
        ${bloqueado ? 'El período de prueba de 15 días ha finalizado. Ingresa tu clave CR para continuar.' : `Te quedan ${remainingDays} días de prueba. Ingresa tu clave CR para activar.`}
      </p>
      <div style="background:#0A1931;border:1px solid rgba(179,207,229,0.2);border-radius:12px;padding:10px 12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div style="text-align:left;">
          <div style="font-size:0.7rem;color:#B3CFE5;text-transform:uppercase;">Nº de Equipo</div>
          <div id="cr-device-id" style="font-family:monospace;font-size:0.95rem;font-weight:800;color:#F6FAFD;">${deviceId}</div>
        </div>
        <button type="button" id="cr-copy-device" style="padding:6px 10px;border-radius:8px;border:1px solid rgba(179,207,229,0.25);background:#1A3D63;color:#F6FAFD;font-size:0.78rem;font-weight:600;cursor:pointer;">Copiar</button>
      </div>
      <input id="cr-key-input" type="text" placeholder="Clave CR (ej. CR-XXXXXX)" style="width:100%;padding:12px 14px;border-radius:12px;border:1px solid rgba(179,207,229,0.25);background:#0A1931;color:#F6FAFD;font-size:1rem;margin-bottom:10px;outline:none;box-sizing:border-box;text-transform:uppercase;" />
      <div id="cr-key-error" style="color:#f87171;font-size:0.82rem;margin-bottom:10px;display:none;">Ingresa una clave CR válida (mínimo 6 caracteres, iniciando con CR).</div>
      <button id="cr-key-btn" style="width:100%;padding:12px;border-radius:12px;border:none;background:#10b981;color:#fff;font-size:0.95rem;font-weight:700;cursor:pointer;">Activar Licencia</button>
      ${bloqueado ? '' : '<button id="cr-key-later" style="width:100%;margin-top:8px;padding:10px;border-radius:12px;border:1px solid rgba(179,207,229,0.25);background:transparent;color:#B3CFE5;font-size:0.85rem;cursor:pointer;">Continuar en prueba</button>'}
    </div>
  `;
  document.body.appendChild(overlay);

  const inp = document.getElementById('cr-key-input');
  const btn = document.getElementById('cr-key-btn');
  const err = document.getElementById('cr-key-error');
  const later = document.getElementById('cr-key-later');
  const copyDevBtn = document.getElementById('cr-copy-device');
  if (copyDevBtn) {
    copyDevBtn.addEventListener('click', () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(deviceId).then(() => { copyDevBtn.textContent = 'Copiado'; });
      }
    });
  }

  function validar() {
    const val = (inp.value || '').trim().toUpperCase();
    if (val.startsWith('CR') && val.length >= 6) {
      storageService.save(STORAGE_KEYS.LICENSE, val);
      overlay.remove();
      const badge = document.getElementById('trial-badge-btn');
      if (badge) badge.remove();
    } else {
      err.style.display = 'block';
      inp.focus();
    }
  }

  btn.addEventListener('click', validar);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') validar(); });
  if (later) later.addEventListener('click', () => overlay.remove());
  setTimeout(() => inp.focus(), 100);
}

export function initLicenciaAndPWA() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  const isStandalone = isPwaInstalled();
  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod|MiuiBrowser|XiaoMi/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const showInstallBtn = () => {
    const btn = document.getElementById('install-pwa-btn');
    const themeBtn = document.getElementById('theme-toggle-btn');
    if (btn) {
      btn.style.display = 'inline-flex';
      if (themeBtn) themeBtn.style.marginLeft = '0';
    }
  };

  if (!isStandalone && isMobile) {
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', showInstallBtn, { once: true });
    } else {
      showInstallBtn();
    }
    scheduleDefaultPwaPrompt(isIOS ? 850 : 1400);
  }

  if (window.__deferredInstallPrompt) {
    deferredInstallPrompt = window.__deferredInstallPrompt;
    if (!isStandalone) {
      showInstallBtn();
      scheduleDefaultPwaPrompt();
    }
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    window.__deferredInstallPrompt = e;
    if (!isPwaInstalled()) {
      showInstallBtn();
      scheduleDefaultPwaPrompt();
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    window.__deferredInstallPrompt = null;
    const btn = document.getElementById('install-pwa-btn');
    if (btn) btn.style.display = 'none';
    const overlay = document.getElementById('pwa-install-prompt-overlay');
    if (overlay) overlay.remove();
  });

  if (storageService.loadRaw(STORAGE_KEYS.LICENSE)) return;

  let deviceId = storageService.loadRaw(STORAGE_KEYS.DEVICE);
  if (!deviceId) {
    deviceId = 'RR-' + Math.random().toString(36).substring(2, 6).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    storageService.save(STORAGE_KEYS.DEVICE, deviceId);
  }

  let start = parseInt(storageService.loadRaw(STORAGE_KEYS.TRIAL), 10);
  if (!start || isNaN(start)) {
    start = Date.now();
    storageService.save(STORAGE_KEYS.TRIAL, String(start));
  }

  const elapsedDays = Math.floor((Date.now() - start) / 86400000);
  const remainingDays = Math.max(0, TRIAL_DAYS - elapsedDays);

  if (remainingDays <= 0) {
    mostrarModalLicencia(true, remainingDays, deviceId);
  } else {
    const themeBtn = document.getElementById('theme-toggle-btn');
    const header = themeBtn ? themeBtn.parentElement : document.querySelector('.app-header');
    if (header) {
      const badge = document.createElement('button');
      badge.id = 'trial-badge-btn';
      badge.className = 'btn btn-secondary btn-sm';
      badge.style.cssText = 'font-size:0.75rem; padding:0.35rem 0.65rem; margin-left:0.4rem; white-space:nowrap;';
      badge.textContent = `Prueba: ${remainingDays}d`;
      badge.title = 'Activar con clave CR';
      badge.onclick = () => mostrarModalLicencia(false, remainingDays, deviceId);
      header.appendChild(badge);
    }
  }
}

export function instalarPWA() {
  const promptEvt = deferredInstallPrompt || window.__deferredInstallPrompt;
  if (promptEvt) {
    promptEvt.prompt();
    promptEvt.userChoice.then((choice) => {
      deferredInstallPrompt = null;
      window.__deferredInstallPrompt = null;
      if (choice && choice.outcome === 'accepted') {
        const btn = document.getElementById('install-pwa-btn');
        if (btn) btn.style.display = 'none';
        const overlay = document.getElementById('pwa-install-prompt-overlay');
        if (overlay) overlay.remove();
      }
    }).catch(() => {});
  } else {
    mostrarPromptInstalacionPWA(true);
  }
}
