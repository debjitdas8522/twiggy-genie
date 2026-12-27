
import prisma from "../config/prisma.js";
import { Prisma, OrderStatus } from "@prisma/client";


function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const earthRadiusKm = 6371
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180

  const latitudeDifference = toRadians(lat2 - lat1)
  const longitudeDifference = toRadians(lon2 - lon1)

  const a =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(longitudeDifference / 2) ** 2

  const centralAngle = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  return earthRadiusKm * centralAngle
}

function calculateDeliveryEstimate(
  preparationTime: number,
  distanceKm: number,
) {
  const averageSpeedKmh = 20
  const minimumTravelTimeMinutes = 5

  const travelTimeMinutes = Math.max(
    minimumTravelTimeMinutes,
    Math.ceil((distanceKm / averageSpeedKmh) * 60),
  )

  const totalMinutes = preparationTime + travelTimeMinutes

  return {
    distanceKm: Number(distanceKm.toFixed(2)),
    preparationTimeMinutes: preparationTime,
    travelTimeMinutes,
    totalMinutes,
    estimatedDelivery: new Date(Date.now() + totalMinutes * 60 * 1000),
    etaType: "SIMULATED_DISTANCE_BASED",
  }
}


export async function createOrderPreview(userId: string) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error("User not found.");
    }

    const cart = await tx.cart.findUnique({
      where: { userId },
      include: {
        restaurant: true,
        items: {
          include: {
            dish: true,
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new Error("Your cart is empty.");
    }

    if (!cart.restaurant || !cart.restaurant.isOpen) {
      throw new Error("The restaurant is currently closed.");
    }

    if (
  cart.restaurant.city.trim().toLowerCase() !==
  user.city.trim().toLowerCase()
) {
  throw new Error(
    `This restaurant does not deliver to ${user.city}. Please choose a restaurant in ${user.city}.`
  );
}


    if (!user.address?.trim()) {
  throw new Error("Please add a delivery address before ordering.");
}

if (user.latitude == null || user.longitude == null) {
  throw new Error(
    "Please set your delivery location using 'Use current location' before ordering."
  );
}

if (
  cart.restaurant.latitude == null ||
  cart.restaurant.longitude == null
) {
  throw new Error("Restaurant delivery coordinates are unavailable.");
}

// Recheck dietary and allergen restrictions
for (const item of cart.items) {
  const dish = item.dish;

  if (
    (user.diet === "VEG" && dish.vegType !== "veg") ||
    (user.diet === "EGGETARIAN" && dish.vegType === "nonveg") ||
    (user.diet === "JAIN" &&
      (!dish.isJainFriendly || dish.vegType !== "veg"))
  ) {
    throw new Error(`Dietary restriction violation: ${dish.name}`);
  }

  const hasAllergen = dish.allergens.some((allergen) =>
    user.allergens.some(
      (userAllergen) =>
        userAllergen.toLowerCase() === allergen.toLowerCase()
    )
  );

  if (hasAllergen) {
    throw new Error(`Allergen restriction violation: ${dish.name}`);
  }
}


    const totalAmount = cart.items.reduce(
      (total, item) => total + item.dish.price * item.quantity,
      0
    );

    if (totalAmount > user.defaultBudget) {
      throw new Error(
        `Your order exceeds your budget of ₹${user.defaultBudget}.`
      );
    }

    const confirmation = await tx.orderConfirmation.create({
  data: {
    userId,
    cartId: cart.id,
    cartUpdatedAt: cart.updatedAt,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  },
});

    const preparationTime = Math.max(
  cart.restaurant.prepTime,
  ...cart.items.map((item) => item.dish.prepTime),
)

const distanceKm = calculateDistanceKm(
  cart.restaurant.latitude!,
  cart.restaurant.longitude!,
  user.latitude!,
  user.longitude!,
)

const deliveryEstimate = calculateDeliveryEstimate(
  preparationTime,
  distanceKm,
)

    return {
      confirmationId: confirmation.id,
      expiresAt: confirmation.expiresAt,
      restaurant: cart.restaurant.name,
      items: cart.items.map((item) => ({
        dishId: item.dishId,
        name: item.dish.name,
        quantity: item.quantity,
        price: item.dish.price,
        subtotal: item.dish.price * item.quantity,
      })),
      totalAmount,
deliveryAddress: user.address,
deliveryEstimate: {
  distanceKm: deliveryEstimate.distanceKm,
  preparationTimeMinutes: deliveryEstimate.preparationTimeMinutes,
  travelTimeMinutes: deliveryEstimate.travelTimeMinutes,
  totalMinutes: deliveryEstimate.totalMinutes,
  etaType: deliveryEstimate.etaType,
},
message: "Review your order and confirm before placing it.",
    };
  });
}


export async function placeOrder(userId: string, confirmationId: string) {
  return prisma.$transaction(
    async (tx) => {
      const now = new Date();

      // 1. Find and validate the confirmation
      const confirmation = await tx.orderConfirmation.findFirst({
        where: {
          id: confirmationId,
          userId,
          usedAt: null,
          expiresAt: { gt: now },
        },
      });

      if (!confirmation) {
        throw new Error("Invalid, expired, or already used confirmation.");
      }

      // 2. Fetch the current cart
      const cart = await tx.cart.findUnique({
        where: { id: confirmation.cartId },
        include: {
          restaurant: true,
          items: { include: { dish: true } },
        },
      });

      if (!cart || cart.items.length === 0) {
        throw new Error("Your cart is empty.");
      }

      // 3. Ensure the cart has not changed since preview
      if (
        !confirmation.cartUpdatedAt ||
        cart.updatedAt.getTime() !== confirmation.cartUpdatedAt.getTime()
      ) {
        throw new Error("Your cart has changed. Please generate a new order preview.");
      }

      if (!cart.restaurant || !cart.restaurant.isOpen) {
        throw new Error("The restaurant is currently closed.");
      }

      // 4. Validate the user and delivery address
      const user = await tx.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        throw new Error("User not found.");
      }

      if (
  cart.restaurant.city.trim().toLowerCase() !==
  user.city.trim().toLowerCase()
) {
  throw new Error(
    `This restaurant does not deliver to ${user.city}. Please choose a restaurant in ${user.city}.`
  );
}

      if (!user.address?.trim()) {
        throw new Error("Please add a delivery address before ordering.");
      }

      if (user.latitude == null || user.longitude == null) {
  throw new Error(
    "Please set your delivery location using 'Use current location' before ordering."
  );
}

if (
  cart.restaurant.latitude == null ||
  cart.restaurant.longitude == null
) {
  throw new Error("Restaurant delivery coordinates are unavailable.");
}

      // 5. Recheck dietary and allergen restrictions
      for (const item of cart.items) {
        const dish = item.dish;

        if (
          (user.diet === "VEG" && dish.vegType !== "veg") ||
          (user.diet === "EGGETARIAN" && dish.vegType === "nonveg") ||
          (user.diet === "JAIN" &&
            (!dish.isJainFriendly || dish.vegType !== "veg"))
        ) {
          throw new Error(`Dietary restriction violation: ${dish.name}`);
        }

        const hasAllergen = dish.allergens.some((allergen) =>
        user.allergens.some(
        (userAllergen) =>
        userAllergen.trim().toLowerCase() ===
        allergen.trim().toLowerCase()
        )
      );

        if (hasAllergen) {
          throw new Error(`Allergen restriction violation: ${dish.name}`);
        }
      }

      // 6. Calculate and validate the total
      const totalAmount = cart.items.reduce(
        (total, item) => total + item.dish.price * item.quantity,
        0
      );

      if (totalAmount > user.defaultBudget) {
        throw new Error("Your order exceeds your budget.");
      }

      // 7. Atomically claim this confirmation
      const claimed = await tx.orderConfirmation.updateMany({
        where: {
          id: confirmationId,
          userId,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (claimed.count !== 1) {
        throw new Error("This confirmation has already been used.");
      }


      // Calculate a distance-based simulated delivery estimate
const preparationTime = Math.max(
  cart.restaurant.prepTime,
  ...cart.items.map((item) => item.dish.prepTime),
)

const distanceKm = calculateDistanceKm(
  cart.restaurant.latitude!,
  cart.restaurant.longitude!,
  user.latitude!,
  user.longitude!,
)

const deliveryEstimate = calculateDeliveryEstimate(
  preparationTime,
  distanceKm,
)

const estimatedDelivery = deliveryEstimate.estimatedDelivery


      // 8. Create the order with its items
      const order = await tx.order.create({
        data: {
          userId,
          restaurantId: cart.restaurantId!,
          totalAmount,
          deliveryAddress: user.address,
          estimatedDelivery,
          items: {
            create: cart.items.map((item) => ({
              dishId: item.dishId,
              quantity: item.quantity,
              price: item.dish.price,
            })),
          },
        },
        include: {
          items: {
            include: {
              dish: { select: { name: true } },
            },
          },
          restaurant: { select: { name: true } },
        },
      });

      // 9. Clear the cart after successful order creation
      await tx.cartItem.deleteMany({
        where: { cartId: cart.id },
      });

      await tx.cart.update({
        where: { id: cart.id },
        data: {
          restaurantId: null,
          updatedAt: new Date(),
        },
      });

      return order;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    }
  );
}


export async function getUserOrders(userId: string) {
  const orders = await prisma.order.findMany({
    where: { userId },
    include: {
      restaurant: {
        select: {
          name: true,
          city: true,
        },
      },
      items: {
        include: {
          dish: {
            select: {
              name: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return orders;
}


export async function getOrderById(
  userId: string,
  orderId: string
) {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      userId,
    },
    include: {
      restaurant: {
        select: {
          name: true,
          city: true,
          address: true,
        },
      },
      items: {
        include: {
          dish: {
            select: {
              name: true,
              description: true,
            },
          },
        },
      },
    },
  });

  return order;
}


export async function advanceOrderStatus(
  userId: string,
  orderId: string
) {
  const statusFlow: OrderStatus[] = [
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
  ];

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        userId,
      },
    });

    if (!order) {
      throw new Error("Order not found.");
    }

    if (order.status === "CANCELLED") {
      throw new Error("Cancelled orders cannot be advanced.");
    }

    if (order.status === "DELIVERED") {
      throw new Error("Order has already been delivered.");
    }

    const currentIndex = statusFlow.indexOf(order.status);

    if (currentIndex === -1) {
      throw new Error("Invalid order status.");
    }

    const nextStatus = statusFlow[currentIndex + 1];

    const updated = await tx.order.updateMany({
  where: {
    id: orderId,
    userId,
    status: order.status,
  },
  data: {
    status: nextStatus,
  },
});

if (updated.count !== 1) {
  throw new Error("Order status changed. Please try again.");
}

const updatedOrder = await tx.order.findUnique({
  where: { id: orderId },
});

if (!updatedOrder) {
  throw new Error("Order not found.");
}

    return updatedOrder;
  });
}


export async function cancelOrder(userId: string, orderId: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        userId,
      },
    });

    if (!order) {
      throw new Error("Order not found.");
    }

    if (order.status === "CANCELLED") {
      throw new Error("Order is already cancelled.");
    }

    if (
  order.status !== "PLACED" &&
  order.status !== "ACCEPTED"
) {
  throw new Error("This order can no longer be cancelled.");
}

    const cancelledOrder = await tx.order.update({
      where: { id: orderId },
      data: { status: "CANCELLED" },
    });

    return cancelledOrder;
  });
}