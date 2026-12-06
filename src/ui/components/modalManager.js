import { STORAGE_KEYS } from '../../config/constants.js';
import { storageService } from '../../storage/storageService.js';

export function cerrarModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

export function mostrarAlerta(mensaje, titulo = 'Aviso') {
  document.getElementById('app-dialog-title').textContent = titulo;
  document.getElementById('app-dialog-msg').textContent = mensaje;
  document.getElementById('app-dialog-cancel').style.display = 'none';
  const okBtn = document.getElementById('app-dialog-ok');
  okBtn.className = 'btn btn-primary';
  okBtn.textContent = 'Aceptar';
  okBtn.onclick = () => cerrarModal('modal-app-dialog');
  document.getElementById('modal-app-dialog').classList.add('open');
}

export function mostrarConfirmacion(mensaje, onConfirm, titulo = 'Confirmar acción') {
  document.getElementById('app-dialog-title').textContent = titulo;
  document.getElementById('app-dialog-msg').textContent = mensaje;
  document.getElementById('app-dialog-cancel').style.display = 'inline-flex';
  const okBtn = document.getElementById('app-dialog-ok');
  okBtn.className = 'btn btn-danger';
  okBtn.textContent = 'Confirmar';
  okBtn.onclick = () => {
    cerrarModal('modal-app-dialog');
    if (onConfirm) onConfirm();
  };
  document.getElementById('modal-app-dialog').classList.add('open');
}

export function toggleTheme() {
  const isLight = document.body.classList.toggle('light-mode');
  storageService.save(STORAGE_KEYS.THEME, isLight ? 'light' : 'dark');
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) btn.textContent = isLight ? '🌙 Modo Oscuro' : '☀️ Modo Claro';
  const cfgTheme = document.getElementById('cfg-theme');
  if (cfgTheme) cfgTheme.value = isLight ? 'light' : 'dark';
  const grafTab = document.getElementById('tab-graficos');
  if (grafTab && grafTab.classList.contains('active') && typeof window.renderGraficoDashboard === 'function') {
    window.renderGraficoDashboard();
  }
}

export function initThemeAndDatePickers() {
  if (storageService.loadRaw(STORAGE_KEYS.THEME) === 'light') {
    document.body.classList.add('light-mode');
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) btn.textContent = '🌙';
  }
  document.querySelectorAll('input[type="date"]').forEach(inp => {
    const openCal = () => {
      if (typeof inp.showPicker === 'function') {
        try { inp.showPicker(); } catch (e) {}
      }
    };
    inp.addEventListener('click', openCal);
    inp.addEventListener('focus', openCal);
  });
}

export function initBackHandler(onSwitchDashboard) {
  history.replaceState({ root: true }, '');
  history.pushState({ app: true }, '');
  document.addEventListener('click', (e) => {
    if (e.target.closest('.giftcard') || e.target.closest('[onclick*="abrirModal"]') || e.target.closest('[onclick*="abrirHistorial"]')) {
      history.pushState({ modal: true }, '');
    }
  });
  window.addEventListener('popstate', () => {
    const openModals = Array.from(document.querySelectorAll('.modal-overlay.open'));
    if (openModals.length > 0) {
      openModals[openModals.length - 1].classList.remove('open');
      history.pushState({ app: true }, '');
      return;
    }
    const activeTab = document.querySelector('.tab-content.active');
    if (activeTab && activeTab.id !== 'tab-dashboard') {
      if (typeof onSwitchDashboard === 'function') onSwitchDashboard();
      history.pushState({ app: true }, '');
      return;
    }
    history.pushState({ app: true }, '');
  });
}

export function initWheelGuard() {
  const handleWheel = (e) => {
    const active = document.activeElement;
    if (active && active.tagName === 'INPUT' && active.type === 'number') {
      active.blur();
    }
    const targetNum = e.target && e.target.closest ? e.target.closest('input[type="number"]') : null;
    if (targetNum || (active && active.tagName === 'INPUT' && active.type === 'number')) {
      e.preventDefault();
    }
  };
  document.addEventListener('wheel', handleWheel, { passive: false, capture: true });
}
