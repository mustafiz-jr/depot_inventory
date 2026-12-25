# Depot Inventory Management System

A full-stack **Multi-Depot Inventory, Sales, Purchase, Payroll, Loan, Financial Accounting, and Analytics System** built with **Laravel 12** (REST API + Blade/DomPDF) and **React 19** (Vite SPA).

Designed for multi-branch/multi-depot distribution businesses, it enables a centralized **Super Admin** to govern multiple independent depots while enforcing **strict depot-based data isolation** (`depot_id`) for depot-level **Admins** and **Managers**.

> **Note for Developers & AI Assistants:** This `README.md` documents the **actual verified codebase** (database schema, models, API routes, frontend routes, business logic, ledger accounting conventions, background schedules, PDF templates, and known technical debt) so the entire architecture can be understood and safely upgraded from this single file.

---

## Table of Contents

1. [Core Architecture & Tech Stack](#core-architecture--tech-stack)
2. [Multi-Depot Isolation & Role Access Control](#multi-depot-isolation--role-access-control)
3. [Authentication, Security & Session Lifecycle](#authentication-security--session-lifecycle)
4. [Implemented Business Modules & Workflows](#implemented-business-modules--workflows)
5. [Database Schema & Entity Relationships](#database-schema--entity-relationships)
6. [Ledger Accounting & Reference Code Conventions](#ledger-accounting--reference-code-conventions)
7. [Automated Background Jobs & Artisan Commands](#automated-background-jobs--artisan-commands)
8. [Reporting & PDF Generation (20 Blade Templates)](#reporting--pdf-generation-20-blade-templates)
9. [API Endpoint Map (`routes/api.php` & `routes/web.php`)](#api-endpoint-map)
10. [Frontend SPA Structure & Routes (`resources/js/`)](#frontend-spa-structure--routes)
11. [Installation, Development & Deployment](#installation-development--deployment)
12. [Known Gaps, Unused Scaffolding & Upgrade Notes](#known-gaps-unused-scaffolding--upgrade-notes)

---

## Core Architecture & Tech Stack

```text
┌───────────────────────────────────────────────────────────────────────┐
│                      React 19 + Vite 7 SPA (JSX)                      │
│  Entry: resources/views/login.blade.php -> resources/js/Login.jsx     │
│         resources/views/home.blade.php  -> resources/js/app.jsx       │
│  Libs:  React Router 7, Tailwind CSS 4, Recharts 3, Axios, SweetAlert2│
│         React Pro Sidebar, React Select, React Idle Timer, Lucide     │
└──────────────────────────────┬────────────────────────────────────────┘
                               │ Stateful Cookie/CSRF (Sanctum) + JSON/PDF/XLSX
                               ▼
┌───────────────────────────────────────────────────────────────────────┐
│                       Laravel 12 Backend (PHP ^8.2)                   │
│  Middleware: auth:sanctum + check.dashboard (CheckDashboardAccess)    │
│  Traits:     DepotAccessTrait, ReferenceNumberGenerator               │
│  PDF Engine: barryvdh/laravel-dompdf (20 Blade views in views/pdf/)   │
│  Excel I/O:  maatwebsite/excel (GenericListImport / GenericListExport)│
│  Scheduler:  bootstrap/app.php & routes/console.php                   │
└──────────────────────────────┬────────────────────────────────────────┘
                               │ Eloquent ORM + DB::transaction + lockForUpdate()
                               ▼
┌───────────────────────────────────────────────────────────────────────┐
│                         MySQL Database (34 Tables)                    │
└───────────────────────────────────────────────────────────────────────┘
```

### Verified Package Versions
- **Backend (`composer.json`):** `php: ^8.2`, `laravel/framework: ^12.0`, `laravel/sanctum: ^4.0`, `barryvdh/laravel-dompdf: ^3.1`, `maatwebsite/excel: ^3.1`
- **Dev Backend:** `phpunit/phpunit: ^11.5.3`, `laravel/pint: ^1.24`, `laravel/pail: ^1.2.2`, `laravel/sail: ^1.41`
- **Frontend (`package.json`):** `react: ^19.2.0`, `react-dom: ^19.2.0`, `react-router-dom: ^7.11.0`, `vite: ^7.1.12`, `@tailwindcss/vite: ^4.3.1`, `axios: ^1.13.2`, `recharts: ^3.6.0`, `lucide-react: ^0.548.0`, `@heroicons/react: ^2.2.0`, `react-icons: ^5.5.0`, `react-pro-sidebar: ^1.1.0`, `react-select: ^5.10.2`, `react-idle-timer: ^5.7.2`, `react-spinners: ^0.17.0`, `react-loader-spinner: ^8.0.0`, `sweetalert2: ^11.26.21`, `number-to-words: ^1.2.4`, `puppeteer: ^25.2.1`

---

## Multi-Depot Isolation & Role Access Control

Every operational table carries a `depot_id` foreign key referencing `depots.id`.

### Roles (`roles` table, system IDs `1`, `2`, `3` protected from deletion)
1. **Super Admin (`role_id = 1`, slug/name `super-admin`)**
   - Global cross-depot visibility with depot filter dropdowns across lists and reports.
   - Manages **Depots** (create depot + auto-create its Admin user, edit, toggle active/inactive status, schedule future deactivation).
   - Manages **Users** (create/update/delete, assign role & depot) and **Roles** (CRUD via `RoleController`).
   - Can edit/delete ledger entries and daily transactions.
   - Note: In the React sidebar (`app.jsx`), the `Sales & Purchase` transaction creation menu is hidden for `super-admin` (designed for depot operators), while setup, accounting, lists, and analytics remain visible.
2. **Admin (`role_id = 2`, `admin`)**
   - Strictly scoped to `auth()->user()->depot_id` via `DepotAccessTrait` (`validateDepotAccess()`, `filterByDepot()`).
   - Full operational access within their depot: Products, Customers, Suppliers, Employees, Loans, Purchases, Sales, Returns, Payments/Collections, Daily Cash Flow, Excel Import/Export, Depot Profile Settings, and Password-Locked Profit/Pricing Reports.
   - URL basename is scoped to `/{depot_username}/dashboard`.
3. **Manager (`role_id = 3`, `manager`)**
   - Allowed dashboard login via `CheckDashboardAccess`.
   - Scoped to `auth()->user()->depot_id`.
   - Restricted from mutating protected resources where controllers explicitly check `in_array($user->role_id, [1, 2])` (e.g., Product store/update/delete, Purchase store/return, Loan CRUD/payments/interest, Excel Import/Export).

### Dynamic Multi-Depot RBAC & Package Subscriptions
- **Formula:** `Effective Access = (Depot Feature ON?) AND (Role Permission ON?)` — `Super Admin` always has full access.
- **Database Tables (additive-only, zero changes to existing tables):**
  - `permissions` (`id`, `name`, `module`, `label`) — 11 modules / 80 granular permissions seeded via `PermissionSeeder`.
  - `role_permissions` (`role_id`, `permission_id`) — per-role permission assignments.
  - `depot_permissions` (`depot_id`, `permission_id`, `is_enabled`) — per-depot feature toggles (disabling hides & blocks features without deleting any data).
  - `depot_subscriptions` (`depot_id`, `package_key`, `yearly_price`) — tracks each depot's yearly package tier.
- **Conflict-Free Depot Package Tiers (`DepotPermissionsPage.jsx`):**
  - **Basic — ৳8,000 / year:** `Dashboard`, `Products & Stock`, `Sales`, `Purchase` + `Customer` & `Supplier` CRUD (`view`, `create`, `edit`, `delete` — required by database FKs for products/sales/purchases).
  - **Medium — ৳12,000 / year:** `Basic` + `Customer` & `Supplier` Collection/Payment/Adjustment/Ledger + `Ledger Reports` (`reports.ledger_print`, `reports.due_report`) + `Daily Transaction (Cash & Bank)`.
  - **Full ERP — ৳16,000 / year:** All 11 modules including `Employees & Attendance/Payroll`, `Loan Management`, `Profit & Pricing Reports`, and `Settings & Excel Import/Export`.
- **Enforcement:**
  - Backend middleware: `App\Http\Middleware\CheckPermission` (registered as `'permission'` alias in `bootstrap/app.php`).
  - Frontend context: `PermissionContext.jsx` (`usePermissions()`, `<Can permission="..." />`, fail-closed `<ProtectedRoute permission="..." superAdminOnly />`, `403 — Access Denied` screen).
  - Dynamic filtering applied to sidebar & routes (`app.jsx`), `LedgerSelect.jsx`, and `DueReportButtons.jsx`.

---

## Authentication, Security & Session Lifecycle

1. **Stateful Sanctum SPA Auth (`AuthController` + `config/sanctum.php`):**
   - `Login.jsx` fetches `/sanctum/csrf-cookie` then posts credentials to `POST /api/login`.
   - Login checks `status = 1` on both the `users` record and the user's `depot`, plus allowed role (`super-admin`, `admin`, `manager`).
   - Redirects Super Admin to `/dashboard` and depot users to `/{depot->username}/dashboard`.
2. **Middleware Guard (`App\Http\Middleware\CheckDashboardAccess`, alias `check.dashboard`):**
   - Applied to both `web.php` authenticated routes and all protected `api.php` routes.
   - Enforces active user status (`status == 1`), active depot status (`depot->status == 1`), and allowed roles (`super-admin`, `admin`, `manager`).
   - Enforces server-side **30-minute idle timeout** (`IDLE_TIMEOUT_MINUTES = 30`) via session key `last_activity_at_ts` (ignoring `/api/checkStatus` heartbeat pings from resetting the idle timer).
   - Returns HTTP `401` with `code: 'SESSION_INVALID'` on failure; Axios interceptor in `app.jsx` catches `401` / `SESSION_INVALID` and triggers a cross-tab redirect to `/login`.
3. **Client-Side Idle Timer & Cross-Tab Logout Sync (`app.jsx`):**
   - `useIdleTimer` auto-logs out after 30 minutes of inactivity (`crossTab: true`).
   - `GET /api/checkStatus` polls every 60 seconds to kick out deactivated users/depots immediately.
   - `BroadcastChannel('app-auth')` + `localStorage` event (`app:logout`) synchronize logout across all open browser tabs.
4. **Password Re-Verification (`POST /api/checkPass`):**
   - Required before:
     - Unlocking Profit & Pricing reports inside `Settings.jsx`
     - Updating Depot Profile (`DepotSettings.jsx`)
     - Editing Products (`ProductForm.jsx`, non-Super Admin) and Roles (`RoleForm.jsx`)
     - Executing Excel Import/Export (`ListImportExport.jsx`)

---

## Implemented Business Modules & Workflows

### 1. Depot Management (`GeneralController`, `DepotList`, `DepotForm`)
- Create a depot (`POST /api/depot-store`) which atomically creates the `Depot` and a default `Admin` (`role_id = 2`) `User` inside `DB::transaction`.
- Auto-generates `username` slug from depot name.
- Deletion is disabled (`depotDestroy` returns `403`); instead supports **Toggle Status** (also toggles the depot's first user) and **Scheduled Deactivation** (`deactivation_scheduled_at`).
- Depot Admins can view and update their own profile via `Settings -> Depot Settings` (`/api/depot/profile`, `/api/depot/profile/update`).

### 2. Product & Dual-Unit Inventory Management (`ProductController`, `ProductForm`, `ProductList`)
- Each product belongs to a `depot_id` and `supplier_id`, with unique `(name, supplier_id, depot_id)` validation.
- **Dual-Unit System:** Stores base stock in small units (`stock_in_pcs`) along with conversion ratio (`pcs_per_carton`), custom labels (`big_unit_name` e.g. `Carton`/`Ctn`, `small_unit_name` e.g. `Pcs`), and both big/small unit buy & sale prices (`buy_price_big_unit`, `sale_price_big_unit`, `buy_price_small_unit`, `sale_price_small_unit`). Frontend auto-converts quantities and prices in real time.
- **Low Stock Level:** `low_stock_level` triggers low-stock alerts and appears in Low Stock reports.
- **Auto Product Code:** `generateProductCode()` generates codes in format `<2-char Supplier><2-digit Depot><MM><YY><6-digit Serial>` with `lockForUpdate()`.
- Deletion is blocked if `stock_in_pcs > 0`.

### 3. Purchase & Purchase Return (`PurchaseController`)
- **Purchase (`PI` prefix):**
  - Selects supplier -> loads supplier's depot products & live supplier balance (`Purchase.jsx` -> `PurchaseCreate.jsx`).
  - Supports carton/piece input, per-carton discount, invoice-level discount (`%` or flat), and **`free_quantity` (bonus pieces)**.
  - Atomically creates `Purchase`, `PurchaseItem`s, increments `products.stock_in_pcs` by `quantity + free_quantity`, and creates a `SupplierLedger` credit entry (`type = 'purchase'`).
  - Note: `paid_amount` on `purchases` is recorded as `0` and `due_amount = total_amount`; supplier payments are posted separately via Supplier Accounts.
- **Purchase Return (`RI` prefix):**
  - Supplier- and stock-based (selects supplier, chooses in-stock products from that supplier).
  - Validates available stock, decrements `stock_in_pcs`, creates `PurchaseReturn` + `PurchaseReturnItem`s, and debits `SupplierLedger` (`type = 'return'`).

### 4. Sales & Invoice-Based Sales Return (`SalesController`)
- **Sale (`SI` prefix):**
  - Selects customer -> loads in-stock depot products & live customer balance (`Sale.jsx` -> `SalesCreate.jsx`) with a `BeatLoader` overlay displaying `"Loading customer information and products pricing..."` until customer, ledger, and product pricing data finish loading.
  - **Automated Customer-Wise Last-Invoice Pricing:** Fetches the selected customer's last invoice price per product directly inside `SalesController::salesCreate()` using exact original carton price `round(net_unit_price + discount_amount, 2)` (avoids `unit_price * pcs_per_carton` rounding drift) and derives `sale_price_small_unit = round(cartonPrice / pcs_per_carton, 2)`. Marks matched products with `• Last Price` in the dropdown, excludes previous discounts (always `0`), keeps prices editable, and falls back to the general product price for items never sold to that customer.
  - Supports carton/piece conversion, per-carton discount, invoice discount (`%` or flat), `paid_amount`, and **`free_quantity` / `bonus_piece`**.
  - Atomically creates `Sale`, bulk-inserts `SalesItem`s, batch-decrements `products.stock_in_pcs` by `quantity + free_quantity` using a single SQL `CASE` update, and records `CustomerLedger` (`debit = total_amount`, `credit = paid_amount`).
- **Sales Return (`RI` prefix):**
  - **Invoice-based:** Searches original `invoice_no`, calculates already-returned quantities per `sales_item_id`, and restricts returns to `available_qty = sold_qty - already_returned`.
  - Atomically creates `SalesReturn` + `SalesReturnItem`s (linked to `sale_item_id`), increments `products.stock_in_pcs`, and credits `CustomerLedger` (`type = 'Sales Return'`).

### 5. Customer & Supplier Accounts (`CustomerController`, `SupplierController`)
- Full CRUD with foreign-key protection (returns HTTP `409` with clear message if linked to transactions).
- **Payments / Collections (`CL` / `SL` prefix):**
  - Supports methods: `cash`, `bank`, `cheque`, `card`, `discount`, `gift`, `other`.
  - Records `CustomerPayment` / `SupplierPayment`, posts to `CustomerLedger` / `SupplierLedger`, and auto-syncs into `DailyTransactionFlow`.
- **Balance Adjustments:** Allows manual balance adjustments (Customer adjustment increases customer debit & logs expense flow; Supplier adjustment increases supplier credit & logs income flow).
- Supports editing and deleting ledger payment/adjustment rows (keeps `DailyTransactionFlow` in sync).

### 6. Employee, Attendance & Payroll Management (`EmployeeController`, `EmployeeAttendanceController`)
- Manages depot employees (`name`, `designation`, `joining_date`, `salary`, `status`: `active`/`inactive`).
- **Unified Daily Attendance (`EmployeeAttendance.jsx`, Route `/employee-attendance`):**
  - Applies to all active employees (no `salary_mode` filtering required). Uses shared `<Table />` and `<Input />` components, a status `<select>` (`Select Attendance`, `Present`, `Absent`, `Half Day`, `Leave`), `Quick Mark All`, and a `Report Month` + `View Report` action.
  - **Attendance-Based Calculation (`daily_rate = round(salary / 30, 2)`):**
    - **Friday:** `full_day` = `+daily_rate` bonus, `half_day` = `+daily_rate / 2` bonus, `absent`/`leave` = `0` (no deduction).
    - **Non-Friday:** `absent` = `-daily_rate` deduction, `half_day` = `-daily_rate / 2` deduction, `full_day`/`leave` = `0`.
  - Posts accrual entries to `employee_ledgers` (`EA` prefix) with **no** `DailyTransactionFlow` entry. `destroyLedger()` unlinks `employee_attendances.ledger_id`.
  - Includes a printable A4 landscape **Monthly Attendance Report** PDF (`employee_attendance_monthly_report.blade.php`) showing days `1..31` with `P`/`A`/`H`/`L` markers and Friday highlights.
  - Demo seeder available: `database/seeders/DemoEmployeeAttendanceSeeder.php`.
- **Salary Generation (Attendance-Based):**
  - Generate monthly salary for a single active employee or bulk-generate for all active employees (`salary generated`, status `pending`) — prompts for target `month` (`YYYY-MM`) via SweetAlert in `EmployeeList.jsx` and prevents duplicate generation for the same `Y-m` month.
  - Adjusts monthly basic salary using the attendance calculation above and credits `EmployeeLedger` (`ES` prefix) without creating a cash flow entry.
- **Salary & Advance Payments:** Supports `payment_type`: `salary pay`, `advance`, `bonus`, `ta da` with `base_salary`, `bonus`, `deduction`, and `net_salary`. Debits `EmployeeLedger` (`ES` prefix), optionally credits bonus (`EB` prefix), and logs an `expense` in `DailyTransactionFlow` (`category = 'employee_payment'`).

### 7. Loan Management (`LoanController`, `Loan`)
- Tracks loans from `bank` or `private_investor`.
- Supports two interest models (`Loan::calculateInterest`):
  - **Flat Rate:** `principal * (rate / 100) * years`
  - **Reducing Balance (EMI):** Standard monthly compounding EMI formula across `years * 12` months.
- Duration units: `days`, `months`, `years`.
- On creation: Debits `LoanLedger` (`LP` prefix) with `principal + calculated_interest`, and records an `income` entry in `DailyTransactionFlow` (`category = 'loan_creation'`, amount = `principal`).
- **Private Investor Monthly Interest:** Endpoints to generate 1 month (`1/12` year) of interest for a single active `private_investor` loan (`I` prefix) or in bulk across a depot (`LI` prefix).
- **Loan Payments:** Splits payment into `principal_paid` and `interest_paid`, validates against remaining balance, credits `LoanLedger` (`LP`), logs `expense` in `DailyTransactionFlow` (`category = 'loan_payment'`), and calls `Loan::updateStatusAutomatically()` (marks `completed` when paid >= payable, or `inactive` if past `end_date`).

### 8. Daily Cash Flow (`DailyTransactionController`)
- Tracks manual `income` and `expense` entries (`daily_transaction_flows`) alongside auto-synced operational flows.
- Enforces uniqueness per `(depot_id, category, reference_no)`.
- Filterable by `type`, `date_from`, `date_to`, `search`, and `depot_id`, with printable PDF summary (`daily_transaction_flow.blade.php`).

### 9. Dashboard Analytics & Notifications (`DashboardController`, `NotificationController`)
- Live KPI cards (Today/Month/Year Income & Expense, Total Stock Value), 7-day Income vs Expense BarChart, 30-day Sales vs Purchase LineChart, 7-day Sales Forecast LineChart, Payment Methods PieChart, Top 5 Products & Top 5 Customers, Customer/Supplier Aging buckets (`0-30`, `31-60`, `61-90`, `90+`), Inventory Turnover & DIO, Today's Income/Expense tables, and interactive dismissible Notification bell.
- Dashboard income/expense totals are computed dynamically from `customer_ledgers`, `supplier_ledgers`, `employee_ledgers`, `loan_ledgers`, `sales_returns`, and `purchase_returns`; today's entry tables read from `daily_transaction_flows`.

### 10. Bulk Excel Import / Export (`ListImportExportController`)
- Exports clean Excel backups (excluding `id`, `depot_id`, `password`, `remember_token`, `email_verified_at`).
- Imports `.xlsx`/`.xls` files (up to 5 MB) via `GenericListImport`, stripping system columns and enforcing the authenticated/selected `depot_id`.
- Available in UI on: Customers, Depots, Employees, Loans, Products, Suppliers, and Users lists (Backend also supports `roles`).

---

## Database Schema & Entity Relationships

29 migrations produce the following core tables:

| Table | Key Columns | Relationships / Notes |
| :--- | :--- | :--- |
| `roles` | `id`, `name` (unique), `description`, `is_active` | Has many `users`. IDs `1,2,3` are protected system roles. |
| `depots` | `id`, `name`, `username` (unique), `owner_name`, `phone`, `address`, `status`, `deactivation_scheduled_at` | Root isolation tenant (`depot_id` FK across all operational tables). |
| `users` | `id`, `depot_id` (nullable FK), `role_id` (FK), `name`, `email` (unique), `password`, `status`, `deactivation_scheduled_at`, `two_factor_*` | Belongs to `Depot` and `Role`. Has many `notifications`. |
| `suppliers` | `id`, `depot_id` (FK), `company_name`, `agent_name`, `email`, `phone`, `address` | Has many `products`, `purchases`, `purchaseReturns`, `supplierPayments`, `supplierLedgers`. |
| `customers` | `id`, `depot_id` (FK), `organization_name`, `owner_name`, `phone`, `email`, `address` | Has many `sales`, `salesReturns`, `customerPayments`, `customerLedgers`. |
| `products` | `id`, `depot_id` (FK), `supplier_id` (FK), `name`, `code` (unique), `pcs_per_carton`, `stock_in_pcs`, `low_stock_level`, `buy_price_big_unit`, `sale_price_big_unit`, `buy_price_small_unit`, `sale_price_small_unit`, `big_unit_name`, `small_unit_name` | Dual-unit stock & pricing; `stock_in_pcs` stored in small units. |
| `purchases` | `id`, `depot_id`, `supplier_id`, `invoice_no` (unique), `date`, `subtotal_amount`, `discount_percent`, `discount_amount`, `total_amount`, `paid_amount`, `due_amount`, `note`, `approved_by` | Has many `PurchaseItem` (`items`). |
| `purchase_items` | `id`, `purchase_id` (FK), `product_id` (FK), `quantity`, `free_quantity`, `unit_price`, `discount_amount`, `net_unit_price`, `total_price` | Belongs to `Purchase` & `Product`. |
| `purchase_returns` | `id`, `depot_id`, `supplier_id`, `return_invoice_no` (unique), `date`, `total_amount`, `returned_by`, `note` | Has many `PurchaseReturnItem` (`items`). |
| `purchase_return_items` | `id`, `purchase_return_id` (FK), `product_id` (FK), `quantity`, `unit_price`, `total_price` | Belongs to `PurchaseReturn` & `Product`. |
| `sales` | `id`, `depot_id`, `customer_id`, `invoice_no` (unique), `date`, `subtotal_amount`, `discount_percent`, `discount_amount`, `total_amount`, `paid_amount`, `due_amount`, `note` | Has many `SalesItem` (`items`). |
| `sales_items` | `id`, `sale_id` (FK), `product_id` (FK), `quantity`, `free_quantity`, `unit_price`, `discount_percent`, `discount_amount`, `net_unit_price`, `total_price` | Referenced by `sales_return_items.sale_item_id`. |
| `sales_returns` | `id`, `depot_id`, `customer_id`, `return_invoice_no` (unique), `date`, `total_amount`, `note`, `approved_by` | Has many `SalesReturnItem` (`items`). |
| `sales_return_items` | `id`, `sales_return_id` (FK), `sale_item_id` (FK), `product_id` (FK), `quantity`, `unit_price`, `total_price` | Links back to original `SalesItem` to enforce returnable cap. |
| `customer_payments` | `id`, `depot_id`, `customer_id`, `transaction_type` (`payment`, `adjustment`, `sale`, `sales return`), `payment_date`, `payment_method`, `amount`, `approved_by`, `note` | Linked by `customer_ledgers.payment_id`. |
| `customer_ledgers` | `id`, `depot_id`, `customer_id`, `type`, `reference_no` (unique), `payment_id` (FK nullable), `date`, `debit`, `credit` | Joins `Sale`/`SalesReturn` via `reference_no` or `CustomerPayment` via `payment_id`. |
| `supplier_payments` | `id`, `depot_id`, `supplier_id`, `transaction_type`, `payment_date`, `payment_method`, `amount`, `approved_by`, `approved_at`, `note` | Linked by `supplier_ledgers.payment_id`. |
| `supplier_ledgers` | `id`, `depot_id`, `supplier_id`, `type` (`purchase`, `payment`, `return`, `adjustment`), `reference_no` (unique), `payment_id` (FK nullable), `date`, `debit`, `credit` | Joins `Purchase`/`PurchaseReturn` via `reference_no` or `SupplierPayment` via `payment_id`. |
| `employees` | `id`, `depot_id`, `name`, `designation`, `phone`, `email`, `address`, `joining_date`, `salary`, `salary_mode` (`monthly`, `daily_attendance`, legacy column), `status` (`active`, `inactive`) | Has many `EmployeePayment`, `EmployeeLedger`, `EmployeeAttendance`. |
| `employee_attendances` | `id`, `employee_id` (FK `restrictOnDelete`), `depot_id` (FK), `attendance_date`, `status` (`full_day`, `half_day`, `absent`, `leave`), `daily_rate`, `earned_amount`, `ledger_id` (nullable FK -> `employee_ledgers.id`), `note` | Unique index on `(employee_id, attendance_date)`. |
| `employee_payments` | `id`, `employee_id`, `depot_id`, `month`, `base_salary`, `bonus`, `deduction`, `net_salary`, `payment_date`, `payment_type` (`salary pay`, `advance`, `bonus`, `ta da`, `salary generated`), `status` (`pending`, `paid`), `note` | Linked by `employee_ledgers.salary_id`. |
| `employee_ledgers` | `id`, `employee_id`, `depot_id`, `reference_no` (unique), `salary_id` (nullable FK), `description`, `debit`, `credit`, `date` | Tracks attendance accrual (`EA`), generated salary (`ES`) credits, bonus (`EB`) credits, and paid salary debits. |
| `loans` | `id`, `depot_id`, `lender_name`, `lender_phone`, `principal_amount`, `annual_interest_rate`, `lender_type` (`bank`, `private_investor`), `interest_type` (`flat`, `reducing`), `loan_duration_value`, `loan_duration_unit` (`days`, `months`, `years`), `start_date`, `end_date`, `status` (`active`, `inactive`, `completed`), `note` | Has many `LoanPayment` & `LoanLedger`. |
| `loan_payments` | `id`, `loan_id`, `depot_id`, `amount`, `principal_paid`, `interest_paid`, `paid_at`, `payment_method`, `note` | Also used for `interest_increase` entries (`payment_method = 'interest_increase'`). |
| `loan_ledgers` | `id`, `loan_id`, `depot_id`, `payment_id` (FK nullable), `reference_no` (unique), `date`, `debit`, `credit` | Initial loan liability & added interest = `debit`; payments = `credit`. |
| `daily_transaction_flows` | `id`, `depot_id`, `date`, `type` (`income`, `expense`), `amount`, `category`, `reference_no`, `note` | Unique index on `(depot_id, category, reference_no)`; index on `(depot_id, date, type)`. |
| `notifications` | `id`, `user_id`, `depot_id`, `title`, `message`, `type`, `trigger_type`, `reference_type`, `reference_id`, `is_read` | Indexed on `(reference_type, reference_id)`. |
| `mail_logs` | `id`, `depot_id`, `to_email`, `subject`, `body`, `status`, `trigger_type`, `sent_at` | Table & model exist (`MailLog`), currently unused in code. |
| `cache`, `jobs`, `sessions`, `personal_access_tokens` | Standard Laravel infrastructure tables | Database cache/queue/session + Sanctum tokens. |

---

## Ledger Accounting & Reference Code Conventions

### Reference Number Format (`App\Traits\ReferenceNumberGenerator`)
Format: `<2-digit depot_id><TYPE_CHAR><YY><MM><6-digit zero-padded serial>` (row-locked with `lockForUpdate()`).

| Prefix Code | Entity / Document |
| :--- | :--- |
| `PI` | Purchase Invoice (`purchases.invoice_no`) |
| `SI` | Sales Invoice (`sales.invoice_no`) |
| `RI` / `R` | Purchase Return (`purchase_returns.return_invoice_no`) & Sales Return (`sales_returns.return_invoice_no`) |
| `CL` | Customer Ledger (`customer_ledgers.reference_no`) |
| `SL` | Supplier Ledger (`supplier_ledgers.reference_no`) |
| `EA` | Employee Daily Attendance Accrual (`employee_ledgers.reference_no`, no cash flow) |
| `ES` | Employee Salary / Payment (`employee_ledgers.reference_no`) |
| `EB` | Employee Bonus (`employee_ledgers.reference_no`) |
| `LP` | Loan Principal / Payment (`loan_ledgers.reference_no`) |
| `I` / `LI` | Private Investor Monthly Interest — Single (`I`) / Bulk (`LI`) |

### Debit / Credit Rules by Ledger (Important for Upgrades!)
* **Customer Ledger (`customer_ledgers`):**
  * `debit` = Sale `total_amount`, Customer Adjustment (increases receivable)
  * `credit` = Sale `paid_amount`, Customer Collection (`payment`), Sales Return
  * Running Balance (`CustomerController`, `LedgerController`): `credit - debit` (negative = customer owes depot; `DashboardController` checks `debit - credit > 0` for due alerts).
* **Supplier Ledger (`supplier_ledgers`):**
  * `credit` = Purchase `total_amount`, Supplier Adjustment (increases payable)
  * `debit` = Supplier Payment (`payment`), Purchase Return
  * Running Balance (`SupplierController`, `LedgerController`): `debit - credit` (negative = depot owes supplier; `DashboardController` checks `credit - debit > 0` for payable alerts).
* **Employee Ledger (`employee_ledgers`):**
  * `credit` = Salary Generated (monthly accrual), Bonus
  * `debit` = Salary Paid (`paySalary`)
  * Balance in `EmployeeController::getCurrentBalance`: `credit - debit` (positive = salary owed to employee). *Note: `LedgerController::fetchLedgerData` & `dueReport` calculate running balance as `credit - debit` in statement vs `debit - credit` in dueReport — keep this in mind if touching `LedgerController`.*
* **Loan Ledger (`loan_ledgers`):**
  * `debit` = Initial Loan Payable (`principal + interest`), Generated Monthly Interest
  * `credit` = Loan Repayment (`principal_paid + interest_paid`)
  * Balance (`LoanController`, `DashboardController`): `debit - credit` (positive = remaining loan payable). *Note: `LedgerController::fetchLedgerData` prints `debit - credit` while `dueReport` uses `credit - debit`.*

### Auto-Synced `DailyTransactionFlow` Categories
When financial actions occur, `DailyTransactionFlow::updateOrCreate` automatically syncs:
- `customer_collection` (`income`)
- `customer_adjustment` (`expense`)
- `supplier_payment` (`expense`)
- `supplier_adjustment` (`income`)
- `employee_payment` (`expense`)
- `loan_creation` (`income`, amount = principal)
- `loan_payment` (`expense`)

Deleting or updating those ledger/payment records updates or deletes the corresponding `daily_transaction_flows` row by `(depot_id, category, reference_no)`.

---

## Automated Background Jobs & Artisan Commands

| Command / Closure | Schedule | Location | Behavior |
| :--- | :--- | :--- | :--- |
| Scheduled User Deactivation | `everyMinute()` | [bootstrap/app.php](bootstrap/app.php) & [routes/console.php](routes/console.php) | Sets `status = 0` for active users where `deactivation_scheduled_at <= now()`. |
| Scheduled Depot Deactivation | `everyMinute()` | [bootstrap/app.php](bootstrap/app.php) | Sets `status = 0` for active depots where `deactivation_scheduled_at <= now()`. |
| `employees:generate-salaries {--depot_id=all}` | `monthlyOn(1, '09:00')` | [GenerateEmployeeSalaries.php](app/Console/Commands/GenerateEmployeeSalaries.php) & [routes/console.php](routes/console.php) | Calls `EmployeeController::generateAllSalary` to create attendance-based pending monthly salaries for active employees. |
| `notifications:generate` | Manual / External Cron (also invoked live inside `DashboardController`) | [GenerateNotifications.php](app/Console/Commands/GenerateNotifications.php) | Evaluates all 6 notification triggers across all depots and upserts unread `notifications`. |

---

## Reporting & PDF Generation (20 Blade Templates)

All PDFs are rendered server-side using **`barryvdh/laravel-dompdf`** on A4 paper via templates in `resources/views/pdf/` (standardized font hierarchy across all 20 templates; `employee_attendance_monthly_report.blade.php` uses `9px` table font to fit 34 columns in landscape):

| Template (`resources/views/pdf/...`) | Controller Method | Report / Document |
| :--- | :--- | :--- |
| `sales_invoice.blade.php` | `SalesController@downloadPdf` | Sales Invoice PDF |
| `sales_return_invoice.blade.php` | `SalesController@returnDownloadPdf` | Sales Return Invoice PDF |
| `purchase_invoice.blade.php` | `PurchaseController@downloadPdf` | Purchase Invoice PDF |
| `purchase_return_invoice.blade.php` | `PurchaseController@returnDownloadPdf` | Purchase Return Invoice PDF |
| `product_report.blade.php` | `ProductController@productStockReport` | Stock & Pricing reports (`stock-summary`, `low-stock`, `non-moving`, `out-of-stock`, `stock-price-list`, `buy-price`, `sale-price`, `master-price-list`, `profit-margin`) |
| `product_movement_report.blade.php` | `ProductController@getProductMovementReport` | Chronological product stock ledger (opening, in/out, bonus, return, closing) |
| `product_bonus_report.blade.php` | `ProductController@getBonusTrackingReport` | Purchase & sales free/bonus quantity & value report |
| `product_damage_report.blade.php` | `ProductController@getDamageTrackingReport` | Product damage/return summary (Purchase Return + Sales Return) |
| `product_performance_detailed.blade.php` | `ProductController@getPerformanceReport` (`product_wise`) | Single-product COGS, avg cost, net profit & pending return report |
| `supplier_performance_detailed.blade.php` | `ProductController@getPerformanceReport` (`supplier_wise`) | Supplier-wide product-by-product profitability & customer breakdown |
| `customer_product_performance.blade.php` | `SalePurchaseReportController@customerProductPerformanceReport` | Customer + Product sales & return summary |
| `supplier_customer_performance_report.blade.php` | `SalePurchaseReportController@supplierCustomerPerformanceReport` | Supplier + Customer cross-performance report |
| `date_wise_sales_report.blade.php` | `SalePurchaseReportController@dateWiseSalesReport` | Product-wise sales aggregation for a date range |
| `date_invoice_wise_sales_report.blade.php` | `SalePurchaseReportController@dateInvoiceWiseSalesReport` | Invoice-wise sales list & total summation for a date range |
| `customer_profit_report.blade.php` | `SalePurchaseReportController@customerProfitReport` | Invoice-wise profit analysis for a customer (Settings -> Password locked) |
| `monthly_yearly_profit_report.blade.php` | `LedgerController@monthlyYearlyProfitReport` | Date-range item profit report (Settings -> Password locked) |
| `ledger_report.blade.php` | `LedgerController@print` | Printable Universal Ledger (`customer`, `supplier`, `employee`, `loan`) |
| `due_report.blade.php` | `LedgerController@dueReport` | Entity-wise Due/Payable summary (`customer`, `supplier`, `employee`, `loan`) |
| `employee_attendance_monthly_report.blade.php` | `EmployeeAttendanceController@monthlyReport` | A4 landscape monthly attendance matrix (`1..31`, `P`/`A`/`H`/`L`, Friday highlight) |
| `daily_transaction_flow.blade.php` | `DailyTransactionController@report` | Daily cash flow income/expense summary |

---

## API Endpoint Map

### Web Routes (`routes/web.php`)
- `GET /login` (`guest` middleware) -> renders `login.blade.php`
- `GET /` & `GET /{any}` (`auth`, `check.dashboard` middleware, excluding `login|api|sanctum`) -> renders `home.blade.php` (React Router SPA)

### Public API (`routes/api.php`)
- `POST /api/login` -> `AuthController@login`

### Protected API (`auth:sanctum` + `check.dashboard`)
- **Auth & User Session:** `GET /api/user`, `GET /api/checkStatus`, `POST /api/checkPass`, `POST /api/logout`
- **Dashboard & Notifications:** `GET /api/dashboard`, `POST /api/notifications/mark-read`
- **Excel Backup/Restore:** `GET /api/export/{listType}`, `POST /api/import/{listType}`
- **Depots:** `GET /api/depot-list`, `GET /api/depot-show/{id}`, `POST /api/depot-store`, `PUT /api/depot-update/{id}`, `PUT /api/depot-toggle-status/{id}`, `PUT /api/depot-schedule-deactivation/{id}`, `GET /api/depot/profile`, `PUT /api/depot/profile/update`
- **Users & Roles:** CRUD `/api/user-*`, CRUD `/api/role-*`
- **Customers:** CRUD `/api/customer-*`, `POST /api/customer-ledger-collection`, `POST /api/customer-ledger-adjustment`, `GET /api/customer-ledger`, `GET /api/customer-ledger-show`, `GET /api/ledgerCustomer`, `GET /api/customer-balance`, `GET /api/customer-collection-details/{id}`, `POST /api/customer-collection-update/{id}`, `POST /api/customer-adjustment-update/{id}`, `DELETE /api/customer-ledger-delete/{id}`
- **Suppliers:** CRUD `/api/supplier-*`, `POST /api/supplier-ledger-payment`, `POST /api/supplier-ledger-adjustment`, `GET /api/supplier-ledger-show`, `GET /api/ledgerSupplier`, `GET /api/supplier-balance`, `GET /api/supplier-payment-details/{id}`, `POST /api/supplier-payment-update/{id}`, `POST /api/supplier-adjustment-update/{id}`, `DELETE /api/supplier-ledger-delete/{id}`
- **Products & Product Reports:** CRUD `/api/product-*` (`POST /api/product-update/{id}`), `GET /api/reports/product-price`, `GET /api/reports/product-movement`, `GET /api/reports/product-stock`, `GET /api/reports/bonus-tracking`, `GET /api/reports/damage-tracking`, `GET /api/reports/product-performance`
- **Employees, Attendance & Payroll:** CRUD `/api/employee-*`, `GET /api/employee-attendance`, `POST /api/employee-attendance-store`, `GET /api/employee-attendance-report`, `POST /api/single-employee-salary-generate`, `POST /api/all-employee-salary-generate`, `GET /api/employee-list-ledger`, `GET /api/employee-ledger-show`, `POST /api/employee-salary-pay`, `POST /api/employee-salary-update/{id}`, `DELETE /api/employee-ledger-delete/{id}`, `GET /api/employee-salary-details/{id}`, `GET /api/employee-current-balance/{id}`
- **Loans:** `GET /api/loan-list`, `POST /api/loan-store`, `GET /api/loan-show/{id}`, `PUT /api/loan-update/{id}`, `DELETE /api/loan-delete/{id}`, `POST /api/private-loan-interest/{id}`, `POST /api/all-private-loan-interest`, `GET /api/loan-ledger-show`, `POST /api/loan-payment-store`, `POST /api/loan-payment-update/{id}`, `DELETE /api/loan-ledger-delete/{id}`, `GET /api/loan-payment-details/{id}`, `GET /api/loan-current-balance/{id}`
- **Purchases & Purchase Returns:** `GET /api/purchase-list`, `GET /api/purchase-create`, `POST /api/purchase-store`, `GET /api/purchase-edit-data/{id}`, `PUT /api/purchase-update/{id}`, `GET /api/purchase-invoice-data/{id}`, `GET /api/purchase-invoice-pdf/{invoice_no}`, `GET /api/purchase-return-list`, `GET /api/purchase-return-create`, `POST /api/purchase-return-store`, `GET /api/purchase-return-edit-data/{id}`, `PUT /api/purchase-return-update/{id}`, `GET /api/purchase-return-invoice-data/{id}`, `GET /api/purchase-return-invoice-pdf/{invoice_no}`
- **Sales & Sales Returns:** `GET /api/sale-list`, `GET /api/sale-create`, `POST /api/sale-store`, `GET /api/sale-edit-data/{id}`, `PUT /api/sale-update/{id}`, `GET /api/sale-invoice-data/{id}`, `GET /api/sale-invoice-pdf/{invoice_no}`, `GET /api/sales-return-list`, `GET /api/sales-return-create`, `POST /api/sales-return-store`, `GET /api/sales-return-edit-data/{id}`, `PUT /api/sales-return-update/{id}`, `GET /api/sales-return-invoice-data/{id}`, `GET /api/sales-return-invoice-pdf/{invoice_no}`
- **Ledgers, Profit & Sales Reports:** `GET /api/monthly-yearly-profit-report`, `GET /api/due-report/{type}`, `GET /api/ledger-print`, `GET /api/customer-product-performance-report`, `GET /api/supplier-customer-performance-report`, `GET /api/date-wise-product-sales-report`, `GET /api/date-invoice-wise-sales-report`, `GET /api/customer-profit-report`
- **Daily Transactions:** `GET /api/daily-transactions`, `POST /api/daily-transaction-income`, `POST /api/daily-transaction-expense`, `GET /api/daily-transaction/{id}`, `PUT /api/daily-transaction/{id}`, `DELETE /api/daily-transaction/{id}`, `GET /api/daily-transaction-report`
- **Dynamic RBAC Permissions (`PermissionController`):** `GET /api/permissions`, `GET /api/my-permissions`, `GET /api/role-permissions/{roleId}`, `POST /api/role-permissions/{roleId}`, `GET /api/depot-permissions/{depotId}`, `POST /api/depot-permissions/{depotId}`
- **Super Admin SaaS Dashboard & Prepaid Billing (`SuperAdminDashboardController`):** `GET /api/super-admin/dashboard`, `POST /api/super-admin/depots/{depotId}/renew` (tracks `depot_subscription_payments`, auto-calculates `expiry_date` from prepaid amount)

---

## Frontend SPA Structure & Routes

Main router is in [resources/js/app.jsx](resources/js/app.jsx) (with dynamic `basename = '/{depot_username}'` for depot users, `/` for Super Admin):

- **Dashboard:** `/dashboard` -> `SuperAdminDashboard.jsx` (for `super-admin`: SaaS Control Center, KPIs, package breakdown, prepaid renewals) / `Dashboard.jsx` (for `admin`/`manager`: daily income/expense, stock, sales & analytics)
- **Accounting:**
  - `/customer-accounts`, `/dashboard/customer-payment/edit/:id` -> `CustomerCollection.jsx`
  - `/supplier-accounts`, `/dashboard/supplier-payment/edit/:id` -> `SupplierPayment.jsx`
  - `/employee-payment`, `/dashboard/employee-salary/edit/:id` -> `EmployeePayment.jsx`
  - `/employee-attendance` -> `EmployeeAttendance.jsx`
  - `/loan-payment`, `/dashboard/loan-payment/edit/:id` -> `LoanPayment.jsx`
  - `/daily-transaction/create`, `/daily-transaction/:id` -> `DailyTransactionForm.jsx`
- **Sales & Purchase (Hidden for `super-admin` in sidebar):**
  - `/purchase` -> `Purchase.jsx`, `/purchase-create` -> `PurchaseCreate.jsx`, `/purchase-edit/:id` -> `PurchaseCreate.jsx` (password-protected in-place edit), `/purchase-list` -> `PurchaseList.jsx`
  - `/purchase-return` -> `PurchaseReturn.jsx`, `/purchase-return-create` -> `PurchaseReturnCreate.jsx`, `/purchase-return-edit/:id` -> `PurchaseReturnCreate.jsx` (password-protected in-place edit), `/purchase-return-list` -> `PurchaseReturnList.jsx`
  - `/sale` -> `Sale.jsx`, `/sale-create` -> `SalesCreate.jsx`, `/sale-edit/:id` -> `SalesCreate.jsx` (password-protected in-place edit), `/sale-list` -> `SaleList.jsx`
  - `/sales-return` -> `SalesReturn.jsx`, `/sales-return-create` -> `SalesReturnCreate.jsx`, `/sales-return-edit/:id` -> `SalesReturnCreate.jsx` (password-protected in-place edit), `/sales-return-list` -> `SalesReturnList.jsx`
- **Setup & Registries:**
  - `/user-management`, `/user-create`, `/user-update/:id` *(Super Admin only in sidebar)*
  - `/role-permissions`, `/role-create`, `/role-update/:id` *(Super Admin only in sidebar)*
  - `/depot-management`, `/depot-create`, `/depot-update/:id` *(Super Admin only in sidebar)*
  - `/customer-list`, `/customer-create`, `/customer-update/:id`
  - `/supplier-list`, `/supplier-create`, `/supplier-edit/:id`
  - `/employee-portal`, `/employee-create`, `/employee-update/:id`
  - `/product-inventory`, `/products/create`, `/products/edit/:id`
  - `/loan-list`, `/loan-create`, `/loan-update/:id`
  - `/daily-transactions` -> `DailyTransactionList.jsx`
- **Analytics & Reports:**
  - `/product-report` -> `ProductReportSelection.jsx`
  - `/sales-purchase-analysis` -> `SalesPurchaseReport.jsx` (`CustomerProductPerformance`, `SupplierCustomerPerformance`, `DateWiseSalesReport` with optional `product_id` filter for Product-Wise Sales Report)
  - `/ledger-report` -> `LedgerSelect.jsx` (Unified Account Ledger selector for `customer` / `supplier` / `employee` / `loan` + Due Reports PDF generator)
  - `/ledger` -> `UniversalLedger.jsx`
- **Settings (Header gear icon shown for `admin` with `settings.view`):**
  - `/settings` -> `Settings.jsx` (`DepotSettings`, plus password-unlocked `MonthlyYearlyProfit`, `PricingReport`, `CustomerProfitReport`)
- **Permissions (Super Admin only, bottom of sidebar):**
  - `/permissions/roles` -> `RolePermissionsPage.jsx`
  - `/permissions/depots` -> `DepotPermissionsPage.jsx` (`Basic ৳8,000` / `Medium ৳12,000` / `Full ERP ৳16,000`)

---

## Installation, Development & Deployment

### Requirements
- PHP `^8.2`, Composer, Node.js & NPM, MySQL, Git

### Setup
```bash
git clone <repository-url>
cd depot_inventory
composer install
npm install
cp .env.example .env
php artisan key:generate
```

Configure `.env` (update `APP_URL`, `DB_*`, and Sanctum stateful domains if needed):
```env
APP_NAME=Laravel
APP_URL=http://depot_inventory.test

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=depot_inventory
DB_USERNAME=root
DB_PASSWORD=

SESSION_DRIVER=database
SESSION_LIFETIME=30
SESSION_EXPIRE_ON_CLOSE=false
SANCTUM_STATEFUL_DOMAINS=localhost,localhost:3000,127.0.0.1,127.0.0.1:8000,depot_inventory.test
CACHE_STORE=database
QUEUE_CONNECTION=database
```

Run migrations & seeders:
```bash
php artisan migrate
php artisan db:seed
```
*(Note: Check [DatabaseSeeder.php](database/seeders/DatabaseSeeder.php); `SuperAdminSeeder` is currently commented out and can be enabled or run directly if needed.)*

### Running Locally
```bash
# Option 1: Laravel + Queue + Pail + Vite concurrently (defined in composer.json)
composer run dev

# Option 2: Separate terminals
php artisan serve
npm run dev
```

For scheduled tasks (auto-deactivation & monthly salary generation), run the Laravel scheduler cron:
```bash
* * * * * cd /path-to-project && php artisan schedule:run >> /dev/null 2>&1
```

### Production Build & cPanel/VPS Deployment
```bash
composer install --no-dev --optimize-autoloader
npm install
npm run build
php artisan migrate --force
php artisan storage:link
```
Point the web server document root to `/public` and update `axios.defaults.baseURL` in `resources/js/Login.jsx` if deploying under a new domain.

---

## Known Gaps, Unused Scaffolding & Upgrade Notes

When upgrading or refactoring this codebase, keep these verified details in mind:

1. **Dynamic `baseURL` in `Login.jsx`:**
   - [resources/js/Login.jsx](resources/js/Login.jsx) now uses `axios.defaults.baseURL = window.location.origin;` (no hardcoded domain).
2. **Vite Entrypoints (`vite.config.js`):**
   - [vite.config.js](vite.config.js#L9) only lists `input: ['resources/js/app.jsx']`, while `login.blade.php` loads `@vite(['resources/css/app.css', 'resources/js/Login.jsx'])`. Ensure `resources/js/Login.jsx` and `resources/css/app.css` are added to `vite.config.js` `input` before running production `npm run build`.
3. **Orphaned API Routes (`routes/api.php`):**
   - `GET /api/loan-payment-invoice/{id}` -> `LoanController@paymentInvoice` (method does not exist in `LoanController`).
   - `GET /api/purchase-invoice-view/{id}` -> `PurchaseController@invoice` (method does not exist in `PurchaseController`).
4. **Unused PDF Microservice / Config:**
   - `resources/js/pdf-service/` (`server.js` is empty, `pdfService.js` posts to unimplemented `/api/purchase-invoice/{id}/pdf`) and `config/pdf.php` (Browsershot paths) are leftover scaffolding. Active PDF rendering uses `barryvdh/laravel-dompdf`.
5. **Unused Database Scaffolding:**
   - `users` table includes Fortify-style `two_factor_*` columns (`2025_10_17_113214_add_two_factor_columns_to_users_table.php`) — 2FA logic is not implemented yet.
   - `mail_logs` table + `App\Models\MailLog` exist (`2025_10_19_194019_create_mail_logs_table.php`) — email dispatch/logging is not implemented yet.
6. **Depot Access Consistency in `SalePurchaseReportController`:**
   - Unlike other controllers that enforce `DepotAccessTrait::validateDepotAccess()`, `SalePurchaseReportController` reads `$request->get('depot_id') ?? session('depot_id') ?? auth()->user()->depot_id`. Adding `DepotAccessTrait` validation here is recommended for strict cross-depot security.
7. **Ledger Formula Consistency:**
   - `LedgerController::dueReport()` and `LedgerController::fetchLedgerData()` have minor sign-convention differences for `employee` and `loan` compared to `EmployeeController` / `LoanController` / `DashboardController` (documented above under [Ledger Accounting Conventions](#ledger-accounting--reference-code-conventions)).
8. **Role Permissions Granularity:**
   - `RoleController` provides Role CRUD, but authorization is currently hardcoded against `role_id` (`1`, `2`, `3`) and role slugs (`super-admin`, `admin`, `manager`) rather than a dynamic permission matrix.
9. **Daily Cash Flow & Dashboard Sync Findings (Planned Upgrade):**
   - `DashboardController` stat cards and 7-day chart aggregate directly from ledger/return tables (manual `daily_transaction_flows` entries only appear in Today's Tables, and `loan_ledgers` debit/credit direction is reversed vs `daily_transaction_flows`).
   - `DailyTransactionController::store()`/`update()` blocks multiple manual entries with blank `reference_no` in the same category, lacks `role_id == 1` enforcement on `update()`/`destroy()`, and lacks a `type` filter in `DailyTransactionList.jsx` and auto-sync edit/delete locking.
   - `LoanController::loanUpdate()` compares `$principal` against `$oldDebit` (principal + interest); `LoanController::destroyLedger()` does not delete `loan_creation` cash flow rows; `CustomerController`/`SupplierController` log adjustments as `expense`/`income` cash flow.
10. **Automated Tests:**
   - `tests/Feature/ExampleTest.php` and `tests/Unit/ExampleTest.php` currently contain only Laravel's default boilerplate tests (`ExampleTest`). Adding Feature tests for sales/purchase/ledger transactions is recommended before major upgrades.

---

## Recent Updates (December 2026)

- **Complete Bilingual (English / বাংলা) Coverage:**
  - Connected `LanguageContext` (`lang === 'bn'` & `t(...)`) across `app.jsx` sidebar groups/items, `Dashboard`, `SuperAdminDashboard`, all lists (`CustomerList`, `SupplierList`, `ProductList`, `EmployeeList`, `LoanList`, `UserList`, `RoleList`, `DepotList`), all forms & vouchers (`ProductForm`, `CustomerForm`, `SupplierForm`, `EmployeeForm`, `LoanForm`, `UserForm`, `RoleForm`, `DepotForm`, `CustomerCollection`, `SupplierPayment`, `EmployeePayment`, `LoanPayment`, `DailyTransactionForm` with Bengali display maps for categories, banks, mobile banks & payment methods), trade & return screens (`Sale`, `SalesCreate`, `Purchase`, `PurchaseCreate`, `SalesReturn`, `SalesReturnCreate`, `PurchaseReturn`, `PurchaseReturnCreate`), reports (`LedgerSelect`, `DateWiseSalesReport`, `ProductReportSelection`, `PricingReport`, `MonthlyYearlyProfit`, `CustomerProfitReport`), `Settings`, `DepotSettings`, `RolePermissionsPage`, `DepotPermissionsPage`, `Table`, and `SweetAlert`.
  - Standardized report labels to `প্রোডাক্ট ভিত্তিক` / `ইনভয়েস ভিত্তিক` and dropdown prompts to `নির্ধারণ করুন`.
- **UI/UX Redesign & Light/Dark Theme Consistency:**
  - **`Login.jsx`:** Minimal split-screen gradient layout with live `EN / বাং` & Dark/Light theme toggles (`ThemeProvider` wrapped at root).
  - **`PurchaseCreate.jsx` & `SalesCreate.jsx`:** Unified sharp `tvx-card !rounded-md !shadow-none` layout with primary theme, theme-adaptive floating dropdowns, and bottom `Note (left) / Summary (right)` workspace.
  - **`PurchaseReturnCreate.jsx` & `SalesReturnCreate.jsx`:** Matching unified layout with a negative/red theme and balanced responsive label sizing.
  - **`Table.jsx`:** Compact sharp `6px` design, bilingual labels/pagination, and icon-free compact mobile card view.
  - **`SweetAlert.jsx`:** Theme-aware compact modal (`360px`), responsive typography, hover button transitions, and automatic Bengali/English defaults.
  - **Floating Theme-Aware Dropdowns:** Added `menuPortalTarget={document.body}`, `menuPosition="fixed"`, and CSS variable styling to `react-select` fields across reports (`LedgerSelect`, `DateWiseSalesReport`, `CustomerProductPerformance`, `SupplierCustomerPerformance`, `PricingReport`, `CustomerProfitReport`, `ProductReportSelection`) and trade/return forms.
- **Persistent Sidebar Active State (`Sidebar.jsx`):**
  - Added `CHILD_ROUTE_MAP` and `isItemActive()` so parent sidebar items remain highlighted and expanded across all child create, list, edit, and update routes.
- **Zero-Package Page & Auth Transitions (`index.css`, `app.jsx`, `Login.jsx`):**
  - Added 8 PowerPoint-style CSS route transitions (`0.54s–0.65s`) mapped per sidebar route, plus a lighter route loader (`220ms`, `backdrop-blur-[1px]`).
  - Added colorful theme-matched login sweep with a staggered Welcome Screen (Depot Name, Owner Name, Email) and a curtain reveal on dashboard entry.
  - Added a logout shatter/collapse animation (`auth-logout-break`) paired with the login page dropping in from the top (`auth-login-drop-in`).
- **Authentication & Idle Timeout Hardening (`CheckDashboardAccess.php`, `.env`, `app.jsx`):**
  - Enforced actual 30-minute server-side idle timeout using `last_activity_at_ts` (excluding `/api/checkStatus` background pings).
  - Configured `SESSION_LIFETIME=30` and `SANCTUM_STATEFUL_DOMAINS` in `.env`, and guarded axios `401` interceptor against `/api/logout` and `/api/checkPass`.

---

## License

Developed by Mustafizur Rahman for business and operational depot management purposes.
