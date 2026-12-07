import {pool, db_error} from "../db.js";
import {sign_token} from "../auth.js";

export const login = async (req, res) => {
    try {
        const {username, password} = req.body ?? {};
        if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
            return res.status(400).json({error: "Usuario y contraseña son obligatorios"});
        }
        // validar_usuario() compara contra el hash bcrypt guardado en la sucursal
        const {rows} = await pool.query("SELECT validar_usuario($1, $2) AS ok", [username, password]);
        if (!rows[0].ok) return res.status(401).json({error: "Usuario o contraseña incorrectos"});

        const info = await pool.query("SELECT code FROM local_node");
        const role = username.startsWith("gerente.") ? "gerente" : "cajero";
        res.json({token: sign_token({username, role}), username, role, store: info.rows[0]?.code});
    } catch (error) {
        const {status, body} = db_error(error);
        res.status(status).json(body);
    }
};

export const me = (req, res) => res.json(req.user);
