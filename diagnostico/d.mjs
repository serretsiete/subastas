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
    const q = (x, n = 2000) => `https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VERLST&OUTPUTMODE=JSON&BASE=BZHT&DOCS=1-${n}&SEC=OPENDATABOAJSON&SORT=-PUBL&SEPARADOR=&` + x;
    for (const p of ['zaragoza', 'teruel', 'huesca']) try {
      const r = await fetch(q(`%40PUBL-GE=20261101&%40PUBL-LE=20261223&SECC-C=${p}`), { headers: H, signal: AbortSignal.timeout(120000) });
      const t = new TextDecoder('latin1').decode(await r.arrayBuffer()); console.log('ARA', p, r.status, t.length, r.headers.get('content-type'));
      let j; try { j = JSON.parse(t); } catch (e) { console.log('no es JSON:', e.message); const i = +(e.message.match(/position (\d+)/)?.[1] ?? 0); console.log(JSON.stringify(t.slice(Math.max(0, i - 200), i + 100))); j = [...t.matchAll(/"FechaPublicacion" : "(\d+)"[\s\S]*?"Seccion" : "(.*)",[\s\S]*?"Subseccion" : "(.*)",[\s\S]*?"Emisor" : "(.*)",\s*"Titulo" : "(.*)",[\s\S]*?"UrlPdf" : "(.*)"/g)].map((m) => ({ FechaPublicacion: m[1], Seccion: m[2], Subseccion: m[3], Emisor: m[4], Titulo: m[5], UrlPdf: m[6] })); }
      console.log('N', j.length, 'fechas', j.at(-1)?.FechaPublicacion, j[0]?.FechaPublicacion);
      const c = {}; for (const x of j) c[`${x.Seccion} | ${x.Subseccion}`] = (c[`${x.Seccion} | ${x.Subseccion}`] ?? 0) + 1; console.log(JSON.stringify(c, null, 1));
      for (const x of j.slice(0, 3)) console.log('EJ', JSON.stringify({ ...x, Texto: x.Texto?.slice(0, 200) }));
      for (const x of j) if (/subasta|enajen|\bventa\b/i.test(x.Titulo)) console.log('VTA', x.FechaPublicacion, x.Emisor, '|', x.Titulo.slice(0, 300), '|', x.UrlPdf.trim().slice(0, 100));
    } catch (e) { console.log('ARA', p, 'FALLO', e.message, e.cause?.code); }
  },
  async malaga() {
    await ver('https://opendata.malaga.es/robots.txt', 900);
    for (const id of ['6ffd5008-2856-499e-8b9b-0d0b23abe22f', '0b2caab3-1e07-4a71-b8ec-81114ea7d59e', '070423b8-6fe5-44c8-8cbe-9521b8eaaf22']) await ver(`https://opendata.malaga.es/dataset/edictos/resource/${id}`, 300);
    await ver('https://opendata.malaga.es/api/3/action/package_show?id=edictos', 3500);
  },
  async baleares() { await ver('https://www.caib.es/robots.txt', 2500); await ver('https://intranet.caib.es/robots.txt', 900); await ver('https://intranet.caib.es/opendatacataleg/robots.txt', 400); },
  async enaj() {
    const xs = ['BOE-B-2026-39588', 'BOE-B-2026-38030'];
    for (const x of xs) { const t = await (await fetch(`https://www.boe.es/diario_boe/txt.php?id=${x}`, { headers: H })).text(); const i = t.indexOf('id="textoxslt"'); console.log(x, t.slice(i, i + 6000).replace(/<[^>]+>/g, '\n').replace(/\n+/g, '\n')); }
  },
};
await T[process.argv[2]]();
