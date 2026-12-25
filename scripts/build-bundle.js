const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');

const JS_ORDER = [
  'src/config/constants.js',
  'src/utils/dateUtils.js',
  'src/utils/currencyUtils.js',
  'src/utils/ordinalUtils.js',
  'src/utils/domUtils.js',
  'src/utils/formValidators.js',
  'src/utils/documentGenerator.js',
  'src/storage/storageService.js',
  'src/storage/migrations.js',
  'src/state/appState.js',
  'src/cloud/cloudSyncService.js',
  'src/inventory/inventoryService.js',
  'src/contracts/templates/contractTemplates.js',
  'src/contracts/clauses/baseClauses.js',
  'src/contracts/clauses/clauseLibrary.js',
  'src/contracts/generators/contractBuilder.js',
  'src/contracts/generators/documentRenderer.js',
  'src/contracts/generators/pdfExporter.js',
  'src/properties/propertyValidations.js',
  'src/properties/propertyService.js',
  'src/rentals/calendarEngine.js',
  'src/rentals/rentalService.js',
  'src/rentals/ticketService.js',
  'src/shared/sharedSpaceService.js',
  'src/services/billingService.js',
  'src/guests/guestService.js',
  'src/dashboard/financeEngine.js',
  'src/dashboard/reportService.js',
  'src/modules/expenses/expenseService.js',
  'src/modules/licensing/licenseService.js',
  'src/ui/components/modalManager.js',
  'src/ui/components/customSelect.js',
  'src/ui/components/tabRouter.js',
  'src/ui/components/dashboardView.js',
  'src/ui/components/financeTableView.js',
  'src/ui/components/expensesView.js',
  'src/ui/components/reportsView.js',
  'src/ui/components/rentalsView.js',
  'src/ui/components/contractsListView.js',
  'src/ui/components/propertiesView.js',
  'src/ui/components/contractBuilderView.js',
  'src/ui/components/cloudSyncView.js',
  'src/ui/views/settingsView.js',
  'src/ui/views/billingView.js',
  'src/ui/components/sharedSpaceView.js',
  'src/ui/legacyBridge.js',
  'src/app.js'
];

const CSS_ORDER = [
  'css/core.css',
  'css/layout.css',
  'css/components.css',
  'css/dashboard.css',
  'css/propiedades.css',
  'css/reservas.css',
  'css/gastos.css',
  'css/reportes.css',
  'css/finanzas.css'
];

function stripModuleSyntax(src, relPath) {
  let out = src
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^import\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^export\s+default\s+/gm, '')
    .replace(/^export\s*\{[^}]*\};?\s*$/gm, '')
    .replace(/^export\s+(?=(async\s+)?(function|const|let|var|class)\b)/gm, '');
  return `/* === ${relPath} === */\n${out.trim()}`;
}

const jsParts = JS_ORDER.map(rel => {
  const full = path.join(root, rel);
  return stripModuleSyntax(fs.readFileSync(full, 'utf8'), rel);
});

const jsBundle = `(function () {\n'use strict';\n\n${jsParts.join('\n\n')}\n\n})();\n`;
const jsOut = path.join(root, 'js/app.bundle.js');
fs.writeFileSync(jsOut, jsBundle, 'utf8');

execFileSync(process.execPath, ['--check', jsOut], { stdio: 'inherit' });

const cssBundle = CSS_ORDER
  .map(rel => fs.readFileSync(path.join(root, rel), 'utf8'))
  .join('\n')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\n\s*\n/g, '\n');

const cssOut = path.join(root, 'css/app.bundle.css');
fs.writeFileSync(cssOut, cssBundle, 'utf8');

console.log('Build OK:', {
  jsModules: JS_ORDER.length,
  jsBundleBytes: fs.statSync(jsOut).size,
  cssBundleBytes: fs.statSync(cssOut).size
});
