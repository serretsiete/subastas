# Puesta en marcha

No hace falta instalar nada. Los nombres de los menús pueden variar un poco si Supabase o GitHub cambian su web.

## 1. Supabase

1. Crea una cuenta y un proyecto gratuito en [supabase.com](https://supabase.com). Elige una región europea.
2. En **SQL Editor**, pega y ejecuta [01_esquema.sql](supabase/01_esquema.sql).
3. Haz lo mismo con [02_limpieza_diaria.sql](supabase/02_limpieza_diaria.sql).
4. En **Authentication > Sign In / Providers**, desactiva el registro de usuarios nuevos.
5. En **Authentication > Users > Add user**, crea tu usuario con correo y contraseña, y márcalo como confirmado.
6. Pon tu correo en [03_dar_acceso.sql](supabase/03_dar_acceso.sql) y ejecútalo. Debe devolver una fila.
7. Ejecuta también [04_fotos.sql](supabase/04_fotos.sql), [05_mas_fuentes.sql](supabase/05_mas_fuentes.sql), [06_mercado.sql](supabase/06_mercado.sql) y [07_vehiculos_espana.sql](supabase/07_vehiculos_espana.sql).

## 2. Conectar la web

En **Project Settings** copia la URL del proyecto y la clave **pública** (`publishable` o `anon`). Pégalas en [web/js/config.js](web/js/config.js).

La clave **secreta** (`secret` o `service_role`) no va nunca en ese archivo ni en el chat: da acceso a todo.

## 3. GitHub

1. Crea un repositorio **público** con la rama `main`.
2. Sube el contenido de esta carpeta, incluida `.github`. No subas `.claude`, `datos/fuente-ine` ni `datos/fuente-tgss` (tiene nombres de personas).
3. En **Settings > Secrets and variables > Actions**, crea dos secretos:
   - `SUPABASE_URL`: la URL del proyecto.
   - `SUPABASE_CLAVE_SECRETA`: la clave secreta.
4. En **Settings > Pages > Source**, elige **GitHub Actions**.
5. En **Actions**, ejecuta a mano **Publicar la web** y después **Leer subastas**. En la primera lectura pon 30 días.

A partir de ahí se leen dos veces al día el BOE, la Seguridad Social, CIDO (ayuntamientos y organismos catalanes), las ventas de la Plataforma de Contratación, los decomisos, Aduanas, Patrimonio del Estado, Defensa, Bizkaia, Cáceres y Tarragona. Todo es de toda España. Lo que corrijas a mano no se sobrescribe.

### Botones de sincronizar del Panel

1. En Supabase, ejecuta [08_estudio.sql](supabase/08_estudio.sql) y [09_panel.sql](supabase/09_panel.sql).
2. En GitHub, abre **Settings > Developer settings > Personal access tokens > Fine-grained tokens** y crea uno. En **Repository access** elige solo `subastas` y en **Permissions > Actions** pon **Read and write**.
3. Cópialo en Supabase, en **Integrations > Vault > Add new secret**, con el nombre `github_lecturas`. No lo pegues en ningún otro sitio.

Cuando caduque, el Panel lo dirá: crea otro y cambia el valor.

## 4. Alertas del Portal de Subastas

1. Regístrate en [subastas.boe.es](https://subastas.boe.es).
2. Crea las 9 alertas de la sección 11 de [ESTRUCTURA.md](ESTRUCTURA.md).
3. Cuando llegue el primer correo, avísame para hacer el lector.

Mientras tanto puedes usar **Añadir subasta** en la web.

## Mantenimiento

- **Copia:** en **Fuentes > Descargar copia**, una vez por semana.
- **Si la carga se para:** GitHub desactiva las tareas de los repositorios públicos tras 60 días sin cambios. Se reactivan en la pestaña **Actions**.

## Probar en este ordenador

Clic derecho en `probar.ps1` > **Ejecutar con PowerShell**, y abre http://localhost:8123/web/. Las pruebas automáticas están en http://localhost:8123/pruebas/.

## Fotos

- **Inmuebles**: con la referencia catastral puesta en la ficha, la web busca sola la foto de fachada del Catastro y la vista aérea del IGN.
- **Todo lo demás**: abre la ficha y pulsa «Añadir fotos», o copia una imagen y pégala con Ctrl+V. Hasta 8 por subasta. Se borran con ella. La tuya sale siempre la primera. Las fotos oficiales no se copian solas: la Seguridad Social no publica y los demás portales no permiten copiarlas de forma automática.
- La tabla de fotos y los ajustes se crean con `supabase/04_fotos.sql`.

### Activar Google Street View (opcional)

Google exige una cuenta de facturación con tarjeta. Las primeras 10.000 fotos de cada mes son gratis y después cobra 7 $ por cada 1.000.

1. Entra en https://console.cloud.google.com, crea un proyecto y activa la facturación.
2. En «APIs y servicios» activa **Street View Static API**.
3. En «Credenciales» crea una clave de API. En restricciones de aplicación elige «Sitios web» y añade `https://serretsiete.github.io/*`. En restricciones de API deja solo Street View Static API.
4. En «Cuotas» de esa API baja el límite diario a 300. Así no puedes pasar de las 10.000 gratis al mes.
5. En tu web, abre «Fuentes», pega la clave y pulsa «Comprobar y guardar».

Desde ese momento se muestra primero la foto con fecha más reciente. En cada ficha puedes elegir otra con «Usar como portada». Las condiciones de Google en Europa no dejan juntar sus fotos con mapas, así que esos inmuebles no muestran la vista aérea.

## Precio de mercado

- **Viviendas**: superficie por el precio medio de los anuncios del municipio. Los precios están en `web/datos/mercado.json` y salen del informe mensual de Idealista (el actual es de noviembre de 2026). No se actualizan solos.
- **Coches y furgonetas**: `web/datos/hacienda.json` resume la tabla de Hacienda de 2026 (Orden HAC/1501/2025). Es un mínimo, no el precio de mercado. Sale una nueva cada enero.
- **Todo**: la ficha abre los anuncios parecidos ya filtrados y guarda el precio que apuntes.
