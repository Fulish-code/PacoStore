export const DB_USER = process.env.DB_USER;
export const DB_PASSWORD = process.env.DB_PASSWORD;
export const DB_DATABASE = process.env.DB_DATABASE;
export const DB_HOST = process.env.DB_HOST;
export const DB_PORT = Number(process.env.DB_PORT ?? process.env.DATABASE_PORT ?? 5432);

export const PORT = process.env.SERVER_PORT ?? 6868;
export const API_PREFIX = process.env.API_PREFIX ?? "/api/v1";

// Firma de los tokens de sesión. Cambiarla en cualquier despliegue real.
export const AUTH_SECRET = process.env.AUTH_SECRET ?? "paco-store-dev-secret";
export const TOKEN_TTL_SECONDS = Number(process.env.TOKEN_TTL_SECONDS ?? 8 * 3600);
// Origen permitido para CORS (el frontend corre en otro puerto)
export const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "*";
