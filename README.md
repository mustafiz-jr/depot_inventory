# Depot Inventory Management System

A comprehensive **Multi-Depot Inventory, Sales, Purchase, Financial, Accounting, and Business Management System** built with Laravel and React.

The system is designed to manage multiple independent depots from a centralized platform. Each depot maintains its own customers, suppliers, products, stock, employees, transactions, ledgers, sales, purchases, expenses, income, loans, and financial records.

The system provides **depot-based data isolation**, ensuring that users can only access the data they are authorized to view.

---

## About the Project

**Depot Inventory** is a business management system developed for organizations operating multiple depots.

A **Super Admin** can manage multiple depots from a centralized system, while users assigned to a specific depot can only access data belonging to their own depot.

The system combines:

* Inventory Management
* Product Management
* Stock Management
* Customer Management
* Supplier Management
* Sales Management
* Purchase Management
* Financial Management
* Employee & Salary Management
* Loan Management
* Payment Management
* Ledger Management
* Reporting
* Depot-based Data Isolation

The primary goal is to maintain accurate business, inventory, and financial records while keeping every depot's data logically separated.

---

# Core Features

## Multi-Depot Management

The system supports multiple depots within a single application.

Each depot maintains independent business data, including:

* Products
* Stock
* Customers
* Suppliers
* Employees
* Sales
* Purchases
* Payments
* Income
* Expenses
* Loans
* Ledgers
* Reports

All major business records are associated with a `depot_id`.

This provides **depot-based data isolation** so that users belonging to one depot cannot access another depot's business data.

---

# Role & Access Management

The system currently supports three primary roles:

### Super Admin

The Super Admin has centralized access to the system.

Super Admin can:

* Manage multiple depots
* View data across depots
* Create users
* Delete users
* Manage system-level operations
* Access depot-wise business data
* Access centralized reports

### Admin

Admin users operate within their assigned depot.

An Admin can:

* View their own depot's data
* Manage depot operations
* Manage customers
* Manage suppliers
* Manage products
* Manage stock
* Manage sales
* Manage purchases
* Manage payments
* Manage employees
* Manage financial transactions
* Access depot-specific reports

Admin data access is controlled through the user's `depot_id`.

### Manager

Manager users operate within their assigned depot according to their permitted system operations.

Manager access is also restricted using `depot_id`.

---

# Product Management

The system provides complete product management with depot-specific inventory information.

Features include:

* Product creation
* Product information management
* Product pricing
* Supplier association
* Depot-wise product stock
* Stock tracking
* Product transaction history
* Product reports
* Stock reports

Products and their stock information are managed according to the relevant depot.

---

# Inventory & Stock Management

The inventory system tracks stock movement throughout the business.

Stock is automatically updated when business transactions occur.

### Sales

When a product is sold:

```text
Sale
  ↓
Stock Decrease
  ↓
Customer Balance Update
  ↓
Ledger Entry
```

### Purchase

When products are purchased:

```text
Purchase
  ↓
Stock Increase
  ↓
Supplier Balance Update
  ↓
Ledger Entry
```

The system therefore keeps inventory and financial records synchronized with business transactions.

---

# Customer Management

The customer management module provides complete customer financial and transaction tracking.

Features include:

* Customer profiles
* Customer balance
* Customer ledger
* Customer payments
* Balance adjustments
* Sales history
* Payment history
* Sales return history
* Customer due tracking
* Customer reports

The system automatically updates customer balances and ledger records based on relevant transactions.

---

# Supplier Management

Supplier management provides similar financial and transaction tracking for suppliers.

Features include:

* Supplier profiles
* Supplier balance
* Supplier ledger
* Supplier payments
* Balance adjustments
* Purchase history
* Payment history
* Purchase return history
* Supplier due tracking
* Supplier reports

Supplier balances and ledger records are automatically updated when purchase and payment transactions occur.

---

# Sales Management

The Sales Management module handles the complete sales workflow.

Features include:

* Product selection
* Customer selection
* Quantity management
* Product pricing
* Discount
* Sales notes
* Invoice generation
* PDF invoice
* Payment handling
* Customer balance update
* Stock update
* Automatic ledger entry
* Sales return

### Sales Transaction Flow

```text
Customer
   ↓
Product Selection
   ↓
Sales Invoice
   ↓
Discount / Payment
   ↓
Stock Update
   ↓
Customer Balance Update
   ↓
Ledger Entry
```

