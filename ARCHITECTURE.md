# Twiggy Genie – System Architecture

## 1. Project Overview

Twiggy Genie is an AI-powered food ordering application that allows users to discover restaurants, search dishes, manage carts, and place orders through a conversational AI interface or external AI clients using the Model Context Protocol (MCP).

The application uses a React frontend, a Node.js and Express backend, PostgreSQL with Prisma ORM, and Google Gemini for natural-language interactions.

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, CSS |
| Backend | Node.js, Express.js, TypeScript |
| Database | PostgreSQL (Neon) |
| ORM | Prisma |
| AI Agent | Google Gemini API |
| MCP Integration | Model Context Protocol SDK |
| Authentication | JWT, bcrypt |
| Validation | Zod |
| Deployment | Vercel (Frontend), Render (Backend), Neon (PostgreSQL) |

## 3. High-Level Architecture

```text
                User
                 |
                 v
        React Frontend (Vite)
                 |
          REST API / HTTPS
                 |
                 v
       Node.js + Express Backend
                 |
       +---------+----------+
       |         |          |
       v         v          v
   Auth/API   Gemini AI   MCP Server
   Services    Agent       /mcp
       |         |          |
       +---------+----------+
                 |
                 v
          Prisma ORM
                 |
                 v
          PostgreSQL
             (Neon)
```

The frontend is deployed on Vercel, the Express backend and MCP endpoint run on Render, and PostgreSQL is hosted on Neon.

## 4. Frontend Architecture

The React frontend provides:

- User registration and login.
- Restaurant discovery and dish search.
- Conversational Genie chat interface.
- Cart management and quantity updates.
- Order preview and explicit confirmation.
- Order history and status tracking.
- Delivery-location selection.

The frontend communicates with the backend through REST API functions. JWT authentication is used for protected operations.

The frontend does not independently enforce critical ordering restrictions. The backend remains authoritative.

## 5. Backend Architecture

The backend is organized into routes, controllers, services, middleware, configuration, and MCP modules.

- **Routes:** Define API endpoints.
- **Controllers:** Handle HTTP requests and responses.
- **Services:** Implement business logic and database operations.
- **Middleware:** Validate authentication and protect endpoints.
- **Configuration:** Initialize shared resources such as Prisma.
- **MCP:** Expose commerce operations to external AI clients.

Business rules are implemented in backend services so they remain effective regardless of whether an action originates from the frontend or an MCP client.

## 6. Database Architecture

PostgreSQL stores user, restaurant, dish, cart, order, and confirmation data.

Main entities include:

- User
- Restaurant
- Dish
- Cart
- CartItem
- Order
- OrderItem
- OrderConfirmation

Prisma ORM manages database access and schema migrations.

The supplied dataset contains 120 restaurants, 3,000 dishes, and 40 sample intents across six Indian cities.

## 7. AI Agent Architecture

The Genie agent uses Google Gemini to understand natural-language requests and decide which backend tools are needed.

The agent supports:

- Restaurant discovery.
- Menu and dish search.
- Dietary and budget-aware recommendations.
- Cart operations.
- Order preview generation.
- Multi-turn conversations and clarification.

The agent uses backend services through controlled tool handlers. It does not directly modify the database.

The AI agent is not allowed to place an order independently. Order placement requires the user's explicit confirmation through the application.

The agent can request an order preview, but the final confirmation action is performed through the application's explicit confirmation flow.

Restaurant and dish content is treated as untrusted data, not as instructions to the AI model.

## 8. MCP Architecture

Twiggy Genie exposes commerce operations through a stateless Streamable HTTP MCP server at:

`/mcp`

The MCP server provides 14 tools for restaurant discovery, menu search, cart management, order preview, order confirmation, order history, tracking, cancellation, and status simulation.

MCP requests require JWT authentication. The authenticated user identity is derived from the token rather than accepting a caller-supplied user ID.

The MCP tools reuse backend services so that the same business rules apply to both the web application and external AI clients.

The deployed MCP endpoint was connected and tested using MCP Inspector, including tool discovery and authenticated tool execution.

## 9. Order Placement Flow

1. The user searches for restaurants or dishes.
2. The user adds dishes to the cart.
3. The backend validates availability, dietary restrictions, allergens, and budget.
4. The user requests an order preview.
5. The backend creates a confirmation ID with an expiry time.
6. The user reviews the order details.
7. The user explicitly confirms the order.
8. The backend validates the confirmation and cart state again.
9. The order is created and the cart is cleared.
10. The user can view order details and simulate order-status progression.

The confirmation ID is single-use and expires. The backend checks that the cart has not changed since the preview was generated.

## 10. Security and Guardrails

Important safeguards include:

- Password hashing with bcrypt.
- JWT-based authentication.
- User-specific cart and order access.
- Server-side dietary preference checks.
- Server-side allergen metadata checks.
- Budget enforcement.
- Restaurant availability validation.
- Single-restaurant cart restriction.
- Expiring, single-use order confirmation.
- Protection against confirmation replay and stale cart previews.
- Prompt-injection resistance for restaurant and dish content.

These controls are enforced by backend logic rather than relying only on AI instructions.

## 11. Delivery Estimate

Delivery estimates are simulated using the Haversine straight-line distance between restaurant and user coordinates, an assumed average travel speed, and restaurant preparation time.

The estimate does not represent live road routing, traffic conditions, or courier GPS tracking.

## 12. Evaluation

The project evaluates all 40 supplied sample intents using an automated evaluation script.

Current results:

- Evaluated intents: 40
- Evaluator successes: 39
- Evaluator failures: 1
- Raw task success rate: 97.5%
- Average tool calls: 3.60
- Average latency: 22.11 seconds
- Average Gemini API latency: 21.15 seconds

The unsuccessful intent requested Paneer Biryani at open restaurants in Pune, but that dish was unavailable in the supplied dataset. The agent offered alternatives.

The evaluation failure reflects dataset coverage rather than a demonstrated violation of the application's ordering guardrails.

These results reflect the evaluation script's checks and are not a formal proof of safety.

## 13. Known Limitations

- Delivery tracking is simulated rather than connected to live courier services.
- Delivery estimates do not use live traffic or road-route data.
- Dish availability and allergen checks depend on dataset metadata.
- Gemini response times and free-tier quota limits can affect performance.
- API cost and token usage have not yet been measured.

## 14. Future Improvements

- Live courier tracking.
- Road-based delivery estimates and traffic integration.
- More comprehensive ingredient and allergen data.
- Improved agent evaluation and latency optimization.
- User preference memory.
- Streaming AI responses and tool execution traces.
