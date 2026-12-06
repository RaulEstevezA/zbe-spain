# ZBE Spain · Documentación

ZBE Spain es una demo independiente que muestra en un mapa interactivo las Zonas de Bajas Emisiones (ZBE) de España, con las reglas que se aplican ahora mismo a la etiqueta ambiental de la DGT que elijas, y comprueba rutas en coche frente a ellas. Cuando una ruta entra en una zona en la que tu etiqueta no puede entrar, indica hasta dónde puedes llegar antes del límite, para buscar dónde dejar el vehículo.

No es un servicio oficial de la DGT ni de ningún ayuntamiento. Los datos son orientativos, no se tienen en cuenta las excepciones personales y una ruta no garantiza el acceso legal.

## Objetivos

- Mostrar solo datos reales de las zonas, leídos en directo de una fuente mantenida, sin inventar perímetros ni reglas.
- Ser claro con la incertidumbre: las zonas cuyo acceso depende de condiciones, o que no publican reglas, se señalan para revisarlas en lugar de darlas por permitidas o prohibidas.
- Funcionar gratis: alojamiento estático en GitHub Pages y servicios públicos gratuitos, sin claves, cuentas ni servidor propio.
- Mantener el núcleo geográfico pequeño, tipado y con tests, separado de la interfaz.

## Funciones

- **Elección de etiqueta.** El menú pide la etiqueta en cada visita (cero emisiones, ECO, C, B o sin etiqueta) y abre el mapa con ella. No se guarda nada: ni la etiqueta, ni las direcciones, ni las rutas.
- **Zonas coloreadas según el veredicto.** Cada zona aparece como prohibida, prohibida en aviso, con condiciones, permitida o sin reglas publicadas, siempre con su nombre en texto y nunca solo con el color. Por debajo del nivel de zoom 10 cada zona se marca además con un punto, para que las pequeñas sigan viéndose.
- **Ficha de la zona.** Al elegir una zona en el mapa o en la lista se muestra su veredicto para tu etiqueta, las condiciones que se aplican ahora, cada regla publicada con su horario y fechas, la situación de las sanciones, la fiabilidad de los datos, la fecha en que Atlas ZBE la revisó y un enlace a la fuente oficial.
- **Veredictos que siguen el reloj.** Las reglas con horario se vuelven a evaluar cada minuto en hora peninsular, y el mapa, la ficha y la ruta se actualizan con ellas.
- **Planificación de rutas.**
  - El origen y el destino se pueden buscar como direcciones de España (con Intro) o marcar en el mapa.
  - La ruta se pide en cuanto están los dos y se recalcula al cambiar la etiqueta.
- **Comprobación de la ruta.**
  - La ruta se dibuja en verde donde se puede circular y en rojo discontinuo dentro de las zonas prohibidas.
  - El resumen indica la distancia hasta el último punto antes de la primera zona prohibida, la distancia desde ahí hasta el destino, y la longitud y el tiempo de toda la ruta.
  - Siempre recuerda que ese punto no es necesariamente un lugar donde se pueda parar o aparcar.
- **Origen dentro de una zona.** Si sales de una zona prohibida, un cuadro aparte lo indica y la salida se dibuja en rojo. Cruzar otras zonas de la misma ciudad al salir no cuenta como una entrada nueva.
- **Vías excluidas.** Las autovías que una ciudad excluye de su zona, como la A-3 dentro de Madrid hasta la M-40, se detectan y se dibujan en verde con una línea clara en el centro, para que quede claro que se puede circular por ellas aunque atraviesen la zona.
- **Zonas que conviene revisar.** Las zonas con condiciones o sin reglas publicadas no cortan la ruta. Se listan bajo el resultado, y el resumen indica si el origen o el destino están dentro de alguna.
- **Dónde dejar el coche.**
  - Si lo pides, el resumen muestra hasta cinco aparcamientos públicos fuera de las zonas prohibidas cerca del punto de parada, primero los disuasorios, con su tipo, precio y plazas cuando OpenStreetMap los tiene.
  - Si alrededor del punto todo es zona, la búsqueda retrocede por la ruta.
- **Móvil.** Primero van la etiqueta y los campos de la ruta, después el mapa y después el resultado. Una etiqueta de estado junto a los campos resume el resultado en pocas palabras y lleva hasta él.
- **Español e inglés.** El idioma se comparte con el resto del portfolio mediante `localStorage["lang"]` y se aplica antes de pintar la página.
- **Accesibilidad.** Navegación con teclado, foco visible, mensajes de estado anunciados a los lectores de pantalla y respeto a `prefers-reduced-motion`.

