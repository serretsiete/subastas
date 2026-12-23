# Web personal de subastas: estructura del proyecto

Fecha: 22/12/2026. Estado: web publicada, con once fuentes automáticas, todas de organismos públicos. Los pasos de puesta en marcha están en [GUIA.md](GUIA.md).

## 1. Qué va a mostrar

| Tipo | Territorio |
|---|---|
| Inmuebles (viviendas, locales, parkings, fincas, solares) | Toda España |
| Pertenencias (joyas, maquinaria, mobiliario, electrónica, derechos) | Toda España |
| Vehículos (coches, motos, furgonetas, camiones, embarcaciones) | Toda España: 17 comunidades, Ceuta y Melilla |

Desde el 22/12/2026 entra todo, de toda España. Los filtros de comunidad, provincia y distancia sirven para acotar.

- La ubicación es la **del bien**, no la del organismo. Un juzgado de Madrid puede subastar un piso en Girona.
- Si no se sabe dónde está el bien, no se inventa. En **Por clasificar** se filtra por la provincia de quien subasta (`detalles.prov_organismo`).
- Un inmueble sin provincia publicada enseña «Probablemente en…»: la del código registral, la del registro de la propiedad o la del juzgado o ayuntamiento que subasta. Se calcula al abrir la web y no se guarda.

## 2. De dónde salen los datos

No hay que visitar 8.132 webs de ayuntamientos. Muchos organismos publican en portales comunes, así que se empieza por ellos y se añaden ayuntamientos concretos después.

| Prioridad | Fuente | Qué aporta | Cómo se obtiene | Situación comprobada |
|---|---|---|---|---|
| 1 | Portal de Subastas del BOE | Judiciales, notariales, AEAT y otras administraciones. Es la fuente principal | Alertas oficiales por correo | Alertas creadas, falta el lector del correo. Su `robots.txt` prohíbe los robots en todo el portal |
| 1 | API de datos abiertos del BOE | Subastas judiciales de toda España, Hacienda, Seguridad Social y otros organismos | API oficial, dos veces al día | Funciona. De las judiciales y las de Hacienda solo da el número, quién la convoca y el enlace: entran en **Por clasificar**. Las agencias autonómicas, diputaciones y ayuntamientos titulan su anuncio solo con su nombre: se abren todos y se guardan los que enlazan a una subasta |
| 2 | AEAT, "otras subastas" | Aduanas: vehículos y mercancía intervenida | Lectura de su web, dos veces al día | Conectada. Las fotos y los lotes están en PDF y se enlazan |
| 2 | Seguridad Social | Inmuebles y vehículos embargados | Lectura de su web, dos veces al día | Conectada. Se guarda todo, sin nombres de deudores |
| 3 | Agència Tributària de Catalunya | Bienes embargados por la Generalitat | Alta manual, o permiso | `robots.txt` bloquea los robots genéricos |
| 2 | CIDO, de la Diputació de Barcelona | Subastas y ventas de ayuntamientos y organismos catalanes | Datos abiertos (CC BY), dos veces al día | Conectada |
| 2 | Plataforma de Contratación del Sector Público | Ventas de inmuebles, vehículos y otros bienes de ayuntamientos, diputaciones y ministerios de toda España, lote a lote | Archivos de datos abiertos de Hacienda, dos veces al día. Nunca se recorren sus páginas: su `robots.txt` lo prohíbe | Conectada. Se baja el paquete del mes actual y, hasta el día 10, también el del anterior |
| 2 | Plan Nacional sobre Drogas | Vehículos y barcos decomisados por Policía, Guardia Civil y Aduanas | Lectura de su web, dos veces al día | Conectada. Solo da lugar, fechas y enlace a la subasta |
| 2 | Patrimonio del Estado | Subastas y ventas directas de inmuebles y otros bienes de las delegaciones de Hacienda | Sus canales RSS y la ficha de cada anuncio | Conectada (`portales.mjs`) |
| 2 | Hacienda Foral de Bizkaia | Bienes embargados, con fotos, depósito y fechas | Solo enlace, en rojo en el **Panel** | Pide un código para comprobar que eres una persona. No se lee |
| 2 | Diputación de Cáceres (OARGT) | Inmuebles embargados, con fotos e importes | Solo enlace, en rojo en el **Panel** | Su web corta la conexión desde GitHub. No se lee |
| 2 | BASE, Diputació de Tarragona | Inmuebles embargados | Lectura de su web | Conectada. Solo da el municipio y el enlace al portal del BOE |
| 2 | Ministerio de Defensa (INVIED) | Subastas de viviendas, locales y suelo | Lectura de su web | Conectada. Avisa cuando hay una y enlaza los pliegos |
| 2 | Boletines provinciales y autonómicos | Ventas de ayuntamientos pequeños y de comunidades que no salen en otro sitio | Sumario del día de 25 boletines provinciales y 6 autonómicos (`boletines.mjs`). Los de Teruel y Zaragoza, por los datos abiertos de Aragón | Conectada. Da el título, el ayuntamiento y el enlace: el precio y el plazo están en el anuncio. Los demás boletines van en el **Panel** con el color que da `caminoDe` |
| - | Gipuzkoa, Suma, INCASÒL, Adif, Navarra y otros | Bienes embargados o patrimoniales | Solo enlace, en el **Panel** | Cada uno con su motivo. La lista está en `SIN_ACCESO`, en `web/js/app.js`, y el color lo da `caminoDe`, en `web/js/calculos.js`, según lo guardado: verde si sus subastas llegan por otra vía, naranja si llegan en parte o con las alertas del correo, y rojo si no llegan |
| - | Escrapalia e IAG Auction | Donde se puja por decomisos, por el Ayuntamiento de Madrid y por otros | Solo enlace en **Vehículos** | Sus condiciones prohíben reproducir anuncios y fotos |
| 4 | Ayuntamientos que solo publican en su propia web | Vehículos de depósito municipal | Buscador de **Ayuntamientos** | No existe un registro único. Los revisados (Zaragoza, Barcelona, Ponferrada, Jaén, Cuenca) subastan en el portal del BOE, y Benavente en la plataforma del Estado |

