import {API_ENDPOINT} from "./config.js";

let token = sessionStorage.getItem("token");
export const session = () => JSON.parse(sessionStorage.getItem("session") ?? "null");
export function set_session(data) {
    if (data) { token = data.token; sessionStorage.setItem("token", token); sessionStorage.setItem("session", JSON.stringify(data)); }
    else { token = null; sessionStorage.clear(); }
}

/** Llama a la API; lanza Error con el mensaje del servidor si la respuesta no es 2xx. */
export async function api(method, path, body) {
    let response;
    try {
        response = await fetch(API_ENDPOINT + path, {
            method,
            headers: {"Content-Type": "application/json", ...(token ? {Authorization: `Bearer ${token}`} : {})},
            body: body ? JSON.stringify(body) : undefined,
        });
    } catch {
        throw new Error("No se pudo conectar con el servidor");
    }
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && token) { set_session(null); location.reload(); }
    if (!response.ok) throw new Error(data.error ?? `Error ${response.status}`);
    return data;
}
