# Estabilización de pedidos · 28 de diciembre de 2026

El piloto permanece bloqueado. El código y los scripts de prueba corresponden a `da232b52f4623dd19a30349ec079adf16ba30983`. El commit de documentación y CI completa la entrega. La base integrada es `5255a8a77a4518756f4e922d3edd445654ec5f4d`.

## Orden de revisión

1. [#113](https://github.com/sjo1848/taco-loco/pull/113) fija el reloj de las pruebas de vinculación, incluye el límite exacto de 30 días y actualiza Vite, ws y cross-spawn. El [primer job](https://github.com/sjo1848/taco-loco/actions/runs/52219567083) detectó 3 avisos altos y 2 críticos. El [segundo](https://github.com/sjo1848/taco-loco/actions/runs/52219957187) pasó. El umbral high se conserva.
2. [#114](https://github.com/sjo1848/taco-loco/pull/114) condiciona el evento al cambio efectivo y devuelve conflicto ante un estado obsoleto. Sólo los pedidos recibidos pueden expirar o registrar avisos y rechazos de pago. Los cancelados con devolución requerida siguen en incidencias. No hay migración ni cambio retrospectivo del historial.
3. [#115](https://github.com/sjo1848/taco-loco/pull/115) usa lecturas D1 nativas en el stream del Worker. El cliente recibe la misma proyección de pedido y líneas, con revalidación de sesión antes de cada envío. El respaldo PostgreSQL conserva el repositorio existente.
4. [#116](https://github.com/sjo1848/taco-loco/pull/116) limita a 8 segundos el grupo de consultas de invitados y reserva el resto del límite de 24 segundos para el listado y la sesión. El sondeo individual limpia el error tras 204. En checkout se conserva la referencia si el POST supera 15 segundos.
5. La rama `fix/tl-stabilization-5255a8a` incorpora las pruebas operativas, la comprobación del empaquetado sin despliegue y la ejecución de las regresiones de tracking en CI.

Revisar cada PR contra su predecesor y volver a verificar la integración antes de activar. La rama main tiene workflows DICS exclusivos. El PR #99 requiere revisar su vigencia porque los cinco archivos modificados en `1e27b34` ya coincidían con `2a07424` al integrar #102. No se cerraron ramas ni PR históricos.

## Reproducción

Usar Node 22 y pnpm 11.15.1, sin credenciales remotas. Los scripts de QA crean una base D1 descartable por ejecución y se conectan a 127.0.0.1. Los recorridos de navegador requieren Chromium de Playwright.

```bash
pnpm install --frozen-lockfile
pnpm db:generate
pnpm db:generate:d1
pnpm lint
pnpm typecheck
pnpm test
pnpm audit --audit-level=high
pnpm build:vinext
pnpm exec wrangler deploy --dry-run --config dist/server/wrangler.json
pnpm test:admin-attention:d1
TACO_QA_OPERATIONS=1 bash scripts/qa-local-customer-workflows.sh
TACO_QA_GUEST_TRACKING=1 bash scripts/qa-local-customer-workflows.sh
bash scripts/qa-local-customer-workflows.sh
TACO_QA_PROFILE_MODE=candidate bash scripts/qa-local-customer-workflows.sh
```

Resultados locales del candidato con Node 22.23.5 y pnpm 11.15.1. Vitest pasó 201 casos en 51 archivos, incluidos los dos controles del INSERT con un historial vacío y otro con secuencia 1. La auditoría terminó con 12 avisos moderados. Vinext compiló y el dry-run produjo 1250,92 KiB gzip con DB local, ASSETS y CF_VERSION_METADATA.

La prueba operativa corta el replay al ID 5, reanuda por parámetro y Last-Event-ID en dos sesiones, comprueba la secuencia hasta el último evento persistido y verifica una escritura posterior. Tras cerrar una sesión, sólo la otra debe recibir el siguiente pedido. El control del envío se hace con datos sintéticos. No alcanza para acreditar comportamiento sostenido en el entorno remoto.

## Condiciones pendientes

La consulta de despliegues de Cloudflare confirmó el 100 % en la versión `7e632189-9771-4607-8f11-18cfeb3c435b` de staging del 25/11. El [registro de activación](https://github.com/sjo1848/taco-loco/issues/47#issuecomment-7167191968) la vincula a la base integrada. La lectura del build automático y sus logs devolvió 403 (12004). El despliegue activo y el check de Workers Builds son controles separados.

Antes de habilitar el piloto deben quedar registrados la revisión independiente y de integración, la cuenta operativa y recuperación (#12), la aprobación de staging, pruebas con dos operadores y observación de 5xx (#93), validación de Google y WhatsApp físico con retorno y alternativa manual (#4), aceptación administrativa y general (#62 y #47). Producción continúa sin autorización.

## Controles complementarios

- [#114](https://github.com/sjo1848/taco-loco/actions/runs/52219996118), [#115](https://github.com/sjo1848/taco-loco/actions/runs/52220001699) y [#116](https://github.com/sjo1848/taco-loco/actions/runs/52220005848) pasaron el job quality en sus respectivas ramas.
- En la repetición local con el código de da232b5, la acción obsoleta devolvió D1_WORKFLOW_ACTION_REJECTED sin agregar eventos en Miniflare, con y sin historial. La secuencia 1 original se conservó. Se comprobaron el corte tras ID 5, la entrega de 6 a 13 en las dos sesiones, un alta nueva y la revocación.
- Chromium pasó 18 escenarios de seguimiento y el control HTTP, incluidos espera agotada y recuperación 500 → 204. La suite de compra registró cuatro referencias y cuatro eventos de creación, sin violaciones FK.
- La [primera corrida de la entrega final](https://github.com/sjo1848/taco-loco/actions/runs/52220258210) completó el dry-run y operaciones. Falló al instalar Chromium porque Playwright 1.56.1 no admite Ubuntu 26.04. Se fija el runner en Ubuntu 24.04 manteniendo las pruebas.
