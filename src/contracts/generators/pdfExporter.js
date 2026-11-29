import { downloadBlob } from '../../utils/domUtils.js';

export const pdfExporter = {
  copyText(text, onSuccess, fallbackFn) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        if (onSuccess) onSuccess();
      }).catch(() => {
        if (fallbackFn) fallbackFn();
      });
    } else if (fallbackFn) {
      fallbackFn();
    }
  },

  downloadTxt(text, propName) {
    const safeName = (propName || 'Alquiler').replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadBlob(text, `Contrato_${safeName}.txt`, 'text/plain;charset=utf-8');
  },

  downloadJson(doc, propName) {
    const safeName = (propName || 'RentaRent').replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadBlob(JSON.stringify(doc, null, 2), `Contrato_${safeName}_v${doc.metadata.version}.json`, 'application/json;charset=utf-8');
  },

  printPdf(text) {
    const w = window.open('', '_blank', 'width=800,height=900');
    if (!w) return;
    const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    w.document.write(`<!DOCTYPE html><html><head><title>Contrato de Alquiler</title><style>body{font-family:Georgia,serif;padding:36px;line-height:1.55;font-size:13px;color:#111;white-space:pre-wrap;}</style></head><body>${escaped}<script>window.onload=function(){window.print();}<\/script></body></html>`);
    w.document.close();
  }
};
