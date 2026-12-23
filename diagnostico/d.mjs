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
  async justicia() {
    await ver('https://catalogodatos.justicia.es/robots.txt', 500); await ver('https://datos.justicia.es/robots.txt', 800);
    const t = await ver('https://catalogodatos.justicia.es/csv/Subastas_Judiciales.csv', 4000);
    if (t) { const l = t.split('\n'); console.log('FILAS', l.length); for (const i of [1, 2, 3, Math.floor(l.length / 2), l.length - 3, l.length - 2]) console.log('FILA', l[i]?.slice(0, 1500)); console.log('con SUB-', l.filter((x) => /SUB-J/.test(x)).length, 'con 2026', l.filter((x) => /2026/.test(x)).length); }
    await ver('https://datos.justicia.es/catalogo-de-datos/-/datalabnfs/2401/2026', 3000);
  },
  async asturias() {
    await ver('https://descargas.asturias.es/robots.txt', 500);
    for (const a of ['2025', '2026']) for (const e of ['xml', 'csv']) await ver(`https://descargas.asturias.es/asturias/opendata/LegislacionyJusticia/BOPA2019-28/dataset-sum-bopa-${a}.${e}`, 2500);
  },
  async catalogos() {
    const ck = { valenciana: 'https://dadesobertes.gva.es', navarra: 'https://datosabiertos.navarra.es', rioja: 'https://web.larioja.org/dato-abierto', baleares: 'https://catalegdades.caib.cat', bizkaia: 'https://www.opendatabizkaia.eus', euskadi: 'https://opendata.euskadi.eus', gipuzkoa: 'https://www.gipuzkoairekia.eus', extremadura: 'https://datosabiertos.juntaex.es', clm: 'https://datosabiertos.castillalamancha.es', zaragoza: 'https://datosabiertos.dpz.es', caceres: 'https://opendata.dip-caceres.es', badajoz: 'https://datosabiertos.dip-badajoz.es', malaga: 'https://datosabiertos.malaga.es', alicante: 'https://datosabiertos.diputacionalicante.es' };
    await Promise.all(Object.entries(ck).map(async ([n, b]) => { for (const q of ['boletin', 'subasta', 'butllet', 'enajen']) try {
      const r = await fetch(`${b}/api/3/action/package_search?rows=30&q=${q}`, { headers: H, signal: AbortSignal.timeout(20000) }); if (!r.ok) { console.log(`CKAN ${n} ${q} HTTP ${r.status}`); if (r.status === 404) break; continue; }
      for (const x of (await r.json()).result.results) console.log(`CKAN ${n} ${q} | ${x.title} | ${lista(x.resources).slice(0, 3).map((y) => y.url).join(' ')}`.slice(0, 420));
    } catch (e) { console.log(`CKAN ${n} ${q} ${e.message} ${e.cause?.code ?? ''}`); if (e.cause?.code) break; } }));
    for (const h of ['analisi.transparenciacatalunya.cat', 'catalegdades.caib.cat']) for (const q of ['subhast', 'subasta', 'alienaci', 'butllet', 'patrimoni']) try {
      const j = await (await fetch(`https://${h}/api/catalog/v1?search_context=${h}&domains=${h}&limit=25&q=${q}`, { headers: H, signal: AbortSignal.timeout(20000) })).json();
      for (const x of j.results) console.log(`SOC ${h} ${q} | ${x.resource.id} ${x.resource.name} | ${x.resource.data_updated_at?.slice(0, 10)} | ${x.resource.columns_name.join(',').slice(0, 250)}`);
    } catch (e) { console.log('SOC', h, q, e.message); }
  },
  async portales() { await ver('https://seu.portsdebalears.gob.es/robots.txt', 500); await ver('https://seu.portsdebalears.gob.es/seuapb/fitxa/seccio/3580/1244/subastas', 200);
    const q = ['boletin navarra', 'rioja boletin', 'inmuebles en venta', 'bienes embargados', 'vehiculos subasta', 'venta de parcelas', 'solares', 'suelo industrial', 'licitaciones patrimoniales', 'subhasta', 'subhastes', 'anuncios'];
    for (const s of q) { const r = await fetch(`https://datos.gob.es/apidata/catalog/dataset/title/${encodeURIComponent(s)}?_pageSize=30`, { headers: { Accept: 'application/json' } }); const its = r.ok ? (await r.json()).result.items : []; for (const x of its) console.log(`DS ${s} | ${lista(x.title).map((y) => y._value ?? y)[0]} | ${lista(x.distribution).map((y) => y.accessURL).slice(0, 2).join(' ')}`.slice(0, 380)); }
  },
};
await T[process.argv[2]]();
