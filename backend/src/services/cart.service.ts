
import prisma from "../config/prisma.js";


function validateDishForUser(
  user: {
    diet: string;
    allergens: string[];
  },
  dish: {
    vegType: string;
    isJainFriendly: boolean;
    allergens: string[];
  }
) {
  // Enforce dietary preferences.
  if (user.diet === "VEG" && dish.vegType !== "veg") {
    throw new Error("This dish does not meet your vegetarian preference.");
  }

  if (
    user.diet === "EGGETARIAN" &&
    dish.vegType === "nonveg"
  ) {
    throw new Error("This dish does not meet your eggetarian preference.");
  }

  if (
    user.diet === "JAIN" &&
    (!dish.isJainFriendly || dish.vegType !== "veg")
  ) {
    throw new Error("This dish does not meet your Jain food preference.");
  }

  // Enforce allergen restrictions.
  const userAllergens = user.allergens.map((item) =>
    item.trim().toLowerCase()
  );

  const dishAllergens = dish.allergens.map((item) =>
    item.trim().toLowerCase()
  );

  const allergenConflict = dishAllergens.find((item) =>
    userAllergens.includes(item)
  );

  if (allergenConflict) {
    throw new Error(
      `Cannot add this dish because it contains your restricted allergen: ${allergenConflict}.`
    );
  }
}


export async function addToCart(
  userId: string,
  dishId: string,
  quantity: number
) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    throw new Error("Quantity must be between 1 and 20.");
  }

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error("User not found.");
    }

    const dish = await tx.dish.findUnique({
      where: { id: dishId },
      include: { restaurant: true },
    });

    if (!dish) {
      throw new Error("Dish not found.");
    }

    if (!dish.restaurant.isOpen) {
      throw new Error("This restaurant is currently closed.");
    }

    validateDishForUser(user, dish);

    // Get or create the user's cart.
    let cart = await tx.cart.findUnique({
      where: { userId },
      include: { items: { include: { dish: true } } },
    });

    if (!cart) {
      cart = await tx.cart.create({
        data: {
          userId,
          restaurantId: dish.restaurantId,
        },
        include: { items: { include: { dish: true } } },
      });
    }

    // A cart can contain dishes from only one restaurant.
    if (
      cart.restaurantId &&
      cart.restaurantId !== dish.restaurantId &&
      cart.items.length > 0
    ) {
      throw new Error(
        "Your cart contains dishes from another restaurant. Clear it before switching restaurants."
      );
    }

    if (!cart.restaurantId) {
      cart = await tx.cart.update({
        where: { id: cart.id },
        data: { restaurantId: dish.restaurantId },
        include: { items: { include: { dish: true } } },
      });
    }

    const existingItem = cart.items.find(
      (item) => item.dishId === dishId
    );

    const newQuantity = (existingItem?.quantity ?? 0) + quantity;

    if (newQuantity > 20) {
      throw new Error("Maximum quantity per dish is 20.");
    }

    const currentTotal = cart.items.reduce(
      (total, item) => total + item.dish.price * item.quantity,
      0
    );

    const newTotal =
      currentTotal + dish.price * quantity;

    if (newTotal > user.defaultBudget) {
      throw new Error(
        `This item exceeds your cart budget of ₹${user.defaultBudget}.`
      );
    }

    if (existingItem) {
      await tx.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: newQuantity },
      });
    } else {
      await tx.cartItem.create({
        data: {
          cartId: cart.id,
          dishId,
          quantity,
        },
      });
    }


    // Update cart timestamp whenever its contents change.
await tx.cart.update({
  where: { id: cart.id },
  data: {
    updatedAt: new Date(),
  },
});


    return tx.cart.findUnique({
      where: { id: cart.id },
      include: {
        items: {
          include: {
            dish: true,
          },
        },
      },
    });
  });
}


export async function getCart(userId: string) {
  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      restaurant: {
        select: {
          id: true,
          name: true,
          city: true,
          isOpen: true,
        },
      },
      items: {
        include: {
          dish: {
            select: {
              id: true,
              name: true,
              price: true,
              vegType: true,
              allergens: true,
              prepTime: true,
              rating: true,
            },
          },
        },
      },
    },
  });

  if (!cart) {
    return {
      items: [],
      totalItems: 0,
      totalAmount: 0,
      restaurant: null,
    };
  }

  const totalItems = cart.items.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const totalAmount = cart.items.reduce(
    (total, item) => total + item.dish.price * item.quantity,
    0
  );

  return {
    ...cart,
    totalItems,
    totalAmount: Number(totalAmount.toFixed(2)),
  };
}


export async function updateCartItem(
  userId: string,
  dishId: string,
  quantity: number
) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    throw new Error("Quantity must be between 1 and 20.");
  }

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error("User not found.");
    }

    const cart = await tx.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: { dish: true },
        },
      },
    });

    if (!cart) {
      throw new Error("Cart not found.");
    }

    const existingItem = cart.items.find(
      (item) => item.dishId === dishId
    );

    if (!existingItem) {
      throw new Error("Item not found in your cart.");
    }

    validateDishForUser(user, existingItem.dish);

    if (!existingItem.dish || !(await tx.restaurant.findUnique({
      where: { id: existingItem.dish.restaurantId },
      select: { isOpen: true },
    }))?.isOpen) {
      throw new Error("This restaurant is currently closed.");
    }

    const updatedTotal = cart.items.reduce(
      (total, item) =>
        total +
        item.dish.price *
          (item.dishId === dishId ? quantity : item.quantity),
      0
    );

    if (updatedTotal > user.defaultBudget) {
      throw new Error(
        `This update exceeds your cart budget of ₹${user.defaultBudget}.`
      );
    }

    await tx.cartItem.update({
      where: { id: existingItem.id },
      data: { quantity },
    });

    await tx.cart.update({
      where: { id: cart.id },
      data: { updatedAt: new Date() },
    });
  });

  return getCart(userId);
}

export async function removeCartItem(
  userId: string,
  dishId: string
) {
  await prisma.$transaction(async (tx) => {
    const cart = await tx.cart.findUnique({
      where: { userId },
      include: { items: true },
    });

    if (!cart) {
      throw new Error("Cart not found.");
    }

    const existingItem = cart.items.find(
      (item) => item.dishId === dishId
    );

    if (!existingItem) {
      throw new Error("Item not found in your cart.");
    }

    await tx.cartItem.delete({
      where: { id: existingItem.id },
    });

    await tx.cart.update({
      where: { id: cart.id },
      data: {
        restaurantId:
          cart.items.length === 1 ? null : cart.restaurantId,
        updatedAt: new Date(),
      },
    });
  });

  return getCart(userId);
}