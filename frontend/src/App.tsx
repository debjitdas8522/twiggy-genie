
import ReactMarkdown from 'react-markdown'
import { useEffect, useState } from 'react'
import {
  Bot, Send, ShoppingBag, Search, MapPin, Utensils, Clock,
  Sparkles, Plus, Minus, Trash2, ChevronRight, Leaf,
  MessageCircle, Menu, X,
} from 'lucide-react'
import './App.css'
import {
  apiRequest,
  getMe,
  updateDeliveryLocation,
  getRestaurants,
  getRestaurantMenu,
  sendGenieMessage,
  getOrderHistory,
  advanceOrderStatus,
  cancelOrder,
  type GenieMessage,
  type Order,
  type Cart,
  type CartItem,
  type Restaurant,
  type Dish,
  type UserProfile,
} from './lib/api'
import { getToken, saveToken, clearToken } from './lib/auth'



type Message = {
  id: number
  role: 'assistant' | 'user'
  text: string
  dishes?: Dish[]
}

type LoginResponse = {
  success: boolean
  message: string
  token: string
}

type CartResponse = {
  success: boolean
  data: Cart
}


function OrderProgress({ status }: { status: string }) {
  const steps = [
    'PLACED',
    'ACCEPTED',
    'PREPARING',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
  ]

  if (status === 'CANCELLED') {
    return (
      <p className="order-cancelled-message">
        This order has been cancelled.
      </p>
    )
  }

  const currentStep = steps.indexOf(status)

  return (
    <div className="order-progress">
      <div className="progress-steps">
        {steps.map((step, index) => (
          <div className="progress-step" key={step}>
            <div
              className={`progress-circle ${
  index < currentStep ? 'completed' : ''
} ${index === currentStep ? 'current' : ''}`}
            >
              {index <= currentStep ? '✓' : index + 1}
            </div>

            <small>
              {step === 'OUT_FOR_DELIVERY'
                ? 'Out for delivery'
                : step.charAt(0) + step.slice(1).toLowerCase()}
            </small>
          </div>
        ))}
      </div>

      <div className="progress-bar">
        <div
          className="progress-bar-fill"
          style={{
            width: `${(currentStep / (steps.length - 1)) * 100}%`,
          }}
        />
      </div>
    </div>
  )
}


function App() {
  const [token, setToken] = useState<string | null>(getToken())
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loading, setLoading] = useState(false)
  const [isRegistering, setIsRegistering] = useState(false)
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [address, setAddress] = useState('')
  const [cartLoading, setCartLoading] = useState(false)
  const [cartError, setCartError] = useState('')
  const [addingDishId, setAddingDishId] = useState<string | null>(null)
  const [cartNotice, setCartNotice] = useState('')
  const [cart, setCart] = useState<Cart>({
    items: [],
    totalItems: 0,
    totalAmount: 0,
    restaurant: null,
  })

  const [orders, setOrders] = useState<Order[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState('')

  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null)

  const [previewLoading, setPreviewLoading] = useState(false)
  const [orderPreview, setOrderPreview] = useState<any>(null)
  const [previewError, setPreviewError] = useState('')

  const [confirmLoading, setConfirmLoading] = useState(false)
  const [confirmError, setConfirmError] = useState('')


  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)

  const [locationSaving, setLocationSaving] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')
  const [locationError, setLocationError] = useState('')

  const [chatLoading, setChatLoading] = useState(false)

  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null)
  const [menu, setMenu] = useState<Dish[]>([])
  const [restaurantLoading, setRestaurantLoading] = useState(false)
  const [menuLoading, setMenuLoading] = useState(false)
  const [restaurantError, setRestaurantError] = useState('')

  const [message, setMessage] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [activeTab, setActiveTab] = useState('Discover')
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      role: 'assistant',
      text: "Hey there! I'm Genie, your personal food ordering assistant. Tell me what you're craving, and I'll help you find something delicious.",
    },
  ])

  const totalItems = cart.totalItems
  const totalPrice = cart.totalAmount

  const loadCart = async (authToken: string) => {
    setCartLoading(true)
    setCartError('')

    try {
      const response = await apiRequest<CartResponse>(
        '/api/cart',
        {},
        authToken,
      )
      setCart(response.data)
    } catch (error) {
      setCartError(
        error instanceof Error ? error.message : 'Unable to load cart.',
      )
    } finally {
      setCartLoading(false)
    }
  }

  useEffect(() => {
  if (token) {
    void loadCart(token)
    void loadOrders(token)
  } else {
    setOrders([])
  }
}, [token])


  const loadOrders = async (authToken: string) => {
  setOrdersLoading(true)
  setOrdersError('')

  try {
    const response = await getOrderHistory(authToken)
    setOrders(response.data)
  } catch (error) {
    setOrdersError(
      error instanceof Error
        ? error.message
        : 'Unable to load your orders.',
    )
  } finally {
    setOrdersLoading(false)
  }
}