The system automatically updates related inventory and financial records after a sale.

---

# Sales Return

The system supports invoice-based sales returns.

A sales return is linked to the original sales invoice so that the system can identify the products originally sold to the customer.

The return process can update:

* Returned quantity
* Product stock
* Customer balance
* Customer ledger
* Sales return history

This provides a controlled and traceable return workflow.

---

# Purchase Management

The Purchase Management module handles inventory procurement and supplier transactions.

Features include:

* Supplier selection
* Product selection
* Purchase invoice
* Product pricing
* Discount
* Purchase transaction
* Automatic stock increase
* Supplier balance update
* Automatic ledger entry
* Purchase return

### Purchase Transaction Flow

```text
Supplier
   ↓
Product Selection
   ↓
Purchase Invoice
   ↓
Discount / Payment
   ↓
Stock Increase
   ↓
Supplier Balance Update
   ↓
Ledger Entry
```

---

# Financial Management

The system provides day-to-day financial transaction management.

Financial operations include:

* Daily income
* Daily expenses
* Payments
* Collections
* Customer transactions
* Supplier transactions
* Employee salary payments
* Loan payments
* Financial adjustments
* Daily transaction tracking

The financial system is integrated with the ledger and other business modules.

---

# Employee Management

The Employee Management module handles employee information and salary-related financial activities.

Features include:

* Employee list
* Employee profile
* Designation
* Basic salary
* Salary payment
* Payment type
* Bonus payment
* Employee due
* Employee ledger
* Salary notifications

Employee-related financial transactions are recorded in the appropriate ledger.

---

# Loan Management

The system supports depot loans provided to private investors or banks.

Loan management includes:

* Loan creation
* Investor / bank information
* Loan amount
* Installment management
* Loan payments
* Remaining balance
* Loan ledger
* Loan reports
* Due tracking

### Loan Flow

```text
Loan Creation
      ↓
Installment
      ↓
Payment
      ↓
Remaining Balance
      ↓
Loan Ledger
```

---

# Ledger Management

The system maintains transaction ledgers for different business entities.

Ledger functionality includes:

* Customer ledger
* Supplier ledger
* Employee ledger
* Loan ledger
* Daily transaction ledger

Automatic ledger entries are generated for relevant business transactions.

For example:

```text
Sale
  → Customer Ledger

Purchase
  → Supplier Ledger

Salary Payment
  → Employee Ledger

Loan Payment
  → Loan Ledger
```

This provides a clear transaction history for each business entity.

---

# Payment Management

The system supports payment tracking across different business operations.

Payment records can be associated with:

* Customers
* Suppliers
* Employees
* Loans
* Sales
* Purchases
* Other financial transactions

Payment information is connected with the appropriate balance and ledger records.

---

# Reporting System

The system provides business and financial reports for monitoring depot operations.

### Sales Reports

* Sales Report
* Sales History
* Sales Return History

### Purchase Reports

* Purchase Report
* Purchase History
* Purchase Return History

### Customer Reports

* Customer Ledger
* Customer Due Report
* Customer Transaction History

### Supplier Reports

* Supplier Ledger
* Supplier Due Report
* Supplier Transaction History

### Financial Reports

* Income Report
* Expense Report
* Income & Expense Report
* Daily Transaction Report

### Loan Reports

* Loan Report
* Loan Balance Report
* Loan Due Report
* Loan Ledger

### Product & Inventory Reports

* Product Reports
* Stock Reports
* Depot-wise Stock Reports
* Stock Transaction History

### Employee Reports

* Employee Due Report
* Salary Payment Records
* Employee Ledger

---

# Automatic Business Operations

One of the key characteristics of the system is the synchronization between business transactions and related records.

### Sale

```text
Sale
 ├── Decrease Stock
 ├── Update Customer Balance
 └── Create Ledger Entry
```

### Purchase

```text
Purchase
 ├── Increase Stock
 ├── Update Supplier Balance
 └── Create Ledger Entry
```

### Sales Return

```text
Sales Return
 ├── Restore Stock
 ├── Update Customer Balance
 └── Update Customer Ledger
```

### Employee Salary

```text
Salary Payment
 ├── Update Employee Balance
 ├── Create Employee Ledger Entry
 └── Record Payment
```

### Loan Payment

```text
Loan Payment
 ├── Reduce Loan Balance
 ├── Record Payment
 └── Create Loan Ledger Entry
```

