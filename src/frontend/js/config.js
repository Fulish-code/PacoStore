// El backend se publica en el puerto 6868 de la misma máquina que sirve el frontend
// (DOCKER_SERVER_PORT_FORWARD en .env). Cambiar aquí si se usa otro.
export const API_ENDPOINT = `${location.protocol}//${location.hostname || "localhost"}:6868/api/v1/`;
