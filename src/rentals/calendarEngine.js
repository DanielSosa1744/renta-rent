import { toLocalISO } from '../utils/dateUtils.js';

export const calendarEngine = {
  buildMonthGrid(gridEl, labelEl, fechaRef, buildDayCellFn) {
    if (!gridEl) return;
    const year = fechaRef.getFullYear();
    const month = fechaRef.getMonth();
    if (labelEl) {
      labelEl.textContent = fechaRef.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
    }

    const firstDay = new Date(year, month, 1).getDay();
    const offset = (firstDay === 0 ? 6 : firstDay - 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const hoyStr = toLocalISO();

    const frag = document.createDocumentFragment();
    for (let i = 0; i < offset; i++) {
      const empty = document.createElement('div');
      empty.className = 'cal-day empty';
      frag.appendChild(empty);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      frag.appendChild(buildDayCellFn(d, dateStr, hoyStr));
    }

    gridEl.innerHTML = '';
    gridEl.appendChild(frag);
  }
};
