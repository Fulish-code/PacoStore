import {api, session, set_session} from "./api.js";

const $ = (id) => document.getElementById(id);
const money = (n) => Number(n).toLocaleString("es-MX", {style: "currency", currency: "MXN"});
const qty = (n) => Number(n).toLocaleString("es-MX", {maximumFractionDigits: 2});

/** Rellena un <tbody> con filas; las celdas se escriben con textContent (sin HTML de la red). */
function fill(tbody, rows, empty = "Sin registros") {
    tbody.replaceChildren();
    if (rows.length === 0) {
        const td = tbody.insertRow().insertCell();
        td.colSpan = 9; td.textContent = empty; td.className = "empty";
        return;
    }
    for (const cells of rows) {
        const tr = tbody.insertRow();
        for (const c of cells) {
            if (c instanceof Node) tr.insertCell().append(c);
            else tr.insertCell().textContent = c ?? "";
        }
    }
}

function message(text, ok = false) {
    const box = $("message");
    box.textContent = text;
    box.className = ok ? "ok" : "error";
    box.hidden = !text;
    if (text) setTimeout(() => { if (box.textContent === text) box.hidden = true; }, 6000);
}
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { message(e.message); } };

// ---------------------------------------------------------------- sesión
$("login-form").addEventListener("submit", guard(async (e) => {
    e.preventDefault();
    const data = await api("POST", "auth/login", Object.fromEntries(new FormData(e.target)));
    set_session(data);
    start();
}));
$("logout").addEventListener("click", () => { set_session(null); location.reload(); });

function start() {
    const s = session();
    $("login").hidden = true;
    $("app").hidden = false;
    $("who").textContent = `${s.username} · Sucursal ${s.store} · ${s.role}`;
    document.querySelectorAll("[data-role=gerente]").forEach((el) => (el.hidden = s.role !== "gerente"));
    show("sale");
}

// ---------------------------------------------------------------- navegación
const loaders = {sale: () => {}, products: load_products, customers: load_customers,
    history: load_history, resupply: load_stock, report: load_report};
function show(view) {
    document.querySelectorAll("main > section").forEach((s) => (s.hidden = s.id !== `view-${view}`));
    document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("active", a.dataset.view === view));
    guard(loaders[view])();
}
document.querySelectorAll("nav a").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); show(a.dataset.view); }));

// ---------------------------------------------------------------- venta (H1, H2, H4)
let cart = []; // {sku, name, amount, price}

function render_cart() {
    const rows = cart.map((l, i) => {
        const del = document.createElement("button");
        del.textContent = "Quitar"; del.type = "button";
        del.onclick = () => { cart.splice(i, 1); render_cart(); };
        return [l.sku, l.name, qty(l.amount), money(l.price), money(l.amount * l.price), del];
    });
    fill($("sale-details"), rows, "Agregue productos a la venta");
    $("sale-total").textContent = money(cart.reduce((t, l) => t + l.amount * l.price, 0));
    $("confirm-sale").disabled = cart.length === 0;
}

$("add-form").addEventListener("submit", guard(async (e) => {
    e.preventDefault();
    const sku = $("in-sku").value.trim().toUpperCase();
    const amount = Number($("in-quantity").value);
    if (!sku) return message("Escriba el SKU");
    if (!(amount > 0)) return message("La cantidad debe ser mayor que cero");
    const {product} = await api("GET", `product/${encodeURIComponent(sku)}`);
    const already = cart.find((l) => l.sku === product.sku);
    const wanted = (already?.amount ?? 0) + amount;
    if (wanted > product.stock) return message(`Existencias insuficientes de ${product.sku}: hay ${qty(product.stock)}`);
    if (already) already.amount = wanted;
    else cart.push({sku: product.sku, name: product.name, amount, price: product.price});
    render_cart();
    e.target.reset();
    $("in-sku").focus();
}));

