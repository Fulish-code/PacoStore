import {pool, db_error} from "../db.js";

const fail = (res, error) => {
    const {status, body} = db_error(error);
    res.status(status).json(body);
};

function parse_items(items) {
    if (!Array.isArray(items) || items.length === 0) return null;
    const clean = [];
    for (const it of items) {
        const amount = Number(it?.amount);
        if (typeof it?.sku !== "string" || !it.sku.trim() || !Number.isFinite(amount) || amount <= 0) return null;
        clean.push({sku: it.sku.trim().toUpperCase(), amount});
    }
    return clean;
}

/** Confirma la venta: una sola transacción en la sucursal (registrar_venta, bdd P-01/P-02/P-06). */
export const sale_create = async (req, res) => {
    const items = parse_items(req.body?.items);
    if (!items) return res.status(400).json({error: "La venta necesita al menos un artículo con SKU y cantidad mayor que cero"});
    const rfc = req.body?.rfc ? String(req.body.rfc).toUpperCase() : null;
    try {
        const {rows} = await pool.query("SELECT venta, total FROM registrar_venta($1, $2::jsonb, $3)",
            [req.user.username, JSON.stringify(items), rfc]);
        res.status(201).json({sale_id: rows[0].venta, total: Number(rows[0].total)});
    } catch (error) {
        fail(res, error);
    }
};

export const sale_get_all = async (req, res) => {
    try {
        const limit = Math.min(Number(req.query.limit) || 50, 200);
        const {rows} = await pool.query(
            "SELECT sale_id, sale_when, username, cliente, total, partidas FROM v_venta_total ORDER BY sale_when DESC LIMIT $1", [limit]);
        res.json({sales: rows.map((r) => ({...r, total: Number(r.total), partidas: Number(r.partidas)}))});
    } catch (error) {
        fail(res, error);
    }
};

export const sale_get = async (req, res) => {
    try {
        const head = await pool.query("SELECT * FROM v_venta_total WHERE sale_id = $1", [req.params.id]);
        if (head.rows.length === 0) return res.status(404).json({error: "Venta inexistente"});
        const detail = await pool.query(
            `SELECT p.sku, p.name, d.amount, d.price, d.amount * d.price AS importe,
                    coalesce((SELECT sum(r.amount) FROM return_detail r WHERE r.sale_detail_id = d.sale_detail_id), 0) AS devuelto
             FROM sale_detail d JOIN product p USING (product_id) WHERE d.sale_id = $1 ORDER BY p.sku`, [req.params.id]);
        const h = head.rows[0];
        res.json({sale: {...h, total: Number(h.total), partidas: Number(h.partidas),
            items: detail.rows.map((r) => ({...r, amount: Number(r.amount), price: Number(r.price),
                importe: Number(r.importe), devuelto: Number(r.devuelto)}))}});
    } catch (error) {
        fail(res, error);
    }
};

export const return_create = async (req, res) => {
    const {sale_id, sku} = req.body ?? {};
    const amount = Number(req.body?.amount);
    if (!sale_id || typeof sku !== "string" || !Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({error: "Se requiere sale_id, sku y una cantidad mayor que cero"});
    }
    try {
        const {rows} = await pool.query("SELECT registrar_devolucion($1, $2, $3, $4) AS return_id",
            [req.user.username, sale_id, sku.toUpperCase(), amount]);
        res.status(201).json({return_id: rows[0].return_id});
    } catch (error) {
        fail(res, error);
    }
};

export const resupply_create = async (req, res) => {
    const {sku} = req.body ?? {};
    const amount = Number(req.body?.amount);
    if (typeof sku !== "string" || !Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({error: "Se requiere sku y una cantidad mayor que cero"});
    }
    try {
        await pool.query("SELECT reabastecer($1, $2)", [sku.toUpperCase(), amount]);
        res.status(201).json({sku: sku.toUpperCase(), amount});
    } catch (error) {
        fail(res, error);
    }
};

export const stock_audit = async (req, res) => {
    try {
        const {rows} = await pool.query("SELECT * FROM v_auditoria_stock ORDER BY sku");
        res.json({stock: rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, k === "sku" ? v : Number(v)])))});
    } catch (error) {
        fail(res, error);
    }
};

/** Reporte de la sucursal: totales, ventas por día y productos más vendidos. */
export const report_summary = async (req, res) => {
    try {
        const totals = await pool.query("SELECT count(*) AS ventas, coalesce(sum(total), 0) AS total FROM v_venta_total");
        const by_day = await pool.query(
            "SELECT sale_when::date AS dia, count(*) AS ventas, sum(total) AS total FROM v_venta_total GROUP BY 1 ORDER BY 1 DESC LIMIT 14");
        const top = await pool.query(
            `SELECT p.sku, p.name, sum(d.amount) AS unidades, sum(d.amount * d.price) AS importe
             FROM sale_detail d JOIN product p USING (product_id)
             GROUP BY p.sku, p.name ORDER BY importe DESC LIMIT 5`);
        const low = await pool.query(
            `SELECT p.sku, p.name, s.balance FROM stock s JOIN product p USING (product_id)
             WHERE s.balance <= 10 ORDER BY s.balance, p.sku`);
        const n = (v) => Number(v);
        res.json({
            ventas: n(totals.rows[0].ventas), total: n(totals.rows[0].total),
            por_dia: by_day.rows.map((r) => ({dia: r.dia, ventas: n(r.ventas), total: n(r.total)})),
            top_productos: top.rows.map((r) => ({...r, unidades: n(r.unidades), importe: n(r.importe)})),
            stock_bajo: low.rows.map((r) => ({...r, balance: n(r.balance)})),
        });
    } catch (error) {
        fail(res, error);
    }
};
