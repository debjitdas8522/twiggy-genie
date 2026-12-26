import prisma from "../config/prisma.js";
import type { Request, Response } from "express";
import {
  getRestaurantMenu,
  searchDishes,
} from "../services/menu.service.js";

export async function getMenu(req: Request, res: Response) {
  try {
    const restaurantId = req.params.id;

    if (!restaurantId || typeof restaurantId !== "string") {
      return res.status(400).json({
        success: false,
        message: "A valid restaurant ID is required.",
      });
    }

    const restaurant = await getRestaurantMenu(restaurantId);

    if (!restaurant) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found.",
      });
    }

    return res.status(200).json({
      success: true,
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
        city: restaurant.city,
        cuisine: restaurant.cuisine,
        rating: restaurant.rating,
        isOpen: restaurant.isOpen,
      },
      count: restaurant.dishes.length,
      dishes: restaurant.dishes,
    });
  } catch (error) {
    console.error("Menu retrieval error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch restaurant menu.",
    });
  }
}


export async function searchMenuDishes(req: Request, res: Response) {
  try {
    const {
      search,
      minPrice,
      maxPrice,
      vegType,
      jainFriendly,
      maxSpiceLevel,
    } = req.query;

    const user = await prisma.user.findUnique({
  where: {
    id: req.user!.userId,
  },
  select: {
    city: true,
    diet: true,
    allergens: true,
  },
});

if (!user?.city) {
  return res.status(400).json({
    success: false,
    message: "Your delivery city is missing from your profile.",
  });
}

const city = user.city;

    const min = minPrice !== undefined ? Number(minPrice) : undefined;
    const max = maxPrice !== undefined ? Number(maxPrice) : undefined;
    const spice = maxSpiceLevel !== undefined
      ? Number(maxSpiceLevel)
      : undefined;

    if (
      (min !== undefined && (!Number.isFinite(min) || min < 0)) ||
      (max !== undefined && (!Number.isFinite(max) || max < 0)) ||
      (spice !== undefined && (!Number.isInteger(spice) || spice < 1 || spice > 5))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid price or spice-level filter.",
      });
    }

    if (min !== undefined && max !== undefined && min > max) {
      return res.status(400).json({
        success: false,
        message: "Minimum price cannot exceed maximum price.",
      });
    }

    if (
      vegType !== undefined &&
      !["VEG", "EGG", "NONVEG"].includes(String(vegType).toUpperCase())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid dietary type.",
      });
    }

    if (
      jainFriendly !== undefined &&
      !["true", "false"].includes(String(jainFriendly).toLowerCase())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid Jain-friendly filter.",
      });
    }

    const dishes = await searchDishes({
      search: typeof search === "string" ? search.trim() : undefined,
      minPrice: min,
      maxPrice: max,
      vegType: vegType
        ? String(vegType).toUpperCase() as "VEG" | "EGG" | "NONVEG"
        : undefined,
      jainFriendly: jainFriendly !== undefined
        ? String(jainFriendly).toLowerCase() === "true"
        : undefined,
      maxSpiceLevel: spice,
      city,
      userDiet: user.diet,
      userAllergens: user.allergens,
    });

    return res.status(200).json({
      success: true,
      count: dishes.length,
      dishes,
    });
  } catch (error) {
    console.error("Dish search error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to search dishes.",
    });
  }
}