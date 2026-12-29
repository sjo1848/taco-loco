# Verificación de staging antes del piloto

Usar el árbol de la aplicación que se quiere verificar. La prueba pública siempre apunta al Worker de staging y no despliega el árbol local. Las comprobaciones no habilitan producción.

## Empaquetado y regresión local

Con Node 22 y pnpm 11, ejecutar desde la raíz de Taco Loco.

```sh
git rev-parse HEAD
pnpm install --frozen-lockfile
pnpm db:generate
pnpm db:generate:d1
node --test scripts/qa-staging-package.test.mjs
pnpm build:vinext
TACO_QA_OPERATIONS=1 bash scripts/qa-local-customer-workflows.sh
pnpm qa:staging:package
```

La regresión inicia dos sesiones con el login normal contra una D1 local descartable. Comprueba el historial, la devolución manual simulada, la recuperación del stream después de un corte y la revocación de ambas sesiones. No necesita credenciales de operadores reales.

El último comando requiere una sesión de Wrangler con permiso de lectura sobre el Worker de staging. Lee el despliegue al 100 %, compara la identidad de D1, los bindings y la compatibilidad del runtime. Copia sólo las dos variables públicas de Google a una configuración temporal privada junto al build, ejecuta un dry-run y elimina el archivo. No imprime sus valores. Si existe un despliegue dividido, cambia la versión durante el control o difiere la configuración esperada, detener la verificación y revisar el despliegue. No usar la D1 local de la configuración raíz para desplegar.

## Control público después de una activación autorizada

```sh
pnpm exec playwright install chromium firefox
pnpm qa:staging:assets
```

Desde sesiones limpias, el control abre el menú, la cuenta pública y el login administrativo a 390 px. Sólo admite lecturas del origen de staging. Verifica las descargas de scripts, estilos, imágenes y fuentes, las excepciones de página, las respuestas 5xx y el primer clic en Agregar. En el menú también comprueba que se haya cargado la portada y que el navegador reconozca Bebas Neue y los tres pesos de Poppins. Registra los nombres de los recursos fallidos, el estado y el Ray ID cuando existen. Una respuesta de caché puede no generar una invocación observable en Tail. Una prueba posterior satisfactoria no descarta un incidente registrado en la primera carga.

Si el menú responde 200 pero un recurso falla, guardar el informe inicial con el Ray ID, el nombre del archivo y la versión activa. Comparar el archivo remoto con el del paquete verificado y repetir el control desde sesiones nuevas. Conservar los dos resultados. Si el menú sigue sin responder, revisar la reversión de staging en la evidencia de la versión. No purgar la caché ni modificar D1 como parte de esta comprobación.

Revisar los títulos repetidos con el responsable de catálogo. No eliminar productos ni pedidos durante el control. El script `qa:staging` tiene un alcance diferente y puede crear un pedido.

## Identidad visual del 29 de diciembre de 2026

La [versión activa 5d72160](../evidence/TL-STAGING-5D72160-2026-12-29.md) actualiza la presentación del recorrido de compra. En celular, revisar que el nombre y precio del producto se lean completos, que la salsa elegida muestre la tilde y que se pueda retomar el pedido.

## Versión anterior del 29 de diciembre de 2026

La [versión 6e9246f](../evidence/TL-STAGING-6E9246F-2026-12-29.md) incluye los cambios de menú, carrito, retorno de WhatsApp y panel. En un teléfono de prueba, volvé de WhatsApp sin enviar. Antes de recargar, comprobá que «Retomar mensaje en WhatsApp» recupera el mismo pedido. La dirección y el titular deben conservarse al alternar entre delivery y retiro, y quedar fuera del mensaje de retiro.

## Estado al cierre del 28 de diciembre de 2026

La [versión anterior a5a74b7](../evidence/TL-STAGING-A5A74B7-2026-12-28.md) corrige la hora de los pedidos. Confirmar el día y la hora de Argentina en el historial, el detalle y el seguimiento.

El [registro de activación de c668f78](../evidence/TL-STAGING-C668F78-2026-12-28.md) documenta el pedido controlado con dos sesiones independientes, la recuperación de la conexión y la desactivación de ambos administradores temporales. Quedó una sola ficha pública de Papas fritas. El catálogo tiene 26 fichas, 25 disponibles. Revisar los 54 pedidos recibidos antes de contar ventas del piloto.

## Evidencia anterior del 28 de diciembre de 2026 para 3233b86

La aplicación `3233b8631c0c9d4054a2cedb227c64e730fc418c` estaba activa en la versión `e114e4ad-835a-4dd9-bc63-acf08bb418dd`. El dry-run produjo 1251,31 KiB gzip. Las seis páginas probadas entre los dos navegadores cargaron 82 scripts y 14 hojas de estilo sin fallos. Las dos sesiones abrieron la ficha de producto. La prueba inicial usaba inactividad total de la red y agotó la espera en dos páginas de Chromium. El control final espera los recursos de scripts y estilos y falla cuando quedan descargas pendientes.

- Hay ocho categorías activas y siete visibles. Tragos no tiene productos publicados. Se observaron 27 productos publicados y 26 disponibles. Anchopizza figura agotada.
- Las dos fichas de Papas fritas tienen el mismo precio de ARS 15.000, sin imagen, opciones ni líneas de pedido asociadas. Ambas aparecen en Chromium y Firefox. El responsable debe decidir si conservar las dos variantes.
- Se encontraron 53 pedidos recibidos con más de 24 horas. De ellos, 46 tenían verificación pendiente y 7 estaban verificados. Cada pedido tenía al menos un evento. Revisar estos datos antes de interpretar los tiempos y contadores del piloto.
- D1 Time Travel devolvió un marcador. No se hizo una restauración remota. La consulta de Workers Builds siguió respondiendo 403 con código 12004.

Véanse el [registro de activación y reversión](../evidence/TL-STAGING-3233B86-2026-12-28.md) y la [operación diaria](TL-MVP-PILOT-RUNBOOK-2026-11-01.md). La aprobación de WhatsApp físico, Google real, dos operadores en staging y la aceptación comercial siguen pendientes.