$("confirm-sale").addEventListener("click", guard(async () => {
    const rfc = $("in-rfc").value.trim();
    const sale = await api("POST", "sale", {items: cart.map(({sku, amount}) => ({sku, amount})), rfc: rfc || undefined});
    message(`Venta registrada por ${money(sale.total)} (folio ${sale.sale_id.slice(-8)})`, true);
    cart = []; $("in-rfc").value = "";
    render_cart();
}));
$("cancel-sale").addEventListener("click", () => { cart = []; render_cart(); });

// ---------------------------------------------------------------- catálogo y clientes (H1, H3)
async function load_products() {
    const {products} = await api("GET", `product?q=${encodeURIComponent($("product-search").value)}`);
    fill($("product-rows"), products.map((p) => [p.sku, p.name, p.supplier, money(p.price), qty(p.stock)]));
}
$("product-search").addEventListener("input", guard(load_products));

async function load_customers() {
    const {customers} = await api("GET", "customer");
    fill($("customer-rows"), customers.map((c) => [`${c.first_name} ${c.last_name}`, c.rfc ?? "—"]));
}

// ---------------------------------------------------------------- historial y devoluciones (H6)
async function load_history() {
    const {sales} = await api("GET", "sale?limit=30");
    fill($("sale-rows"), sales.map((s) => {
        const b = document.createElement("button");
        b.textContent = "Detalle"; b.type = "button"; b.onclick = guard(() => open_sale(s.sale_id));
        return [new Date(s.sale_when).toLocaleString("es-MX"), s.username, s.cliente, s.partidas, money(s.total), b];
    }));
}
async function open_sale(id) {
    const {sale} = await api("GET", `sale/${id}`);
    $("sale-detail-title").textContent = `Venta ${id.slice(-8)} · ${money(sale.total)}`;
    fill($("sale-detail-rows"), sale.items.map((i) => {
        const left = i.amount - i.devuelto;
        const b = document.createElement("button");
        b.type = "button"; b.textContent = "Devolver"; b.disabled = left <= 0;
        b.onclick = guard(async () => {
            const n = Number(prompt(`¿Cuántas unidades de ${i.sku} devuelve? (máx. ${qty(left)})`));
            if (!(n > 0)) return;
            await api("POST", "return", {sale_id: id, sku: i.sku, amount: n});
            message("Devolución registrada", true);
            await open_sale(id);
        });
        return [i.sku, i.name, qty(i.amount), qty(i.devuelto), money(i.importe), b];
    }));
    $("sale-detail").hidden = false;
}

// ---------------------------------------------------------------- reabasto (H5, solo gerencia) y reporte (H9)
async function load_stock() {
    const {stock} = await api("GET", "stock");
    fill($("stock-rows"), stock.map((s) => [s.sku, qty(s.balance), qty(s.entradas), qty(s.vendido), qty(s.devuelto),
        s.diferencia === 0 ? "OK" : `Diferencia ${qty(s.diferencia)}`]));
}
$("resupply-form").addEventListener("submit", guard(async (e) => {
    e.preventDefault();
    const {sku, amount} = Object.fromEntries(new FormData(e.target));
    await api("POST", "resupply", {sku, amount: Number(amount)});
    message(`Reabasto de ${qty(amount)} × ${sku.toUpperCase()} registrado`, true);
    e.target.reset();
    await load_stock();
}));

async function load_report() {
    const r = await api("GET", "report/summary");
    $("report-total").textContent = `${r.ventas} ventas · ${money(r.total)}`;
    fill($("report-days"), r.por_dia.map((d) => [new Date(d.dia).toLocaleDateString("es-MX"), d.ventas, money(d.total)]));
    fill($("report-top"), r.top_productos.map((p) => [p.sku, p.name, qty(p.unidades), money(p.importe)]));
    fill($("report-low"), r.stock_bajo.map((p) => [p.sku, p.name, qty(p.balance)]), "Sin productos con existencia baja");
}

// ---------------------------------------------------------------- arranque
if (session()) start();
render_cart();
