
import fs from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";

type RestaurantData = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
};

type DishData = {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
};

async function importDataset() {
  const datasetPath = path.resolve(
    process.cwd(),
    "../dataset/twiggy_genie_v1"
  );

  const restaurants: RestaurantData[] = JSON.parse(
    fs.readFileSync(
      path.join(datasetPath, "restaurants.json"),
      "utf-8"
    )
  );

  const dishes: DishData[] = JSON.parse(
    fs.readFileSync(
      path.join(datasetPath, "dishes.json"),
      "utf-8"
    )
  );

  // Validate dish-to-restaurant references before importing.
  const restaurantIds = new Set(restaurants.map((r) => r.id));

  const invalidDishes = dishes.filter(
    (dish) => !restaurantIds.has(dish.restaurant_id)
  );

  if (invalidDishes.length > 0) {
    throw new Error(
      `Found ${invalidDishes.length} dishes with invalid restaurant IDs.`
    );
  }

  // Map dataset restaurant fields to Prisma fields.
  const restaurantData: Prisma.RestaurantCreateManyInput[] =
    restaurants.map((restaurant) => ({
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city,
      cuisine: [restaurant.cuisine],
      description: restaurant.description,
      latitude: restaurant.lat,
      longitude: restaurant.lng,
      rating: restaurant.rating,
      openHours: restaurant.open_hours,
      isOpen: restaurant.is_open,
      priceBand: restaurant.price_band,
    }));

  // Map dataset dish fields to Prisma fields.
  const dishData: Prisma.DishCreateManyInput[] = dishes.map(
    (dish) => ({
      id: dish.id,
      restaurantId: dish.restaurant_id,
      name: dish.name,
      vegType: dish.veg_type,
      isVeg: dish.veg_type === "veg",
      isJainFriendly: dish.jain_friendly,
      spiceLevel: dish.spice_level,
      allergens: dish.allergens,
      price: dish.price,
      prepTime: dish.prep_minutes,
      rating: dish.rating,
    })
  );

  // Import in batches and skip IDs already present.
  const batchSize = 500;

  for (let i = 0; i < restaurantData.length; i += batchSize) {
    await prisma.restaurant.createMany({
      data: restaurantData.slice(i, i + batchSize),
      skipDuplicates: true,
    });
  }

  for (let i = 0; i < dishData.length; i += batchSize) {
    await prisma.dish.createMany({
      data: dishData.slice(i, i + batchSize),
      skipDuplicates: true,
    });
  }

  const restaurantCount = await prisma.restaurant.count();
  const dishCount = await prisma.dish.count();

  console.log("Dataset import completed!");
  console.log(`Restaurants in database: ${restaurantCount}`);
  console.log(`Dishes in database: ${dishCount}`);
}

importDataset()
  .catch((error) => {
    console.error("Dataset import failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