Los anuncios de la AEAT en el BOE solo traen el identificador y el enlace: ni bien, ni precio, ni fechas. Entran en la sección **Por clasificar** para completarlos o descartarlos.

### El punto delicado: el portal del BOE

Un `robots.txt` no es una ley, pero expresa que el portal no quiere lectura automática, y pueden bloquear a quien lo haga. Por eso propongo este orden:

1. **Alertas oficiales.** El portal permite a los usuarios registrados guardar búsquedas y recibir un correo cuando se abre una subasta que encaja.
2. **Pedir autorización** a la Agencia Estatal BOE para una consulta diaria de bajo volumen y uso personal.
3. **Alta manual** desde la web, pegando los datos, para lo que interese y no llegue por otra vía.

Límite de las alertas: avisan al abrirse la subasta, así que las que ya están abiertas el primer día hay que darlas de alta a mano. Tampoco sé aún qué datos trae cada correo. Si solo trae el identificador y el enlace, la ficha tendrá esos datos y el resto se consultará en el BOE.

## 3. Cómo encajan las piezas

```
Correo de alertas del BOE ──> Google Apps Script ──┐
API del BOE, AEAT, Seg. Social ──> GitHub Actions ─┼──> Supabase ──> Web (GitHub Pages)
Alta manual desde la web ──────────────────────────┘       │
                                                    limpieza diaria
```

| Pieza | Herramienta | Motivo |
|---|---|---|
| Web | HTML, CSS y JavaScript sin compilación, en GitHub Pages | Gratis, y no hay que instalar nada |
| Datos y acceso | Supabase (Postgres + login) | Filtros, búsqueda y usuario único |
| Lectores de fuentes | Node en GitHub Actions, 2 veces al día, a la hora que marca Supabase | Gratis y con registro de errores |
| Correos | Google Apps Script sobre una etiqueta de Gmail | No hay que guardar la contraseña del correo |
| Limpieza | `pg_cron` dentro de Supabase | No depende de GitHub |

## 4. ¿Basta con los planes gratis?

**Sí, para uso personal.**

| Servicio | Límite gratis | Uso previsto | Conclusión |
|---|---|---|---|
| Supabase, base de datos | 500 MB | Unos 100 MB con 20.000 subastas a 5 KB cada una (estimación) | Suficiente |
| Supabase, tráfico | 5 GB al mes | Una persona, con listas paginadas | Suficiente |
| Supabase, archivos | 1 GB | 0: se enlazan fotos y PDF, no se copian | Suficiente |
| GitHub Actions | 2.000 min/mes en privado; gratis en público | Unos 300 min/mes (estimación) | Suficiente |

Tres condiciones que hay que tener en cuenta:

- **Supabase pausa** los proyectos gratis tras 1 semana sin actividad. La carga diaria debería evitarlo.
- **No hay copias de seguridad** automáticas en el plan gratis. Las subastas se pueden volver a cargar; notas y favoritos se exportarán cada semana a tu ordenador con un botón.
- **GitHub Pages gratis exige repositorio público.** El código sería visible, pero los datos no: están en Supabase, detrás de tu login. Además, GitHub desactiva las tareas programadas de un repositorio público tras 60 días sin actividad, así que la web avisará si una fuente lleva más de 48 horas sin actualizarse.

## 5. Base de datos

