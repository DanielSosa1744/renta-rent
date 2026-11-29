import { CONTRACT_TEMPLATES } from '../templates/contractTemplates.js';
import { BASE_CLAUSES } from '../clauses/baseClauses.js';
import { CLAUSE_LIBRARY } from '../clauses/clauseLibrary.js';
import { formatFechaAR } from '../../utils/dateUtils.js';
import { fmtMonto } from '../../utils/currencyUtils.js';
import { ordinalEspanol } from '../../utils/ordinalUtils.js';
import { inventoryService } from '../../inventory/inventoryService.js';

export const DOCUMENT_RENDERER = {
  renderAct(doc, tpl, ctx) {
    const isReturn = doc.metadata.documentType === 'RETURN_ACT';
    const invTxt = inventoryService.formatActInventoryText(doc.inventory.items);
    return `${tpl.title}
Doc. N° ${doc.metadata.documentNumber} (v${doc.metadata.version})

En la Ciudad de ${ctx.ciudad}, a los ${ctx.diaHoy} días del mes de ${ctx.mesHoy} del año ${ctx.anioHoy}, entre ${ctx.loc.fullName}, DNI N° ${ctx.locDni}, CUIT/CUIL ${ctx.locCuit}, con domicilio en ${ctx.loc.legalAddress}, en lo sucesivo denominado/a "LOCADOR/A", y ${ctx.inq.fullName}, DNI N° ${ctx.inqDni}, CUIT/CUIL ${ctx.inqCuit}, en adelante denominado/a "LOCATARIO/A", respecto del inmueble sito en ${doc.property.address.street} ("${doc.property.name}"), dejan formal constancia de la ${isReturn ? 'RESTITUCIÓN DEL INMUEBLE Y ENTREGA DE LLAVES' : 'ENTREGA DE POSESIÓN Y LLAVES'} en estado general "${doc.inventory.generalCondition}".

DETALLE DE INVENTARIO Y ESTADO VERIFICADO:
${invTxt}

${isReturn
  ? 'La recepción del inmueble y sus llaves por parte del/la LOCADOR/A no importará conformidad definitiva hasta tanto se verifiquen los consumos de servicios públicos pendientes de facturación y el funcionamiento integral de las instalaciones.'
  : 'El/La LOCATARIO/A declara haber verificado el estado del inmueble, sus instalaciones y los bienes detallados precedentemente, recibiéndolos de plena conformidad y obligándose a restituirlos en iguales condiciones al finalizar la locación, salvo el desgaste normal por el buen uso y el transcurso del tiempo.'}

En prueba de conformidad, se firman dos (2) ejemplares de un mismo tenor y a un solo efecto.

LOCADOR/A: ${ctx.loc.fullName} — DNI ${ctx.locDni}
Firma: ______________________________

LOCATARIO/A: ${ctx.inq.fullName} — DNI ${ctx.inqDni}
Firma: ______________________________`;
  },

  render(doc) {
    const loc = doc.parties.landlords[0];
    const inq = doc.parties.tenants[0];
    const hoy = new Date();
    const ctx = {
      loc,
      inq,
      locDni: loc.taxIds.find(t => t.type === 'DNI')?.value || '',
      locCuit: loc.taxIds.find(t => t.type === 'CUIT')?.value || '',
      inqDni: inq.taxIds.find(t => t.type === 'DNI')?.value || '',
      inqCuit: inq.taxIds.find(t => t.type === 'CUIT')?.value || '',
      ciudad: doc.metadata.jurisdiction.city,
      fIni: doc.contractConfig.term.startDate ? formatFechaAR(doc.contractConfig.term.startDate) : '[FECHA INICIO]',
      fFin: doc.contractConfig.term.endDate ? formatFechaAR(doc.contractConfig.term.endDate) : '[FECHA FIN]',
      canon: doc.financials.monthlyRent ? fmtMonto(doc.financials.monthlyRent) : '$ [VALOR MENSUAL]',
      pw: doc.financials.paymentWindow,
      pm: doc.financials.paymentMethod,
      li: doc.financials.lateInterest,
      hasCondo: doc.property.hasCondominium,
      diaHoy: hoy.getDate(),
      mesHoy: hoy.toLocaleDateString('es-AR', { month: 'long' }),
      anioHoy: hoy.getFullYear()
    };

    const tpl = CONTRACT_TEMPLATES[doc.metadata.documentType] || CONTRACT_TEMPLATES.LEASE_RESIDENTIAL;
    if (tpl.isAct) return this.renderAct(doc, tpl, ctx);

    const clausulas = tpl.baseClauses.map(id => BASE_CLAUSES[id].render(doc, ctx));

    doc.clauses.forEach(c => {
      if (!c.enabled) return;
      const def = CLAUSE_LIBRARY[c.clauseId];
      if (!def || def.affectsBase) return;
      if (c.clauseId === 'CUSTOM_CLAUSE' && !c.variables?.title && !c.variables?.body) return;
      clausulas.push(def.render(doc, c.variables || {}));
    });

    const bodyNumerado = clausulas
      .map((cl, idx) => `${ordinalEspanol(idx + 1)} (${cl.titulo}): ${cl.body}`)
      .join('\n\n');

    const anexoTxt = inventoryService.formatAnnexText(doc.inventory.items);

    return `${tpl.title}
Doc. N° ${doc.metadata.documentNumber} (v${doc.metadata.version})

En la Ciudad de ${ctx.ciudad}, a los ${ctx.diaHoy} días del mes de ${ctx.mesHoy} del año ${ctx.anioHoy}, entre ${loc.fullName}, DNI N° ${ctx.locDni}, CUIT/CUIL ${ctx.locCuit}, con domicilio en ${loc.legalAddress}, correo electrónico ${loc.email}, en lo sucesivo denominado/a como "LOCADOR/A" por una parte, y por la otra ${inq.fullName}, DNI N° ${ctx.inqDni}, CUIT/CUIL ${ctx.inqCuit}, con domicilio en el inmueble locado, correo electrónico ${inq.email}, en adelante denominado/a como "LOCATARIO/A", convienen en celebrar el presente contrato de LOCACIÓN, sujeto a las siguientes cláusulas y a las disposiciones del Código Civil y Comercial de la Nación:

${bodyNumerado}${anexoTxt}

En prueba de conformidad, previa lectura y ratificación, se firman ejemplares de un mismo tenor y a un solo efecto, en ${ctx.ciudad} a los ${ctx.diaHoy} días del mes de ${ctx.mesHoy} del año ${ctx.anioHoy}.

LOCADOR/A: ${loc.fullName} — DNI ${ctx.locDni} — CUIT/CUIL ${ctx.locCuit}
Firma: ______________________________

LOCATARIO/A: ${inq.fullName} — DNI ${ctx.inqDni} — CUIT/CUIL ${ctx.inqCuit}
Firma: ______________________________`;
  }
};
