// Mapa de subastas con la cartografia libre del Instituto Geografico Nacional.
const LEAFLET = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/';
const CAPA = 'https://www.ign.es/wmts/ign-base?service=WMTS&request=GetTile&version=1.0.0&layer=IGNBaseTodo&style=default&format=image/jpeg&tilematrixset=GoogleMapsCompatible&tilematrix={z}&tilerow={y}&tilecol={x}';

export const enCanarias = (x) => x.lat < 30;

let cargado, mapa;
function cargar() {
  return (cargado ??= (async () => {
    const hoja = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `${LEAFLET}leaflet.css` });
    const lista = new Promise((ok, mal) => { hoja.onload = ok; hoja.onerror = () => mal(new Error('no se ha podido cargar el mapa')); });
    document.head.append(hoja);
    const [L] = await Promise.all([import(`${LEAFLET}leaflet-src.esm.js`), lista]);
    return L;
  })().catch((e) => { cargado = null; throw e; }));
}

/**
 * Pinta un punto por lugar. `lugares`: [{ clave, lat, lon, nombre, cuantas, aprox }].
 * Al pulsar uno se llama a `alElegir(clave)`.
 */
export async function pintarMapa(caja, lugares, origen, alElegir) {
  const L = await cargar();
  if (!caja.isConnected) return;
  mapa?.remove();
  mapa = L.map(caja, { scrollWheelZoom: false, minZoom: 5, maxZoom: 17, zoomSnap: 0.5 });
  mapa.attributionControl.setPrefix(false);
  // Con la rueda se mueve la pagina; el zoom se activa al tocar el mapa.
  mapa.on('click focus', () => mapa.scrollWheelZoom.enable());
  mapa.on('mouseout', () => mapa.scrollWheelZoom.disable());
  L.tileLayer(CAPA, { maxZoom: 17, attribution: 'CC-BY 4.0 <a href="https://www.scne.es" target="_blank" rel="noopener">scne.es</a>' }).addTo(mapa);
  if (origen) L.circleMarker([origen.lat, origen.lon], { radius: 6, color: '#18181b', weight: 3, fillColor: '#fff', fillOpacity: 1 }).bindTooltip(origen.nombre).addTo(mapa);
  const puntos = lugares.map((x) => {
    const lado = x.cuantas > 99 ? 42 : x.cuantas > 9 ? 36 : 30;
    const texto = `${x.nombre}: ${x.cuantas} ${x.cuantas === 1 ? 'subasta' : 'subastas'}`;
    const p = L.marker([x.lat, x.lon], { alt: texto, keyboard: true, riseOnHover: true, zIndexOffset: x.cuantas * 10,
      icon: L.divIcon({ className: `punto-mapa${x.aprox ? ' aprox' : ''}`, html: String(x.cuantas), iconSize: [lado, lado] }) });
    p.bindTooltip(texto).on('click', () => {
      caja.querySelectorAll('.punto-mapa.elegido').forEach((e) => e.classList.remove('elegido'));
      p.getElement()?.classList.add('elegido');
      alElegir(x.clave);
    }).addTo(mapa);
    p.getElement()?.setAttribute('aria-label', texto);
    return p;
  });
  // Canarias queda lejos: si hay mas sitios, se empieza por la peninsula y Baleares.
  const cerca = puntos.filter((_, i) => !enCanarias(lugares[i]));
  if (puntos.length) mapa.fitBounds(L.featureGroup(cerca.length ? cerca : puntos).getBounds(), { padding: [36, 36], maxZoom: 11, animate: false });
  else mapa.setView([40.2, -3.6], 6);
}