| Tabla | Contenido |
|---|---|
| `fuentes` | Cada portal, su método y si está activo |
| `subastas` | Identificador oficial, fuente, organismo, estado, inicio, fin, enlace, `borrar_el` |
| `lotes` | Tipo, descripción, municipio, importes y datos propios del inmueble o vehículo |
| `seguimiento` | Favoritos, notas, puja máxima personal |
| `adjudicaciones`, `meses_leidos` | Precios de venta de subastas parecidas y qué meses del historial ya se han leído |
| `ejecuciones` | Resultado de cada carga: fecha, nuevas, cambiadas, errores |

- Una subasta puede tener varios lotes, por eso van separados.
- `fuente + identificador oficial` es único, y así no se duplica al recargar.
- No se guardan nombres ni DNI de deudores. No hacen falta y son datos personales.

## 6. Borrado a los 30 días

1. Cuando una subasta pasa a finalizada o cancelada, se calcula `borrar_el = fecha de fin + 30 días`.
2. Cada noche se borran las subastas con `borrar_el` vencido.
3. El borrado arrastra **todo** lo relacionado: lotes, datos del bien, enlaces, favoritos y notas.
4. Los lectores ignoran las subastas terminadas hace más de 30 días, para que no reaparezcan.

Casos especiales:

- **Suspendida:** no cuenta como finalizada, porque puede reanudarse.
- **Del Portal del BOE sin fecha:** casi todas cierran entre 23 y 27 días después del anuncio, y ninguna de las comprobadas pasó de 38. Cada noche, las anunciadas hace 40 días se dan por terminadas, y a los 54 (24 de plazo y 30 más) se borran. Las de Guardadas no se tocan.
- **Las demás sin fecha:** se borran a los 90 días de publicarse, salvo que estén en Guardadas.
- **Prórroga:** si cambia la fecha de fin, se recalcula el borrado.
- **Aviso previo:** los favoritos muestran "se borra en X días" durante la última semana.

El correo original de la alerta también se envía a la papelera de Gmail al cumplirse el plazo, si lo activas.

## 7. Pantallas

El menú tiene tres opciones: **Buscar, Guardadas y Ajustes**. En el móvil va abajo.

1. **Buscar:** tres preguntas (qué buscas, dónde y hasta cuánto). Debajo, las guardadas que terminan esta semana y las subastas cercanas.
2. **Listados** de inmuebles, vehículos y otros objetos: tarjetas iguales con foto, qué es, dónde, precio, depósito y días que quedan. Los demás filtros están en «Más filtros», y los anuncios incompletos, al final, en «Con pocos datos». «Ver mapa» usa cartografía del IGN.
3. **Anuncios sin detalles:** los que solo publican su número. **Rellenar** los completa con el texto que tú copias del portal del BOE: una ficha, un correo de alerta o una página de resultados con hasta 500 subastas. Los publicados hace 25 días o más y sin fecha van aparte, en «Probablemente terminadas».
4. **Ficha:** cinco respuestas (qué es, cuánto cuesta, cuándo acaba, qué riesgos tiene y qué hago ahora). Lo demás está plegado debajo.
5. **Pisos de bancos** en Cataluña, a precio fijo. Las condiciones de sus portales no permiten copiar los anuncios, así que se abre la búsqueda ya filtrada en Idealista (solo bancos) y en la web de cada banco. Los que interesan se guardan a mano. No se mezclan con las subastas.
6. **Guardadas:** agrupadas por fase, con tu puja máxima y una tabla para compararlas.
7. **Ajustes:** estado de las fuentes (el **Panel**), pegar alertas, añadir una subasta, los 8.132 ayuntamientos, copia de datos y Street View.
En la ficha se separarán siempre **valor de subasta, tasación, puja mínima y depósito**, porque confundirlos sale caro. Los datos son orientativos: antes de pujar manda el anuncio oficial.

## 8. Seguridad

- Un único usuario, con el registro público cerrado.
- Reglas RLS en todas las tablas: sin login no se lee nada.
- La clave de administración de Supabase solo estará en los secretos de GitHub, nunca en el código.
- El script de Gmail usará una clave propia que solo permite añadir subastas.

## 9. Ayuntamientos

[datos/municipios.csv](datos/municipios.csv) contiene los **8.132 municipios** del INE a 1 de enero de 2026, con código, provincia y comunidad. De ellos, 947 son catalanes: Barcelona 311, Girona 221, Lleida 231 y Tarragona 184.

Sirve para los filtros y para ubicar cada bien. El INE no da la web de cada ayuntamiento, así que la pantalla **Ayuntamientos** abre una búsqueda en internet para cada uno.

## 10. Fases