const handleTrackOrder = async (orderId: string) => {
  if (!token || trackingOrderId) return

  setTrackingOrderId(orderId)

  try {
    await advanceOrderStatus(orderId, token)
    await loadOrders(token)
  } catch (error) {
    setOrdersError(
      error instanceof Error
        ? error.message
        : 'Unable to update order status.',
    )
  } finally {
    setTrackingOrderId(null)
  }
}

const handleCancelOrder = async (orderId: string) => {
  if (!token) return

  const confirmed = window.confirm(
    'Are you sure you want to cancel this order?',
  )

  if (!confirmed) return

  try {
    await cancelOrder(orderId, token)
    await loadOrders(token)
  } catch (error) {
    setOrdersError(
      error instanceof Error
        ? error.message
        : 'Unable to cancel order.',
    )
  }
}


  const loadUserProfile = async (authToken: string) => {
  try {
    const response = await getMe(authToken)

    setUserProfile(response.user)

    if (response.user.city) {
      await loadRestaurants(response.user.city)
    }
  } catch (error) {
    setRestaurantError(
      error instanceof Error
        ? error.message
        : 'Unable to load your profile.',
    )
  }
}

const handleUseCurrentLocation = () => {
  if (!token) return

  if (!navigator.geolocation) {
    setLocationError('Location is not supported by this browser.')
    return
  }

  setLocationSaving(true)
  setLocationMessage('')
  setLocationError('')

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      try {
        const response = await updateDeliveryLocation(
          token,
          position.coords.latitude,
          position.coords.longitude,
        )

        setUserProfile(response.user)
        setLocationMessage('Delivery coordinates saved.')
      } catch (error) {
        setLocationError(
          error instanceof Error ? error.message : 'Could not save location.',
        )
      } finally {
        setLocationSaving(false)
      }
    },
    (error) => {
      setLocationSaving(false)

      if (error.code === error.PERMISSION_DENIED) {
        setLocationError('Location permission was denied. Please allow access.')
      } else {
        setLocationError('Could not detect your location. Please try again.')
      }
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
  )
}

const handleUseDemoLocation = async () => {
  if (!token) return

  setLocationSaving(true)
  setLocationMessage('')
  setLocationError('')

  try {
    const response = await updateDeliveryLocation(
      token,
      12.9716,
      77.5946,
    )

    setUserProfile(response.user)
    setLocationMessage('Demo Bengaluru delivery location saved (simulated).')
  } catch (error) {
    setLocationError(
      error instanceof Error
        ? error.message
        : 'Could not save demo location.',
    )
  } finally {
    setLocationSaving(false)
  }
}

  const loadRestaurants = async (city: string) => {
  setRestaurantLoading(true)
  setRestaurantError('')

  try {
    const response = await getRestaurants({
      city,
      isOpen: true,
    })

    setRestaurants(response.data)
  } catch (error) {
    setRestaurantError(
      error instanceof Error ? error.message : 'Unable to load restaurants.',
    )
  } finally {
    setRestaurantLoading(false)
  }
}

useEffect(() => {
  if (token) {
    void loadUserProfile(token)
  } else {
    setUserProfile(null)
    setRestaurants([])
  }
}, [token])

const loadMenu = async (restaurant: Restaurant) => {
  setSelectedRestaurant(restaurant)
  setMenuLoading(true)
  setMenu([])

  try {
    const response = await getRestaurantMenu(restaurant.id)
    setMenu(response.dishes)
  } catch (error) {
    setRestaurantError(
      error instanceof Error ? error.message : 'Unable to load menu.',
    )
  } finally {
    setMenuLoading(false)
  }
}


const handlePreviewOrder = async () => {
  if (!token) return

  setPreviewLoading(true)
  setPreviewError('')
  setOrderPreview(null)

  try {
    const response = await apiRequest<{
      success: boolean
      data: any
    }>(
      '/api/orders/preview',
      { method: 'POST' },
      token,
    )

    setOrderPreview(response.data)
  } catch (error) {
    setPreviewError(
      error instanceof Error
        ? error.message
        : 'Unable to preview your order.',
    )
  } finally {
    setPreviewLoading(false)
  }
}



