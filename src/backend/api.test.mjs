// Prueba de integración: node --test api.test.mjs  (requiere la sucursal levantada; ver README)
import {test, before, after} from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
const {app} = await import("./index.js");
const {pool} = await import("./db.js");
let server, base, cajero, gerente;

const call = async (method, path, body, token) => {
    const r = await fetch(base + path, {method, headers: {"Content-Type": "application/json", ...(token ? {Authorization: `Bearer ${token}`} : {})},
        body: body ? JSON.stringify(body) : undefined});
    return {status: r.status, body: await r.json().catch(() => ({}))};
};

before(async () => {
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}/api/v1`;
    cajero = (await call("POST", "/auth/login", {username: "cajero1.a", password: "Caja#2026"})).body.token;
    gerente = (await call("POST", "/auth/login", {username: "gerente.a", password: "Gerencia#2026"})).body.token;
});
after(async () => { server.close(); await pool.end(); });

test("login incorrecto → 401 y sin token → 401", async () => {
    assert.equal((await call("POST", "/auth/login", {username: "cajero1.a", password: "mal"})).status, 401);
    assert.equal((await call("GET", "/product")).status, 401);
});
test("H1 producto por SKU: 200 con existencia y 404 si no existe", async () => {
    const ok = await call("GET", "/product/abr-001", null, cajero);
    assert.equal(ok.status, 200); assert.equal(ok.body.product.sku, "ABR-001"); assert.ok(ok.body.product.stock > 0);
    assert.equal((await call("GET", "/product/NOEXISTE", null, cajero)).status, 404);
});
test("H3 clientes: consulta por RFC y alta rechazada (catálogo de Central)", async () => {
    assert.equal((await call("GET", "/customer/LOVA900312AB1", null, cajero)).body.customer.first_name, "Ana");
    assert.equal((await call("POST", "/customer", {}, cajero)).status, 403);
});
test("H4 venta confirmada descuenta inventario; total correcto", async () => {
    const antes = (await call("GET", "/product/ABR-001", null, cajero)).body.product.stock;
    const v = await call("POST", "/sale", {items: [{sku: "ABR-001", amount: 2}, {sku: "BEB-002", amount: 1}], rfc: "LOVA900312AB1"}, cajero);
    assert.equal(v.status, 201); assert.equal(v.body.total, 2 * 32.5 + 38);
    assert.equal((await call("GET", "/product/ABR-001", null, cajero)).body.product.stock, antes - 2);
    const det = await call("GET", `/sale/${v.body.sale_id}`, null, cajero);
    assert.equal(det.body.sale.items.length, 2);
    // devolución parcial y sobre-devolución
    assert.equal((await call("POST", "/return", {sale_id: v.body.sale_id, sku: "ABR-001", amount: 1}, cajero)).status, 201);
    assert.equal((await call("POST", "/return", {sale_id: v.body.sale_id, sku: "ABR-001", amount: 5}, cajero)).status, 409);
});
test("venta inválida: existencias insuficientes 409, SKU inexistente 404, cantidad 400; no deja residuos", async () => {
    const n0 = (await call("GET", "/report/summary", null, cajero)).body.ventas;
    assert.equal((await call("POST", "/sale", {items: [{sku: "ABR-001", amount: 99999}]}, cajero)).status, 409);
    assert.equal((await call("POST", "/sale", {items: [{sku: "XXX-999", amount: 1}]}, cajero)).status, 404);
    assert.equal((await call("POST", "/sale", {items: [{sku: "ABR-001", amount: -1}]}, cajero)).status, 400);
    assert.equal((await call("POST", "/sale", {items: []}, cajero)).status, 400);
    assert.equal((await call("GET", "/report/summary", null, cajero)).body.ventas, n0);
});
test("H5 reabasto: solo gerencia", async () => {
    assert.equal((await call("POST", "/resupply", {sku: "ABR-002", amount: 5}, cajero)).status, 403);
    assert.equal((await call("POST", "/resupply", {sku: "ABR-002", amount: 5}, gerente)).status, 201);
});
test("ventas concurrentes del último artículo: solo una pasa (LAC-002 tiene 1 pieza)", async () => {
    const hits = await Promise.all([1, 2, 3].map(() => call("POST", "/sale", {items: [{sku: "LAC-002", amount: 1}]}, cajero)));
    assert.equal(hits.filter((r) => r.status === 201).length <= 1, true);
});
test("auditoría de inventario sin diferencias", async () => {
    const {stock} = (await call("GET", "/stock", null, cajero)).body;
    assert.ok(stock.every((s) => s.diferencia === 0));
});