| Fase | Resultado | Terminada cuando |
|---|---|---|
| 0. Prueba de datos | Un correo de alerta real y anuncios reales de la API | Sabemos qué campos llegan |
| 1. Base | Repositorio, Supabase, tablas, municipios y login | Solo tú puedes entrar |
| 2. Primeras fuentes | API del BOE y alertas por correo | Entran subastas solas y sin duplicados |
| 3. Web | Listas, filtros, ficha, favoritos y alta manual | Se usa bien en móvil y ordenador |
| 4. Limpieza | Borrado a 30 días y panel de fuentes | Una subasta de prueba desaparece entera |
| 5. Más fuentes | AEAT, Seguridad Social, boletines catalanes y ayuntamientos | Cada una cargada y vigilada |
| 6. Extras | Mapa y avisos | Según lo que eches en falta |

La fase 0 va primero porque decide cuánto detalle tendrán las fichas.

Hecho a 22 de diciembre de 2026: fases 1, 3, 4, el mapa y la pestaña Bancos. El lector de alertas por correo (fases 0 y 2) está hecho desde el 23 de diciembre: se conecta en Ajustes, «Alertas del BOE por correo».

### Mejoras tras comparar con otras webs

Se han mirado subastas.ai, MundoSubastas, Cazasubastas, MapaSubastas y SubastasIA (diciembre de 2026).

| Orden | Mejora | Estado |
|---|---|---|
| 1 | Calculadora de puja u oferta máxima, con impuesto, cargas, reforma y margen | Hecha |
| 2 | Qué pasa en una judicial según lo que ofrezcas, y su depósito del 20 % | Hecha |
| 3 | Lista de riesgos por revisar en cada ficha | Hecha |
| 4 | Fases de cada subasta, agrupadas en Guardadas | Hecha |
| 5 | Comparar las guardadas en una tabla | Hecha |
| 6 | Añadir el cierre al calendario, con dos avisos | Hecha |
| 7 | Etiqueta «Nueva» desde la última visita | Hecha |
| 8 | Descargar los resultados para Excel | Hecha |
| 9 | Búsquedas guardadas, con aviso de cuántas nuevas hay | Pendiente |
| 10 | Cambios de precio de los inmuebles de bancos guardados | Hecha. El precio de hoy se apunta a mano, porque sus portales no dejan copiarlo |
| 11 | Guía corta con las palabras de las subastas | Pendiente |
| 12 | Leer solas las alertas del BOE | Hecho: Google Apps Script manda los correos (`web/js/correos.js`) y `lectores/correos.mjs` los guarda |
| 13 | Precios a los que se adjudicaron subastas parecidas | Hecha, con las ventas de ayuntamientos y organismos de la Plataforma de Contratación. Sin el nombre de quien compra; se borran a los dos años |

Los cálculos y riesgos están en `web/js/estudio.js`, y lo que apuntas se guarda en la columna `plan` de `seguimiento`. Los tipos salen de la [Agencia Tributaria de Cataluña](https://atc.gencat.cat/es/tributs/itpajd/tpo/tarifes-tipus/) y las reglas judiciales, de la [Ley de Enjuiciamiento Civil](https://www.boe.es/buscar/act.php?id=BOE-A-2000-323#a670). Si cambian, hay que actualizarlos ahí.

## 11. Qué necesito de ti

1. Cuenta gratuita en GitHub y en Supabase.
2. Registro en el Portal de Subastas del BOE, y estas alertas:
   - Inmuebles: una por provincia catalana (4).
   - Otros bienes muebles: una por provincia catalana (4).
   - Vehículos: una para toda España (1).
3. Un correo de alerta recibido, para ver su formato.

Las contraseñas las introduces siempre tú; no me las pases por el chat.

## Fuentes consultadas

- [Hacienda, datos abiertos de la Plataforma de Contratación](https://www.hacienda.gob.es/es-ES/GobiernoAbierto/Datos%20Abiertos/Paginas/licitaciones_plataforma_contratacion.aspx)
- [Plan Nacional sobre Drogas, subastas](https://pnsd.sanidad.gob.es/delegacionGobiernoPNSD/fondoBienesDecomisados/proximas/home.htm)
- [Agencia Tributaria, otras subastas](https://sede.agenciatributaria.gob.es/Sede/deudas-apremios-embargos-subastas/otras-subastas.html)
- [INE, relación de municipios 2026](https://www.ine.es/daco/daco42/codmun/diccionario26.xlsx)
- [Portal de Subastas, robots.txt](https://subastas.boe.es/robots.txt)
- [BOE, condiciones de reutilización](https://www.boe.es/informacion/aviso_legal/index.php): permite reutilizar citando la fuente. No menciona el portal de subastas.
- [AEAT, preguntas frecuentes sobre pujas](https://sede.agenciatributaria.gob.es/Sede/deudas-apremios-embargos-subastas/subastas/preguntas-frecuentes/pujas.html)
- [Precios de Supabase](https://supabase.com/pricing.md)
- [GitHub Actions, facturación](https://docs.github.com/en/billing/concepts/product-billing/github-actions) y [tareas programadas](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
- [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
