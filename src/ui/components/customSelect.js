const _selectRegistry = new Map();
let _activeSelect = null;
let _listenersBound = false;

function getPortal() {
  let portal = document.getElementById('rr-select-portal');
  if (!portal) {
    portal = document.createElement('div');
    portal.id = 'rr-select-portal';
    document.body.appendChild(portal);
  }
  return portal;
}

function closeActiveSelect() {
  if (!_activeSelect) return;
  const { wrapper, trigger, menu } = _activeSelect;
  wrapper.classList.remove('open');
  trigger.setAttribute('aria-expanded', 'false');
  menu.classList.remove('open');
  _activeSelect = null;
}

function syncSelectDisplay(entry) {
  const { select, labelEl, trigger } = entry;
  const selectedOpt = select.options[select.selectedIndex] || Array.from(select.options).find(o => o.value === select.value);
  const text = selectedOpt ? selectedOpt.textContent : 'Seleccionar...';
  const isPlaceholder = selectedOpt && selectedOpt.value === '';
  labelEl.textContent = text;
  trigger.classList.toggle('is-placeholder', Boolean(isPlaceholder));
  trigger.classList.toggle('is-disabled-select', Boolean(select.disabled));
  trigger.classList.toggle('is-invalid', select.classList.contains('is-invalid'));
}

function buildMenuOptions(entry) {
  const { select, menu } = entry;
  menu.innerHTML = '';
  Array.from(select.options).forEach(opt => {
    const item = document.createElement('div');
    item.className = 'rr-select-option';
    item.setAttribute('role', 'option');
    item.dataset.value = opt.value;
    item.textContent = opt.textContent;

    const isContract = opt.dataset.contract === 'true' || opt.textContent.includes('(Contrato)');
    const isMaint = opt.dataset.maint === 'true' || opt.textContent.includes('(Mantenimiento)');
    if (isContract) item.classList.add('is-contract');
    if (isMaint) item.classList.add('is-maint');

    if (opt.disabled) {
      item.classList.add('is-disabled');
      item.setAttribute('aria-disabled', 'true');
    } else {
      item.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (select.value !== opt.value) {
          select.value = opt.value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
        syncSelectDisplay(entry);
        closeActiveSelect();
      });
    }

    if (opt.value === select.value && !opt.disabled) {
      item.classList.add('is-selected');
      item.setAttribute('aria-selected', 'true');
    }
    menu.appendChild(item);
  });
}

function positionAndOpenMenu(entry) {
  const { wrapper, trigger, menu } = entry;
  if (_activeSelect && _activeSelect !== entry) {
    closeActiveSelect();
  }
  if (_activeSelect === entry) {
    closeActiveSelect();
    return;
  }

  buildMenuOptions(entry);

  const rect = trigger.getBoundingClientRect();
  const spaceBelow = window.innerHeight - rect.bottom - 12;
  const spaceAbove = rect.top - 12;
  const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;
  const maxH = Math.max(120, Math.min(260, openUp ? spaceAbove : spaceBelow));

  menu.style.left = `${Math.max(8, rect.left)}px`;
  menu.style.width = `${Math.min(rect.width, window.innerWidth - 16)}px`;
  menu.style.maxHeight = `${maxH}px`;

  if (openUp) {
    menu.style.top = 'auto';
    menu.style.bottom = `${window.innerHeight - rect.top + 6}px`;
    menu.classList.add('open-up');
  } else {
    menu.style.bottom = 'auto';
    menu.style.top = `${rect.bottom + 6}px`;
    menu.classList.remove('open-up');
  }

  wrapper.classList.add('open');
  trigger.setAttribute('aria-expanded', 'true');
  _activeSelect = entry;

  requestAnimationFrame(() => {
    if (_activeSelect === entry) {
      menu.classList.add('open');
      const selEl = menu.querySelector('.rr-select-option.is-selected');
      if (selEl && typeof selEl.scrollIntoView === 'function') {
        selEl.scrollIntoView({ block: 'nearest' });
      }
    }
  });
}

function bindGlobalListeners() {
  if (_listenersBound) return;
  _listenersBound = true;

  document.addEventListener('click', (e) => {
    if (!_activeSelect) return;
    if (_activeSelect.wrapper.contains(e.target) || _activeSelect.menu.contains(e.target)) return;
    closeActiveSelect();
  });

  document.addEventListener('keydown', (e) => {
    if (!_activeSelect) return;
    if (e.key === 'Escape') {
      const trig = _activeSelect.trigger;
      closeActiveSelect();
      trig.focus();
    }
  });

  window.addEventListener('resize', closeActiveSelect);
  document.addEventListener('scroll', (e) => {
    if (!_activeSelect) return;
    if (_activeSelect.menu.contains(e.target)) return;
    closeActiveSelect();
  }, true);
}

function enhanceSelect(select) {
  if (!select || _selectRegistry.has(select)) return;

  const wrapper = document.createElement('div');
  wrapper.className = 'rr-select';

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'rr-select-trigger';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');

  const labelEl = document.createElement('span');
  labelEl.className = 'rr-select-label';

  const arrowEl = document.createElement('span');
  arrowEl.className = 'rr-select-arrow';
  arrowEl.setAttribute('aria-hidden', 'true');
  arrowEl.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>';

  trigger.appendChild(labelEl);
  trigger.appendChild(arrowEl);

  const menu = document.createElement('div');
  menu.className = 'rr-select-menu';
  menu.setAttribute('role', 'listbox');
  getPortal().appendChild(menu);

  select.parentNode.insertBefore(wrapper, select);
  wrapper.appendChild(select);
  wrapper.appendChild(trigger);
  select.classList.add('rr-native-select');

  const entry = { select, wrapper, trigger, labelEl, menu };
  _selectRegistry.set(select, entry);

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (select.disabled) return;
    positionAndOpenMenu(entry);
  });

  trigger.addEventListener('keydown', (e) => {
    if (select.disabled) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (_activeSelect !== entry) positionAndOpenMenu(entry);
    }
  });

  select.addEventListener('change', () => syncSelectDisplay(entry));
  syncSelectDisplay(entry);
}

export function refreshCustomSelects(root = document) {
  bindGlobalListeners();
  for (const [sel, entry] of _selectRegistry.entries()) {
    if (!document.body.contains(sel)) {
      if (_activeSelect === entry) closeActiveSelect();
      entry.menu.remove();
      _selectRegistry.delete(sel);
    }
  }
  const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
  scope.querySelectorAll('select.form-control').forEach(sel => {
    if (!_selectRegistry.has(sel)) enhanceSelect(sel);
    else syncSelectDisplay(_selectRegistry.get(sel));
  });
}

export function initCustomSelects() {
  refreshCustomSelects(document);
}
