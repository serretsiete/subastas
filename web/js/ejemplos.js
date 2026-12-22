// Datos del modo de prueba. Las que empiezan por "EJEMPLO" son inventadas;
// las demas son anuncios reales del BOE de diciembre de 2026.
export function ejemplos() {
  const en = (dias) => new Date(Date.now() + dias * 86_400_000).toISOString();
  const base = { estado: 'activa', publicada: en(-5).slice(0, 10), creada: en(-2), inicio: null, fin: null, celebracion: null, enlace: null, enlace_boe: null, descartada: false, seguimiento: null, fuente: 'manual' };
  const lote = (l) => ({ numero: 1, tipo: 'sin_clasificar', descripcion: null, cod_provincia: null, cod_municipio: null, valor_subasta: null, tasacion: null, puja_minima: null, deposito: null, detalles: {}, ...l });
  const boe = 'https://www.boe.es/diario_boe/txt.php?id=';
  return [
    { ...base, id: 1, fuente: 'boe_api', id_oficial: 'BOE-B-2026-41859', publicada: '2026-12-21', creada: '2026-12-21T08:00:00Z',
      titulo: 'Primera subasta pública de inmuebles de la Seguridad Social en Barcelona', organismo: 'Tesorería General de la Seguridad Social',
      fin: '2027-02-05T13:00:00Z', celebracion: '2027-02-18T09:30:00Z', enlace: `${boe}BOE-B-2026-41859`, enlace_boe: `${boe}BOE-B-2026-41859`,
      lotes: [
        lote({ tipo: 'inmueble', descripcion: 'Dos locales (un único lote) en la calle Valencia, nº 327, planta entresuelo, letras A y B, de Barcelona.', cod_provincia: '08', cod_municipio: '08019', valor_subasta: 400832, deposito: 20041.6 }),
        lote({ numero: 2, tipo: 'inmueble', descripcion: 'Local en plantas semisótano y baja, situado en la calle Fluviá, nº 208, de Barcelona.', cod_provincia: '08', cod_municipio: '08019', valor_subasta: 908412, deposito: 45420.6, detalles: { superficie: 1110.7, referencia_catastral: '3053910DF3835C0001UZ' } }),
      ] },
    { ...base, id: 2, fuente: 'boe_api', id_oficial: 'SUB-AT-2026-26R0886001411', titulo: 'Subasta SUB-AT-2026-26R0886001411', organismo: 'Agencia Tributaria · CATALUÑA', publicada: '2026-12-19', creada: '2026-12-19T08:00:00Z', enlace: 'https://subastas.boe.es/ds.php?id=SUB-AT-2026-26R0886001411', enlace_boe: `${boe}BOE-B-2026-41677`, lotes: [lote({})] },
    { ...base, id: 3, fuente: 'boe_api', id_oficial: 'SUB-AT-2026-26R0686001005', titulo: 'Subasta SUB-AT-2026-26R0686001005', organismo: 'Agencia Tributaria · BADAJOZ', publicada: '2026-12-14', creada: '2026-12-14T08:00:00Z', enlace: 'https://subastas.boe.es/ds.php?id=SUB-AT-2026-26R0686001005', enlace_boe: `${boe}BOE-B-2026-40868`, lotes: [lote({})] },
    { ...base, id: 4, id_oficial: 'EJEMPLO-1', titulo: 'EJEMPLO · Piso de 3 habitaciones', organismo: 'Juzgado (ejemplo)', inicio: en(-12), fin: en(1.2), lotes: [lote({ tipo: 'inmueble', descripcion: 'Vivienda en segunda planta con ascensor.', cod_provincia: '17', cod_municipio: '17079', valor_subasta: 142000, tasacion: 186000, puja_minima: 71000, deposito: 7100, detalles: { superficie: 84 } })], seguimiento: { favorita: true, nota: 'Preguntar por las cargas.', puja_maxima: 98000 } },
    { ...base, id: 5, id_oficial: 'EJEMPLO-2', titulo: 'EJEMPLO · Plaza de aparcamiento', organismo: 'Notaría (ejemplo)', inicio: en(-3), fin: en(17), lotes: [lote({ tipo: 'inmueble', descripcion: 'Plaza en planta -1.', cod_provincia: '43', cod_municipio: '43148', valor_subasta: 9800, tasacion: 12500, deposito: 490, detalles: { superficie: 12 } })] },
    { ...base, id: 6, id_oficial: 'EJEMPLO-3', titulo: 'EJEMPLO · Seat León 1.5 TSI', organismo: 'Agencia Tributaria (ejemplo)', inicio: en(-10), fin: en(4), lotes: [lote({ tipo: 'vehiculo', descripcion: 'Turismo. Arranca, sin ITV en vigor.', cod_provincia: '41', cod_municipio: '41091', valor_subasta: 7400, puja_minima: 3700, deposito: 370, detalles: { marca: 'Seat', modelo: 'León', anio: 2019, kilometros: 96000, combustible: 'Gasolina' } })] },
    { ...base, id: 7, id_oficial: 'EJEMPLO-4', titulo: 'EJEMPLO · Renault Kangoo', organismo: 'Ayuntamiento (ejemplo)', inicio: en(3), fin: en(23), creada: en(-0.2), lotes: [lote({ tipo: 'vehiculo', descripcion: 'Furgoneta del depósito municipal.', cod_provincia: '48', cod_municipio: '48020', valor_subasta: 2100, deposito: 105, detalles: { marca: 'Renault', modelo: 'Kangoo', anio: 2014, kilometros: 188000, combustible: 'Diésel' } })] },
    { ...base, id: 8, id_oficial: 'EJEMPLO-5', titulo: 'EJEMPLO · Lote de joyas', organismo: 'Juzgado (ejemplo)', inicio: en(-1), fin: en(9), lotes: [lote({ tipo: 'pertenencia', descripcion: 'Dos anillos y una cadena de oro.', cod_provincia: '08', cod_municipio: '08279', valor_subasta: 1650, deposito: 82.5 })] },
    { ...base, id: 9, id_oficial: 'EJEMPLO-6', titulo: 'EJEMPLO · Maquinaria de carpintería', organismo: 'Administración concursal (ejemplo)', inicio: en(-30), fin: en(-8), creada: en(-31), lotes: [lote({ tipo: 'pertenencia', descripcion: 'Sierra de cinta y cepilladora.', cod_provincia: '25', cod_municipio: '25120', valor_subasta: 5200, deposito: 260 })] },
  ];
}
