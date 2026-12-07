import {pool, db_error} from "../db.js";
import {Product} from "../common/models.js";

const QUERY = `
    SELECT p.product_id, p.sku, p.name, p.supplier_id, p.price,
           s.name AS supplier, coalesce(k.balance, 0) AS stock
    FROM product p
    JOIN supplier s USING (supplier_id)
    LEFT JOIN stock k ON k.product_id = p.product_id AND k.store_id = (SELECT store_id FROM local_node)
    WHERE p.active`;

const to_model = (row) => ({...new Product(row.product_id, row.sku, row.name, row.supplier_id, row.price),
    supplier: row.supplier, stock: Number(row.stock)});

export const product_get_all = async (req, res) => {
    try {
        const q = req.query.q ? `%${req.query.q}%` : "%";
        const {rows} = await pool.query(`${QUERY} AND (p.sku ILIKE $1 OR p.name ILIKE $1) ORDER BY p.sku`, [q]);
        res.json({products: rows.map(to_model)});
    } catch (error) {
        const {status, body} = db_error(error);
        res.status(status).json(body);
    }
};

export const product_get_by_sku = async (req, res) => {
    try {
        const {rows} = await pool.query(`${QUERY} AND p.sku = $1`, [req.params.sku.toUpperCase()]);
        if (rows.length === 0) return res.status(404).json({error: `Producto inexistente: ${req.params.sku}`});
        res.json({product: to_model(rows[0])});
    } catch (error) {
        const {status, body} = db_error(error);
        res.status(status).json(body);
    }
};

// El catálogo se administra en Central y llega por replicación (trigger de solo lectura en la sucursal).
export const product_readonly = (req, res) =>
    res.status(403).json({error: "El catálogo de productos se administra en Central"});
