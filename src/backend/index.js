import express from "express";
import morgan from "morgan";
import {API_PREFIX, CORS_ORIGIN, PORT} from "./config.js";
import api_routes from "./routes/api.routes.js";

export const app = express();

app.use(morgan("dev"));
app.use(express.json());

// CORS: el frontend (nginx) se sirve desde otro puerto
app.use((req, res, next) => {
    res.set("Access-Control-Allow-Origin", CORS_ORIGIN);
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
});

app.use(API_PREFIX, api_routes);

// JSON malformado y errores no controlados
app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") return res.status(400).json({error: "JSON inválido"});
    console.error(err);
    res.status(500).json({error: "Error interno del servidor"});
});

if (process.env.NODE_ENV !== "test") {
    app.listen(PORT, () => console.log("Server on port", PORT));
}
