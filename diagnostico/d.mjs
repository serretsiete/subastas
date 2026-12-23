import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { anunciosDeSubasta, parrafos } from '../lectores/analizar.mjs';
import { leerArchivo } from '../lectores/analizar_placsp.mjs';
const que = process.argv[2], l = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const get = async (u, o = {}) => { for (let i = 0; ; i++) try { return await fetch(u, { ...o, signal: AbortSignal.timeout(40_000) }); } catch (e) { if (i > 1) throw e; } };
const sum = async (d) => { const r = await get(`https://www.boe.es/datosabiertos/api/boe/sumario/${d}`, { headers: { Accept: 'application/json' } }); return r.ok ? r.json() : null; };
if (que === 'boe') {
  for (const d of ['20260808', '20260811', '20260815', '20260210', '20250426', '20250308']) {
    const j = await sum(d), ya = new Set(anunciosDeSubasta(j).map((a) => a.id));
    for (const di of l(j?.data?.sumario?.diario)) for (const s of l(di.seccion)) {
      if (!String(s.codigo).startsWith('5')) continue;
      console.log(d, s.codigo, s.nombre, '|', l(s.departamento).map((x) => `${x.nombre}[${Object.keys(x)}]`).join(' ; ').slice(0, 900));
      for (const dep of l(s.departamento)) { const t = JSON.stringify(dep); const n = (t.match(/subasta/gi) ?? []).length; if (n && !/HACIENDA|INTERIOR/.test(dep.nombre)) console.log('   ', dep.nombre, n, t.slice(0, 700)); }
    }
    console.log(d, 'recogidos', ya.size);
  }
  for (const id of ['BOE-B-2026-26638', 'BOE-B-2026-26784', 'BOE-B-2026-3823', 'BOE-B-2025-15373', 'BOE-B-2025-8650']) { const h = await (await get(`https://www.boe.es/diario_boe/txt.php?id=${id}`)).text(); console.log(id, h.match(/<title>([\s\S]*?)<\/title>/)?.[1], JSON.stringify(parrafos(h)).slice(0, 700)); }
}
if (que === 'boe40') {
  const m = new Map();
  for (let i = 0; i < 120; i++) {
    const j = await sum(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10).replaceAll('-', '')).catch(() => null);
    if (!j) continue;
    for (const di of l(j.data?.sumario?.diario)) for (const s of l(di.seccion)) if (String(s.codigo).startsWith('5')) for (const dep of l(s.departamento)) {
      const its = [...l(dep.item), ...l(dep.epigrafe).flatMap((e) => l(e.item))].filter((x) => /subasta|enajena/i.test(x.titulo));
      for (const x of its) { const k = `${s.codigo} ${dep.nombre}`; const v = m.get(k) ?? { n: 0, u: '', t: '' }; v.n++; v.u ||= i; v.t ||= x.titulo.slice(0, 160); m.set(k, v); }
    }
  }
  for (const [k, v] of [...m].sort((a, b) => b[1].n - a[1].n)) console.log(v.n, 'hace', v.u, 'dias', k, '|', v.t);
}
if (que === 'entidades') {
  const { analizar } = await import('../lectores/analizar.mjs'); const { readFileSync } = await import('node:fs');
  const lugares = { provincias: JSON.parse(readFileSync('web/datos/provincias.json')), municipios: JSON.parse(readFileSync('web/datos/municipios.json')) };
  const m = new Map(), dias = Array.from({ length: 180 }, (_, i) => i);
  await Promise.all([1, 2, 3, 4].map(async () => { for (let i; (i = dias.shift()) != null;) { const f = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10), j = await sum(f.replaceAll('-', '')).catch(() => null); if (j) for (const a of anunciosDeSubasta(j)) if (a.entidad) { const v = m.get(a.titulo) ?? []; v.push([i, a.id]); m.set(a.titulo, v); } } }));
  const cola = [...m], out = [];
  await Promise.all([1, 2, 3].map(async () => { for (let x; (x = cola.shift());) { x[1].sort((a, b) => a[0] - b[0]); const [i, id] = x[1][0]; try { const s = analizar({ id, titulo: x[0], entidad: true, fecha: '2026-01-01', html: await (await get(`https://www.boe.es/diario_boe/txt.php?id=${id}`)).text() }, lugares); out.push(`${s ? 'SI' : 'no'} ${x[1].length} hace ${i} | ${x[0]} | ${s ? `${s.organismo} ${s.id_oficial} ${JSON.stringify(s.lotes[0].detalles)}` : ''}`); } catch (e) { out.push(`ERR ${x[0]} ${e.message}`); } } }));
  console.log(out.sort().reverse().join('\n'));
}
if (que === 'catalunya') {
  const b = 'https://analisi.transparenciacatalunya.cat/resource/ybgg-dgi6.json?';
  const V = "(upper(denominacio) like '%ALIENACI%' OR upper(denominacio) like '%SUBHASTA%' OR upper(denominacio) like '%VENDA %' OR upper(denominacio) like '%ENAJENACI%')";
  for (const q of [`$select=nom_organ,count(*) as n,max(data_publicacio_anunci) as d&$where=${V} AND data_publicacio_anunci>'2025-06-01'&$group=nom_organ&$order=n desc&$limit=60`, `$select=nom_organ,count(*) as n&$where=upper(nom_organ) like '%DEL S%L%' AND upper(nom_organ) like '%INSTITUT%'&$group=nom_organ`, `$select=nom_organ,denominacio,tipus_contracte,fase_publicacio,data_publicacio_anunci&$where=upper(nom_organ) like '%INCAS%' AND ${V}&$order=data_publicacio_anunci desc&$limit=10`, `$where=${V} AND termini_presentacio_ofertes>'2026-12-23'&$limit=6`]) {
    try { const r = await fetch(b + encodeURI(q).replace(/'/g, '%27'), { signal: AbortSignal.timeout(180_000) }); console.log('==', q.slice(0, 150), r.status, (await r.text()).slice(0, 6000)); } catch (e) { console.log(q.slice(0, 80), e.message); }
  }
}
if (que === 'euskadi') {
  for (const u of ['https://api.euskadi.eus/robots.txt', 'https://www.euskadi.eus/robots.txt', 'https://api.euskadi.eus/procurements/contracting-notices?_elements=3&_page=1&currentPage=1&lang=SPANISH', 'https://api.euskadi.eus/', 'https://opendata.euskadi.eus/api-procurements/?api=procurements', 'https://www.gipuzkoairekia.eus/robots.txt', 'https://www.gipuzkoairekia.eus/es/datu-irekien-katalogoa', 'https://datos.gob.es/apidata/catalog/dataset/title/subasta?_pageSize=50', 'https://datos.gob.es/apidata/catalog/dataset/title/enajenacion?_pageSize=50']) {
    try { const r = await get(u, { headers: { Accept: 'application/json, text/html' } }), t = await r.text(); console.log('=====', r.status, u, t.length); console.log(/datos.gob/.test(u) ? [...new Set([...t.matchAll(/"_about"\s*:\s*"([^"]*dataset\/[^"]*)"/g)].map((m) => m[1]))].join('\n') : t.replace(/<script[\s\S]*?<\/script>/g, '').replace(/\s+/g, ' ').slice(0, 1500)); } catch (e) { console.log(u, e.message, e.cause?.code); }
  }
}
if (que === 'agregadas') {
  const V = /enajenaci|enajenar|subasta|alienaci|alienar|subhasta|\bventa\b/i, Q = /foral|incas|catal[aà] del s|sepes|adif|casa 47|extremadura|castilla-la|navarra|palencia|etorlur|orubide|nasuvinsa|visesa/i, m = new Map();
  for (const mes of ['202612', '202611', '202610', '202609', '202608', '202607', '202606', '202605']) {
    execFileSync('curl', ['-sSL', '--retry', '3', '-m', '240', '-o', 'm.zip', `https://contrataciondelsectorpublico.gob.es/sindicacion/sindicacion_1044/PlataformasAgregadasSinMenores_${mes}.zip`]);
    let n = 0;
    try { for (const f of execFileSync('unzip', ['-Z1', 'm.zip']).toString().split('\n').filter((x) => x.endsWith('.atom'))) for (const e of leerArchivo(execFileSync('unzip', ['-p', 'm.zip', f], { maxBuffer: 1e9 }).toString()).entradas) {
      n++; const t = e.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '', o = e.match(/<cac:PartyName>\s*<cbc:Name>([\s\S]*?)<\/cbc:Name>/)?.[1] ?? '', nuts = e.match(/CountrySubentityCode[^>]*>([^<]*)/)?.[1], tipo = e.match(/<cbc:TypeCode[^>]*>(\d+)/)?.[1];
      if (V.test(t) && (Q.test(o) || /^ES2[12]|^ES414/.test(nuts ?? ''))) m.set(`${o} | ${t.slice(0, 150)}`, `${mes} tipo${tipo} ${nuts} ${e.match(/ContractFolderStatusCode[^>]*>([^<]*)/)?.[1]}`);
    } } catch (e) { console.log(mes, e.message.slice(0, 200)); }
    console.log(mes, n);
  }
  for (const [k, v] of m) console.log(v, k);
}
if (que === 'alava') {
  for (const n of ['2025/091/2025_091_02442', '2025/044/2025_044_01150', '2025/136/2025_136_03445', '2025/069/2025_069_01791']) for (const u of [`https://www.araba.eus/botha/Boletines/${n}_C.pdf`, `https://www.araba.eus/botha/Boletines/${n}_C.xml`]) { const r = await get(u), b = Buffer.from(await r.arrayBuffer()); console.log('=====', r.status, u); if (b.subarray(0, 4).toString() === '%PDF') console.log(execFileSync('pdftotext', ['-layout', '-', '-'], { input: b }).toString().slice(0, 900)); else console.log(b.toString('latin1').slice(0, 900)); }
}
if (que === 'hoy') { const t = await (await get('https://www.araba.eus/botha/Inicio/SGBO5001.aspx')).text(); const { BOLETINES } = await import('../lectores/analizar_boletines.mjs'); console.log([...t.matchAll(/id='TitSeccion\d'>(?:<a[^>]*><\/a>)?([^<]*)</g)].map((m) => m[0]).join('\n').slice(0, 2500)); console.log(BOLETINES['Álava'].leer(t).map((x) => `${x.quien} | ${x.titulo}`).join('\n').slice(0, 6000)); }
if (que.startsWith('ventas')) {
  const dias = Array.from({ length: 46 }, (_, i) => i + 46 * +que.slice(6)), Q = /\badif\b|sepes|casa 47|infraestructuras ferroviarias|incas[oò]l|catal[aà] del s|castilla.la mancha|foral de|extremadura|tribut[aà]ria valenciana|vivienda y suelo/i, out = new Map(), perdidas = new Map(); let n = 0;
  await Promise.all([1, 2].map(async () => { for (let i; (i = dias.shift()) != null;) { if (performance.now() > 200_000) return; const f = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10), j = await sum(f.replaceAll('-', '')).catch(() => null); if (!j) continue; n++; const ya = new Set(anunciosDeSubasta(j).map((a) => a.id));
    for (const di of l(j.data?.sumario?.diario)) for (const s of l(di.seccion)) if (String(s.codigo).startsWith('5')) for (const dep of l(s.departamento)) for (const x of [...l(dep.item), ...l(dep.epigrafe).flatMap((e) => l(e.item))]) {
      if (!/subasta|enajenaci|enajenar|\bventa\b|alienaci/i.test(x.titulo)) continue;
      const t = `${f} ${x.identificador} ${dep.nombre} | ${x.titulo.slice(0, 210)}`;
      if (Q.test(`${dep.nombre} ${x.titulo}`)) out.set(x.identificador, `${ya.has(x.identificador) ? 'LEIDA' : 'NO'} ${t}`); else if (!ya.has(x.identificador)) perdidas.set(x.identificador, t); } } }));
  console.log('dias', n); console.log([...out.values()].sort().join('\n')); console.log('--- no leidas', perdidas.size); console.log([...perdidas.values()].sort().reverse().slice(0, 25).join('\n'));
}
if (que === 'vasco') {
  const b = 'https://api.euskadi.eus/procurements/contracting-notices';
  const pocos = async (u) => { try { const r = await fetch(u, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(25_000) }); return [r.status, await r.text()]; } catch (e) { return [0, e.message]; } };
  const res = await Promise.all([`${b}?_elements=2&lang=SPANISH&currentPage=1&object=enajenacion`, `${b}?_elements=2&lang=SPANISH&currentPage=1&text=enajenacion`, `${b}?_elements=2&lang=SPANISH&currentPage=1&contract-name=enajenacion`, `${b}?_elements=2&lang=SPANISH&currentPage=1&title=enajenacion`, `${b}/types`, `${b}/authorities?lang=SPANISH&_elements=3`, `${b}/contracting-types?lang=SPANISH`].map(async (u) => [u, ...await pocos(u)]));
  for (const [u, s, t] of res) { let j = {}; try { j = JSON.parse(t); } catch {} console.log('==', s, u, 'total', j.totalItems, l(j.items).slice(0, 2).map((x) => x.object ?? JSON.stringify(x)).join(' || ').slice(0, 500), s === 200 && !j.items ? t.slice(0, 600) : ''); }
  for (const u of ['https://api.euskadi.eus/procurements/v3/api-docs', 'https://api.euskadi.eus/procurements/openapi.json', 'https://opendata.euskadi.eus/api-procurements/?api=procurements']) { const [s, t] = await pocos(u); console.log('==', s, u, t.length, [...new Set([...t.matchAll(/"name":\s*"([^"]+)",\s*"in":\s*"query"/g)].map((m) => m[1]))].join(','), [...new Set([...t.matchAll(/https?:[^"' ]*(?:openapi|swagger|api-docs|\.ya?ml)[^"' ]*/g)].map((m) => m[0]))].slice(0, 6).join(' ')); }
}