const handleConfirmOrder = async () => {
  if (!token || !orderPreview?.confirmationId) return

  setConfirmLoading(true)
  setConfirmError('')

  try {
    await apiRequest<{
      success: boolean
      data: any
    }>(
      '/api/orders/confirm',
      {
        method: 'POST',
        body: JSON.stringify({
          confirmationId: orderPreview.confirmationId,
        }),
      },
      token,
    )

    setOrderPreview(null)
    await loadCart(token)
  } catch (error) {
    setConfirmError(
      error instanceof Error
        ? error.message
        : 'Unable to confirm your order.',
    )
  } finally {
    setConfirmLoading(false)
  }
}



const addToCart = async (
  dishId: string,
  restaurantId?: string,
  restaurantName?: string,
) => {
  if (!token) return

  const targetRestaurantId = restaurantId || selectedRestaurant?.id
  const targetRestaurantName =
    restaurantName || selectedRestaurant?.name || 'this restaurant'

  if (!targetRestaurantId) {
    setCartError('Could not identify the restaurant for this dish.')
    return
  }

  setAddingDishId(dishId)
  setCartError('')
  setCartNotice('')

  try {
    // Check whether the cart belongs to another restaurant
    if (
      cart.items.length > 0 &&
      cart.restaurant?.id !== targetRestaurantId
    ) {
      const previousRestaurant =
        cart.restaurant?.name || 'another restaurant'

      const shouldSwitch = window.confirm(
        `Your cart contains dishes from ${previousRestaurant}. Clear your cart and add this dish from ${targetRestaurantName}?`,
      )

      if (!shouldSwitch) return

      for (const item of cart.items) {
        await apiRequest<CartResponse>(
          `/api/cart/items/${encodeURIComponent(item.dishId)}`,
          { method: 'DELETE' },
          token,
        )
      }
    }

    // Add the selected dish
    const response = await apiRequest<CartResponse>(
      '/api/cart/items',
      {
        method: 'POST',
        body: JSON.stringify({ dishId, quantity: 1 }),
      },
      token,
    )

    setCart(response.data)
    setCartNotice('Dish added to your cart successfully!')
  } catch (error) {
    setCartError(
      error instanceof Error ? error.message : 'Unable to add dish.',
    )
  } finally {
    setAddingDishId(null)
  }
}



  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setLoginError('')

    try {
      const response = await apiRequest<LoginResponse>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        },
      )

      saveToken(response.token)
      setToken(response.token)
      setPassword('')
    } catch (error) {
      setLoginError(
        error instanceof Error ? error.message : 'Login failed.',
      )
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async (event: React.FormEvent<HTMLFormElement>) => {
  event.preventDefault()
  setLoading(true)
  setLoginError('')

  try {
    const response = await apiRequest<LoginResponse>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          password,
          city,
          ...(address.trim() ? { address: address.trim() } : {}),
        }),
      },
    )

    saveToken(response.token)
    setToken(response.token)
    setPassword('')
  } catch (error) {
    setLoginError(
      error instanceof Error ? error.message : 'Registration failed.',
    )
  } finally {
    setLoading(false)
  }
}
  

  const logout = () => {
    clearToken()
    setToken(null)
    setCart({
      items: [],
      totalItems: 0,
      totalAmount: 0,
      restaurant: null,
    })
  }

  const updateQuantity = async (item: CartItem, quantity: number) => {
    if (!token) return

    if (quantity < 1) {
      await removeItem(item.dishId)
      return
    }

    setCartError('')

    try {
      const response = await apiRequest<CartResponse>(
        '/api/cart/items',
        {
          method: 'PATCH',
          body: JSON.stringify({
            dishId: item.dishId,
            quantity,
          }),
        },
        token,
      )

      setCart(response.data)
    } catch (error) {
      setCartError(
        error instanceof Error ? error.message : 'Unable to update quantity.',
      )
    }
  }

  const removeItem = async (dishId: string) => {
    if (!token) return

    setCartError('')

    try {
      const response = await apiRequest<CartResponse>(
        `/api/cart/items/${encodeURIComponent(dishId)}`,
        { method: 'DELETE' },
        token,
      )

      setCart(response.data)
    } catch (error) {
      setCartError(
        error instanceof Error ? error.message : 'Unable to remove item.',
      )
    }
  }

  const clearCart = async () => {
    if (!token) return

    for (const item of cart.items) {
      try {
        const response = await apiRequest<CartResponse>(
          `/api/cart/items/${encodeURIComponent(item.dishId)}`,
          { method: 'DELETE' },
          token,
        )
        setCart(response.data)
      } catch (error) {
        setCartError(
          error instanceof Error ? error.message : 'Unable to clear cart.',
        )
        break
      }
    }

    await loadCart(token)
  }

  const sendMessage = async () => {
  const trimmed = message.trim()

  if (!trimmed || !token || chatLoading) return

  const userMessage: Message = {
    id: Date.now(),
    role: 'user',
    text: trimmed,
  }

  const updatedMessages = [...messages, userMessage]

  setMessages(updatedMessages)
  setMessage('')
  setChatLoading(true)

  try {
    const conversation: GenieMessage[] = updatedMessages
  .slice(-12)
  .map((msg) => ({
    role: msg.role,
    text: msg.text,
  }))

    const response = await sendGenieMessage(conversation, token)

    setMessages((previous) => [
      ...previous,
      {
        id: Date.now() + 1,
        role: 'assistant',
        text: response.reply,
      },
    ])

    if (response.orderPreview) {
      setOrderPreview(response.orderPreview)
      setPreviewError('')
    }

    await loadCart(token)
  } catch (error) {
    setMessages((previous) => [
      ...previous,
      {
        id: Date.now() + 1,
        role: 'assistant',
        text:
          error instanceof Error
            ? error.message
            : 'Sorry, Genie is temporarily unavailable. Please try again.',
      },
    ])
  } finally {
    setChatLoading(false)
  }
}

  const suggestions = [
    { icon: '🍕', label: 'Something cheesy', prompt: 'Find me something cheesy' },
    { icon: '🥗', label: 'Healthy meals', prompt: 'Show me healthy vegetarian meals' },
    { icon: '🌶️', label: 'Spicy cravings', prompt: 'I want something spicy' },
    { icon: '💰', label: 'Under ₹200', prompt: 'Find food under ₹200' },
  ]

    if (!token) {
    return (
      <div className="app-shell">
        <header className="topbar">
          <a className="brand" href="#">
            <span className="brand-icon"><Utensils size={21} /></span>
            <span>twiggy<span className="brand-highlight">genie</span></span>
          </a>
        </header>

        <main className="main-content" style={{ maxWidth: 480, margin: '80px auto' }}>
          <div className="chat-card" style={{ padding: 28 }}>
            <div className="genie-avatar"><Bot size={22} /></div>

            <h1>{isRegistering ? 'Create your account' : 'Welcome back!'}</h1>
            <p>
              {isRegistering
                ? 'Join Twiggy Genie and start ordering with AI.'
                : 'Sign in to continue to Twiggy Genie.'}
            </p>

            <form
              onSubmit={isRegistering ? handleRegister : handleLogin}
              className="chat-input-area"
              style={{ flexDirection: 'column', alignItems: 'stretch' }}
            >
              {isRegistering && (
                <>
                  <input
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Full name"
                    minLength={2}
                    maxLength={80}
                    required
                  />

                  <input
                    type="text"
                    value={city}
                    onChange={(event) => setCity(event.target.value)}
                    placeholder="City"
                    minLength={2}
                    maxLength={100}
                    required
                  />

                  <input
                    type="text"
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder="Delivery address (optional)"
                    maxLength={250}
                  />
                </>
              )}

              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Email address"
                required
              />

              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Password (minimum 8 characters)"
                minLength={isRegistering ? 8 : undefined}
                required
              />

              <button type="submit" disabled={loading}>
                {loading
                  ? (isRegistering ? 'Creating account...' : 'Signing in...')
                  : (isRegistering ? 'Create Account' : 'Sign in')}
              </button>
            </form>

            {loginError && (
              <p style={{ color: '#c0392b' }}>{loginError}</p>
            )}

            <p style={{ marginTop: 18 }}>
              {isRegistering
                ? 'Already have an account? '
                : "Don't have an account? "}
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setIsRegistering(!isRegistering)
                  setLoginError('')
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#6c4ce3',
                  cursor: 'pointer',
                  fontWeight: 600,
                  padding: 0,
                }}
              >
                {isRegistering ? 'Sign in' : 'Create account'}
              </button>
            </p>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button
          className="mobile-menu-button"
          onClick={() => setMobileMenu(!mobileMenu)}
          aria-label="Toggle menu"
        >
          {mobileMenu ? <X size={21} /> : <Menu size={21} />}
        </button>

        <a className="brand" href="#">
          <span className="brand-icon"><Utensils size={21} /></span>
          <span>twiggy<span className="brand-highlight">genie</span></span>
        </a>

        <div className="location">
  <MapPin size={16} />
  <div>
    <small>Delivering to</small>
    <strong>
      {userProfile?.city || cart.restaurant?.city || 'Your location'}
    </strong>

    <button
      type="button"
      onClick={handleUseCurrentLocation}
      disabled={locationSaving}
      className="location-update-button"
    >
      {locationSaving ? 'Detecting...' : 'Use current location'}
    </button>

    <button
  type="button"
  onClick={handleUseDemoLocation}
  disabled={locationSaving}
  className="location-update-button"
