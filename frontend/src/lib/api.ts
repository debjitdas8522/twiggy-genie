
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

export type ApiResponse<T> = {
  success: boolean
  message?: string
  data?: T
}

export type CartDish = {
  id: string
  name: string
  price: number
  vegType: string
  allergens: string[]
  prepTime: number
  rating: number | null
}

export type CartItem = {
  id: string
  dishId: string
  quantity: number
  dish: CartDish
}

export type CartRestaurant = {
  id: string
  name: string
  city: string
  isOpen: boolean
} | null

export type Cart = {
  id?: string
  items: CartItem[]
  totalItems: number
  totalAmount: number
  restaurant: CartRestaurant
}


export type Restaurant = {
  id: string
  name: string
  city: string
  cuisine: string[]
  rating: number
  isOpen: boolean
  prepTime: number
  _count: {
    dishes: number
  }
}

export type RestaurantResponse = {
  success: boolean
  count: number
  data: Restaurant[]
}


export type Dish = {
  id: string
  restaurantId: string
  name: string
  description: string
  price: number
  vegType: string
  allergens: string[]
  spiceLevel: number
  prepTime: number
  rating: number | null
  isJainFriendly: boolean
  restaurant?: {
    id: string
    name: string
    city: string
    isOpen: boolean
  }
}

export type MenuResponse = {
  success: boolean
  restaurant: {
    id: string
    name: string
    city: string
    cuisine: string[]
    rating: number
    isOpen: boolean
  }
  count: number
  dishes: Dish[]
}



export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const headers = new Headers(options.headers)

  headers.set('Content-Type', 'application/json')

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  })

  const result = await response.json()

  if (!response.ok) {
    throw new Error(result.message || 'Something went wrong.')
  }

  return result as T
}


export async function getRestaurants(filters: {
  search?: string
  city?: string
  cuisine?: string
  minRating?: number
  isOpen?: boolean
} = {}): Promise<RestaurantResponse> {
  const params = new URLSearchParams()

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      params.set(key, String(value))
    }
  })

  const query = params.toString()
  const endpoint = `/api/restaurants${query ? `?${query}` : ''}`

  return apiRequest<RestaurantResponse>(endpoint)
}


export async function getRestaurantMenu(
  restaurantId: string,
): Promise<MenuResponse> {
  return apiRequest<MenuResponse>(
    `/api/restaurants/${encodeURIComponent(restaurantId)}/menu`,
  )
}


export type UserProfile = {
  id: string
  name: string
  email: string
  city: string
  address: string | null
  latitude: number | null
  longitude: number | null
  diet: string
  allergens: string[]
  defaultBudget: number
}

export async function getMe(token: string) {
  return apiRequest<{
    success: boolean
    user: UserProfile
  }>('/api/auth/me', {}, token)
}


export async function updateDeliveryLocation(
  token: string,
  latitude: number,
  longitude: number,
) {
  return apiRequest<{
    success: boolean
    user: UserProfile
  }>(
    '/api/auth/profile',
    {
      method: 'PATCH',
      body: JSON.stringify({ latitude, longitude }),
    },
    token,
  )
}


export async function searchDishes(
  filters: {
    search?: string
    minPrice?: number
    maxPrice?: number
    vegType?: 'VEG' | 'EGG' | 'NONVEG'
    jainFriendly?: boolean
    maxSpiceLevel?: number
  },
  token: string,
) {
  const params = new URLSearchParams()

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      params.set(key, String(value))
    }
  })

  return apiRequest<{
    success: boolean
    count: number
    dishes: Dish[]
  }>(`/api/menu/search?${params.toString()}`, {}, token)
}



export type OrderItem = {
  id: string
  quantity: number
  price: number
  dish: {
    name: string
  }
}

export type Order = {
  id: string
  status: string
  totalAmount: number
  createdAt: string
  estimatedDelivery: string | null
  restaurant: {
    name: string
    city: string
  }
  items: OrderItem[]
}

export type OrderHistoryResponse = {
  success: boolean
  count: number
  data: Order[]
}

export async function getOrderHistory(
  token: string,
): Promise<OrderHistoryResponse> {
  return apiRequest<OrderHistoryResponse>(
    '/api/orders',
    {},
    token,
  )
}


export async function advanceOrderStatus(
  orderId: string,
  token: string,
) {
  return apiRequest<{
    success: boolean
    message: string
    data: Order
  }>(
    `/api/orders/${encodeURIComponent(orderId)}/status`,
    { method: 'PATCH' },
    token,
  )
}


export async function cancelOrder(
  orderId: string,
  token: string,
) {
  return apiRequest<{
    success: boolean
    message: string
    data: Order
  }>(
    `/api/orders/${encodeURIComponent(orderId)}/cancel`,
    { method: 'PATCH' },
    token,
  )
}



export type GenieMessage = {
  role: 'user' | 'assistant'
  text: string
}

export type GenieChatResponse = {
  success: boolean
  reply: string
  orderPreview: {
    confirmationId: string
    expiresAt: string
    restaurant: {
      id: string
      name: string
    }
    items: {
      dishId: string
      name: string
      quantity: number
      price: number
      subtotal: number
    }[]
    totalAmount: number
    deliveryAddress: string
    message: string
  } | null
}



export async function sendGenieMessage(
  messages: GenieMessage[],
  token: string,
): Promise<GenieChatResponse> {
  return apiRequest<GenieChatResponse>(
    '/api/genie/chat',
    {
      method: 'POST',
      body: JSON.stringify({ messages }),
    },
    token,
  )
}
