export const BASE_CLAUSES = {
  OBJECT_USE: {
    render: (doc) => ({
      titulo: 'OBJETO / DESTINO',
      body: `El/La "LOCADOR/A" cede en locación al "LOCATARIO/A", quien acepta ocupar en tal carácter, el inmueble ubicado en ${doc.property.address.street} ("${doc.property.name}"). El/La LOCATARIO/A se obliga a destinar el inmueble locado exclusivamente para ${doc.contractConfig.permittedUse}, no pudiendo ello ser modificado, ni aún en forma temporaria, sin el consentimiento expreso y por escrito del/la "LOCADOR/A".`
    })
  },
  TERM: {
    render: (doc, ctx) => ({
      titulo: 'PLAZO',
      body: `Las partes acuerdan que el plazo de vigencia de la locación será de ${doc.contractConfig.term.durationMonths} meses, a contar desde el día ${ctx.fIni}, por lo que su vencimiento se producirá de pleno derecho e indefectiblemente el día ${ctx.fFin}.`
    })
  },
  RENT_PRICE: {
    render: (doc, ctx) => ({
      titulo: 'PRECIO',
      body: `Las partes convienen un canon locativo de ${ctx.canon} mensuales, pagaderos por mes entero y adelantado entre el día ${ctx.pw.fromDay} y el día ${ctx.pw.toDay} de cada mes.`
    })
  },
  RENT_ADJUSTMENT: {
    render: (doc) => ({
      titulo: 'AJUSTE',
      body: `El canon locativo se actualizará de forma ${doc.financials.adjustment.frequency} según ${doc.financials.adjustment.index}, conforme lo libremente acordado entre las partes en los términos del DNU N.° 70/2023. El nuevo valor se calculará multiplicando el canon vigente por la variación acumulada del índice en el período de actualización, tomando los valores publicados por el organismo oficial competente correspondientes al período inmediato anterior al ajuste. En caso de que el índice no hubiera sido publicado a la fecha de vencimiento del período, se aplicará el último valor disponible, ajustándose retroactivamente una vez publicado el definitivo.`
    })
  },
  PAYMENT_METHOD: {
    render: (doc, ctx) => ({
      titulo: 'FECHA Y LUGAR DE PAGO',
      body: `El/La LOCATARIO/A se obliga a abonar el alquiler convenido por mes entero, entre el día ${ctx.pw.fromDay} y el día ${ctx.pw.toDay} de cada mes. El pago se efectuará por transferencia electrónica a la cuenta de titularidad del/la LOCADOR/A: ${ctx.pm.bankName}, CUIT ${ctx.pm.holderTaxId}, CBU/CVU/Alias ${ctx.pm.cbuOrCvu}. El/La LOCATARIO/A deberá enviar el comprobante de transferencia al correo electrónico declarado en el presente por el/la LOCADOR/A (${ctx.pm.receiptEmail}). En contrapartida, el/la LOCADOR/A extenderá el comprobante o factura electrónica correspondiente dentro de las 72 hs. (Res. N° 4004-E AFIP).`
    })
  },
  LATE_INTEREST: {
    render: (doc, ctx) => {
      const li = ctx.li;
      const pw = ctx.pw;
      let body = '';
      if (li.type === 'NONE') {
        body = `La mora en el pago de los alquileres se producirá de forma automática por el mero transcurso del tiempo a partir del día ${pw.toDay + 1} de cada mes y sin necesidad de interpelación previa. Las partes acuerdan expresamente que no se aplicarán intereses moratorios ni punitorios adicionales por atraso en el pago.`;
      } else if (li.type === 'DAILY_05' || li.type === 'DAILY_1') {
        const pctTxt = li.type === 'DAILY_05' ? 'cero coma cinco por ciento (0,5%)' : 'uno por ciento (1%)';
        body = `La mora en el pago de los alquileres se producirá de forma automática por el mero transcurso del tiempo y sin necesidad de interpelación ni gestión previa de ninguna naturaleza. Producida la mora, el/la LOCATARIO/A abonará los alquileres adeudados con más un interés punitorio equivalente al ${pctTxt} diario sobre el saldo adeudado, calculado desde el día 1° del mes en mora por cada día de atraso. Se otorga un plazo de gracia hasta el día ${pw.toDay} del mes en mora. El/La LOCADOR/A podrá rehusar el cobro del alquiler en mora sin el pago conjunto de este interés (Arts. 768, 790 y cc. CCyCN).`;
      } else {
        body = `La mora en el pago de los alquileres se producirá de forma automática por el mero transcurso del tiempo y sin necesidad de interpelación ni gestión previa de ninguna naturaleza. Producida la mora, el/la LOCATARIO/A abonará los alquileres adeudados con más un interés moratorio equivalente a la tasa activa para préstamos del Banco de la Nación Argentina, calculado desde el día 1° del mes en mora por cada día de atraso. Se otorga un plazo de gracia hasta el día ${pw.toDay} del mes en mora. El/La LOCADOR/A podrá rehusar el cobro del alquiler en mora sin el pago conjunto de este interés (Arts. 768, 790 y cc. CCyCN).`;
      }
      return { titulo: 'INTERESES', body };
    }
  },
  PROHIBITIONS: {
    render: () => ({
      titulo: 'PROHIBICIONES / INTRANSFERIBILIDAD',
      body: `El presente contrato de locación es intransferible. Le queda prohibido al LOCATARIO/A cederlo o subarrendarlo total o parcialmente, sin consentimiento del/la LOCADOR/A, ya sea en forma gratuita u onerosa, ni se podrá dar el inmueble en préstamo de uso, aunque sea gratuito, ni permitir su ocupación por terceros en ningún carácter —dicha restricción no alcanza a las modificaciones en la conformación del grupo familiar del/la LOCATARIO/A que pudieran suceder durante la relación locativa—. Asimismo, queda estrictamente prohibido usarlo indebidamente contrariando las leyes, ni darle otro destino que el establecido en los términos del artículo 1194 del Código Civil y Comercial de la Nación sin el consentimiento expreso del/la LOCADOR/A.`
    })
  },
  TAXES_UTILITIES: {
    render: (doc, ctx) => ({
      titulo: ctx.hasCondo ? 'IMPUESTOS / SERVICIOS / EXPENSAS' : 'IMPUESTOS Y SERVICIOS',
      body: ctx.hasCondo
        ? `Son obligaciones del/la LOCATARIO/A: a) El pago de los servicios públicos (luz, gas, agua, internet); b) Las expensas ordinarias; c) Transferir la titularidad de los servicios a su nombre dentro de los sesenta (60) días corridos desde la firma, y abonarlos hasta la fecha de entrega del inmueble. Son obligaciones del/la LOCADOR/A: a) Las expensas extraordinarias; b) El impuesto inmobiliario y tasas municipales que graven la propiedad; c) Las reparaciones necesarias para el normal uso del inmueble, salvo las ocasionadas por culpa del LOCATARIO/A; d) Notificar al LOCATARIO/A, con al menos 72 hs. de antelación, cualquier visita que quiera realizar al inmueble.`
        : `Son obligaciones del/la LOCATARIO/A: a) El pago de los servicios públicos (luz, gas, agua, internet); b) Transferir la titularidad de los servicios a su nombre dentro de los sesenta (60) días corridos desde la firma, y abonarlos hasta la fecha de entrega del inmueble. Son obligaciones del/la LOCADOR/A: a) El impuesto inmobiliario y cualquier otro tributo que grave la propiedad; b) Las reparaciones necesarias para el normal uso del inmueble, salvo las ocasionadas por culpa del LOCATARIO/A; c) Notificar al LOCATARIO/A, con al menos 72 hs. de antelación, cualquier visita que quiera realizar al inmueble.`
    })
  },
  PROPERTY_CONDITION: {
    render: (doc, ctx) => ({
      titulo: 'ESTADO DEL INMUEBLE',
      body: `El/La LOCATARIO/A declara que ha visitado el inmueble y comprobado que el mismo se encuentra desocupado y en buen estado de conservación. El/La LOCATARIO/A se obliga a preservar el inmueble y a restituirlo en iguales condiciones a las de recepción, salvo por el desgaste que se produzca por el normal uso de la cosa, en concordancia con los Arts. 1206 y 1207 del CCyCN. Serán a exclusivo cargo del/la LOCATARIO/A todas las reparaciones, reconstrucciones y/o refacciones que fueran menester realizar por su culpa o uso indebido, salvo las ocasionadas por fuerza mayor, hechos de terceros, vicios redhibitorios o por el normal uso de la cosa, que estarán a cargo del/la LOCADOR/A.${ctx.hasCondo ? ' El/La LOCATARIO/A declara conocer y aceptar el reglamento de copropiedad y su falta de cumplimiento será causal de rescisión.' : ''}`
    })
  },
  BREACH: {
    render: () => ({
      titulo: 'INCUMPLIMIENTO',
      body: `La violación por parte del/la LOCATARIO/A de cualquiera de las obligaciones que asume en el presente dará derecho al/la LOCADOR/A para optar entre exigir su cabal cumplimiento o dar por resuelto el presente contrato y exigir el inmediato desalojo del inmueble con el pago de los daños y perjuicios pertinentes.`
    })
  },
  NON_PAYMENT: {
    render: () => ({
      titulo: 'FALTA DE PAGO',
      body: `La falta de pago de dos (2) meses de alquiler consecutivos dará derecho al/la LOCADOR/A a considerar irrevocablemente rescindido el presente contrato de locación, pudiendo pedir el desalojo del bien y con derecho a reclamar las pérdidas e intereses que ocasione el incumplimiento.`
    })
  },
  KEY_RETURN: {
    render: () => ({
      titulo: 'ENTREGA DE LLAVES',
      body: `Al vencimiento del contrato, el/la LOCATARIO/A deberá devolver las llaves al/la LOCADOR/A. La recepción por parte del/la LOCADOR/A del inmueble locado, aún sin reserva alguna de su parte, no importará conformidad con el estado del inmueble, por lo que el/la LOCATARIO/A deberá requerir comprobante escrito de recepción en el que conste expresamente dicha circunstancia para su liberación.`
    })
  },
  EARLY_TERMINATION: {
    render: () => ({
      titulo: 'RESOLUCIÓN ANTICIPADA',
      body: `De acuerdo a lo establecido en el art. 1220 del Código Civil y Comercial de la Nación, el/la LOCATARIO/A puede resolver el contrato en cualquier momento, sin costo alguno de su parte, si el/la LOCADOR/A incumple la obligación de conservar el inmueble con aptitud para el uso y goce convenido, salvo cuando el daño haya sido ocasionado directa o indirectamente por el locatario; o por la garantía de evicción o la de vicios redhibitorios. Asimismo, el/la LOCATARIO/A podrá resolver la contratación en cualquier momento, mediante notificación fehaciente al/la LOCADOR/A, abonando en concepto de indemnización el equivalente al diez por ciento (10%) del saldo del canon locativo futuro, calculado desde la fecha de la notificación de la rescisión hasta la fecha de finalización pactada en el presente contrato (art. 1221 CCyCN, texto según DNU N.° 70/2023).`
    })
  },
  DOMICILES: {
    render: (doc, ctx) => ({
      titulo: 'DOMICILIOS DE LAS PARTES',
      body: `Las partes establecen los siguientes domicilios para todo lo relativo al presente contrato: a) LOCADOR/A — ${ctx.loc.legalAddress}; correo electrónico: ${ctx.loc.email}; b) LOCATARIO/A — en el inmueble locado; correo electrónico: ${ctx.inq.email}. Asimismo, LAS PARTES acuerdan habilitar las notificaciones por correo electrónico con acuse de recibo dirigido a las casillas declaradas, reconociéndoles plena validez cuando el remitente conserve constancia de envío y recepción.`
    })
  },
  JURISDICTION: {
    render: (doc, ctx) => ({
      titulo: 'JURISDICCIÓN',
      body: `Las partes se someten a la jurisdicción y competencia de los Tribunales Ordinarios con asiento en la jurisdicción del inmueble locado (${ctx.ciudad}), con expresa renuncia a cualquier otro fuero y/o jurisdicción que pudiera corresponderles.`
    })
  }
};
