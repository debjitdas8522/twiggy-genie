
import { Router } from "express";
import {
  previewOrder,
  confirmOrder,
  getOrderHistory,
  getOrderDetails,
  updateOrderStatus,
  cancelOrder,
} from "../controllers/order.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/", authenticateToken, getOrderHistory);
router.get("/:orderId", authenticateToken, getOrderDetails);
router.post("/preview", authenticateToken, previewOrder);
router.post("/confirm", authenticateToken, confirmOrder);
router.patch("/:orderId/status", authenticateToken, updateOrderStatus);
router.patch("/:orderId/cancel", authenticateToken, cancelOrder);

export default router;
