import pg from "pg";
import {DB_DATABASE, DB_HOST, DB_PASSWORD, DB_PORT, DB_USER} from "./config.js";

export const pool = new pg.Pool({
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_DATABASE,
    host: DB_HOST,
    port: DB_PORT,
});

/**
 * Traduce los errores de la base de datos distribuida a respuestas HTTP.
 * Los códigos VT00x son los que lanzan las funciones de la sucursal
 * (registrar_venta, registrar_devolucion, reabastecer) en el repositorio bdd.
 */
const SQLSTATE_TO_HTTP = {
    VT001: [401, "Usuario inexistente en esta sucursal"],
    VT002: [404, null],
    VT003: [400, null],
    VT004: [400, null],
    VT005: [404, null],
    VT006: [409, null],
    VT007: [409, null],
    "22P02": [400, "Identificador o valor con formato inválido"],
    "23514": [400, "El valor no cumple una restricción de la base de datos"],
    "23503": [400, "Referencia a un registro inexistente"],
    "23505": [409, "Registro duplicado"],
    "42501": [403, null],
};

export function db_error(error) {
    const mapped = SQLSTATE_TO_HTTP[error.code];
    if (!mapped) {
        console.error(error);
        return {status: 500, body: {error: "Error interno del servidor"}};
    }
    const [status, fixed] = mapped;
    return {status, body: {error: fixed ?? error.message, code: error.code}};
}
