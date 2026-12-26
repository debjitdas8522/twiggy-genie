
import type { Request, Response } from "express";
import {
  getRestaurants,
  type RestaurantFilters,
} from "../services/restaurant.service.js";

export async function listRestaurants(req: Request, res: Response) {
  try {
    const search = req.query.search;
    const city = req.query.city;
    const cuisine = req.query.cuisine;
    const minRating = req.query.minRating;
    const isOpen = req.query.isOpen;

    // Validate query parameter types.
    if (
      [search, city, cuisine, minRating, isOpen].some(
        (value) => Array.isArray(value) || typeof value === "object"
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid query parameters.",
      });
    }

    const filters: RestaurantFilters = {};

    if (typeof search === "string") {
      filters.search = search.trim();
    }

    if (typeof city === "string") {
      filters.city = city.trim();
    }

    if (typeof cuisine === "string") {
      filters.cuisine = cuisine.trim();
    }

    if (typeof minRating === "string") {
      const rating = Number(minRating);

      if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
        return res.status(400).json({
          success: false,
          message: "minRating must be between 0 and 5.",
        });
      }

      filters.minRating = rating;
    }

    if (typeof isOpen === "string") {
      if (isOpen !== "true" && isOpen !== "false") {
        return res.status(400).json({
          success: false,
          message: "isOpen must be true or false.",
        });
      }

      filters.isOpen = isOpen === "true";
    }

    const restaurants = await getRestaurants(filters);

    return res.status(200).json({
      success: true,
      count: restaurants.length,
      data: restaurants,
    });
  } catch (error) {
    console.error("Restaurant discovery error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch restaurants.",
    });
  }
}
