import { anunciosDeSubasta } from '../lectores/analizar.mjs';
const lista = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
async function boe() {
  const cuenta = {};
  for (let d = 0; d < 40; d++) {
    const f = new Date(Date.now() - d * 864e5).toISOString().slice(0, 10).replaceAll('-', '');
    const r = await fetch(`https://www.boe.es/datosabiertos/api/boe/sumario/${f}`, { headers: { Accept: 'application/json' } });
    if (!r.ok) continue;
    const j = await r.json(), ya = new Set(anunciosDeSubasta(j).map((x) => x.id));
    for (const di of lista(j.data.sumario.diario)) for (const s of lista(di.seccion)) if (String(s.codigo).startsWith('5')) for (const dep of lista(s.departamento)) {
      const its = [...lista(dep.item).map((i) => ['', i]), ...lista(dep.epigrafe).flatMap((e) => lista(e.item).map((i) => [e.nombre, i]))];
      for (const [e, i] of its) {
        const k = `${s.codigo} ${s.nombre} | ${/LOCAL|COMUNIDAD|UNIVERS/i.test(dep.nombre) ? dep.nombre : '(otros)'}`;
        cuenta[k] = (cuenta[k] ?? 0) + 1;
        if (/subast|enajen|\bventa\b|permuta|arrendamiento de/i.test(i.titulo)) console.log(`${ya.has(i.identificador) ? 'SI' : 'NO'} ${f} ${s.codigo} ${dep.nombre} | ${e} | ${i.identificador} ${i.titulo.slice(0, 230)}`);
      }
    }
    await pausa(300);
  }
  console.log(JSON.stringify(cuenta, null, 1));
}
async function catalogo() {
  const vistos = new Set();
  for (const q of ['boletin oficial', 'boletin', 'butlleti', 'subasta', 'subastas', 'enajenacion', 'patrimonio inmueble venta', 'BOPA', 'BOR', 'tablon']) for (let p = 0; p < 4; p++) {
    const r = await fetch(`https://datos.gob.es/apidata/catalog/dataset/title/${encodeURIComponent(q)}?_pageSize=50&_page=${p}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30000) }).catch((e) => ({ ok: false, status: e.message }));
    if (!r.ok) { console.log('datos.gob.es', q, p, r.status); break; }
    const its = (await r.json()).result?.items ?? [];
    for (const x of its) { if (vistos.has(x._about)) continue; vistos.add(x._about);
      const t = lista(x.title).map((y) => y._value ?? y)[0], u = lista(x.distribution).map((y) => y.accessURL).filter(Boolean).slice(0, 4).join(' ');
      console.log(`DS ${t} | ${lista(x.publisher).map((y) => y._about ?? y).join()} | ${u}`.slice(0, 600)); }
    if (its.length < 50) break; await pausa(500);
  }
}
await (process.argv[2] === 'boe' ? boe() : catalogo());
