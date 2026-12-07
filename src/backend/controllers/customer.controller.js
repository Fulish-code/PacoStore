import {pool, db_error} from "../db.js";
import {Customer} from "../common/models.js";

const to_model = (r) => new Customer(r.customer_id, r.first_name, r.last_name, null, r.rfc);

export const customer_get_all = async (req, res) => {
    try {
        const {rows} = await pool.query("SELECT * FROM customer_general ORDER BY last_name, first_name");
        res.json({customers: rows.map(to_model)});
    } catch (error) {
        const {status, body} = db_error(error);
        res.status(status).json(body);
    }
};

// :id acepta el UUID del cliente o su RFC
export const customer_get = async (req, res) => {
    try {
        const id = req.params.id;
        const by_rfc = !/^[0-9a-f-]{36}$/i.test(id);
        const {rows} = await pool.query(
            `SELECT * FROM customer_general WHERE ${by_rfc ? "rfc = $1" : "customer_id = $1"}`,
            [by_rfc ? id.toUpperCase() : id]);
        if (rows.length === 0) return res.status(404).json({error: "Cliente inexistente"});
        res.json({customer: to_model(rows[0])});
    } catch (error) {
        const {status, body} = db_error(error);
        res.status(status).json(body);
    }
};

// Fragmentación vertical: el alta/edición (y el contacto) viven en Central
export const customer_readonly = (req, res) =>
    res.status(403).json({error: "Los clientes se administran en Central; la sucursal solo los consulta"});