>
  Use demo Bengaluru location
</button>

    {locationMessage && <small>{locationMessage}</small>}
    {locationError && <small role="alert">{locationError}</small>}
  </div>
  <ChevronRight size={15} />
</div>

        <div className="topbar-right">
          <span className="online-indicator"><span /> Genie is online</span>
          <button className="profile-avatar" onClick={logout} title="Sign out">
          {userProfile?.name?.trim().charAt(0).toUpperCase() || '?'}
          </button>
        </div>
      </header>

      <div className="workspace">
        <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
          <div className="sidebar-section">
            <p className="sidebar-label">WORKSPACE</p>
            {[
              { label: 'Discover', icon: <Search size={18} /> },
              { label: 'My orders', icon: <ShoppingBag size={18} /> },
              { label: 'Conversations', icon: <MessageCircle size={18} /> },
            ].map((item) => (
              <button
                key={item.label}
                className={`nav-item ${activeTab === item.label ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab(item.label)
                  setMobileMenu(false)
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div className="sidebar-promo">
            <div className="promo-icon"><Sparkles size={19} /></div>
            <strong>Food, your way.</strong>
            <p>Just tell Genie what you want. Let AI handle the rest.</p>
          </div>

          <div className="sidebar-footer">
            <div className="user-mini-avatar">
            {userProfile?.name?.trim().charAt(0).toUpperCase() || '?'}
            </div>
            <div className="user-mini-info">
              <strong>Your account</strong>
              <small>Personal food profile</small>
            </div>
            <ChevronRight size={16} />
          </div>
        </aside>

        <main className="main-content">


        
{activeTab === 'My orders' ? (
  <section className="orders-section">
    <div className="eyebrow">YOUR ACTIVITY</div>
    <h1>My Orders</h1>
    <p>Track your food orders and view your order history.</p>

    {ordersLoading ? (
      <p>Loading your orders...</p>
    ) : ordersError ? (
      <p style={{ color: '#c0392b' }}>{ordersError}</p>
    ) : orders.length === 0 ? (
      <div className="empty-orders">
        <div style={{ fontSize: 42 }}>🛍️</div>
        <h3>No orders yet</h3>
        <p>Your confirmed orders will appear here.</p>
        <button onClick={() => setActiveTab('Discover')}>
          Explore restaurants
        </button>
      </div>
    ) : (
      <div className="orders-list">
        {orders.map((order) => (
  <div className="order-card" key={order.id}>
    <div className="order-card-header">
      <div>
        <h3>{order.restaurant.name}</h3>
        <small>{order.restaurant.city}</small>
      </div>
      <strong className={`order-status ${order.status.toLowerCase()}`}>
        {order.status.replaceAll('_', ' ')}
      </strong>
    </div>

    <OrderProgress status={order.status} />

    <div className="order-items">
      {order.items.map((item) => (
        <div key={item.id} className="order-item">
          <span>{item.dish.name} × {item.quantity}</span>
          <span>₹{item.price * item.quantity}</span>
        </div>
      ))}
    </div>

    <div className="order-card-footer">
      <strong>₹{order.totalAmount}</strong>
      <small>
        {new Date(order.createdAt).toLocaleString('en-IN')}
      </small>
    </div>

    {order.estimatedDelivery && (
      <p className="order-eta">
        Estimated delivery: {new Date(order.estimatedDelivery).toLocaleString('en-IN')}
      </p>
    )}

    {!['DELIVERED', 'CANCELLED'].includes(order.status) && (
  <div className="order-actions">
    <button
      className="track-order-button"
      onClick={() => void handleTrackOrder(order.id)}
      disabled={trackingOrderId !== null}
    >
      {trackingOrderId === order.id ? 'Updating...' : 'Track Order'}
    </button>

    {['PLACED', 'ACCEPTED'].includes(order.status) && (
      <button
        className="cancel-order-button"
        onClick={() => void handleCancelOrder(order.id)}
      >
        Cancel Order
      </button>
    )}
  </div>
)}

  </div>
))}
      </div>
    )}
  </section>
) : (
  <>


          
          <div className="welcome-heading">
            <div>
              <div className="eyebrow"><Sparkles size={14} /> YOUR AI FOOD COMPANION</div>
              <h1>What's on your <span>mind today?</span></h1>
              <p>Good food starts with a conversation. Tell Genie what you're craving.</p>
            </div>
            <div className="heading-decoration">✳</div>
          </div>

          <div className="chat-card">
            <div className="chat-header">
              <div className="genie-avatar"><Bot size={22} /></div>
              <div className="chat-header-info">
                <strong>Genie Assistant</strong>
                <small><span /> Ready to take your order</small>
              </div>
              <span className="powered-label"><Sparkles size={13} /> AI POWERED</span>
            </div>

            <div className="chat-messages">
              {messages.map((item) => (
                <div key={item.id} className={`message-row ${item.role}`}>
                  {item.role === 'assistant' && (
                    <div className="message-avatar"><Bot size={17} /></div>
                  )}
                  <div>
  <div className="message-bubble">
  {item.role === 'assistant' ? (
    <ReactMarkdown>{item.text}</ReactMarkdown>
  ) : (
    item.text
  )}
  </div>

  {item.dishes && item.dishes.length > 0 && (
    <div style={{
      display: 'grid',
      gap: 10,
      marginTop: 10,
      width: '100%',
    }}>
      {item.dishes.map((dish) => (
        <div
          key={dish.id}
          style={{
            background: '#ffffff',
            border: '1px solid #e5ebe5',
            borderRadius: 12,
            padding: 12,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div>
            <strong>{dish.name}</strong>
            <p style={{ margin: '5px 0', fontSize: 13, color: '#777' }}>
              {dish.restaurant?.name || 'Restaurant'}
            </p>
            <strong>₹{dish.price}</strong>
          </div>

          <button
            onClick={() =>
  void addToCart(dish.id, dish.restaurantId, dish.restaurant?.name)
}
            disabled={addingDishId === dish.id}
            style={{
              background: '#397653',
              color: '#ffffff',
              border: 'none',
              borderRadius: 8,
              padding: '9px 13px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {addingDishId === dish.id ? 'Adding...' : '+ Add'}
          </button>
        </div>
      ))}
    </div>
  )}
</div>
                </div>
              ))}

              {messages.length === 1 && (
                <div className="suggestion-area">
                  <p>NOT SURE WHAT TO SAY? TRY THESE</p>
                  <div className="suggestion-list">
                    {suggestions.map((item) => (
                      <button
                        className="suggestion-chip"
                        key={item.label}
                        onClick={() => setMessage(item.prompt)}
                      >
                        <span>{item.icon}</span>{item.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <form
              className="chat-input-area"
              onSubmit={(event) => {
                event.preventDefault()
                sendMessage()
              }}
            >
              <input
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="E.g. Find me a vegetarian meal under ₹300..."
                aria-label="Message Genie"
              />
              <button type="submit" disabled={!message.trim()} aria-label="Send message">
                <Send size={18} />
              </button>
            </form>
            <div className="chat-disclaimer">
              <Leaf size={13} /> Genie respects your dietary preferences and budget.
            </div>
          </div>


              <section className="restaurant-section">
  <div className="section-heading">
    <div>
      <div className="eyebrow">EXPLORE LOCAL FOOD</div>
      <h2>Discover restaurants</h2>
      <p>Choose a restaurant to explore its menu.</p>
    </div>
    <span>{restaurants.length} available</span>
  </div>

  {restaurantLoading ? (
    <p>Loading restaurants...</p>
  ) : restaurantError ? (
    <p style={{ color: '#c0392b' }}>{restaurantError}</p>
  ) : restaurants.length === 0 ? (
    <p>No restaurants available right now.</p>
  ) : (
    <div className="restaurant-grid">
      {restaurants.map((restaurant) => (
        <button
          className={`discovery-card ${
            selectedRestaurant?.id === restaurant.id ? 'selected' : ''
          }`}
          key={restaurant.id}
          onClick={() => void loadMenu(restaurant)}
        >
          <div className="discovery-image">🍽️</div>
          <div className="discovery-card-content">
            <strong>{restaurant.name}</strong>
            <small>{restaurant.cuisine.join(' • ')}</small>
            <div className="discovery-meta">
              <span>⭐ {restaurant.rating}</span>
              <span><Clock size={13} /> {restaurant.prepTime} min</span>
            </div>
            <span className="view-menu">View menu <ChevronRight size={14} /></span>
          </div>
        </button>
      ))}
    </div>
  )}

  {selectedRestaurant && (
    <div className="menu-section">
      <div className="section-heading">
        <div>
          <div className="eyebrow">RESTAURANT MENU</div>
          <h2>{selectedRestaurant.name}</h2>
          <p>{selectedRestaurant.city}</p>
        </div>
        <button onClick={() => setSelectedRestaurant(null)}>Close</button>
      </div>

      {menuLoading ? (
        <p>Loading menu...</p>
      ) : menu.length === 0 ? (
        <p>No dishes found for this restaurant.</p>
      ) : (
        <div className="menu-grid">
          {menu.map((dish) => (
            <div className="menu-dish-card" key={dish.id}>
  <div>
    <strong>{dish.name}</strong>
    <p>{dish.description}</p>
    <small>₹{dish.price} · {dish.prepTime} min</small>
  </div>

  <div className="menu-dish-actions">
    <span>
      {dish.vegType === 'veg' ? '🟢 Veg' : '🔴 Non-veg'}
    </span>

    <button
      onClick={() => void addToCart(dish.id)}
      disabled={addingDishId === dish.id}
    >
      {addingDishId === dish.id ? 'Adding...' : '+ Add'}
    </button>
  </div>
</div>
          ))}
        </div>
      )}
    </div>
  )}
</section>




          <div className="feature-row">
            <div className="feature-item">
              <span className="feature-icon"><Search size={17} /></span>
              <div><strong>Smart discovery</strong><small>Find dishes you'll love</small></div>
            </div>
            <div className="feature-item">
              <span className="feature-icon"><Leaf size={17} /></span>
              <div><strong>Your preferences</strong><small>Diet-aware suggestions</small></div>
            </div>
            <div className="feature-item">
              <span className="feature-icon"><Clock size={17} /></span>
              <div><strong>Order tracking</strong><small>Stay in the loop</small></div>
            </div>
          </div>
            </>
          )}
        </main>

        <aside className="cart-panel">
          <div className="cart-heading">
            <div>
              <p className="sidebar-label">YOUR SELECTION</p>
              <h2>Your cart <span className="cart-count">{totalItems}</span></h2>
            </div>
            <ShoppingBag size={21} />
          </div>

          {cartNotice && (
  <p style={{ color: '#278653', fontSize: 13 }}>
    {cartNotice}
  </p>
)}

          {cartError && (
            <p style={{ color: '#c0392b', fontSize: 13 }}>{cartError}</p>
          )}

          {cartLoading ? (
            <p>Loading your cart...</p>
          ) : cart.items.length > 0 ? (
            <>
              {cart.restaurant && (
                <div className="restaurant-card">
                  <div className="restaurant-placeholder">🍽️</div>
                  <div>
                    <strong>{cart.restaurant.name}</strong>
                    <small><MapPin size={12} /> {cart.restaurant.city}</small>
                  </div>
                  <span className="open-tag">
                    {cart.restaurant.isOpen ? 'OPEN' : 'CLOSED'}
                  </span>
                </div>
              )}

              <div className="cart-items">
                {cart.items.map((item) => (
                  <div className="cart-item" key={item.id}>
                    <div className="dish-placeholder">🥞</div>
                    <div className="cart-item-info">
                      <strong>{item.dish.name}</strong>
                      <small>₹{item.dish.price} / item</small>
                      <div className="quantity-control">
                        <button
                          onClick={() => void updateQuantity(item, item.quantity - 1)}
                          aria-label="Decrease quantity"
                        >
                          <Minus size={12} />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          onClick={() => void updateQuantity(item, item.quantity + 1)}
                          aria-label="Increase quantity"
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>
                    <strong className="item-total">
                      ₹{item.dish.price * item.quantity}
                    </strong>
                    <button
                      onClick={() => void removeItem(item.dishId)}
                      aria-label={`Remove ${item.dish.name}`}
                      title="Remove item"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              <button className="clear-cart" onClick={() => void clearCart()}>
                <Trash2 size={14} /> Clear cart
              </button>

              <div className="cart-summary">
                <div><span>Subtotal</span><strong>₹{totalPrice}</strong></div>
                <div><span>Delivery fee</span><strong>Calculated at checkout</strong></div>
                <div className="total-line"><span>Total</span><strong>₹{totalPrice}</strong></div>
              </div>

              <button
  className="checkout-button"
  onClick={() => void handlePreviewOrder()}
  disabled={previewLoading || cart.items.length === 0}
>
  {previewLoading ? 'Preparing preview...' : 'Continue to preview'}
  {!previewLoading && <ChevronRight size={17} />}
</button>

{previewError && (
  <p style={{ color: '#c0392b', fontSize: 13 }}>
    {previewError}
  </p>
)}


{orderPreview && (
  <div style={{
    background: '#f4f7f4',
    padding: 14,
    borderRadius: 10,
    marginTop: 12,
  }}>
    <h3 style={{ marginTop: 0 }}>Review your order</h3>

    <p><strong>Restaurant:</strong> {orderPreview.restaurant}</p>

    <p><strong>Delivery address:</strong> {orderPreview.deliveryAddress}</p>

    {orderPreview.deliveryEstimate && (
  <div style={{
    background: '#ffffff',
    padding: 12,
    borderRadius: 8,
    margin: '12px 0',
  }}>
    <h4 style={{ margin: '0 0 10px' }}>
      <Clock size={15} style={{ verticalAlign: 'middle' }} /> Delivery estimate
    </h4>

    <p>
      <strong>Distance:</strong>{' '}
      {orderPreview.deliveryEstimate.distanceKm} km
    </p>

    <p>
      <strong>Food preparation:</strong>{' '}
      {orderPreview.deliveryEstimate.preparationTimeMinutes} minutes
    </p>

    <p>
      <strong>Travel time:</strong>{' '}
      {orderPreview.deliveryEstimate.travelTimeMinutes} minutes
    </p>

    <p style={{ marginBottom: 0 }}>
      <strong>Total estimated time:</strong>{' '}
      {orderPreview.deliveryEstimate.totalMinutes} minutes
    </p>

    <small style={{ color: '#777' }}>
      Simulated estimate based on straight-line distance and assumed
      average speed of 20 km/h. Actual delivery time may vary.
    </small>
  </div>
)}

    <div style={{ margin: '12px 0' }}>
      {orderPreview.items?.map((item: any, index: number) => (
        <div key={index} style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 8,
        }}>
          <span>{item.name} × {item.quantity}</span>
          <strong>₹{item.price * item.quantity}</strong>
        </div>
      ))}
    </div>

    <div style={{
      borderTop: '1px solid #ddd',
      paddingTop: 10,
      display: 'flex',
      justifyContent: 'space-between',
    }}>
      <strong>Order total</strong>
      <strong>₹{orderPreview.totalAmount}</strong>
    </div>

    <p style={{ fontSize: 12, color: '#777' }}>
      Confirmation ID: {orderPreview.confirmationId}
    </p>

    <button
      className="checkout-button"
      onClick={() => void handleConfirmOrder()}
      disabled={confirmLoading}
      style={{ marginTop: 12 }}
    >
      {confirmLoading ? 'Confirming order...' : 'Confirm Order'}
    </button>

    {confirmError && (
      <p style={{ color: '#c0392b', fontSize: 13 }}>
        {confirmError}
      </p>
    )}
  </div>
)}


              <p className="checkout-note">Order preview and confirmation will be connected next.</p>
            </>
          ) : (
            <div className="empty-cart">
              <div>🛍️</div>
              <strong>Your cart is empty</strong>
              <p>Ask Genie to find something delicious.</p>
            </div>
          )}

          <div className="secure-note">
            <Leaf size={15} />
            <span>Your dietary restrictions and budget are protected.</span>
          </div>
        </aside>
      </div>

      <footer className="app-footer">
        <span>© 2026 Twiggy Genie</span>
        <span>Good food. Smarter choices. <span className="footer-heart">♥</span></span>
      </footer>
    </div>
  )
}

export default App
