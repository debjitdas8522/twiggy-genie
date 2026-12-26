
import type { Request, Response } from "express";
import { z } from "zod";
import {
  addToCart,
  getCart,
  updateCartItem,
  removeCartItem,
} from "../services/cart.service.js";

const addToCartSchema = z.object({
  dishId: z.string().min(1),
  quantity: z.number().int().min(1).max(20).default(1),
});

const updateCartSchema = z.object({
  dishId: z.string().min(1),
  quantity: z.number().int().min(1).max(20),
});

function handleCartError(error: unknown, res: Response) {
  const message =
    error instanceof Error ? error.message : "Unable to process cart request.";

  const status = [
    "User not found.",
    "Dish not found.",
    "Cart not found.",
    "Item not found in your cart.",
  ].includes(message)
    ? 404
    : 400;

  return res.status(status).json({
    success: false,
    message,
  });
}

export async function addCartItem(req: Request, res: Response) {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const parsed = addToCartSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart request.",
        errors: parsed.error.flatten(),
      });
    }

    const cart = await addToCart(
      userId,
      parsed.data.dishId,
      parsed.data.quantity
    );

    return res.status(200).json({
      success: true,
      message: "Item added to cart successfully.",
      data: cart,
    });
  } catch (error) {
    return handleCartError(error, res);
  }
}

export async function getCartItems(req: Request, res: Response) {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const cart = await getCart(userId);

    return res.status(200).json({
      success: true,
      data: cart,
    });
  } catch (error) {
    console.error("Get cart error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve cart.",
    });
  }
}

export async function updateCartItemQuantity(
  req: Request,
  res: Response
) {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const parsed = updateCartSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart update request.",
        errors: parsed.error.flatten(),
      });
    }

    const cart = await updateCartItem(
      userId,
      parsed.data.dishId,
      parsed.data.quantity
    );

    return res.status(200).json({
      success: true,
      message: "Cart quantity updated successfully.",
      data: cart,
    });
  } catch (error) {
    return handleCartError(error, res);
  }
}

export async function deleteCartItem(
  req: Request,
  res: Response
) {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const dishId = z.string().min(1).safeParse(req.params.dishId);

    if (!dishId.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid dish ID.",
      });
    }

    const cart = await removeCartItem(userId, dishId.data);

    return res.status(200).json({
      success: true,
      message: "Item removed from cart successfully.",
      data: cart,
    });
  } catch (error) {
    return handleCartError(error, res);
  }
}
