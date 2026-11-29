import { fmtMonto } from '../../utils/currencyUtils.js';

export const CLAUSE_LIBRARY = {
  SECURITY_DEPOSIT: {
    priority: 100,
    render: (doc, v) => ({
      titulo: 'DEPÓSITO EN GARANTÍA',
      body: `En garantía de las obligaciones contraídas mediante este contrato, el/la LOCATARIO/A da en depósito al/la LOCADOR/A la suma equivalente a ${fmtMonto(v.amount || 0)}, la cual será restituida al finalizar la locación previa verificación del estado del inmueble, cancelación de los servicios públicos y cumplimiento de todas las obligaciones a su cargo.`
    })
  },
  MAX_OCCUPANTS: {
    priority: 110,
    render: (doc, v) => ({
      titulo: 'OCUPANTES',
      body: `El inmueble será habitado únicamente por el/la LOCATARIO/A y su grupo familiar conviviente, hasta un máximo de ${v.maxOccupants || 3} ocupantes. Cualquier cambio en la composición del grupo conviviente deberá ser notificado fehacientemente al/la LOCADOR/A.`
    })
  },
  AUTO_RENEWAL: {
    priority: 120,
    render: (doc, v) => ({
      titulo: 'PRÓRROGA',
      body: `Si al vencimiento ninguna de las partes hubiere notificado fehacientemente su voluntad de no renovar con ${v.nonRenewalNoticeDays || 60} días de anticipación como mínimo, el contrato podrá prorrogarse de común acuerdo por escrito bajo las mismas condiciones, salvo el precio, que se actualizará conforme a la pauta pactada entre las partes.`
    })
  },
  CONDOMINIUM_RULES: {
    priority: 125,
    affectsBase: true
  },
  INVENTORY: {
    priority: 130,
    render: () => ({
      titulo: 'INVENTARIO',
      body: `Como Anexo I del presente contrato se adjunta inventario detallado del estado del inmueble y bienes muebles incluidos en la locación, el cual forma parte integrante del presente instrumento y es suscripto por ambas partes. El/La LOCATARIO/A se obliga a devolver el inmueble y los bienes en el estado consignado en dicho inventario, salvo el deterioro propio del uso normal y el transcurso del tiempo.`
    })
  },
  COMMODITY_LOAN: {
    priority: 140,
    render: (doc, v) => {
      const loanedNames = doc.inventory.items.filter(x => x.loaned).map(x => x.name).join(', ') || 'los bienes detallados como comodato en el Anexo I';
      return {
        titulo: 'BIENES ENTREGADOS EN PRÉSTAMO DE USO (COMODATO)',
        body: `Las partes dejan expresa constancia de que ${loanedNames} son entregados por el/la LOCADOR/A en carácter de préstamo de uso gratuito o comodato, manteniendo éste en todo momento su exclusiva propiedad. El/La LOCADOR/A podrá requerir su restitución durante la vigencia del contrato mediante notificación fehaciente, debiendo el/la LOCATARIO/A entregarlos dentro de los ${v.defaultReturnNoticeDays || 10} días corridos de recibida la comunicación.`
      };
    }
  },
  PROPERTY_FOR_SALE: {
    priority: 150,
    render: (doc, v) => ({
      titulo: 'INMUEBLE OFRECIDO EN VENTA',
      body: `El/La LOCATARIO/A declara conocer y aceptar que el inmueble se encuentra actualmente ofrecido en venta. En caso de concretarse una operación de compraventa durante la vigencia del presente contrato, las partes acuerdan expresamente que la locación quedará resuelta, obligándose el/la LOCATARIO/A a restituir el inmueble libre de ocupantes y efectos personales dentro del plazo de ${v.noticeDays || 60} días corridos de recibida la notificación fehaciente correspondiente.`
    })
  },
  PRECARIOUS_PARKING: {
    priority: 160,
    render: (doc, v) => ({
      titulo: 'USO DE ESPACIO PARA ESTACIONAMIENTO',
      body: `Las partes dejan expresa constancia de que el inmueble locado no posee cochera propia ni derecho alguno de uso exclusivo sobre espacio destinado a estacionamiento. No obstante ello, el/la LOCADOR/A autoriza al/la LOCATARIO/A, en carácter de préstamo gratuito y precario, el uso de un espacio lindante al inmueble. Dicho permiso no integra el objeto de la locación ni constituye derecho adquirido alguno, pudiendo el/la LOCADOR/A revocarlo en cualquier momento mediante simple notificación, debiendo liberarse el espacio dentro del plazo máximo de ${v.revokeHours || 48} horas de recibida la comunicación.`
    })
  },
  PETS_ALLOWED: {
    priority: 170,
    render: () => ({
      titulo: 'TENENCIA DE MASCOTAS',
      body: `El/La LOCADOR/A autoriza expresamente la tenencia de mascota doméstica en el inmueble locado, asumiendo el/la LOCATARIO/A total y exclusiva responsabilidad por cualquier daño material en el inmueble, higiene, olores o ruidos molestos hacia vecinos o consorcistas.`
    })
  },
  PETS_PROHIBITED: {
    priority: 171,
    render: () => ({
      titulo: 'PROHIBICIÓN DE MASCOTAS',
      body: `Queda expresamente prohibida la tenencia permanente o transitoria de todo tipo de mascotas o animales en el inmueble locado, siendo su incumplimiento causal suficiente de resolución contractual por culpa del/la LOCATARIO/A.`
    })
  },
  NO_SMOKING: {
    priority: 180,
    render: () => ({
      titulo: 'PROHIBICIÓN DE FUMAR',
      body: `Queda estrictamente prohibido fumar tabaco o sustancias similares dentro de los ambientes cerrados del inmueble locado, obligándose el/la LOCATARIO/A a responder por los daños en paredes, cortinados o mobiliario derivados de su incumplimiento.`
    })
  },
  POOL_MAINTENANCE: {
    priority: 190,
    render: () => ({
      titulo: 'MANTENIMIENTO DE PISCINA',
      body: `Durante toda la vigencia de la locación, el mantenimiento químico, filtrado y limpieza periódica de la piscina correrá por exclusiva cuenta y cargo del/la LOCATARIO/A, debiendo mantener el agua en condiciones óptimas y evitar daños en el sistema de bombeo.`
    })
  },
  GARDEN_MAINTENANCE: {
    priority: 195,
    render: () => ({
      titulo: 'MANTENIMIENTO DE JARDÍN',
      body: `El cuidado, riego y corte periódico de césped del jardín, parque y espacios verdes del inmueble estará a exclusivo cargo del/la LOCATARIO/A durante toda la vigencia contractual.`
    })
  },
  GUARANTOR_PERSON: {
    priority: 200,
    render: (doc) => {
      const g = doc.parties.guarantors[0];
      return {
        titulo: 'FIADOR PERSONAL',
        body: `Se constituye en fiador solidario, liso, llano y principal pagador de todas las obligaciones emergentes del presente contrato ${g ? g.fullName + ' (DNI ' + (g.taxIds[0]?.value || '') + ', con domicilio en ' + g.legalAddress + ')' : '[NOMBRE Y DNI DEL FIADOR]'}, con expresa renuncia a los beneficios de excusión, división e interpelación previa, subsistiendo su fianza aún después de vencido el plazo hasta la efectiva restitución del inmueble.`
      };
    }
  },
  GUARANTY_PROPERTY: {
    priority: 210,
    render: (doc) => {
      const g = doc.parties.guarantors[0];
      return {
        titulo: 'GARANTÍA PROPIETARIA',
        body: `En respaldo del fiel cumplimiento de todas las obligaciones locativas, el garante afecta el inmueble de su propiedad sito en ${g?.legalAddress || '[DIRECCIÓN / MATRÍCULA CATASTRAL EN GARANTÍA]'}, obligándose a no enajenarlo, gravarlo ni disminuir su solvencia patrimonial durante la vigencia del contrato y hasta la total restitución del bien locado.`
      };
    }
  },
  ELECTRONIC_SIGNATURE: {
    priority: 220,
    render: (doc, v) => ({
      titulo: 'FIRMA ELECTRÓNICA Y DOMICILIO ELECTRÓNICO',
      body: `Las Partes reconocen y aceptan expresamente que el presente contrato queda perfeccionado mediante firma electrónica, en los términos de los ${v.ccycnRef || 'artículos 286 y 288 del Código Civil y Comercial de la Nación'} y de la ${v.lawRef || 'Ley N.° 25.506 (art. 5)'}. A todos los efectos del presente contrato —incluidas notificaciones, intimaciones y comunicaciones fehacientes—, se tiene por constituido el domicilio electrónico de cada Parte en las direcciones de correo electrónico declaradas, reputándose válidas y subsistentes mientras no se notifique fehacientemente su modificación.`
    })
  },
  CUSTOM_CLAUSE: {
    priority: 300,
    render: (doc, v) => ({
      titulo: (v?.title || 'CLÁUSULA ADICIONAL').toUpperCase(),
      body: v?.body || '[COMPLETAR]'
    })
  }
};
