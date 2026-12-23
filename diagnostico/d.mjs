const H = { 'User-Agent': 'Mozilla/5.0 (compatible; lector-subastas/1.0)' };
const lista = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
async function ver(u, n = 1500, dec = 'utf-8') {
  try {
    const r = await fetch(u, { headers: H, signal: AbortSignal.timeout(45000) });
    const b = Buffer.from(await r.arrayBuffer());
    let t = new TextDecoder(dec).decode(b);
    console.log(`\n### ${u}\n${r.status} ${r.headers.get('content-type')} ${b.length} B mod=${r.headers.get('last-modified')}\n${t.slice(0, n)}\n…FIN: ${t.slice(-700)}`);
    return r.ok ? t : null;
  } catch (e) { console.log(`\n### ${u}\nFALLO ${e.message} ${e.cause?.code ?? ''}`); return null; }
}
const T = {
  async aragon() {
    const q = (x) => 'https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VERLST&OUTPUTMODE=JSON&BASE=BZHT&DOCS=1-40&SEC=OPENDATABOAJSON&SORT=-PUBL&SEPARADOR=&' + x;
    const r = await (await fetch('https://datos.gob.es/apidata/catalog/dataset/title/' + encodeURIComponent('Boletín Oficial de la Provincia de') + '?_pageSize=30', { headers: { Accept: 'application/json' } })).json();
    for (const x of r.result.items) console.log('DS', lista(x.title).map((y) => y._value ?? y)[0], '|', lista(x.distribution).map((y) => y.accessURL).slice(0, 3).join(' '));
    await ver('https://www.boa.aragon.es/robots.txt', 600);
    await ver(q('%40PUBL-GE=20261215&%40PUBL-LE=20261222'), 3000, 'latin1');
    for (const w of ['TITU-C=subasta', 'TITU-C=enajenacion']) await ver(q('%40PUBL-GE=20261101&%40PUBL-LE=20261222&' + w), 6000, 'latin1');
  },
  async navarra() {
    await ver('https://datosabiertos.navarra.es/robots.txt', 600);
    for (const id of ['dda1af7c-0dcd-4992-9852-ded6b1e7625d']) { await ver(`https://datosabiertos.navarra.es/api/3/action/datastore_search?resource_id=${id}&limit=2`, 3000); for (const w of ['subasta', 'enajenacion', 'venta']) await ver(`https://datosabiertos.navarra.es/api/3/action/datastore_search?resource_id=${id}&limit=5&q=${w}&sort=_id%20desc`, 3500); }
    for (const w of ['licitaciones', 'anuncios', 'contratacion', 'BON']) { const j = await (await fetch(`https://datosabiertos.navarra.es/api/3/action/package_search?rows=15&q=${w}`, { headers: H })).json(); for (const x of j.result.results) console.log('NAV', w, x.title, x.metadata_modified, lista(x.resources).slice(0, 2).map((y) => y.url).join(' ')); }
  },
  async euskadi() {
    const t = await ver('https://opendata.euskadi.eus/contenidos/ds_procedimientos_otros/ultimos_anuncios_tablon_electr/opendata/anuncios.json', 2500);
    if (t) { const j = JSON.parse(t.replace(/^\w+\(|\);?\s*$/g, '')); console.log('N', j.length); for (const x of j) if (/subast|enajen|enkante/i.test(JSON.stringify(x))) console.log('EUS', JSON.stringify(x).slice(0, 500)); }
  },
  async otros() {
    await ver('https://seu.portsdebalears.gob.es/robots.txt', 500); await ver('https://seu.portsdebalears.gob.es/seuapb/fitxa/seccio/3580/1244/subastas', 200);
    await ver('https://ias1.larioja.org/robots.txt', 500);
    for (const s of ['larioja boletin', 'Boletín Oficial de La Rioja', 'Boletín Oficial de Navarra', 'BOP', 'Butlletí Oficial', 'Diario Oficial', 'DOGV', 'BOIB', 'DOCM', 'BOPZ']) { const r = await fetch(`https://datos.gob.es/apidata/catalog/dataset/title/${encodeURIComponent(s)}?_pageSize=20`, { headers: { Accept: 'application/json' } }); const its = r.ok ? (await r.json()).result.items : []; console.log(s, r.status, its.length); for (const x of its) console.log(`DS ${s} | ${lista(x.title).map((y) => y._value ?? y)[0]} | ${lista(x.distribution).map((y) => y.accessURL).slice(0, 2).join(' ')}`.slice(0, 380)); }
  },
};
await T[process.argv[2]]();
