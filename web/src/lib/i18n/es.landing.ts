import type { enLanding } from './en.landing.ts';

export const esLanding: Record<keyof typeof enLanding, string> = {
  'landing.mainNav': 'Navegación principal',
  'landing.rule': 'Regla',
  'landing.outputs': 'Entregas',
  'landing.limits': 'Límites',
  'landing.prices': 'Precios',
  'landing.faq': 'Dudas',
  'landing.tag': 'VIDEO LARGO → SHORTS 9:16',
  'landing.title': 'Entra un video largo. Salen Shorts revisados.',
  'landing.sub':
    'Transcribe, sugiere cortes a partir de las pausas y entrega el lote 9:16 con subtítulos. Una persona revisa cada corte antes de que salga.',
  'landing.cta': 'Enviar su primer video',
  'landing.watch': 'Ver la regla en marcha',
  'landing.ruleTitle': 'Cómo decide la regla.',
  'landing.step1': 'Pausas',
  'landing.step1Text':
    'El audio se analiza en busca de silencios. Una pausa mayor que el límite elegido separa una frase de otra.',
  'landing.step2': 'Cortes sugeridos',
  'landing.step2Text':
    'Las frases vecinas forman tramos de 18 a 60 segundos, puntuados por densidad de habla, duración y pausas en los bordes.',
  'landing.step3': 'Revisión humana',
  'landing.step3Text':
    'Alguien ajusta la entrada, la salida, la ventana 9:16 y el subtítulo. Solo lo aprobado entra en el lote.',
  'landing.outputsTitle': 'Qué sale de un lote.',
  'landing.outMp4': 'Clip 1080×1920 con el recorte aprobado y el subtítulo incrustado.',
  'landing.outSubs': 'Subtítulos sincronizados por palabra, uno por clip.',
  'landing.outEdl': 'Tiempos exactos para reabrir en el editor de video.',
  'landing.outReview': 'Enlace para que el cliente vea y apruebe sin cuenta, válido por 7 días.',
  'landing.limitsTitle': 'Qué hace y qué no.',
  'landing.does': 'Lo que hace Falvi',
  'landing.does1': 'Detecta silencios, transcribe con tiempos y sugiere cortes revisables.',
  'landing.does2': 'Permite mover el marco 9:16, editar subtítulos y descartar tramos antes del render.',
  'landing.does3': 'Muestra los minutos usados en cada video y genera un recibo por pago.',
  'landing.not': 'Lo que Falvi no hace',
  'landing.not1': 'No publica automáticamente en cuentas de YouTube, TikTok o Instagram.',
  'landing.not2': 'No descarga videos protegidos por derechos de autor de terceros.',
  'landing.not3': 'No inventa una “puntuación de viralidad garantizada”.',
  'landing.faqTitle': 'Preguntas directas.',
  'landing.q1': '¿Se puede cortar un video sin transcripción por IA?',
  'landing.a1':
    'Sí. Puede importar un archivo .vtt/.srt ya hecho: los cortes salen de las pausas del audio, sin llamar a ninguna IA.',
  'landing.q2': '¿Cómo funcionan el pago parcial y en cuotas?',
  'landing.a2':
    'Al cerrar la compra elige pagar al contado (Pix o tarjeta), dividir de 2 a 12 cuotas con tarjeta o pagar una entrada ahora (30 %, 50 % o 70 %) y saldar el resto en un máximo de 30 días, con recibo por cada pago.',
  'landing.q3': '¿Los cortes se pueden reabrir en Premiere o DaVinci Resolve?',
  'landing.a3':
    'Sí. Además de los archivos .mp4 en 9:16, el lote incluye la lista de cortes en .edl y .csv con los tiempos exactos.',
  'landing.builtBy': 'Creado por',
  'landing.recover': 'Recuperar contraseña',
  'landing.credits': 'Créditos de las fotos',
  'landing.plansTitle': 'Paquetes por minutos de video, con pago flexible.',
  'landing.aboutPlans': 'Sobre los paquetes',
  'landing.aboutPlansText':
    'Los minutos se cuentan por video enviado. El proveedor confirma el pago (Pix o tarjeta) antes de que los minutos entren en la cuenta, y cada pago genera un recibo.',
  'landing.noteCriador': 'Subtítulos .srt y .vtt',
  'landing.noteEstudio': 'Lote .zip con .edl y .csv',
  'landing.noteAgencia': 'Varios clientes y recibos por cuota',
  'landing.choose': 'Elegir {name}',
  'landing.simulator': 'Simulador de formas de pago',
  'landing.simTitle': 'Cómo puede pagar el paquete {name} ({value})',
  'landing.modes': 'Modalidad de pago',
  'landing.full': 'Al contado',
  'landing.installments': 'Cuotas {min}–{max}×',
  'landing.part': 'Una parte ahora',
  'landing.simFull': 'Al contado (Pix o tarjeta): {value} · los minutos entran cuando se confirma el pago.',
  'landing.simInstallments': 'De {min}× a {max}× con tarjeta: por ejemplo 6× de {value}.',
  'landing.simPart': 'Una parte ahora: {now} hoy + {later} en un máximo de {days} días.',
  'landing.proofTitle': 'Hoja de cortes',
  'landing.proofTag': 'Ejemplo con habla ficticia · fragmento de {time}',
  'landing.proofList': 'Cortes sugeridos',
  'landing.proofReady': 'listo',
  'landing.proofReview': 'revisar',
  'landing.proofOutput': 'Salida 9:16 · C0{n}',
  'landing.proofPause': 'Pausar la demostración',
  'landing.proofPlay': 'Reproducir la demostración',
  'landing.proofRange': 'Pausa que separa frases',
  'landing.altQ1': 'Dos personas frente a frente en una mesa de grabación, cada una con su micrófono',
  'landing.altQ2': 'Una persona a la izquierda habla al micrófono y otra la escucha, de perfil, a la derecha',
  'landing.altQ3': 'Una persona habla al micrófono mientras otra, de espaldas, la escucha',
  'demo.s1':
    'Todo video largo esconde tres o cuatro ideas que funcionan solas, y el trabajo es encontrar dónde empieza cada una.',
  'demo.s2':
    'La primera pista es la pausa: quien respira antes de una frase suele estar abriendo un tema nuevo.',
  'demo.s3': 'Por eso el corte nace en la pausa y termina en la pausa, nunca en medio de una palabra.',
  'demo.s4': 'Después viene la densidad: un tramo lleno de habla vale más que uno lleno de silencio.',
  'demo.s5': 'Un Short necesita un gancho en los primeros segundos y un final que cierre la idea.',
  'demo.s6':
    'Con el tramo elegido, la ventana vertical sigue a quien habla y el subtítulo entra palabra por palabra.',
  'demo.s7':
    'Quien revisa ajusta el inicio, el final y la ventana, y solo entonces aprueba el corte para el lote.',
  'demo.s8':
    'En el lote salen los clips en 1080 por 1920, los subtítulos y la lista de tiempos para cualquier editor.',
  'demo.s9':
    'Nada de esto se publica solo: el archivo queda listo y la decisión sigue en manos de quien firma el video.',
  'demo.s10':
    'Si el cliente necesita aprobar, un enlace de revisión muestra solo lo liberado y vale por siete días.',
  'demo.s11': 'Una entrevista larga suele dar más de un corte, porque cada pregunta abre una idea propia.',
  'demo.s12':
    'Conviene revisar los nombres propios y los términos técnicos del subtítulo antes de aprobar el tramo.',
  'demo.s13':
    'Cuando la ventana queda lejos de quien habla, basta arrastrar el marco hasta el rostro correcto.',
  'demo.s14': 'La hoja de cortes muestra el tiempo de entrada y de salida de cada clip del lote.',
  'demo.s15': 'Un tramo flojo se descarta en la revisión y simplemente no entra en el archivo final.',
  'demo.s16': 'El resto sigue al render en 1080 por 1920 con el subtítulo ya en su sitio.',
  'demo.s17':
    'Quien produce para clientes obtiene un historial claro de lo aprobado y de lo que quedó fuera.',
  'demo.s18': 'El enlace de revisión evita archivos pesados en el chat y respuestas perdidas por el camino.',
  'demo.s19': 'Un estudio pequeño suele grabar una vez por semana y publicar fragmentos durante varios días.',
  'demo.s20':
    'Con la lista de tiempos en la mano, cualquier editor reabre el material y ajusta lo que quiera.',
  'demo.s21':
    'Al final, el lote llega en un archivo comprimido, con video, subtítulos y tiempos de cada corte.',
};
