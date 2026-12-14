import { CONTRACT_SCHEMA_VERSION } from '../../config/constants.js';
import { CONTRACT_TEMPLATES } from '../templates/contractTemplates.js';

export function buildContractDocument(p, formInput) {
  const docType = formInput.docType || 'LEASE_RESIDENTIAL';
  const tpl = CONTRACT_TEMPLATES[docType] || CONTRACT_TEMPLATES.LEASE_RESIDENTIAL;
  const loc = formInput.locador || {};
  const inq = formInput.inquilino || {};
  const fiador = formInput.fiador || {};
  const pagoDesde = Math.max(1, parseInt(formInput.pagoDesde, 10) || 1);
  const pagoHasta = Math.max(pagoDesde, parseInt(formInput.pagoHasta, 10) || 10);
  const ocupantes = Math.max(1, parseInt(formInput.ocupantes, 10) || 3);
  const tipoIntereses = formInput.tipoIntereses || 'BNA_ACTIVE_RATE';
  const invItems = Array.isArray(formInput.inventoryItems) ? formInput.inventoryItems : [];
  const checkboxClauses = Array.isArray(formInput.checkboxClauses) ? formInput.checkboxClauses : [];
  const customClauses = Array.isArray(formInput.customClauses) ? formInput.customClauses : [];

  const hasCondo = checkboxClauses.find(c => c.clauseId === 'CONDOMINIUM_RULES')?.enabled ?? true;
  const hasInvClause = checkboxClauses.find(c => c.clauseId === 'INVENTORY')?.enabled || invItems.length > 0;
  const hasElecSig = checkboxClauses.find(c => c.clauseId === 'ELECTRONIC_SIGNATURE')?.enabled || false;
  const prevVer = p.contractDocument?.metadata?.version || 0;

  return {
    schemaVersion: CONTRACT_SCHEMA_VERSION,
    metadata: {
      documentId: p.contractDocument?.metadata?.documentId || ('doc_' + p.id),
      documentType: docType,
      documentName: formInput.documentName || p.contractDocument?.metadata?.documentName || '',
      documentNumber: 'RR-' + new Date().getFullYear() + '-' + String(p.id).replace(/[^0-9]/g, '').slice(-4).padStart(4, '0'),
      version: prevVer + 1,
      status: 'DRAFT',
      templateRef: {
        templateId: tpl.templateId,
        templateVersion: tpl.version,
        legalFramework: tpl.legalFramework
      },
      jurisdiction: {
        country: 'AR',
        province: '',
        city: loc.ciudad || '[CIUDAD / JURISDICCIÓN]'
      },
      createdAt: p.contractDocument?.metadata?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      documentHash: null
    },
    parties: {
      landlords: [{
        partyId: 'pty_loc_1',
        personType: 'INDIVIDUAL',
        fullName: loc.nombre || '[NOMBRE Y APELLIDO DEL LOCADOR/A]',
        taxIds: [
          { type: 'DNI', value: loc.dni || '[DNI LOCADOR]' },
          { type: 'CUIT', value: loc.cuit || '[CUIT/CUIL LOCADOR]' }
        ],
        legalAddress: loc.domicilio || '[DOMICILIO LEGAL LOCADOR]',
        email: loc.email || '[EMAIL LOCADOR]'
      }],
      tenants: [{
        partyId: 'pty_inq_1',
        personType: 'INDIVIDUAL',
        fullName: p.inquilinoNombre || '[NOMBRE Y APELLIDO DEL LOCATARIO/A]',
        taxIds: [
          { type: 'DNI', value: p.inquilinoDni || '[DNI LOCATARIO]' },
          { type: 'CUIT', value: inq.cuit || '[CUIT/CUIL LOCATARIO]' }
        ],
        legalAddress: 'Inmueble locado',
        email: inq.email || p.inquilinoEmail || '[EMAIL LOCATARIO]'
      }],
      guarantors: fiador.nombre ? [{
        partyId: 'pty_fia_1',
        personType: 'INDIVIDUAL',
        fullName: fiador.nombre,
        taxIds: [{ type: 'DNI', value: fiador.dni || '[DNI FIADOR]' }],
        legalAddress: fiador.domicilio || '[DOMICILIO / INMUEBLE EN GARANTÍA]',
        email: '',
        guarantyType: checkboxClauses.find(c => c.clauseId === 'GUARANTY_PROPERTY')?.enabled ? 'REAL_ESTATE' : 'PERSONAL_SURETY'
      }] : []
    },
    property: {
      propertyId: p.id,
      name: p.nombre,
      type: p.tipo || 'Apartamento',
      address: { street: p.direccion || '[DIRECCIÓN DEL INMUEBLE]', number: '', city: loc.ciudad || '', province: '', country: 'AR' },
      hasCondominium: hasCondo
    },
    financials: {
      currency: 'ARS',
      monthlyRent: p.valorMensual || 0,
      paymentWindow: { fromDay: pagoDesde, toDay: pagoHasta },
      paymentMethod: {
        type: 'BANK_TRANSFER',
        bankName: loc.banco || '[BANCO / BILLETERA]',
        holderTaxId: loc.cuit || '[CUIT LOCADOR]',
        cbuOrCvu: loc.cbu || '[CBU / CVU / ALIAS]',
        receiptEmail: loc.email || '[EMAIL LOCADOR]'
      },
      adjustment: {
        enabled: true,
        frequency: (p.ajusteFrecuencia || 'Semestral').toLowerCase(),
        index: p.ajusteManual || p.ajusteIndice || 'Criterio pactado manualmente entre las partes'
      },
      lateInterest: {
        type: tipoIntereses,
        ratePct: tipoIntereses === 'DAILY_05' ? 0.5 : (tipoIntereses === 'DAILY_1' ? 1 : null),
        graceDaysUntil: pagoHasta
      }
    },
    contractConfig: {
      term: {
        startDate: p.fechaInicioContrato || '',
        endDate: p.fechaFinContrato || '',
        durationMonths: p.mesesContrato || ((p.aniosContrato || 2) * 12)
      },
      permittedUse: docType === 'LEASE_COMMERCIAL' ? 'uso comercial o profesional' : (docType === 'LEASE_TEMPORARY' ? 'alojamiento temporario turístico' : 'vivienda familiar'),
      maxOccupants: ocupantes,
      earlyTermination: { enabled: true, penaltyPctRemaining: 10, legalBasis: 'ART_1221_CCYCN_DNU_70_2023' },
      breachDefaultMonths: 2,
      landlordInspectionNoticeHours: 72,
      electronicNotifications: true
    },
    inventory: {
      enabled: hasInvClause,
      generalCondition: 'Bueno',
      items: invItems,
      photos: []
    },
    clauses: [...checkboxClauses, ...customClauses],
    attachments: Array.isArray(formInput.attachments)
      ? formInput.attachments
      : (Array.isArray(p.contractDocument?.attachments) ? p.contractDocument.attachments : []),
    annexes: hasInvClause ? [{ annexId: 'anx_1', type: 'INVENTORY', title: 'Anexo I — Inventario y Bienes en Comodato', included: true }] : [],
    signatures: {
      mode: hasElecSig ? 'ELECTRONIC' : 'HANDWRITTEN',
      status: 'PENDING',
      signers: [
        { signerId: 'sig_1', partyId: 'pty_loc_1', role: 'LANDLORD', fullName: loc.nombre || '[LOCADOR/A]', taxId: loc.dni || '[DNI]', signatureStatus: 'PENDING' },
        { signerId: 'sig_2', partyId: 'pty_inq_1', role: 'TENANT', fullName: p.inquilinoNombre || '[LOCATARIO/A]', taxId: p.inquilinoDni || '[DNI]', signatureStatus: 'PENDING' }
      ]
    }
  };
}
