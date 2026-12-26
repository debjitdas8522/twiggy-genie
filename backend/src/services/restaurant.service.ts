
import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";

export type RestaurantFilters = {
  search?: string;
  city?: string;
  cuisine?: string;
  minRating?: number;
  isOpen?: boolean;
};


export async function getRestaurants(filters: RestaurantFilters) {
  const where: Prisma.RestaurantWhereInput = {
    ...(filters.search && {
      name: {
        contains: filters.search,
        mode: "insensitive",
      },
    }),

    ...(filters.city && {
      city: {
        equals: filters.city,
        mode: "insensitive",
      },
    }),

    ...(filters.cuisine && {
      cuisine: {
        has: filters.cuisine,
      },
    }),

    ...(filters.minRating !== undefined && {
      rating: {
        gte: filters.minRating,
      },
    }),

    ...(filters.isOpen !== undefined && {
      isOpen: filters.isOpen,
    }),
  };

  return prisma.restaurant.findMany({
    where,
    orderBy: {
      rating: "desc",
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
      priceBand: true,
      _count: {
        select: {
          dishes: true,
        },
      },
    },
  });
}
