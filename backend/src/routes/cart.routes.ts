
import { Router } from "express";
import {
  addCartItem,
  getCartItems,
  updateCartItemQuantity,
  deleteCartItem,
} from "../controllers/cart.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/", authenticateToken, getCartItems);
router.post("/items", authenticateToken, addCartItem);
router.patch("/items", authenticateToken, updateCartItemQuantity);
router.delete("/items/:dishId", authenticateToken, deleteCartItem);

export default router;