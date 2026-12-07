#!/bin/bash
# Inicializa UNA sucursal autónoma con el esquema del proyecto bdd-proyecto-integrador.
# Lo ejecuta postgres en el primer arranque (docker-entrypoint-initdb.d) o a mano:
#   SUC=a DIR=/ruta/a/database ./init-sucursal.sh
set -euo pipefail
SUC="${SUC:-a}"
DIR="${DIR:-/bdd}"
DB="sucursal_${SUC}"
PSQL=(psql -v ON_ERROR_STOP=1 -U "${POSTGRES_USER:-${PGUSER:-postgres}}")

cd "$DIR/bdd/sucursal"
# 1) Esquema (crea la base sucursal_x, catálogo, fragmentos locales)
"${PSQL[@]}" -d postgres -v SUC="$SUC" -f 01_esquema.sql
# 2) Catálogo: en producción llega por replicación desde Central; aquí se carga directo
{ echo "SET session_replication_role = replica;"; cat "$DIR/catalogo_datos.sql"; } | "${PSQL[@]}" -d "$DB"
# 3) Funciones transaccionales (registrar_venta, devoluciones, reabasto, usuarios)
"${PSQL[@]}" -d "$DB" -f 02_funciones.sql
# 4) Usuarios, existencias y 30 ventas de prueba
"${PSQL[@]}" -d "$DB" -f 03_datos.sql
echo "Sucursal ${SUC^^} lista en la base ${DB}"
