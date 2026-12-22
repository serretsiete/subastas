// La Seguridad Social solo enseña una subasta concreta a quien antes ha hecho una busqueda
// en su web. Aqui se dan esos mismos pasos, uno detras de otro, en la ventana nueva.
const BASE = 'https://w6.seg-social.es/subastas/SubaSeControladorInter';
const VACIOS = ['TASACION', 'CARGAS', 'FSUBASTA', 'LICITACION'].map((c) => `&CAMPO_${c}_DESDE=&CAMPO_${c}_HASTA=`).join('');
const PASOS = [`${BASE}?opcion=6&avanzada=1`, `${BASE}?opcion=7&EMB_TIPOBIEN=0215&provincia=08${VACIOS}`];

export const necesitaPasos = (enlace) => String(enlace ?? '').startsWith(`${BASE}?opcion=13&`);

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
/** Dice si la ventana esta en nuestra pagina de espera. En otra web el navegador no deja mirar. */
function enCasa(v) {
  try { return v.location.pathname.endsWith('/abriendo.html') && v.document.readyState === 'complete'; } catch { return false; }
}
const fuera = (v) => { try { return !v.location.href; } catch { return true; } };
async function hasta(condicion, v) {
  for (let i = 0; i < 200; i++) {
    if (v.closed) throw new Error('cerrada');
    if (condicion(v)) return;
    await pausa(100);
  }
  throw new Error('la web oficial no responde');
}

/** Abre la subasta exacta. Devuelve false si el navegador no ha dejado abrir la ventana. */
export async function abrirPasoAPaso(enlace) {
  const espera = new URL('abriendo.html', location.href.split('#')[0]).href;
  const v = window.open(espera, '_blank');
  if (!v) return false;
  try {
    for (const paso of PASOS) {
      await hasta(enCasa, v);
      v.location.replace(paso);
      await hasta(fuera, v); // ya ha contestado: la sesion esta creada
      v.location.replace(espera);
    }
    await hasta(enCasa, v);
    v.location.replace(enlace);
    v.opener = null;
  } catch (e) {
    if (e.message === 'cerrada') return true;
    if (!v.closed) v.location.replace(PASOS[0]);
    throw e;
  }
  return true;
}
