
import type { Request, Response } from "express";
import {
  createOrderPreview,
  placeOrder,
  getUserOrders,
  getOrderById,
  advanceOrderStatus,
} from "../services/order.service.js";
import {
  cancelOrder as cancelOrderService,
} from "../services/order.service.js";

export async function previewOrder(req: Request, res: Response) {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const preview = await createOrderPreview(userId);

    return res.status(200).json({
      success: true,
      message: "Order preview generated successfully.",
      data: preview,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to generate order preview.";

    const status = message === "User not found." ? 404 : 400;

    return res.status(status).json({
      success: false,
      message,
    });
  }
}


export async function confirmOrder(req: Request, res: Response) {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const confirmationId = req.body.confirmationId;

    if (
      typeof confirmationId !== "string" ||
      !confirmationId.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid confirmation ID is required.",
      });
    }

    const order = await placeOrder(userId, confirmationId);

    return res.status(201).json({
      success: true,
      message: "Order placed successfully.",
      data: order,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to place order.";

    return res.status(400).json({
      success: false,
      message,
    });
  }
}


export async function getOrderHistory(req: Request, res: Response) {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const orders = await getUserOrders(userId);

    return res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    console.error("Get order history error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve order history.",
    });
  }
}


export async function getOrderDetails(req: Request, res: Response) {
  try {
    const userId = req.user?.userId;
    const orderIdParam = req.params.orderId;
    const orderId = Array.isArray(orderIdParam)
  ? orderIdParam[0]
  : orderIdParam;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: "Order ID is required.",
      });
    }

    const order = await getOrderById(userId, orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: order,
    });
  } catch (error) {
    console.error("Get order details error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve order details.",
    });
  }
}


export async function updateOrderStatus(req: Request, res: Response) {
  try {
    const userId = req.user?.userId;
    const orderIdParam = req.params.orderId;
    const orderId = Array.isArray(orderIdParam)
      ? orderIdParam[0]
      : orderIdParam;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: "Order ID is required.",
      });
    }

    const order = await advanceOrderStatus(userId, orderId);

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully.",
      data: order,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to update order status.";

    const status = message === "Order not found." ? 404 : 400;

    return res.status(status).json({
      success: false,
      message,
    });
  }
}


export async function cancelOrder(req: Request, res: Response) {
  try {
    const userId = req.user?.userId;
    const orderIdParam = req.params.orderId;
    const orderId = Array.isArray(orderIdParam)
  ? orderIdParam[0]
  : orderIdParam;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: "Order ID is required.",
      });
    }

    const order = await cancelOrderService(userId, orderId);

    return res.status(200).json({
      success: true,
      message: "Order cancelled successfully.",
      data: order,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to cancel order.";

    const status = message === "Order not found." ? 404 : 400;

    return res.status(status).json({
      success: false,
      message,
    });
  }
}