## Cómo se comprueba una ruta

```text
Zonas de Atlas ZBE + etiqueta + hora actual  →  veredicto de cada zona  →  zonas prohibidas (prohibida, en aviso)
Ruta de OSRM  →  cruces con los límites prohibidos  →  tramos  →  punto de parada, vías excluidas, zonas a revisar
```

1. **Veredictos.** Cada zona se evalúa para la etiqueta elegida en el momento actual (ver [Criterio de las restricciones](#criterio-de-las-restricciones)). Solo cortan la ruta las zonas prohibidas o en aviso.
2. **Cruces.**
   - La ruta se cruza con los límites de las zonas prohibidas cuyo recuadro toca el de la ruta.
   - Cada cruce divide la ruta en trozos, y el punto medio de cada trozo indica si está dentro de una zona.
   - Comprobar trozos enteros, en lugar de cada cruce, resuelve las rutas que empiezan dentro de una zona, que solo tocan un límite, que cruzan huecos de una zona o que cruzan varias zonas.
3. **Tramos.** Los trozos seguidos del mismo tipo se unen. Los que están dentro de una zona prohibida son `restricted`; el resto, `allowed`.
4. **Origen dentro de una zona.** Las zonas de la ciudad donde empieza la ruta son el área de la que se sale. La primera entrada se busca en una zona de otra ciudad, y la salida termina donde la ruta deja esa área por última vez antes de esa entrada.
5. **Punto de parada.** El último punto antes de la primera entrada se sitúa 30 m antes del límite, siguiendo la ruta.
6. **Vías excluidas.**
   - En los tramos permitidos, cada 40 m se comprueba la ruta a 30, 80 y 200 m a cada lado, en perpendicular a su dirección.
   - Una muestra con zona prohibida a ambos lados, a la misma distancia, forma parte de una vía excluida.
   - Las muestras separadas menos de 600 m se unen, para que los enlaces no corten una autovía, y los tramos de menos de 150 m se descartan.
7. **Zonas que conviene revisar.** Las zonas con condiciones o sin reglas publicadas que la ruta cruza, o en las que empieza o termina, se listan aparte.
8. **Aparcamientos.**
   - Se pide a Nominatim `[amenity=parking]` dentro de un cuadrado de 3 km alrededor del punto de parada.
   - Solo se conservan los aparcamientos abiertos al público, o sin etiqueta de acceso, y fuera de toda zona prohibida. Se ordenan por distancia, y los disuasorios cuentan como si estuvieran medio kilómetro más cerca.
   - Si no hay ninguno, la búsqueda pasa al inicio de la vía excluida que lleva al punto y después retrocede por la ruta cada 3 km, con un máximo de cuatro búsquedas.

## Criterio de las restricciones

La demo evalúa un **turismo de un visitante**: no empadronado en la ciudad y sin excepciones personales (residentes, autorizaciones, vehículos históricos, personas con movilidad reducida). Las reglas se aplican **ahora**, en hora peninsular. No se conocen los festivos, así que todos los días se tratan como laborables.

| Veredicto             | Significado                                                                                                                                                              | Corta la ruta               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| Prohibida             | Tu etiqueta no puede entrar ahora y se multa                                                                                                                             | Sí                          |
| Prohibida, en aviso   | Tu etiqueta no puede entrar, pero aún no se multa                                                                                                                        | Sí                          |
| Con condiciones       | Depende del horario, de episodios de contaminación, del combustible, de un número de días al año, de ir solo a un aparcamiento o de circular solo por calles señalizadas | No, se lista para revisarla |
| Permitida             | Ninguna regla publicada restringe ahora tu etiqueta; también las zonas que existen pero están suspendidas o no tienen restricciones                                      | No                          |
| Sin reglas publicadas | La fuente no publica las reglas de esta zona                                                                                                                             | No, se lista para revisarla |

Las reglas que Atlas ZBE no describe de una forma conocida se descartan en lugar de suponerlas. Una zona cuyos datos no se pueden leer se omite, y la línea de estado indica cuántas se han omitido.

## Tecnología

- TypeScript y [Vite](https://vite.dev/), sin framework. La compilación es estática: dos páginas HTML con sus scripts y estilos.
- [Leaflet 1.9.4](https://leafletjs.com/) con teselas de [OpenStreetMap](https://www.openstreetmap.org/), invertidas con CSS para el tema oscuro.
- [Turf](https://turfjs.org/) en módulos sueltos (`@turf/line-intersect`, `@turf/boolean-point-in-polygon`, `@turf/along` y otros), no el paquete completo.
- [Vitest](https://vitest.dev/) para el núcleo geográfico, [oxlint](https://oxc.rs/docs/guide/usage/linter) y [Prettier](https://prettier.io/).
- GitHub Pages y GitHub Actions para la publicación.

## Arquitectura

```text
Navegador (GitHub Pages)                                      Servicios públicos
index.html ── menu/main.ts ── selector de etiqueta ── map.html?label=B
map.html ── app/main.ts ─┬─ zones/atlas-zbe-source.ts ──────▶  datos.atlaszbe.es/v1  (zonas, créditos)
                         ├─ routing/osrm-router.ts ─────────▶  router.project-osrm.org  (rutas en coche)
                         ├─ routing/nominatim-geocoder.ts ──▶  nominatim.openstreetmap.org  (direcciones, aparcamientos)
                         ├─ zones/restriction.ts, routing/route-check.ts, routing/corridors.ts  (en el navegador)
                         └─ map/*.ts (Leaflet) ─────────────▶  tile.openstreetmap.org  (mapa base)
```

| Carpeta                    | Función                                                                                                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/zones/`               | Descarga y lectura de Atlas ZBE, el reloj español, el veredicto de cada zona para una etiqueta y los textos de veredictos y reglas                                            |
| `src/routing/`             | Rutas de OSRM, búsqueda en Nominatim con su límite de una petición por segundo, la comprobación de la ruta, las vías excluidas y los aparcamientos. Sin DOM: todo tiene tests |
| `src/map/`                 | Leaflet: mapa base, zonas, la ruta dibujada con sus marcadores y la selección de un punto en el mapa                                                                          |
| `src/app/`                 | La página del mapa: composición y estado compartido (`main.ts`), estado de los datos, leyenda, ficha y lista de zonas, formulario y resumen de la ruta                        |
| `src/menu/`, `src/labels/` | La página del menú, las tarjetas de etiqueta y el enlace que pasa la etiqueta al mapa                                                                                         |
| `src/i18n/`                | Idioma compartido con el portfolio, traducción del HTML estático y selector de idioma                                                                                         |
| `src/styles/`              | Tokens de diseño y fundido copiados de la guía de estilo del portfolio, y los estilos de cada página                                                                          |

El HTML está escrito en español, y cada elemento traducible lleva su texto en inglés en `data-en`. El contenido que crean los scripts se traduce solo al cambiar de idioma. El texto de fuentes externas se escribe con `textContent`, nunca con `innerHTML`. Cada petición tiene un tiempo máximo, y cada fallo explica qué ha pasado y qué puede hacer el visitante.

## Estructura del proyecto

```text
.
├── .github/workflows/deploy-demo.yml
├── docs/zbe-spain.png
├── src/
│   ├── app/
│   ├── i18n/
│   ├── labels/
│   ├── map/
│   ├── menu/
│   ├── routing/
│   ├── styles/
│   └── zones/
├── index.html
├── map.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── LICENSE
├── README.md
├── README_en.md
└── README_es.md
```

## Fuentes de datos y servicios

### Atlas ZBE

Las zonas vienen de [Atlas ZBE](https://atlaszbe.es), un conjunto de datos abierto de las Zonas de Bajas Emisiones de España que combina los datos de la DGT con fuentes municipales y se revisa a diario. El mapa lee `zonas.json` y `meta.json` de [datos.atlaszbe.es/v1](https://datos.atlaszbe.es/v1/) cada vez que se abre, así que las zonas nuevas y los cambios de perímetro aparecen sin actualizar la demo.

- 123 zonas al escribir esto, cada una con su perímetro como MultiPolygon, sus reglas por etiqueta y horario, la situación de las sanciones, las fechas y un enlace a la fuente oficial.
- Solo se usan los perímetros verificados. Atlas ZBE también publica perímetros de OpenStreetMap sin verificar, que la demo no usa.
- El servicio admite peticiones del navegador desde cualquier origen (CORS), así que no hace falta un proxy.

### OSRM

Las rutas en coche vienen del servidor público de demostración de [Open Source Routing Machine](https://project-osrm.org/) (`router.project-osrm.org`), que calcula sobre datos de OpenStreetMap. Está pensado para un uso ligero, así que la ruta solo se pide cuando están los dos puntos. Si no hay ruta por carretera entre ellos, la demo lo indica.

### Nominatim

La búsqueda de direcciones y la de aparcamientos usan [Nominatim](https://nominatim.org/), el buscador de OpenStreetMap, según su [política de uso](https://operations.osmfoundation.org/policies/nominatim/):

- como máximo una petición por segundo, compartida por las dos búsquedas;
- sin búsqueda mientras se escribe: las direcciones se buscan al pulsar Intro;
- los aparcamientos solo se buscan cuando el visitante lo pide.

Las direcciones se limitan a España y se devuelven en el idioma de la página. Se valoró la [API Overpass](https://overpass-api.de/) para los aparcamientos, pero al probarla su servidor público estaba saturado y sus espejos fallaban.

### Teselas de OpenStreetMap

El mapa base usa las teselas estándar de OpenStreetMap según su [política de uso de teselas](https://operations.osmfoundation.org/policies/tiles/).

## Ejecutar en local

Necesita Node.js 22 o posterior.

```bash
npm ci
npm run dev       # servidor de desarrollo en http://localhost:5173
npm run check     # tipos, lint, formato y tests
npm run build     # compilación estática en dist/
npm run preview   # sirve la compilación
```

No hacen falta claves ni variables de entorno: todos los servicios son públicos y admiten peticiones desde el navegador.

## Publicación

`.github/workflows/deploy-demo.yml` publica la demo en `demos/ZBE_Spain/` de [RaulEstevezA.github.io](https://github.com/RaulEstevezA/RaulEstevezA.github.io):

1. Se lanza en cada push a `main` que cambie las páginas, el código o la configuración de la compilación, y a mano desde la pestaña Actions.
2. Instala con `npm ci` y ejecuta `npm run check` y `npm run build`. Si algo falla, no se publica.
3. Comprueba que cada página compilada lleva el beacon de Cloudflare Web Analytics exactamente una vez.
4. Copia `dist/` con `rsync --delete` y solo hace commit si algo ha cambiado, con hasta tres intentos de push.

Necesita el secreto de Actions `PORTFOLIO_DEPLOY_TOKEN`, un token con permiso de escritura solo sobre el repositorio de la web.

## Limitaciones conocidas

- No se evalúan las excepciones personales (residentes, autorizaciones, vehículos históricos, personas con movilidad reducida) ni otros vehículos que no sean turismos.
- Los festivos se tratan como laborables.
- Las zonas con condiciones no cortan la ruta. Por ejemplo, Madrid Distrito Centro solo deja entrar a las etiquetas B y C para ir a un aparcamiento, así que la demo la señala en lugar de decidir.
- El punto de parada marca dónde empieza la zona. Puede caer en un enlace de autovía donde no se puede parar.
- Los aparcamientos vienen de OpenStreetMap y no están comprobados: el acceso, el precio, el horario y las plazas pueden faltar o estar desactualizados. Su distancia se mide en línea recta desde el punto de parada, no por carretera.
- Las vías excluidas se detectan por geometría. Una carretera que pasa por un hueco estrecho entre dos zonas cuenta como vía excluida aunque no lo sea.
- El servidor de demostración de OSRM y Nominatim son servicios públicos compartidos: pueden ir lentos o rechazar peticiones en momentos de mucho uso.
- OpenStreetMap solo publica teselas claras, que se invierten con CSS para el tema oscuro.

## Uso de los datos y atribución

- Zonas: [Atlas ZBE](https://atlaszbe.es), con licencia [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Atlas ZBE incluye datos de la DGT y de ayuntamientos; los créditos que publica con sus datos aparecen en la sección "Fuentes y licencias" del mapa.
- Rutas: [OSRM](https://project-osrm.org/), sobre datos de OpenStreetMap.
- Direcciones y aparcamientos: [Nominatim](https://nominatim.org/), sobre datos de OpenStreetMap.
- Mapa base y datos del mapa: © [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright), [ODbL](https://opendatacommons.org/licenses/odbl/).
- Biblioteca del mapa: [Leaflet](https://github.com/Leaflet/Leaflet/blob/v1.9.4/LICENSE), licencia BSD-2-Clause. Funciones geográficas: [Turf](https://github.com/Turfjs/turf/blob/master/LICENSE), licencia MIT.

ZBE Spain no tiene relación con la DGT, Atlas ZBE ni ningún ayuntamiento. Consulta siempre la normativa oficial de cada ayuntamiento.

## Posibles mejoras

- Medir la distancia a cada aparcamiento por carretera y ofrecer usarlo como destino.
- Situar el punto de parada en la última salida antes de la zona en lugar de en el límite.
- Tener en cuenta los festivos en las reglas que dependen del día.
- Dejar que el visitante elija cómo tratar las zonas con condiciones.

## Licencia

Este proyecto está disponible bajo la [licencia MIT](./LICENSE).

[Volver al README principal](./README.md)
