import { Router } from "express";
import {
  getMenu,
  searchMenuDishes,
} from "../controllers/menu.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/search", authenticateToken, searchMenuDishes);
router.get("/:id/menu", getMenu);

export default router;