# H9 Chicken Platform

The H9 Chicken platform is being built in phases. Phase 2 separated the apps; Phase 3 adds the first secure backend foundation for administrator login and worker account creation.

## Apps

- `apps/customer` - current H9 Chicken customer Expo app, preserved from the prototype.
- `apps/workers` - separate H9 Workers Expo app shell for future role-based staff workflows.
- `apps/admin` - separate private H9 Admin Expo app with admin login and worker account creation.
- `apps/api` - Express backend with a local file-backed development database.

## Packages

- `packages/types` - shared role, payment, and order status constants.
- `packages/config` - shared H9 brand and menu category config.
- `packages/api-client` - shared API client entry point.

## Phase 3 Backend

The API currently supports:

- Admin login with JWT sessions.
- Initial admin seeding.
- Admin-only worker listing.
- Admin-only worker creation.
- Admin-only worker disable/reactivate.
- Admin-only worker password reset.
- Worker login with Staff ID and password.
- Backend-returned worker identity and role.
- Role-guarded worker dashboard endpoints for FA, Kitchen Crew, and Rider.
- Customer order creation with backend-calculated totals.
- Manual MTN MoMo payment submission.
- Financial Accountant payment verification and rejection.
- Payment/order status updates with status history records.
- Kitchen Crew queue for paid verified orders only.
- Kitchen status workflow: `RELEASED_TO_KITCHEN` -> `KITCHEN_ACCEPTED` -> `PREPARING` -> `READY`.
- Secure H9 Staff ID generation using role prefixes:
  - `H9FA` for `FINANCIAL_ACCOUNTANT`
  - `H9KC` for `KITCHEN_CREW`
  - `H9RD` for `RIDER`

Worker permissions are stored in the database as the worker role. The visible Staff ID is not used for authorization.

## Commands

```sh
npm start
npm run customer
npm run workers
npm run admin
npm run api
```

`npm start` currently opens the preserved customer app.

## Local Admin Credentials

For development only, run the database setup and seed:

```sh
npm run db:init --workspace @h9/api
npm run seed:admin
npm run api
```

Default local admin identifier:

- Username: `admin`

Set `INITIAL_ADMIN_PASSWORD` in `apps/api/.env` before running the seed command. If no password is configured, the seed command generates a temporary password and prints it once in the terminal. To rotate an existing seeded admin password, set `INITIAL_ADMIN_RESET_PASSWORD=true` for that seed run.

The Prisma schema in `apps/api/prisma/schema.prisma` documents the intended relational model for the production database phase. The current Phase 3 runtime uses `apps/api/data/h9-data.json` so admin authentication and worker creation work locally without blocking on Prisma engine setup.

## Phase 5 Manual MoMo Flow

Customer flow:

1. Customer places an order with `Manual mobile money`.
2. API creates an order with `AWAITING_PAYMENT`.
3. Customer sees merchant details, exact amount, and order number.
4. Customer uses the order number as MoMo payment reference.
5. Customer taps `I Have Paid` and submits sender details.
6. API sets payment status to `PAYMENT_SUBMITTED` and order status to `AWAITING_PAYMENT_VERIFICATION`.

Financial Accountant flow:

1. FA logs into the Workers App.
2. Pending payment submissions appear in the FA dashboard.
3. `Verify & Mark Paid` sets payment status to `PAID_VERIFIED` and order status to `PAYMENT_APPROVED`.
4. `Reject` sets payment status to `PAYMENT_REJECTED` and returns the order to `AWAITING_PAYMENT`.

## Phase 6 Kitchen Workflow

Kitchen Crew can only see orders where payment has been verified. Unpaid orders and submitted-but-unverified MoMo orders never appear in the kitchen queue.

Kitchen status actions are role-protected and sequence-protected:

1. `Accept Order` moves `RELEASED_TO_KITCHEN` to `KITCHEN_ACCEPTED`.
2. `Start Preparing` moves `KITCHEN_ACCEPTED` to `PREPARING`.
3. `Mark Ready` moves `PREPARING` to `READY`.

Each transition records the kitchen worker identity and previous/new status in the order history.
