# Depot Inventory Management System (Torvexpos ERP)

A full-stack **Multi-Depot Inventory, Sales, Purchase, Payroll, Loan, Dual-Flow Cash/Bank Accounting, Party Performance, and Executive Analytics System** built with **Laravel 12** (REST API + Blade/mPDF) and **React 19** (Vite SPA).

Designed for multi-branch/multi-depot distribution businesses, it enables a centralized **Super Admin** to govern multiple independent depots (including SaaS package subscriptions & prepaid renewals) while enforcing **strict depot-based data isolation** (`depot_id`) and **granular `Role ∩ Depot` permissions** for depot-level **Admins** and **Managers**.

> **Note for Developers & AI Assistants:** This `README.md` documents the **actual verified codebase** (`65` migrations, `48` tables, `37` Eloquent models, `99` permissions across `14` flows, `26` mPDF Blade templates, full REST API & SPA route map, unified depot-perspective ledger conventions, security hardening, and deployment steps).

---

## Table of Contents

1. [Core Architecture & Tech Stack](#core-architecture--tech-stack)
2. [Multi-Depot Isolation, RBAC & SaaS Packages](#multi-depot-isolation-rbac--saas-packages)
3. [Authentication, Security & Session Lifecycle](#authentication-security--session-lifecycle)
4. [Implemented Business Modules & Workflows](#implemented-business-modules--workflows)
5. [Database Schema & Performance Indexing](#database-schema--performance-indexing)
6. [Ledger Accounting & Reference Code Conventions](#ledger-accounting--reference-code-conventions)
7. [Automated Background Jobs & Artisan Commands](#automated-background-jobs--artisan-commands)
8. [Reporting & PDF Generation (23 mPDF Blade Templates)](#reporting--pdf-generation-23-mpdf-blade-templates)
9. [API Endpoint Map (`routes/api.php` & `routes/web.php`)](#api-endpoint-map)
10. [Frontend SPA Structure & Routes (`resources/js/`)](#frontend-spa-structure--routes)
11. [Installation, Development, Docker & Production Deployment](#installation-development-docker--production-deployment)
12. [Security Hardening & Production Checklist](#security-hardening--production-checklist)
13. [Remaining Known Notes & Unused Scaffolding](#remaining-known-notes--unused-scaffolding)
14. [Recent Major Updates (December 2026)](#recent-major-updates-december-2026)

---

## Core Architecture & Tech Stack

```text
┌───────────────────────────────────────────────────────────────────────┐
│                      React 19 + Vite 7 SPA (JSX)                      │
│  Entry: resources/views/login.blade.php -> resources/js/Login.jsx     │
│         resources/views/home.blade.php  -> resources/js/app.jsx       │
│  Libs:  React Router 7, Tailwind CSS 4, Recharts 3, Axios, SweetAlert2│
│         React Pro Sidebar, React Select, React Idle Timer, Lucide     │
│  Ctx:   LanguageContext (EN/বাংলা), ThemeContext (Light/Dark),         │
│         PermissionContext (fail-closed server-verified RBAC)          │
└──────────────────────────────┬────────────────────────────────────────┘
                               │ Stateful Cookie/CSRF (Sanctum) + JSON/PDF/XLSX
                               ▼
┌───────────────────────────────────────────────────────────────────────┐
│                       Laravel 12 Backend (PHP ^8.2)                   │
│  Middleware: auth:sanctum, check.dashboard, permission:*, throttle:*  │
│  Traits:     DepotAccessTrait, ReferenceNumberGenerator               │
│  Support:    DepotPackageCatalog, PdfGenerator, ProfitSummary,        │
│              BalanceSignFormatter, EmployeePayrollCalculator          │
│  Services:   AccountingVoucherService, LoanScheduleService,           │
│              LoanLifecycleService, LoanSurvivalService                │
│  PDF Engine: mpdf/mpdf v8.3 (26 Blade views, EN/BN Kalpurush support) │
│  Excel I/O:  maatwebsite/excel (formula-safe Export / allowlisted Imp)│
│  Backups:    spatie/laravel-backup + Google Drive Flysystem adapter   │
│  Scheduler:  bootstrap/app.php & routes/console.php                   │
└──────────────────────────────┬────────────────────────────────────────┘
                               │ Eloquent ORM ($fillable) + DB::transaction + lockForUpdate()
                               ▼
┌───────────────────────────────────────────────────────────────────────┐
│                MySQL Database (65 Migrations / 48 Tables)             │
└───────────────────────────────────────────────────────────────────────┘
```

### Verified Package Versions
- **Backend (`composer.json`):** `php: ^8.2`, `laravel/framework: ^12.0`, `laravel/sanctum: ^4.0`, `laravel/tinker: ^2.10.1`, `maatwebsite/excel: ^3.1`, `masbug/flysystem-google-drive-ext: ^2.5`, `mpdf/mpdf: *` (`v8.3.2` in lock), `spatie/laravel-backup: ^9.3`
- **Dev Backend:** `fakerphp/faker: ^1.23`, `laravel/pail: ^1.2.2`, `laravel/pint: ^1.24`, `laravel/sail: ^1.41`, `mockery/mockery: ^1.6`, `nunomaduro/collision: ^8.6`, `phpunit/phpunit: ^11.5.3`
- **Frontend (`package.json`):** `react: ^19.2.0`, `react-dom: ^19.2.0`, `react-router-dom: ^7.11.0`, `vite: ^7.1.12`, `@tailwindcss/vite: ^4.3.1`, `@vitejs/plugin-react: ^5.1.0`, `axios: ^1.13.2`, `framer-motion: ^15.0.4`, `recharts: ^3.6.0`, `lucide-react: ^0.548.0`, `react-icons: ^5.5.0`, `react-pro-sidebar: ^1.1.0`, `react-select: ^5.10.2`, `react-idle-timer: ^5.7.2`, `react-spinners: ^0.17.0`, `react-loader-spinner: ^8.0.0`, `sweetalert2: ^11.26.21`, `sweetalert2-react-content: ^5.1.1`, `number-to-words: ^1.2.4`, `puppeteer: ^25.2.1` (unused legacy)

### Core Support & Utility Files
- **Backend (`app/Support/`):**
  - `DepotPackageCatalog.php` — 14 flows, `Half Inventory` / `Full ERP` / `Custom` package pricing, permission syncing, expiry breakdown, invoice number generator.
  - `PdfGenerator.php` — centralized mPDF renderer with Bengali font (`kalpurush`) support, `$t`/`$tv`/`$d`/`$n`/`$bnNum` helpers, `<div class="page-break-chunk">` chunked HTML rendering, high `pcre.backtrack_limit`, filename sanitization, and `'whitelistStreamWrappers' => []` SSRF/file-read protection.
  - `ProfitSummary.php` — single source of truth for real-time P&L (`gross_sales`, `invoice_discounts`, `sales_returns`, `net_sales`, `net_cogs` incl. `free_quantity`, `gross_profit`, `fixed_costs`, `variable_costs`, `operating_expenses`, `loan_interest_cost`, `total_expenses`, `net_profit`, `net_margin_pct`).
- **Frontend (`resources/js/utils/` & `context/`):**
  - `security.js` — `escapeHtml`, `sanitizePhone`, `isSafeSlug`, `isSafeInternalPath`.
  - `subscriptionDate.js` — shared prepaid subscription date/duration helpers.
  - `LanguageContext.jsx` — full EN/বাংলা (`torvexpos_lang` cookie + `t()`).
  - `ThemeContext.jsx` — Light/Dark mode via `[data-theme="dark"]` attribute.

---

## Multi-Depot Isolation, RBAC & SaaS Packages

Every operational table carries a `depot_id` foreign key referencing `depots.id`. Cross-depot access is strictly blocked via `DepotAccessTrait` (`validateDepotAccess()`, `filterByDepot()`).

### System Roles (`roles` table, IDs `1`, `2`, `3` protected from deletion/rename/deactivation)
1. **Super Admin (`role_id = 1`, `super-admin`)**
   - Global cross-depot access with depot filters across lists & reports.
   - Manages **Depots**, **Users**, **Roles**, **Granular Role/Depot Permissions**, **SaaS Prepaid Renewals**, contract expiry dates, and subscription payment memos.
   - Views current user passwords in `UserForm.jsx` (stored via `password_encrypted`; protected by step-up password confirmation).
   - Cannot delete/demote/deactivate the last active Super Admin account.
2. **Admin (`role_id = 2`, `admin`)**
   - Strictly scoped to `auth()->user()->depot_id`.
   - Accesses enabled modules per `Role ∩ Depot`, including Settings & Executive Analytics (if granted profit/margin permissions).
   - URL basename is scoped to `/{depot_username}/dashboard`.
3. **Manager (`role_id = 3`, `manager`)**
   - Allowed dashboard login via `CheckDashboardAccess`.
   - Strictly scoped to `auth()->user()->depot_id` and granular `Role ∩ Depot` permissions.
   - Can access `/dashboard` when granted **any** of the 7 dashboard section permissions (rendering only the permitted sections).
   - `Table.jsx` renders action buttons purely based on passed permission-gated props (`onEdit`, `onDelete`, `extraActions`).

### Dynamic Multi-Depot RBAC (`Role ∩ Depot`)
- **Formula:** `Effective Access = (Depot Feature Enabled?) AND (Role Permission Granted?)` — `Super Admin` always has full access.
- **Database Tables:**
  - `permissions` (`id`, `name`, `module`, `label`) — **99 granular permissions** seeded via `PermissionSeeder` (including `loans.settle_renew`, `loans.performance`, `employees.performance`).
  - `role_permissions` (`role_id`, `permission_id`) — per-role assignments (edited via `RoleList` → Permissions button → `/permissions/roles/:roleId`).
  - `depot_permissions` (`depot_id`, `permission_id`, `is_enabled`) — per-depot toggles & granular matrix (edited via `DepotList` → Permissions button → `/permissions/depots/:depotId`).
  - `depot_subscriptions` (`depot_id`, `package_key`, `yearly_price`, `start_date`, `expiry_date`, `paid_amount`, `advance_months`, `is_active_subscription`).
  - `depot_subscription_payments` (`depot_id`, `invoice_no`, `type`, `package_key`, `monthly_price`, `payment_method`, `amount`, `months_covered`, `days_covered`, `payment_date`, `previous_expiry_date`, `new_expiry_date`, `note`, `created_by`).
- **14 Permission Flows (`DepotPackageCatalog::FLOWS`):**
  `dashboard` (7 section permissions), `customers` (incl. `customers.performance`), `suppliers` (incl. `suppliers.performance`), `products`, `sales` (split `sales.create` / `sales.view`), `sales_return` (split create/view), `purchase` (split create/view), `purchase_return` (split create/view), `employees`, `loans`, `daily_transaction`, `reports`, `sales_purchase_reports`, `settings_data`.
- **Package Tiers (`DepotPackageCatalog::PACKAGES`):**
  - **Half Inventory — ৳1,000/month (৳12,000/year):** `dashboard`, `customers`, `suppliers`, `products`, `sales`, `sales_return`, `purchase`, `purchase_return`, `sales_purchase_reports`.
  - **Full ERP — ৳1,250/month (৳15,000/year):** All 14 flows (adds `employees`, `loans`, `daily_transaction`, `reports`, `settings_data`).
  - **Custom:** Granular per-depot toggle matrix using the shared `PermissionMatrix.jsx` component (synced identically between `DepotPermissionsPage.jsx` and `RolePermissionsPage.jsx`).
- **Enforcement:**
  - Backend: `App\Http\Middleware\CheckPermission` (alias `permission`, **fails closed** with `403` on missing/unknown/disabled permissions).
  - Frontend: `PermissionContext.jsx` (**fails closed**: initializes `isSuperAdmin = false`, resets state on error, `<ProtectedRoute>` waits for `loaded`).

---

## Authentication, Security & Session Lifecycle

1. **Stateful Sanctum SPA Auth (`AuthController` + `config/sanctum.php`):**
   - `Login.jsx` fetches `/sanctum/csrf-cookie` then posts to `POST /api/login` (`throttle:login`: 5/min per email+IP, 25/min per IP).
   - Validates active user (`status = 1`), active role (`roles.is_active`), active depot (`depot->status = 1`), valid subscription expiry, and allowed role before calling `$request->session()->regenerate()`.
   - Validates `depot.username` slug format (`/^[a-z0-9][a-z0-9_-]*$/`) and rejects reserved slugs (`login`, `logout`, `api`, `sanctum`, `dashboard`, `up`) to prevent open redirects.
2. **Middleware Guard (`CheckDashboardAccess`, alias `check.dashboard`):**
   - Protects both `web.php` (`/` and `/{any}`) and all authenticated `api.php` routes (no `/` bypass).
   - Enforces active user, active role, active depot, contract expiry auto-lock at midnight (`CONTRACT_EXPIRED`), and **30-minute server-side idle timeout** (`last_activity_at_ts`, ignoring passive `/api/checkStatus` pings).
3. **Client-Side Idle Timer & Cross-Tab Logout Sync (`app.jsx`):**
   - `useIdleTimer` logs out after 30 minutes of inactivity across tabs; `GET /api/checkStatus` polls every 60s.
   - `BroadcastChannel('app-auth')` + `localStorage` signal sync logout across tabs.
4. **Step-Up Password Verification:**
   - `POST /api/checkPass` (`throttle:password-check`: 5/min per user+IP) unlocks sensitive UI sections (`Settings`, `DepotSettings`, product/role edits, Excel I/O).
   - `Controller::requireSuperAdminPassword()` rate-limits Super Admin confirmations (5 failed attempts / 60s → `429`) and reads `admin_password` from the request body (JSON/POST), with legacy `X-Admin-Password` header fallback.
5. **Security Protections Built In:**
   - All **31 Eloquent models** use explicit `$fillable` allowlists (zero `$guarded = []`).
   - All transactional mutations (`Sales`, `Purchases`, `Returns`, `Payments`, `Adjustments`, `Salary`, `Loans`) run inside `DB::transaction()` with sorted `lockForUpdate()` and server-side total/discount/due recalculation.
   - `ledger_report.blade.php` escapes particulars and `PdfGenerator.php` sets `'whitelistStreamWrappers' => []` to block mPDF SSRF / local file read.
   - `GenericListExport` blocks Excel/CSV formula injection (`WithCustomValueBinder` + leading quote neutralization) and strips secrets/restricted prices.
   - `GenericListImport` enforces strict per-entity column allowlists, depot-scoped `supplier_id`, chunking (`200`), max row cap (`5,000`), and blocks generic import for `users`/`roles`/`depots`.
   - `escapeHtml`, `sanitizePhone`, `isSafeSlug`, and `isSafeInternalPath` guard SweetAlert HTML, `tel:` links, and redirects.
   - `public/.htaccess` sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and HTTPS `HSTS`.

---

## Implemented Business Modules & Workflows

### 1. Super Admin SaaS Control Center & Depot Management (`SuperAdminDashboardController`, `GeneralController`)
- Atomic depot creation (`POST /api/depot-store`) creating `Depot`, initial `Admin` user, `DepotSubscription`, opening `DepotSubscriptionPayment`, and syncing `depot_permissions`.
- Prepaid renewal (`POST /api/super-admin/depots/{depotId}/renew`), payment history, manual contract date overrides, and printable **Subscription Memo PDF** (`subscription_memo.blade.php`).
- Depot deletion disabled (`403`); supports **Toggle Status** (toggles **all** users of that depot and purges DB sessions on deactivation) and **Scheduled Deactivation** (`deactivation_scheduled_at`).
- Depot Admins update own profile via `Settings -> Depot Settings`.
- Permissions moved from standalone sidebar items into inline **Permissions** buttons on `DepotList` and `RoleList` (with active sidebar highlighting preserved on `/permissions/depots/:depotId` and `/permissions/roles/:roleId`).

### 2. User & Role Management (`UserController`, `RoleController`)
- Full CRUD requiring Super Admin password confirmation once per action (no double prompts).
- Deactivating a user or changing their password purges their active DB session rows.
- System roles (`1`, `2`, `3`) are protected from rename/deactivation/deletion; reserved `super-admin` name variants are blocked.
- Super Admin password viewing (`current_password` from `password_encrypted`) is preserved by owner choice (see [Security Checklist](#security-hardening--production-checklist)).

### 3. Product & Dual-Unit Inventory Management (`ProductController`, `ProductForm`, `ProductList`)
- Dual-unit tracking (`stock_in_pcs`, `pcs_per_carton`, `big_unit_name`, `small_unit_name`, buy/sale prices for both units).
- Auto product code (`generateProductCode()`), low-stock threshold alerts, deletion blocked if `stock_in_pcs > 0`.
- Server-side price visibility enforced unconditionally (`products.view_buy_price`, `products.view_sale_price`), plus `stock-price-list` PDF and product Excel export respect pricing permissions.
- `PricingReport.jsx` supports single-supplier OR optional **All Suppliers** grouped mode (`1. Supplier`, `2. Supplier`, ...).

### 4. Purchase, Sale & Returns (`PurchaseController`, `SalesController`)
- **Split Create / View Permissions:** `Sale.jsx`, `Purchase.jsx`, `SalesReturn.jsx`, and `PurchaseReturn.jsx` independently gate creation cards (`*.create`) and list buttons (`*.view`).
- **Sales By / Approved By:** Supports selecting either a **Depot User** or **Employee** in `SalesCreate` & `PurchaseCreate` (and Cash Received By / Paid By in `CustomerCollection` & `SupplierPayment`).
- **Automated Customer-Wise Last-Invoice Pricing:** `SalesController::salesCreate()` returns each customer's exact last carton price per product (`• Last Price` badge, editable, discounts reset to `0`).
- **Employee Product Sale as Advance:** `sales.employee_id` enables selling products to active depot employees; invoice total atomically debits `EmployeePayment` + `EmployeeLedger` as an `advance`. `SalesController::update()` preserves employee-vs-customer ledger integrity.
- **Invoice-Based Sales Return (`RI`):** Enforces `distinct` `sale_item_id`, verifies `sale.customer_id === customer_id`, derives refund `unit_price` strictly from the locked `SalesItem`, and prevents over-returns.
- **Server-Side Totals & Stock Locking:** All `store`/`update` methods ignore spoofed `invoice_no`, `approved_by`, `returned_by`, validate non-negative quantities/bonus/free/prices/discounts, recalculate totals server-side, and lock products in sorted ID order to prevent deadlocks and negative stock.

### 5. Customer & Supplier Accounts + Printable List PDFs (`CustomerController`, `SupplierController`)
- Full CRUD with optional `email` across Customers, Suppliers, Employees (required only on Users & Depots).
- Collections/Payments (`CL`/`SL`) & Adjustments (`adjustment`), strictly separated (`customer_collection` always posts `payment` credit).
- Direct deletion of invoice/return ledger rows (`Sale`, `Sales Return`, `purchase`, `return`) is blocked (`422`); only reversible payment/adjustment rows can be deleted inside `DB::transaction()`.
- **Printable List PDFs:** `Print PDF` button on both `CustomerList.jsx` and `SupplierList.jsx` opens `/api/customer-list-pdf` / `/api/supplier-list-pdf` (`party_list.blade.php`) with columns `SL | Organization/Company Name | Owner/Agent Name | Contact | Address`, respecting active search & depot filters.

### 6. Customer & Supplier 360° Performance & Speed Analytics (`PartyPerformanceController`)
- **Zero extra sidebar clutter:** Integrated inside `CustomerList.jsx` & `SupplierList.jsx` via **`List | Overview`** tabs plus a `BarChart3` row button opening dedicated Single View pages (`/customer-performance/:id`, `/supplier-performance/:id`).
- **Gated by dedicated permissions:** `customers.performance` and `suppliers.performance` (summary endpoint strictly blocked when denied; zero financial leak in network calls).
- **Layer 1 (`List` tab):** Compact `Due & Status` column (`৳ / TK`, `অগ্রিম / Advance` when negative, colored status badge, days since last payment).
- **Layer 2 (`Overview` tab):** `Weekly (7d) | Monthly | Half-Yearly | Yearly`, 4 plain-language KPI cards, clickable **"Needs Attention"** filter, **"Follow Up First"** vs **"Best & Regular"** action boards, Recharts Bar trend chart, filter chips (`All`, `High Due`, `Slow`, `Watch`, `Fast/Clear`, `Inactive`), and ranked comparison table.
- **Layer 3 (`Single View` page):** 1-line plain-language verdict box, quick actions (`Call`, `Collect/Pay`, `New Sale/Purchase`, `Ledger`, `Print`), `Weekly / Monthly / Half-Yearly / Yearly / Custom` date switcher, 4 KPI cards (Net Volume, Real Cash Paid/Collected separated from Discount/Gift, Closing Due & change, Avg Speed in days vs previous), invoice/payment rhythm strip, Bar & Line charts, and 3 tabs (`Period Breakdown`, `Invoices & Payments`, `Top Products`).
- **Default Speed Thresholds:** `≤ 15 days` = Fast/Good (green), `16–30 days` = Watch/Normal (yellow), `30+ days` or `30+ days without payment` = Slow/Overdue (red), `90+ days idle & clear` = Inactive (gray). Includes inline invoice payments (`sales.paid_amount` / `purchases.paid_amount`) accurately in both totals and payment counts/gaps.

### 7. Employee, Attendance, TA/DA & Salary Memo (`EmployeeController`, `EmployeeAttendanceController`)
- Unified daily attendance (`EmployeeAttendance.jsx`, `/employee-attendance`) for all active employees (`full_day`, `half_day`, `absent`, `leave`; inactive employees skipped).
- **Mandatory Fridays & Attendance Formula (`daily_rate = round(salary / 30, 2)`):**
  - Tracks `employees.mandatory_fridays_per_month` (0–5). Extra Fridays worked add bonus; missed mandatory Fridays deduct; non-Friday `absent`/`half_day` deducts.
- **Salary & TA/DA Generation:** Single or bulk monthly generation with editable decimal **TA/DA amount & note** (`ta da generated` entry type), `lockForUpdate()` duplicate guard.
- **Salary Memo PDF (`employee_salary_memo.blade.php`):** Popup month selector directly from `EmployeeList.jsx` row Memo button (`/api/employee-salary-memo`). Borderless clean design (bordered payment history table), depot-accented handwritten Salary Status, basic/daily rate, attendance counts, TA/DA, calculations, payments/advances history, and final reconciliation.
- **`updateSalary()` Sign Safety:** Preserves `credit` sign for `salary generated` / `ta da generated` and `debit` sign for cash payments/advances; blocks switching between generated accruals and cash payments.

### 8. Loan Management (`LoanController`, `Loan`)
- Tracks `bank` and `private_investor` loans (`flat` or `reducing` EMI).
- Opening `private_investor` balance starts at `principal_amount` only (monthly interest accrued separately via single/bulk generators with duplicate `Y-m` guard).
- `loanUpdate()` updates the opening ledger row directly (no duplicate adjustment row) and blocks moving a loan across depots once payments exist.
- `storePayment()` / `updatePayment()` use `lockForUpdate()` + fresh SQL `SUM()`, block `'interest_increase'` spoofing/editing, and enforce `$totalAmount > 0`.
- `destroyLedger()` blocks deleting the opening principal row (`payment_id === null`).
- `loan_interest_cost` (`loan_payments.interest_paid` excluding `'interest_increase'`) feeds directly into `ProfitSummary`.

### 9. Dual-Flow Daily Cash / Bank / Mobile Bank & Contra Transfers (`DailyTransactionController`)
- Supports **3 distinct accounts** (`payment_method`: `cash`, `bank`, `mobile_bank`):
  - **Bank & Mobile Bank:** Cumulative ledger (`Opening + Inflow - Outflow`).
  - **Hand Cash:** Non-cumulative daily cash book (opening cash balance + daily cash flow reconciliation).
- **Opening Balances Setup:** Dedicated modal/endpoint (`GET/PUT /api/daily-transaction-opening-balances`) storing `opening_cash_balance`, `opening_bank_balance`, and `opening_mobile_bank_balance` on `depots` (one-time admin lock scoped strictly to `depot_permissions` for that depot only).
- **Contra Transfers (`POST /api/daily-transactions/contra-transfer`):** Cash ↔ Bank ↔ Mobile Bank recorded atomically with a shared `transfer_group_id` (`Contra In` / `Contra Out` badges). Excluded from overall Income/Expense totals while included in per-account closing balances.
- **Manual Independence:** `DailyTransactionFlow` stays completely independent from Loan/Employee/Customer/Supplier entries. Legacy `Bank Deposit` / `Bank Withdraw` are removed from selectable dropdowns.

### 10. Executive Analytics & Real-Time P&L (`ExecutiveAnalyticsController`, `ProfitSummary`)
- Embedded inside password-protected **`Settings.jsx`** (`GET /api/executive-analytics`, gated by `reports.monthly_profit|reports.profit_margin`).
- Displays real-time P&L (Gross Sales, Discounts, Returns, Net Sales, Net COGS incl. `free_quantity`, Gross Profit, Fixed vs Variable OPEX excluding non-OPEX legacy/contra categories, Loan Interest Cost, Net Profit & Margin %), Working Capital / Liquid Balances, DSO/DPO, Burn Rate, Top 5 Profitable Products, MoM Bar/Pie charts, Traffic-Light health status, and smart alerts.

### 11. Depot Operational Dashboard & 7 Section Permissions (`DashboardController`, `NotificationController`)
- Upgraded operational view with fluid desktop/mobile typography (`auto-fit` `minmax()`, `clamp()`), live Cash/Bank/MFS balances, Today's Dues/Work summary, live per-employee **Today's Attendance table** (`name`, `designation`, `status`), KPIs, charts, insights, and interactive notifications.
- Controlled individually via **7 permissions** (in both Role & Depot matrices): `dashboard.view`, `dashboard.live_balances`, `dashboard.today_dues_summary`, `dashboard.income_expense_kpis`, `dashboard.charts`, `dashboard.insights`, `notifications.view`.
- Bounded `date` caching (max 2-year window, caches recent 90 days) prevents cache-key exhaustion DoS.

### 12. Bulk Excel Import / Export (`ListImportExportController`)
- Exports `.xlsx` backups with formula neutralization and secret/restricted-price exclusion (`GenericListExport`).
- Imports `.xlsx`/`.xls` (`customers`, `suppliers`, `products`, `employees`, `loans`) with allowlisted columns, depot-scoped `supplier_id`, chunking (`200`), and `5,000`-row cap (`GenericListImport`). Generic import for `users`/`roles`/`depots` is disabled (`403`).

---

## Database Schema & Performance Indexing

**49 migrations** produce **34 tables**, with **all 31 Eloquent models** enforcing explicit `$fillable` allowlists (zero `$guarded = []`).

Key additions beyond the base schema:
- `users`: `password_encrypted` (nullable encrypted copy for Super Admin view; hidden in `$hidden`), `two_factor_*` (hidden in `$hidden`).
- `depots`: `opening_bank_balance`, `opening_mobile_bank_balance`, `opening_cash_balance`.
- `sales`: `employee_id` (nullable FK for employee product-sale advances).
- `employees`: `mandatory_fridays_per_month` (0–5).
- `employee_payments`: added `'ta da generated'` payment type.
- `daily_transaction_flows`: `payment_method` (`cash`, `bank`, `mobile_bank`), `transfer_group_id` (nullable string for Contra pairs).
- `permissions`, `role_permissions`, `depot_permissions` (**96 permissions** / **14 flows**).
- `depot_subscriptions` (billing fields) & `depot_subscription_payments` (invoice/memo fields).
- **26 Composite B-Tree Performance Indexes** (`2026_12_29_150000_add_performance_indexes_for_reports.php`) across 17 tables paired with sargable `where()` / `whereBetween()` queries across report, analytics, dashboard, and attendance controllers.

---

## Ledger Accounting & Reference Code Conventions

Format (`ReferenceNumberGenerator`): `<2-digit depot_id><TYPE_CHAR><YY><MM><6-digit serial>` (with `lockForUpdate()`).

| Prefix | Entity / Document |
| :--- | :--- |
| `PI` / `SI` | Purchase Invoice (`purchases.invoice_no`) / Sales Invoice (`sales.invoice_no`) |
| `RI` | Purchase Return (`purchase_returns`) & Sales Return (`sales_returns`) |
| `CL` / `SL` | Customer Ledger (`customer_ledgers`) / Supplier Ledger (`supplier_ledgers`) |
| `EA` | Employee Daily Attendance Accrual (`employee_ledgers`) |
| `ES` / `EB` | Employee Salary / Payment (`ES`) & Bonus (`EB`) |
| `LP` / `I` / `LI` | Loan Principal/Payment (`LP`), Single Investor Interest (`I`), Bulk Interest (`LI`) |

### Debit / Credit Sign Conventions
- **Customer (`customer_ledgers`):** `debit` = Sale total / Adjustment; `credit` = Inline paid / Collection / Sales Return. Due = `SUM(debit) - SUM(credit)` (negative = **Advance**).
- **Supplier (`supplier_ledgers`):** `credit` = Purchase total / Adjustment; `debit` = Inline paid / Payment / Purchase Return. Due = `SUM(credit) - SUM(debit)` (negative = **Advance**).
- **Employee (`employee_ledgers`):** `credit` = Generated Salary / TA-DA / Bonus; `debit` = Salary Paid / Advance / Product Sale Advance. Balance = `credit - debit` (positive = owed to employee).
- **Loan (`loan_ledgers`):** `debit` = Opening Loan Payable / Generated Monthly Interest (`interest_increase`); `credit` = Repayment.
  - **`LoanController` (`loanList`, `ledgerShow`, `storePayment`):** `balance = SUM(debit) - SUM(credit)` (positive = remaining payable due).
  - **`LedgerController` (`print`, `dueReport` for `loan`):** `balance = SUM(credit) - SUM(debit)` (negative = remaining payable due, accumulated into `$totalPayable` as `abs($balance)`).

---

## Automated Background Jobs & Artisan Commands

| Command / Closure | Schedule | Location | Behavior |
| :--- | :--- | :--- | :--- |
| Scheduled User Deactivation | `everyMinute()` | `bootstrap/app.php` & `routes/console.php` | Sets `status = 0` where `deactivation_scheduled_at <= now()`. |
| Scheduled Depot Deactivation | `everyMinute()` | `bootstrap/app.php` | Sets `status = 0` for depots where `deactivation_scheduled_at <= now()`. |
| `backup:run --only-db` | `dailyAt('00:00')` | `routes/console.php` | Encrypted DB backup to Google Drive (`spatie/laravel-backup`). |
| `backup:clean` | `dailyAt('00:30')` | `routes/console.php` | Cleans expired backup archives per retention policy. |
| `employees:generate-salaries` | Disabled (manual) | `GenerateEmployeeSalaries.php` | Commented out in `routes/console.php` so TA/DA & attendance are reviewed manually first. |
| `notifications:generate` | Manual / Dashboard | `GenerateNotifications.php` | Evaluates triggers across depots and upserts unread notifications. |

---

## Reporting & PDF Generation (26 mPDF Blade Templates)

All PDFs render server-side using **`mpdf/mpdf`** (`App\Support\PdfGenerator`) with English/Bengali (`kalpurush`) support, depot accent colors, base64 logos, and `'whitelistStreamWrappers' => []`:

| Template (`resources/views/pdf/...`) | Controller Method | Report / Document |
| :--- | :--- | :--- |
| `sales_invoice.blade.php` | `SalesController@downloadPdf` | Sales Invoice PDF |
| `sales_return_invoice.blade.php` | `SalesController@returnDownloadPdf` | Sales Return Invoice PDF |
| `purchase_invoice.blade.php` | `PurchaseController@downloadPdf` | Purchase Invoice PDF |
| `purchase_return_invoice.blade.php` | `PurchaseController@returnDownloadPdf` | Purchase Return Invoice PDF |
| `product_report.blade.php` | `ProductController@productStockReport` | Stock & Pricing (`stock-summary`, `low-stock`, `non-moving`, `out-of-stock`, `stock-price-list`, `buy-price`, `sale-price`, `master-price-list`, `profit-margin`; optional all-suppliers grouped mode) |
| `product_movement_report.blade.php` | `ProductController@getProductMovementReport` | Chronological product stock ledger |
| `product_bonus_report.blade.php` | `ProductController@getBonusTrackingReport` | Purchase & sales free/bonus tracking |
| `product_damage_report.blade.php` | `ProductController@getDamageTrackingReport` | Damage/return summary |
| `product_performance_detailed.blade.php` | `ProductController@getPerformanceReport` (`product_wise`) | Product COGS, avg cost, net profit & returns |
| `supplier_performance_detailed.blade.php` | `ProductController@getPerformanceReport` (`supplier_wise`) | Supplier-wide profitability & customer breakdown |
| `customer_product_performance.blade.php` | `SalePurchaseReportController@customerProductPerformanceReport` | Customer + Product sales/returns (`Qty Ctn`, `Qty Pcs`, `Price Ctn`, `Price Pcs`, `Total`) |
| `supplier_customer_performance_report.blade.php` | `SalePurchaseReportController@supplierCustomerPerformanceReport` | Supplier + Customer cross-performance |
| `date_wise_sales_report.blade.php` | `SalePurchaseReportController@dateWiseSalesReport` | Date-range product-wise sales summary |
| `date_invoice_wise_sales_report.blade.php` | `SalePurchaseReportController@dateInvoiceWiseSalesReport` | Date-range invoice-wise sales list |
| `customer_profit_report.blade.php` | `SalePurchaseReportController@customerProfitReport` | Customer profit analysis (Settings → locked) |
| `monthly_yearly_profit_report.blade.php` | `LedgerController@monthlyYearlyProfitReport` | Fast `invoice` & `product` summary profit report + P&L reconciliation |
| `ledger_report.blade.php` | `LedgerController@print` | Universal Ledger (`customer`, `supplier`, `employee`, `loan`) — HTML-escaped |
| `due_report.blade.php` | `LedgerController@dueReport` | Entity-wise Due/Payable summary |
| `party_list.blade.php` | `CustomerController@printList` / `SupplierController@printList` | Printable Customer/Supplier Directory (`SL`, `Org/Company`, `Owner/Agent`, `Contact`, `Address`) |
| `employee_attendance_monthly_report.blade.php` | `EmployeeAttendanceController@monthlyReport` | A4 landscape monthly attendance matrix (`1..31`, `P`/`A`/`H`/`L`, Friday highlight) |
| `employee_salary_memo.blade.php` | `EmployeeController@salaryMemoPdf` | Monthly employee salary memo (borderless summary, bordered payment history, handwritten depot-colored status) |
| `daily_transaction_flow.blade.php` | `DailyTransactionController@report` | Daily Cash, Bank & Mobile Bank flow report (excl. contra from totals) |
| `subscription_memo.blade.php` | `SuperAdminDashboardController@memoPdf` | Super Admin SaaS subscription payment memo |

---

## API Endpoint Map

### Web Routes (`routes/web.php`)
- `GET /login` (`guest`) → `login.blade.php`
- `GET /`, `GET /{any}` (`auth`, `check.dashboard`, excluding `login|api|sanctum`) → `home.blade.php`

### Public API (`routes/api.php`)
- `POST /api/login` (`throttle:login`) → `AuthController@login`

### Protected API (`auth:sanctum` + `check.dashboard`)
- **Auth & Session:** `GET /api/user`, `GET /api/checkStatus`, `POST /api/checkPass` (`throttle:password-check`), `POST /api/logout`
- **Dashboard & Notifications:** `GET /api/dashboard`, `POST /api/notifications/mark-read`
- **Excel Import/Export:** `GET /api/export/{listType}`, `POST /api/import/{listType}`
- **Depots & Profile:** `GET /api/depot-list`, `GET /api/depot-show/{id}`, `POST /api/depot-store`, `PUT /api/depot-update/{id}`, `PUT /api/depot-toggle-status/{id}`, `PUT /api/depot-schedule-deactivation/{id}`, `GET /api/depot/profile`, `PUT /api/depot/profile/update`
- **Users & Roles:** CRUD `/api/user-*`, CRUD `/api/role-*`
- **Customers & Performance:** CRUD `/api/customer-*`, `GET /api/customer-list-pdf`, `POST /api/customer-ledger-collection`, `POST /api/customer-ledger-adjustment`, `GET /api/customer-ledger`, `GET /api/customer-ledger-show`, `GET /api/ledgerCustomer`, `GET /api/customer-balance`, `GET /api/customer-collection-details/{id}`, `POST /api/customer-collection-update/{id}`, `POST /api/customer-adjustment-update/{id}`, `DELETE /api/customer-ledger-delete/{id}`, `GET /api/customer-performance/summary`, `GET /api/customer-performance/overview`, `GET /api/customer-performance/{id}`
- **Suppliers & Performance:** CRUD `/api/supplier-*`, `GET /api/supplier-list-pdf`, `POST /api/supplier-ledger-payment`, `POST /api/supplier-ledger-adjustment`, `GET /api/supplier-ledger-show`, `GET /api/ledgerSupplier`, `GET /api/supplier-balance`, `GET /api/supplier-payment-details/{id}`, `POST /api/supplier-payment-update/{id}`, `POST /api/supplier-adjustment-update/{id}`, `DELETE /api/supplier-ledger-delete/{id}`, `GET /api/supplier-performance/summary`, `GET /api/supplier-performance/overview`, `GET /api/supplier-performance/{id}`
- **Products & Reports:** CRUD `/api/product-*` (`POST /api/product-update/{id}`), `GET /api/reports/product-price`, `GET /api/reports/product-movement`, `GET /api/reports/product-stock`, `GET /api/reports/bonus-tracking`, `GET /api/reports/damage-tracking`, `GET /api/reports/product-performance`
- **Employees, Attendance & Payroll:** CRUD `/api/employee-*`, `GET /api/employee-attendance`, `POST /api/employee-attendance-store`, `GET /api/employee-attendance-monthly-report`, `POST /api/single-employee-salary-generate`, `POST /api/all-employee-salary-generate`, `GET /api/employee-list-ledger`, `GET /api/employee-ledger-show`, `POST /api/employee-salary-pay`, `POST /api/employee-salary-update/{id}`, `DELETE /api/employee-ledger-delete/{id}`, `GET /api/employee-salary-details/{id}`, `GET /api/employee-current-balance/{id}`, `GET /api/employee-monthly-summary`, `GET /api/employee-salary-memo`
- **Loans:** `GET /api/loan-list`, `POST /api/loan-store`, `GET /api/loan-show/{id}`, `PUT /api/loan-update/{id}`, `DELETE /api/loan-delete/{id}`, `POST /api/private-loan-interest/{id}`, `POST /api/all-private-loan-interest`, `GET /api/loan-ledger-show`, `POST /api/loan-payment-store`, `POST /api/loan-payment-update/{id}`, `DELETE /api/loan-ledger-delete/{id}`, `GET /api/loan-payment-details/{id}`
- **Purchases & Purchase Returns:** `GET /api/purchase-list`, `GET /api/purchase-create`, `POST /api/purchase-store`, `GET /api/purchase-edit-data/{id}`, `PUT /api/purchase-update/{id}`, `GET /api/purchase-invoice-data/{id}`, `GET /api/purchase-invoice-pdf/{invoice_no}`, `GET /api/purchase-return-list`, `GET /api/purchase-return-create`, `POST /api/purchase-return-store`, `GET /api/purchase-return-edit-data/{id}`, `PUT /api/purchase-return-update/{id}`, `GET /api/purchase-return-invoice-data/{id}`, `GET /api/purchase-return-invoice-pdf/{invoice_no}`
- **Sales & Sales Returns:** `GET /api/sale-list`, `GET /api/sale-create`, `POST /api/sale-store`, `GET /api/sale-edit-data/{id}`, `PUT /api/sale-update/{id}`, `GET /api/sale-invoice-pdf/{invoice_no}`, `GET /api/sales-return-list`, `GET /api/sales-return-create`, `POST /api/sales-return-store`, `GET /api/sales-return-edit-data/{id}`, `PUT /api/sales-return-update/{id}`, `GET /api/sales-return-invoice-data/{id}`, `GET /api/sales-return-invoice-pdf/{invoice_no}`
- **Ledgers, Profit & Executive Analytics:** `GET /api/monthly-yearly-profit-report`, `GET /api/due-report/{type}`, `GET /api/ledger-print`, `GET /api/customer-product-performance-report`, `GET /api/supplier-customer-performance-report`, `GET /api/date-wise-product-sales-report`, `GET /api/date-invoice-wise-sales-report`, `GET /api/customer-profit-report`, `GET /api/executive-analytics`
- **Daily Transactions & Contra:** `GET /api/daily-transactions`, `POST /api/daily-transaction-income`, `POST /api/daily-transaction-expense`, `GET /api/daily-transaction/{id}`, `PUT /api/daily-transaction/{id}`, `DELETE /api/daily-transaction/{id}`, `GET /api/daily-transaction-report`, `GET /api/daily-transaction-opening-balances`, `PUT /api/daily-transaction-opening-balances`, `POST /api/daily-transactions/contra-transfer`
- **Dynamic RBAC Permissions:** `GET /api/permissions`, `GET /api/my-permissions`, `GET /api/role-permissions/{roleId}`, `POST /api/role-permissions/{roleId}`, `GET /api/depot-permissions/{depotId}`, `POST /api/depot-permissions/{depotId}`
- **Super Admin SaaS Dashboard & Billing:** `GET /api/super-admin/dashboard`, `POST /api/super-admin/depots/{depotId}/renew`, `GET /api/super-admin/depots/{depotId}/payments`, `PUT /api/super-admin/depots/{depotId}/subscription-dates`, `GET /api/super-admin/subscription-payments/{paymentId}/memo-pdf`

---

## Frontend SPA Structure & Routes

Main router: [resources/js/app.jsx](resources/js/app.jsx) (validated `basename = '/{depot_username}'` for depot users, `/` for Super Admin).

- **Dashboard:** `/dashboard` → `SuperAdminDashboard.jsx` (Super Admin SaaS Control Center) / `Dashboard.jsx` (Depot operational dashboard gated by 7 section permissions)
- **Accounting:**
  - `/customer-accounts`, `/dashboard/customer-payment/edit/:id` → `CustomerCollection.jsx`
  - `/supplier-accounts`, `/dashboard/supplier-payment/edit/:id` → `SupplierPayment.jsx`
  - `/employee-payment`, `/dashboard/employee-salary/edit/:id` → `EmployeePayment.jsx`
  - `/employee-attendance` → `EmployeeAttendance.jsx`
  - `/loan-payment`, `/dashboard/loan-payment/edit/:id` → `LoanPayment.jsx`
  - `/daily-transaction/create`, `/daily-transaction/:id` → `DailyTransactionForm.jsx`
  - `/daily-transactions` → `DailyTransactionList.jsx`
- **Sales & Purchase:**
  - `/purchase`, `/purchase-create`, `/purchase-edit/:id`, `/purchase-list`
  - `/purchase-return`, `/purchase-return-create`, `/purchase-return-edit/:id`, `/purchase-return-list`
  - `/sale`, `/sale-create`, `/sale-edit/:id`, `/sale-list`
  - `/sales-return`, `/sales-return-create`, `/sales-return-edit/:id`, `/sales-return-list`
- **Setup & Registries:**
  - `/user-management`, `/user-create`, `/user-update/:id` *(Super Admin)*
  - `/role-permissions`, `/role-create`, `/role-update/:id`, `/permissions/roles`, `/permissions/roles/:roleId` *(Super Admin)*
  - `/depot-management`, `/depot-create`, `/depot-update/:id`, `/permissions/depots`, `/permissions/depots/:depotId` *(Super Admin)*
  - `/customer-list` (`List | Overview` + `Print PDF`), `/customer-create`, `/customer-update/:id`, `/customer-performance/:id` (`PartyPerformanceView.jsx`)
  - `/supplier-list` (`List | Overview` + `Print PDF`), `/supplier-create`, `/supplier-edit/:id`, `/supplier-performance/:id` (`PartyPerformanceView.jsx`)
  - `/employee-portal` (`List | Reports`, Salary Memo PDF, MTD summary, Commission Leaderboard), `/employee-create`, `/employee-update/:id`, `/employee-analysis/:id` (`EmployeeAnalysisView.jsx`)
  - `/product-inventory`, `/products/create`, `/products/edit/:id`
  - `/loan-list`, `/loan-create`, `/loan-update/:id`
- **Analytics & Reports:**
  - `/product-report` → `ProductReportSelection.jsx`
  - `/sales-purchase-analysis` → `SalesPurchaseReport.jsx`
  - `/ledger-report` → `LedgerSelect.jsx`, `/ledger` → `UniversalLedger.jsx`
- **Settings (Header gear icon for `admin` with `settings.view`):**
  - `/settings` → `Settings.jsx` (`DepotSettings`, `ExecutiveAnalytics`, `MonthlyYearlyProfit`, `PricingReport`, `CustomerProfitReport`)

---

## Installation, Development, Docker & Production Deployment

### Requirements
- PHP `^8.2`, Composer, Node.js & NPM, MySQL 8+, Git

### Local Setup
```bash
git clone <repository-url>
cd depot_inventory
composer install
npm install
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan db:seed
composer run dev
```

*(Note: `vite.config.js` includes all 3 entrypoints: `resources/css/app.css`, `resources/js/app.jsx`, and `resources/js/Login.jsx`.)*

### Docker Dev Stack
`Dockerfile` (Node 22 Vite build + PHP 8.2 Apache with `mod_rewrite` & `mod_headers`, `-Indexes`) and `docker-compose.yml` (`app`, `vite`, `db` bound to `127.0.0.1` ports; requires `DB_PASSWORD` in `.env`).

### Scheduler Cron
```bash
* * * * * cd /path-to-project && php artisan schedule:run >> /dev/null 2>&1
```

---

## Glassy Soft-3D Auth Overlays (`Glass3DOverlay.jsx`)

Reusable portal-based Welcome (`enteringApp` in `Login.jsx`) and Goodbye (`showGoodbye` in `app.jsx`) overlays sharing a single motion DNA (`resources/js/motion/glass3d.js`) and `--glass-*` tokens (`resources/css/motion.css`, extending `--neu-surface` / `--neu-bevel`).

| Phase | Welcome (`<= 1850ms`) | Goodbye (`<= 1650ms`) |
| :--- | :--- | :--- |
| Curtain & backdrop blur | `t=0ms` (`240ms` fade in) | `t=0ms` (`240ms` fade in) |
| Outer glass plane | `t=80ms` (scale `0.94 -> 1`, specular sweep starts) | `t=40ms` (scale `0.9 -> 1`, blur `20px -> 0px`) |
| Inner carved card (`translateZ 40px`) | `t=180ms` (scale `0.92 -> 1`) | `t=100ms` (scale `0.9 -> 1`) |
| 3D Icon (`translateZ 80px`) | `t=320ms` (spring pop) | `t=200ms` (soft wave/pull-away) |
| Title & Email (`translateZ 60px`) | `t=420ms` / `t=520ms` | `t=260ms` / `t=340ms` |
| Tagline word stagger | `t=560ms+` (`48ms/word`) | `t=380ms+` (`45ms/word`, reverse fade on exit) |
| Specular sweep | One-shot `900ms` (never loops) | None |
| Exit dissolve | `t=1630ms` -> `1850ms` | `t=1370ms` -> `1650ms` |

- **Reduced motion (`prefers-reduced-motion: reduce`):** Skips 3D tilt, specular sweep, touch auto-drift, and aurora breathing; renders an opacity-only fade (`<= 320ms`).
- **Tuning `duration`:** Pass `duration={ms}` to `<Glass3DOverlay />` — it is automatically clamped to `TIMING_BUDGETS[variant]` (`1850ms` welcome / `1650ms` goodbye), and `exitStartMs` adjusts automatically so the dissolve always finishes inside the budget.
- **GPU Optimization:** Avoids animated `filter: blur()` and heavy `blur-3xl` blobs; isolates `overflow-hidden` clip layer for the specular sweep, uses static `translateZ` wrappers, separates the `perspective: 1200px` stage from the `backdrop-blur-md` curtain, and fixes Bengali `background-clip: text` line-height/padding.

---

## Soft UI (3D Neumorphic) Design System & Dual-Layer Motion

Unified across the entire application using two themes defined with CSS tokens (`--neu-surface`, `--neu-bevel`, `--neu-shadow-*`, `--glass-*` in `resources/css/motion.css`):
- **Mist (Light Theme):** `#e8eff4` matte cool surface, soft steel-blue accents, gentle lift-in & dissolve motion.
- **Deep Ocean (Dark Theme):** `#132129` deep surface, teal/cyan (`#14b8a6` / `#5eead4`) accents, deeper shadows & subtle bevel reveal.

### Key UI & Motion Layers
- **Pure Soft UI Login (`Login.jsx`):** Raised/embossed left brand panel (`.login-soft-brand-panel`) paired with a recessed/inset right Sign-In panel (`.login-soft-form-panel`), fully responsive with no heavy background 3D scene loop.
- **Layer 1 — Unique Page Transitions (`.mt-*`):** 46 distinct named transitions wired in `app.jsx` for every route/navigation (`180–350ms`, non-blocking).
- **Layer 2 — Unique Data-Render Animations (`.dr-*`):** 17 distinct named animations across `Table.jsx` (`rowAnimation` prop), KPIs, charts, cards, and lists (stagger capped at 12 items, `<500ms`, GPU-only `transform`/`opacity`, `prefers-reduced-motion` compliant).
- **Centered Blurred Route Loader (`app.jsx`):** Soft UI `backdrop-blur-sm` loading card with dynamic EN/বাংলা labels per route.
- **Compact Permission Matrix (`PermissionMatrix.jsx`, `RolePermissionsPage.jsx`, `DepotPermissionsPage.jsx`):** Unified top bar + horizontal recessed Module Pill-Dock + ultra-compact 3-column permission tiles and `xl:grid-cols-4` 14 System Flow toggle dock.
- **Responsive Desktop Typography:** Module-scoped `@media (min-width: 1024px)` font scaling (`.neu-*-list`, `.neu-*-form`, `.neu-customer-collection`, `.neu-party-perf`, `.neu-ledger-page`, `.neu-sale-create`, `.neu-purchase-create`, etc.).
- **EN/বাংলা SweetAlert Auto-Translation & Toast Fix (`SweetAlert.jsx`):** Built-in `BN_ALERT_MAP` & `tr()` translator plus `backdrop: false` and `neu-swal-toast-container` isolation preventing any backdrop strip on toasts.

### Production Build & Deployment
```bash
composer install --no-dev --optimize-autoloader
npm ci
npm run build
php artisan migrate --force
php artisan storage:link
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

### cPanel Deployment Sizing (Measured)
- **Codebase size without `node_modules` & `.git`:** ~**365 MB** (`vendor` ~303 MB before `--no-dev`, `resources` ~45 MB, `storage` ~8 MB, `public` ~7 MB, `app`/`config`/`database`/`routes` ~1 MB).
- **Excluded from cPanel upload:** `node_modules` (~283 MB — build locally with `npm run build`) and `.git` (~18 MB).
- **Recommended Hosting Plan:** **2 GB SSD minimum** / **5 GB SSD recommended** (with **1–2 GB RAM** for smooth mPDF & report generation).

---

## Security Hardening & Production Checklist

Before going live on a production server:
1. Set in `.env`:
   - `APP_ENV=production`
   - `APP_DEBUG=false`
   - `APP_URL=https://your-domain.com`
   - `SESSION_ENCRYPT=true`
   - `SESSION_SECURE_COOKIE=true`
   - `SESSION_LIFETIME=30`
   - `CORS_ALLOWED_ORIGINS=https://your-domain.com`
   - `SANCTUM_STATEFUL_DOMAINS=your-domain.com`
   - `BACKUP_ARCHIVE_PASSWORD=<strong-unique-secret>`
2. Run `npm run build` on every deploy so compiled `public/build` assets match latest source patches.
3. Never commit `.env`, `*.sql` dumps, or `error_log` (already excluded in `.gitignore` & `.dockerignore`). Rotate credentials/keys if any historical DB dump was ever pushed to a public remote.
4. Note on `users.password_encrypted`: Reversible password viewing for Super Admin is **intentionally enabled** by owner request. Protect `APP_KEY` and Super Admin sessions carefully; consider migrating to a one-way password-reset flow in the future.

---

## Remaining Known Notes & Unused Scaffolding

1. **Unused PDF Scaffolding:** `resources/js/pdf-service/` (`server.js` empty), `puppeteer` dependency in `package.json`, and `config/pdf.php` are legacy scaffolding; active PDF generation uses `mpdf/mpdf` via `App\Support\PdfGenerator`.
2. **Unused Database Scaffolding:** `users.two_factor_*` columns (already hidden in `User::$hidden` & excluded from Excel exports) and `mail_logs` table/`MailLog` model exist without active 2FA/email dispatch logic yet.
3. **Orphan `public/manifest.json`:** Stale Vite manifest file referencing old hashed assets (safe to delete; PWA manifest lives in `public/favicon/site.webmanifest`).
4. **Automated Tests:** `tests/Feature` and `tests/Unit` still hold default Laravel boilerplate tests.
5. **Composer Version Pinning:** `composer.json` currently uses `"mpdf/mpdf": "*"` (locked at `v8.3.2` in `composer.lock`); pinning `"^8.3"` is recommended before routine `composer update`.
6. **Super Admin Billing Step-Up Auth:** `SuperAdminDashboardController::renew()` and `updateDates()` enforce `isSuperAdmin()` and could optionally add step-up `requireSuperAdminPassword()` with a matching frontend modal.
7. **Historical COGS Snapshot:** Implemented via `sales_items.cost_price_small_unit` and `sales_return_items.cost_price_small_unit` with `COALESCE(..., products.buy_price_small_unit)` fallback in `ProfitSummary`.

---

## Recent Major Updates (December 2026)

- **Torvexpos ERP Master Plan — Phases 1–4 Complete (Tasks 1–16):**
  - **Phase 1 — Core Accounting Spine & Unified Sign (`Tasks 1–6`):**
    * Added `depots.accounting_spine_cutoff_date`, `daily_transaction_flows` link/channel/cheque/handler fields, `daily_transaction_id` on all 4 payment tables, and historical `cost_price_small_unit` snapshots on `sales_items` / `sales_return_items`.
    * Built `AccountingVoucherService` for atomic two-way linked vouchers (Customer Collection, Supplier Payment, Employee Payout, Loan Payment/Disbursement, Contra, Owner Capital/Drawings non-OPEX equity, and `non_cash_memo` product-sale advances).
    * Built `BalanceSignFormatter.php`, `resources/js/utils/balanceSign.js`, and `<BalanceBadge />` implementing the **Unified Depot-Perspective Sign** (`+` Coming to Depot / Receivable / Advance / Overpaid, `-` To Be Paid / Payable) across Customer, Supplier, Employee, Loan, PDFs, and UI views.
    * Upgraded `ProfitSummary.php` with historical COGS snapshots, strict OPEX filters, and double-counting-free payroll accruals.
    * Redesigned `DailyTransactionForm.jsx` (progressive 3-step beginner-friendly Soft UI) and `DailyTransactionList.jsx`.
  - **Phase 2 — Loan Management & Lifecycle Engine (`Tasks 7–12`):**
    * Added `loan_schedules`, `loan_rate_histories`, `loan_modifications`, `loans.settle_renew` & `loans.performance` permissions, and `principal_only` vs `legacy_total` safe coexistence.
    * Built `LoanScheduleService` (Bank reducing PMT, flat, days maturity, Private Investor full-month non-compounding) and `LoanLifecycleService` (waterfall payments, monthly accruals, bank charges, top-ups, rate changes, renewals, early settlement).
    * Added scheduled commands `loans:process-accruals` (`08:00 Asia/Dhaka`) and 4-tier `notifications:generate` reminders (`08:05 Asia/Dhaka`) with `withoutOverlapping()`.
    * Built `/loan-list` 3-Tab UI (`List | Overview | Reports`), `LoanQuickPayDrawer.jsx`, `LoanLifecycleModal.jsx`, `/loan-analysis/:id` (`LoanAnalysisView.jsx`), and upgraded `LoanForm.jsx` + `LoanPayment.jsx`.
    * Added **3 new/upgraded Loan PDFs**: 12-column Landscape Loan Due Report (Bank/Private split), 10-column Landscape Loan Ledger, `loan_schedule.blade.php`, and `loan_closure_certificate.blade.php`.
  - **Phase 3 — Commission Integration Checkpoint & Unified Sign Sweep (`Task 13`):**
    * Verified two-way `is_paid_locked` closed-month guards, per-`$type` `LedgerController` RBAC, normalized raw `'bank'` -> `'corporate_bank'` in `EmployeePayrollCalculator`, and swept `<BalanceBadge />` across `CustomerCollection`, `SupplierPayment`, `EmployeePayment`, `EmployeeAnalysisView`, and `PartyPerformanceView`.
  - **Phase 4 — Dual-Basis Business Survival & DSCR (`Tasks 14–16`):**
    * Built `LoanSurvivalService` (Profit & Cash-basis DSCR, zero double-counting, scheduled vs actual paid, plain EN/বাংলা verdict, trailing trend).
    * Aligned `Api\ExecutiveAnalyticsController` (reusing `ProfitSummary` & `AccountingVoucherService::computeAccountBalances()`) and added `GET /api/loan-survival` + `GET /api/loan-survival-pdf` (gated by `loans.performance`).
    * Built reusable `LoanSurvivalSection.jsx` (wired into `/loan-list` Overview/Reports & `ExecutiveAnalytics.jsx`) and `loan_survival_report.blade.php`.

- **Soft UI (3D Neumorphic) Rollout, EN/বাংলা Stability & Toast Backdrop Fix:**
  - Standardized Soft UI (`Mist` Light / `Deep Ocean` Dark), `40px` Soft UI `Select` (`menuPortalTarget={document.body}`, `menuPosition="fixed"`), `neu-well-inline` inputs, `.neu-*` desktop (`>=1024px`) responsive font scaling, and EN/বাংলা labels across `CustomerForm`, `SupplierForm`, `SupplierList`, `EmployeeForm`, `EmployeeList`, `ProductForm`, `ProductList`, `LoanForm`, `LoanList`, `CustomerCollection`, `UserList`/`UserForm`, `RoleList`/`RoleForm`, `DepotList`/`DepotForm`, `SaleList`, `PurchaseList`, `Purchase`, `SalesCreate`, `PurchaseCreate`, `SalesReturn*`, `PurchaseReturn*`, `PartyPerformanceView`, and `UniversalLedger`.
  - **SweetAlert2 Toast & Bangla Support (`SweetAlert.jsx` + `app.jsx`):** Added `BN_ALERT_MAP`/`tr()` auto-translation and fixed the right-side dark backdrop strip on toasts via `backdrop: false`, `neu-swal-toast-container`, and explicit transparent inline container overrides.
  - **Dark Red Return & Negative Semantics:** Applied dark red accent (`#991b1b` / `text-red-800 dark:text-red-400`) for Return Invoice numbers, Remove Item hovers, negative ledger balances, and `SalesReturnCreate` / `PurchaseReturnCreate`.
  - **Party Performance Ledger Modal:** Added SweetAlert2 start/end date picker modal on `PartyPerformanceView.jsx` Ledger button navigating directly to `/ledger`.
- **Dual-Layer Motion System & Glassy Soft-3D Auth Overlays (`framer-motion`):**
  - Built `resources/css/motion.css` (46 `.mt-*` page transitions, 17 `.dr-*` data-render animations, `prefers-reduced-motion`, `--glass-*` tokens), centered blurred route loader with dynamic EN/বাংলা labels in `app.jsx`, optimized `Glass3DOverlay.jsx` + `motion/glass3d.js`, and redesigned `Login.jsx` to pure Soft UI with flipped elevation (raised brand panel, recessed sign-in panel).
- **Compact Permission Matrix UI Redesign:**
  - Rebuilt `PermissionMatrix.jsx`, `RolePermissionsPage.jsx`, and `DepotPermissionsPage.jsx` with a unified top bar, horizontal recessed Module Pill-Dock, ultra-compact 3-column permission tiles, and `xl:grid-cols-4` 14 System Flow toggle dock.
- **Fixed & Commission Payroll, Sales/Collection Tracking & Employee Analysis:**
  - **New Additive Tables:** `employee_salary_histories`, `employee_salary_snapshots`, `employee_commission_adjustments`.
  - **New Additive Columns:** `employees.salary_type` (`fixed`/`commission`, default `fixed`), `employees.commission_rate`, `sales.sales_by_employee_id` (`sales.employee_id` remains strictly product-sale advance), `customer_ledgers.collected_by_employee_id`, `customer_ledgers.collection_method` (`cash`/`mobile_bank`/`corporate_bank`), and extended `employee_payments.payment_type` ENUM (`commission generated`, `commission adjustment`).
  - **Permission & Routes:** Added `employees.performance` permission (Role ∩ Depot, `employees` flow in `DepotPackageCatalog`), API routes `GET /api/employee-analysis/{id}` and `GET /api/employee-commission-leaderboard`, and frontend route `/employee-analysis/:id`.
  - **Payroll Rules & 2-Tier Month Lock:** First 2 / Last 2 days `salary_type` change window (`Asia/Dhaka`, Jan 31 overflow-safe), immutable monthly salary snapshots, 2-tier Admin Override for invoices in generated/paid months, chunked `employee_salary_memo.blade.php` with Payment Mix & Collection Efficiency (`>=90% Good`, `50-89% Normal`, `<50% Risky`, `Excess Recovery`), and N+1-free batch `GROUP BY` MTD summaries.
- **Security Hardening Audit & Patches:** Fixed mPDF HTML/SSRF (`ledger_report.blade.php` + `whitelistStreamWrappers => []`), SweetAlert DOM XSS (`escapeHtml`), Excel formula injection & allowlisted chunked import, Login/`checkPass`/`admin_password` rate limiting, fail-closed `CheckPermission` & `PermissionContext`, `CheckDashboardAccess` `/` bypass & `roles.is_active`, explicit `$fillable` across all 31 models, server-side Sale/Purchase/Return recalculation & `lockForUpdate()`, `destroyLedger` invoice/principal protection, `salary generated` credit-sign fix, `depot.username` open-redirect validation, `.htaccess` security headers, env-driven CORS/Session/Sanctum/Backup configs, and untracked `mysql-torvexpo_depot_inventory.sql` / `error_log` from Git.
- **Customer & Supplier 360° Performance & Speed Analytics + Printable List PDFs:** Added `List | Overview` tabs, `/customer-performance/:id` & `/supplier-performance/:id` views (`Weekly/Monthly/Half-Yearly/Yearly/Custom`), advance-balance handling, `customers.performance` / `suppliers.performance` permissions, and `party_list.blade.php` PDF export.
- **Report Speed & Composite Indexing:** Added 26 composite B-tree indexes across 17 tables and converted date queries to sargable `where()` / `whereBetween()` calls.
- **Depot Operational Dashboard & 7 Section Permissions:** Added fluid responsive dashboard upgrade with live balances, per-employee Today's Attendance table, and 7 individual Role/Depot-controllable permissions.
- **Shared `PermissionMatrix.jsx` & Split Trade Permissions:** Moved Role/Depot permissions into `RoleList`/`DepotList` row buttons with unified `PermissionMatrix.jsx`, and split `create`/`view` permissions on Sale, Purchase, Sales Return, and Purchase Return.
- **Phase 1 & Phase 2 Financial Engine:** Dual-flow Cash/Bank/Mobile Bank opening balances + Contra Transfers (`transfer_group_id`), `ProfitSummary` & `ExecutiveAnalytics` in password-protected `Settings`, fast `invoice`/`product` profit report modes, optional all-suppliers `PricingReport`, and Loan system accuracy fixes.
- **Payroll, Memo & UX Enhancements:** `mandatory_fridays_per_month`, TA/DA decimal input & `ta da generated`, `employee_salary_memo.blade.php`, employee product-sale advance (`sales.employee_id`), optional emails (except Users/Depots), full EN/বাংলা & Light/Dark theme consistency, and smooth sidebar/route animations.

---

## License

Developed by Mustafizur Rahman for business and operational depot management purposes.
