const LEASE_BASE_CLAUSES = [
  'OBJECT_USE',
  'TERM',
  'RENT_PRICE',
  'RENT_ADJUSTMENT',
  'PAYMENT_METHOD',
  'LATE_INTEREST',
  'PROHIBITIONS',
  'TAXES_UTILITIES',
  'PROPERTY_CONDITION',
  'BREACH',
  'NON_PAYMENT',
  'KEY_RETURN',
  'EARLY_TERMINATION',
  'DOMICILES',
  'JURISDICTION'
];

export const CONTRACT_TEMPLATES = {
  LEASE_RESIDENTIAL: {
    templateId: 'tpl_ar_lease_residential',
    version: '2.1.0',
    legalFramework: 'CCYCN_DNU_70_2023',
    title: 'CONTRATO DE LOCACIÓN DE VIVIENDA — CCyCN / DNU N.° 70/2023',
    baseClauses: LEASE_BASE_CLAUSES,
    isAct: false
  },
  LEASE_COMMERCIAL: {
    templateId: 'tpl_ar_lease_commercial',
    version: '2.1.0',
    legalFramework: 'CCYCN_DNU_70_2023',
    title: 'CONTRATO DE LOCACIÓN COMERCIAL — CCyCN / DNU N.° 70/2023',
    baseClauses: LEASE_BASE_CLAUSES,
    isAct: false
  },
  LEASE_TEMPORARY: {
    templateId: 'tpl_ar_lease_temporary',
    version: '2.1.0',
    legalFramework: 'CCYCN_TEMP',
    title: 'CONTRATO DE LOCACIÓN TEMPORARIA — CCyCN',
    baseClauses: LEASE_BASE_CLAUSES,
    isAct: false
  },
  HANDOVER_ACT: {
    templateId: 'tpl_ar_handover_act',
    version: '1.0.0',
    legalFramework: 'CCYCN',
    title: 'ACTA DE ENTREGA DE INMUEBLE E INVENTARIO',
    baseClauses: [],
    isAct: true
  },
  RETURN_ACT: {
    templateId: 'tpl_ar_return_act',
    version: '1.0.0',
    legalFramework: 'CCYCN',
    title: 'ACTA DE DEVOLUCIÓN DE INMUEBLE Y LLAVES',
    baseClauses: [],
    isAct: true
  }
};
