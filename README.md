# Twiggy Genie 🍔

**An AI-powered food ordering assistant built with Gemini, MCP, React, Express, and PostgreSQL.**

Twiggy Genie lets users discover restaurants, explore menus, manage a cart, and place food orders through natural language conversations. It combines a conversational AI agent with a secure commerce backend and an MCP server that allows external AI clients to interact with the ordering system.

## Features

- **AI-powered conversations:** Understands natural-language food requests and supports multi-turn interactions using Google Gemini.
- **Restaurant discovery:** Search restaurants by city, cuisine, rating, availability, and other filters.
- **Dish discovery:** Search and filter dishes by price, dietary preference, Jain suitability, and spice level.
- **User authentication:** Registration, login, JWT-based authentication, and user-specific profiles.
- **Cart management:** Add, update, remove, and view cart items.
- **Order confirmation:** Generates an order preview and confirmation ID before an order can be placed.
- **Order tracking:** View order history and details, and simulate order-status progression.
- **Dietary and safety guardrails:** Enforces user dietary preferences, allergen restrictions, and budget limits in backend services.
- **MCP integration:** Exposes commerce functionality through authenticated MCP tools for external AI clients.
- **Prompt-injection resistance:** Treats restaurant and dish content as untrusted data rather than instructions.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, React Markdown |
| Backend | Node.js, Express, TypeScript |
| AI | Google Gemini API, `@google/genai` |
| MCP | Model Context Protocol SDK, Streamable HTTP |
| Database | PostgreSQL, Prisma ORM |
| Authentication | JWT, bcrypt |
| Validation | Zod |

## Dataset

The application uses the provided food-commerce dataset:

- 120 restaurants
- 3,000 dishes
- 40 evaluation intents

Restaurant and dish identifiers from the dataset are preserved.

## Project Structure

```text
twiggy-genie/
├── backend/
│   ├── prisma/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── mcp/
│   │   ├── routes/
│   │   ├── scripts/
│   │   ├── services/
│   │   └── server.ts
│   └── evaluation/
│       └── results.json
├── frontend/
├── dataset/
│   └── twiggy_genie_v1/
└── README.md
```

## Getting Started

Live Application:
https://twiggy-genie-lac-phi.vercel.app

### Prerequisites

- Node.js and npm
- PostgreSQL database (a hosted PostgreSQL instance such as Neon can be used)
- Google Gemini API key

### 1. Clone the repository

```bash
git clone https://github.com/debjitdas8522/twiggy-genie.git
cd twiggy-genie
```

### 2. Configure the backend

```bash
cd backend
npm install
```

Create a `.env` file inside `backend/`:

```env
DATABASE_URL="your_postgresql_connection_string"
JWT_SECRET="your_long_random_secret"
PORT=5000
GEMINI_API_KEY="your_gemini_api_key"
```

Do not commit `.env` or expose API keys and database credentials.

### 3. Set up the database

Generate the Prisma client:

```bash
npx prisma generate
```

Apply the database migrations using the migration files included in the repository:

```bash
npx prisma migrate deploy
```

Import the provided dataset:

```bash
npx tsx src/scripts/importDataset.ts
```

### 4. Start the backend

```bash
npm run dev
```

The backend runs locally on:

```text
http://localhost:5000
```

### 5. Start the frontend

By default, the frontend connects to `http://localhost:5000`. To use a different backend URL, create a `.env` file inside `frontend/`:

```env
VITE_API_BASE_URL=https://your-backend-url
```

Restart the Vite development server after changing this value.

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite in your terminal.

## MCP Integration

Twiggy Genie exposes an authenticated MCP server using Streamable HTTP.

**MCP endpoint:**

```text
http://localhost:5000/mcp
```
Production MCP endpoint:
https://twiggy-genie-backend-gf3e.onrender.com/mcp

The MCP endpoint requires a valid JWT bearer token. The authenticated user's identity is derived from the token rather than accepted as a caller-supplied user ID.

### Available MCP Tools

1. `search_restaurants`
2. `get_menu`
3. `search_dishes`
4. `get_cart`
5. `add_to_cart`
6. `update_cart_item`
7. `remove_cart_item`
8. `preview_order`
9. `confirm_order`
10. `get_order_history`
11. `get_order_details`
12. `track_order`
13. `cancel_order`
14. `advance_order_status`

### Testing with MCP Inspector

1. Start the backend.
2. Open MCP Inspector.
3. Connect to `http://localhost:5000/mcp`.
4. Configure the HTTP Authorization header with a valid JWT bearer token.
5. Verify the available tools and execute requests.

The MCP server has been tested with MCP Inspector, including restaurant search, menu retrieval, and cart operations.

## Order Safety and Guardrails

Important ordering rules are enforced by backend services rather than relying only on the AI model.

