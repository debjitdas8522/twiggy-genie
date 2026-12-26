
import { Router } from "express";
import { chatWithGenie } from "../controllers/genie.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/chat", authenticateToken, chatWithGenie);

export default router;
