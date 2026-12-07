import {Router} from "express";
import {require_auth, require_manager} from "../auth.js";
import {login, me} from "../controllers/auth.controller.js";
import {product_get_all, product_get_by_sku, product_readonly} from "../controllers/product.controller.js";
import {customer_get_all, customer_get, customer_readonly} from "../controllers/customer.controller.js";
import {
    sale_create, sale_get_all, sale_get, return_create, resupply_create, stock_audit, report_summary,
} from "../controllers/sale.controller.js";

const router = Router();

router.post("/auth/login", login);
router.get("/health", (req, res) => res.json({status: "ok"}));

// Todo lo demás exige sesión
router.use(require_auth);
router.get("/me", me);

router.get("/product", product_get_all);
router.get("/product/:sku", product_get_by_sku);
router.post("/product", product_readonly);
router.put("/product/:sku", product_readonly);
router.delete("/product/:sku", product_readonly);

router.get("/customer", customer_get_all);
router.get("/customer/:id", customer_get);
router.post("/customer", customer_readonly);
router.put("/customer/:id", customer_readonly);
router.delete("/customer/:id", customer_readonly);

router.post("/sale", sale_create);
router.get("/sale", sale_get_all);
router.get("/sale/:id", sale_get);
router.post("/return", return_create);
router.post("/resupply", require_manager, resupply_create);
router.get("/stock", stock_audit);
router.get("/report/summary", report_summary);

export default router;
