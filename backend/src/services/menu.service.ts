
import prisma from "../config/prisma.js";


export async function getRestaurantMenu(restaurantId: string) {
  return prisma.restaurant.findUnique({
    where: {
      id: restaurantId,
    },
    select: {
      id: true,
      name: true,
      cuisine: true,
      city: true,
      rating: true,
      isOpen: true,
      prepTime: true,
      openHours: true,
      dishes: {
        orderBy: {
          name: "asc",
        },
        select: {
          id: true,
          restaurantId: true,
          name: true,
          price: true,
          isVeg: true,
          vegType: true,
          isJainFriendly: true,
          spiceLevel: true,
          allergens: true,
          prepTime: true,
          rating: true,
        },
      },
    },
  });
}


interface SearchDishesFilters {
  search?: string;
  restaurantId?: string;
  minPrice?: number;
  maxPrice?: number;
  vegType?: "VEG" | "EGG" | "NONVEG";
  jainFriendly?: boolean;
  maxSpiceLevel?: number;
  city?: string;
  userDiet?: string;
  userAllergens?: string[];
}


export async function searchDishes(filters: SearchDishesFilters) {
  const dishes = await prisma.dish.findMany({
    where: {
      ...(filters.search && {
        name: {
          contains: filters.search,
          mode: "insensitive",
        },
      }),

      ...(filters.restaurantId && {
        restaurantId: filters.restaurantId,
      }),

      ...(filters.minPrice !== undefined || filters.maxPrice !== undefined
        ? {
            price: {
              ...(filters.minPrice !== undefined && {
                gte: filters.minPrice,
              }),
              ...(filters.maxPrice !== undefined && {
                lte: filters.maxPrice,
              }),
            },
          }
        : {}),

      ...(filters.vegType && {
        vegType: filters.vegType.toLowerCase(),
      }),

      ...(filters.jainFriendly !== undefined && {
        isJainFriendly: filters.jainFriendly,
      }),

      ...(filters.maxSpiceLevel !== undefined && {
        spiceLevel: {
          lte: filters.maxSpiceLevel,
        },
      }),

      restaurant: {
        is: {
          isOpen: true,
          ...(filters.city && {
            city: {
              equals: filters.city,
              mode: "insensitive",
            },
          }),
        },
      },
    },

    include: {
      restaurant: {
        select: {
          id: true,
          name: true,
          city: true,
          isOpen: true,
        },
      },
    },

    orderBy: {
      name: "asc",
    },
  });

  // Apply the same dietary and allergen rules used by the cart.
  const userDiet = filters.userDiet;

  const userAllergens = (filters.userAllergens ?? []).map((item) =>
    item.trim().toLowerCase()
  );

  const safeDishes = dishes.filter((dish) => {
    const dishType = dish.vegType.trim().toLowerCase();

    if (userDiet === "VEG" && dishType !== "veg") {
      return false;
    }

    if (userDiet === "EGGETARIAN" && dishType === "nonveg") {
      return false;
    }

    if (
      userDiet === "JAIN" &&
      (!dish.isJainFriendly || dishType !== "veg")
    ) {
      return false;
    }

    const hasAllergenConflict = dish.allergens.some((allergen) =>
      userAllergens.includes(allergen.trim().toLowerCase())
    );

    return !hasAllergenConflict;
  });

  return safeDishes.slice(0, 50);
}