- Dietary preferences are checked against dish metadata.
- Allergen restrictions are checked before items can be added or ordered.
- Cart totals are checked against the user's configured budget.
- A cart cannot contain items from multiple restaurants.
- Closed restaurants cannot be used for ordering.
- Order previews generate a confirmation ID.
- An order can only be placed using a valid, unused, unexpired confirmation ID.
- Changes to the cart invalidate an earlier preview.
- The AI agent does not independently place an order. The user must explicitly confirm through the application.
- Restaurant and dish descriptions are treated as untrusted content.

## Order Status Simulation

Orders support the following status progression:

```text
PLACED
  ↓
ACCEPTED
  ↓
PREPARING
  ↓
OUT_FOR_DELIVERY
  ↓
DELIVERED
```

Eligible orders can also be cancelled.

**Delivery estimates are simulated and distance-based.** The system uses the Haversine formula to calculate straight-line distance between the restaurant and the user's saved delivery coordinates. It estimates travel time using an assumed average travel speed and adds the restaurant's preparation time.

These estimates are illustrative only; they do not use live road routes, traffic conditions, or courier GPS tracking.

## API Overview

The backend exposes authenticated endpoints for:

- `/api/auth` — registration, login, and user profile
- `/api/restaurants` — restaurant discovery
- `/api/restaurants/:id/menu` — restaurant menu
- `/api/menu/search` — dish search
- `/api/cart` — cart operations
- `/api/orders` — order history, preview, confirmation, details, status, and cancellation
- `/api/genie/chat` — conversational AI agent
- `/mcp` — MCP server

## Evaluation

The evaluation runner uses the supplied intent dataset and invokes the actual Genie agent.

Run evaluations from the backend directory:

```bash
npx tsx src/scripts/evaluateIntents.ts --start 1 --limit 5
```

The runner supports selecting a range of intent IDs and saving results incrementally.

Example:

```bash
npx tsx src/scripts/evaluateIntents.ts --start 1 --limit 40
```

Evaluation output is saved to:

```text
backend/evaluation/results.json
```

### Current Evaluation Results

**All 40 of the supplied intents have been evaluated.**

| Metric | Result |
|---|---:|
| Intents evaluated | 40 |
| Evaluator successes | 39 |
| Evaluator failures | 1 |
| Raw task success rate | 97.5% |
| Average tool calls | 3.60 |
| Average latency | 22.11 seconds |
| Average Gemini API latency | 21.15 seconds |

One evaluated intent could not be fully satisfied because the dataset did not contain the requested Paneer Biryani option at open restaurants in Pune. The agent searched the available options and surfaced alternative paneer dishes. This is a dataset coverage limitation, not evidence that the budget guardrail was bypassed.

**Evaluation notes and limitations:**

- The reported success rate is based on the current evaluation script's checks; it is not a formal proof of safety.
- The evaluation script's checks are not a substitute for independent security testing.
- Allergen evaluation relies on the supplied dataset metadata and dishes surfaced in tool results. A passing check does not independently verify ingredient composition.
- API cost and token usage have not yet been measured.
- Latency figures are approximate and depend on external Gemini API response times.

## Development Commands

### Backend

```bash
npm run dev
npm run typecheck
npm run build
```

### Frontend

```bash
npm run dev
npm run build
```

## Limitations

- Delivery tracking is simulated; there is no live courier integration.
- Delivery estimates use straight-line distance and an assumed travel speed; they do not account for live traffic, road routes, or courier GPS.
- Dish availability and allergen checks depend on the accuracy and completeness of dataset metadata.
- The evaluation covers all 40 supplied intents; one intent could not be fully satisfied because the requested dish was unavailable in the dataset.
- Gemini API latency and free-tier quota limits may affect response times and evaluation runs.

## Security Notes

- Keep `.env` files out of version control.
- Never expose Gemini API keys, JWT secrets, database credentials, or user tokens.
- MCP requests require authentication.
- User-specific cart and order operations derive identity from the authenticated session.
- Important dietary, allergen, budget, and confirmation checks are performed server-side.

## AI Usage Disclosure

- **Google Gemini API:** Used as the runtime AI model to understand natural-language food requests, support multi-turn conversations, and select appropriate backend tools.
- **AI-assisted development:** ChatGPT was used for development guidance, debugging assistance, documentation refinement, and reviewing implementation approaches.
- **Human verification:** Application logic, backend guardrails, MCP integration, testing, evaluation, and deployment were reviewed and verified during development.
- **Data privacy:** API keys, database credentials, JWT secrets, and other sensitive credentials are kept outside the source repository.

## Project Status

The core commerce backend, authenticated MCP server, and Gemini-powered conversational ordering flow have been implemented and tested. All 40 supplied evaluation intents have been evaluated, with a 97.5% task success rate. The application is deployed with a publicly accessible frontend and backend, and the MCP server has been verified using MCP Inspector. The project is ready for final submission.