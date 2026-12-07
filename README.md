# Paco Store

Punto de venta e inventario para una cadena de tiendas con varias sucursales. El backend (Node + Express) opera sobre una
**sucursal de la base de datos distribuida** del proyecto
[bdd-proyecto-integrador](https://github.com/Fulish-code/bdd-proyecto-integrador) (PostgreSQL 18): las ventas, devoluciones,
reabastecimientos y usuarios pasan por las funciones transaccionales de esa base (`registrar_venta`, `registrar_devolucion`,
`reabastecer`, `validar_usuario`), así que el inventario nunca queda inconsistente.

## Arrancar (modo autónomo, una sucursal)

```bash
cp .env.example .env        # y poner DB_PASSWORD
docker compose up
```

- Frontend: <http://localhost:8080> · API: <http://localhost:6868/api/v1> · Base de datos: puerto 5443.
- La primera vez, `database/init-sucursal.sh` crea la base `sucursal_a` con el esquema de `bdd` (`database/bdd/`),
  el catálogo de ejemplo, usuarios, existencias y 30 ventas de prueba.
- Usuarios de prueba (del seed de `bdd`): `cajero1.a` / `Caja#2026`, `gerente.a` / `Gerencia#2026`.

## Conectar con los nodos de bdd-proyecto-integrador

Con la BDD distribuida levantada (`infra/instalar.sh` en ese repositorio), Paco Store puede usar directamente la Sucursal A o B:

```bash
# .env
DB_HOST=host.docker.internal   # (podman: host.containers.internal)
DATABASE_PORT=5443             # 5443 = Sucursal A, 5444 = Sucursal B
DB_DATABASE=sucursal_a         # o sucursal_b
DB_USER=postgres
DB_PASSWORD=<la de infra/config.env de bdd>
docker compose up frontend backend      # sin el servicio database local
```

Así las ventas hechas en la interfaz se ven en las consultas distribuidas de Central y el catálogo llega por replicación.

## API (`/api/v1`, todo salvo login y health exige `Authorization: Bearer <token>`)

| Método y ruta | Descripción | Historia |
|---|---|---|
| `POST /auth/login` | Valida usuario/contraseña (bcrypt en la BDD) y devuelve token | H7 |
| `GET /product`, `GET /product/:sku` | Catálogo con existencia de la sucursal; 404 si no existe | H1 |
| `GET /customer`, `GET /customer/:id` | Clientes (por UUID o RFC); alta/edición son de Central (403) | H3 |
| `POST /sale` | `{items:[{sku,amount}], rfc?}` → una transacción que descuenta inventario | H2, H4 |
| `GET /sale`, `GET /sale/:id` | Historial y detalle | H4 |
| `POST /return` | Devolución parcial o total de una partida | H6 |
| `POST /resupply` | Reabastecimiento (solo gerencia) | H5 |
| `GET /stock` | Existencias con auditoría (entradas − vendido + devuelto) | H5 |
| `GET /report/summary` | Totales, ventas por día, más vendidos, existencia baja | H9 |

Errores de la BDD (`VT001`…`VT007`, restricciones) se traducen a 400/401/404/409.

## Pruebas

```bash
cd src/backend && npm install
DB_HOST=localhost DB_PORT=5443 DB_DATABASE=sucursal_a DB_USER=postgres DB_PASSWORD=... npm test
```

Cubren login, 404 de producto, venta con descuento de inventario, devoluciones, ventas inválidas sin residuos,
permisos de reabasto, concurrencia sobre el último artículo y auditoría de inventario.

## Estructura

```
database/        init-sucursal.sh, catalogo_datos.sql y bdd/ (SQL tomado de bdd-proyecto-integrador)
src/backend/     API (auth.js, db.js, controllers/, routes/)
src/frontend/    interfaz web (index.html, js/api.js, js/main.js)
src/common/      modelos compartidos (se montan en backend y frontend con Docker)
```

---
Desarrollado con ayuda de Claude (Anthropic).