---

# Depot-Based Data Isolation

Data isolation is one of the core architectural concepts of the application.

Business records are associated with a depot through `depot_id`.

Conceptually:

```text
                    Super Admin
                        │
          ┌─────────────┼─────────────┐
          │             │             │
       Depot A       Depot B       Depot C
          │             │             │
       Data A        Data B        Data C
```

For depot-specific users:

```text
User
 │
 └── depot_id
       │
       └── Access only matching depot data
```

This prevents users from one depot from accessing another depot's operational data.

---

# Technology Stack

## Backend

* Laravel 12
* PHP
* MySQL

## Frontend

* React
* JSX
* Tailwind CSS
* Vite
* Axios
* Lucide React

## Additional Tools & Libraries

* Laravel Excel
* Puppeteer

## Development Environment

* Laravel
* Laragon
* Git
* GitHub

## Deployment

The application can be deployed using:

* cPanel Shared Hosting
* VPS
* GitHub-based deployment

---

# Architecture Overview

The application follows a modern full-stack architecture:

```text
React + JSX
     │
     │ HTTP / API
     ▼
Laravel Backend
     │
     ├── Authentication & Authorization
     ├── Depot Data Isolation
     ├── Business Logic
     ├── Inventory Management
     ├── Sales Management
     ├── Purchase Management
     ├── Financial Management
     ├── Ledger Management
     └── Reporting
     │
     ▼
   MySQL
```

---

# Installation

## Requirements

Before installing the project, make sure the following are available:

* PHP
* Composer
* Node.js
* NPM
* MySQL
* Git

---

## Clone the Repository

```bash
git clone <repository-url>

cd depot_inventory
```

---

## Install PHP Dependencies

```bash
composer install
```

---

## Install Frontend Dependencies

```bash
npm install
```

---

## Environment Configuration

Copy the environment file:

```bash
cp .env.example .env
```

Configure the database and application settings inside `.env`.

Example:

```env
APP_NAME="Depot Inventory"
APP_ENV=local
APP_DEBUG=true

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=depot_inventory
DB_USERNAME=root
DB_PASSWORD=
```

---

## Generate Application Key

```bash
php artisan key:generate
```

---

## Run Migrations

```bash
php artisan migrate
```

If the project requires initial/sample data, seed the database as appropriate.

---

## Build Frontend

For development:

```bash
npm run dev
```

For production:

```bash
npm run build
```

---

## Run Laravel

```bash
php artisan serve
```

---

# Production Deployment

The application can be deployed to shared hosting or a VPS.

A typical production deployment process includes:

```text
GitHub Repository
       │
       ▼
Production Server
       │
       ├── Composer Install
       ├── NPM Install
       ├── Vite Production Build
       ├── Environment Configuration
       ├── Database Configuration
       ├── Storage Link
       └── Laravel Application
```

For cPanel deployment, the Laravel application should be configured so that the web server serves the Laravel `public` directory rather than exposing the application's internal files.

---

# Key Business Characteristics

The system focuses on maintaining consistency between inventory, sales, purchases, and financial records.

### Core principles

* **Depot-based data isolation**
* **Depot-wise reporting**
* **Automatic stock updates**
* **Automatic ledger entries**
* **Automatic customer/supplier balance updates**
* **Invoice-based sales returns**
* **Employee salary management**
* **Loan balance tracking**
* **Integrated payment management**
* **Centralized Super Admin management**
* **Depot-specific operational access**

---

# Project Goals

The main objectives of the system are to:

1. Manage multiple depots from a centralized application.
2. Keep depot data logically isolated.
3. Manage products and depot-wise inventory.
4. Manage customers and suppliers.
5. Automate sales and purchase workflows.
6. Keep stock synchronized with transactions.
7. Maintain customer and supplier balances.
8. Maintain entity-based ledgers.
9. Manage employee salaries and payments.
10. Manage depot loans and installments.
11. Track daily income and expenses.
12. Provide comprehensive business reports.

---

# Future Improvements

Potential future improvements may include:

* Advanced role and permission management
* Dashboard analytics
* Advanced financial accounting
* Automated scheduled reports
* Advanced inventory forecasting
* Audit logs
* API documentation
* Automated testing
* CI/CD pipeline
* Advanced notification system
* Multi-company support
* Enhanced financial statements

---

# License

This project is developed for business and operational management purposes.
