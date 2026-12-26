
import { Request, Response } from "express";
import { z } from "zod";
import { runGenieAgent } from "../services/genie-agent.service.js";

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().min(1).max(2000),
});

const chatSchema = z.object({
  messages: z.array(messageSchema).min(1).max(12),
});

export async function chatWithGenie(req: Request, res: Response) {
  try {
    const parsed = chatSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid chat messages.",
      });
    }

    const messages = parsed.data.messages;
    const latestMessage = messages[messages.length - 1];

    if (latestMessage.role !== "user") {
      return res.status(400).json({
        success: false,
        message: "The latest message must be from the user.",
      });
    }

    if (!req.user?.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const result = await runGenieAgent(req.user.userId, messages);

    return res.status(200).json({
      success: true,
      reply: result.reply,
      orderPreview: result.orderPreview,
    });
  } catch (error) {
    console.error("Genie chat error:", error);

    return res.status(500).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Genie is temporarily unavailable. Please try again.",
    });
  }
}
