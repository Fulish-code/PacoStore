import crypto from "node:crypto";
import {AUTH_SECRET, TOKEN_TTL_SECONDS} from "./config.js";

const b64 = (buf) => Buffer.from(buf).toString("base64url");

/** Token firmado con HMAC-SHA256 (formato payload.firma), sin dependencias externas. */
export function sign_token(payload) {
    const body = b64(JSON.stringify({...payload, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS}));
    const sig = crypto.createHmac("sha256", AUTH_SECRET).update(body).digest("base64url");
    return `${body}.${sig}`;
}

export function verify_token(token) {
    const [body, sig] = String(token ?? "").split(".");
    if (!body || !sig) return null;
    const expected = crypto.createHmac("sha256", AUTH_SECRET).update(body).digest();
    const given = Buffer.from(sig, "base64url");
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    return payload.exp > Date.now() / 1000 ? payload : null;
}

/** Exige sesión válida; deja req.user = {username, role}. */
export function require_auth(req, res, next) {
    const header = req.headers.authorization ?? "";
    const user = header.startsWith("Bearer ") ? verify_token(header.slice(7)) : null;
    if (!user) return res.status(401).json({error: "Sesión requerida o vencida"});
    req.user = user;
    next();
}

/** Solo gerencia (usuarios gerente.*) puede reabastecer. */
export function require_manager(req, res, next) {
    if (req.user.role !== "gerente") return res.status(403).json({error: "Operación reservada a gerencia"});
    next();
}
