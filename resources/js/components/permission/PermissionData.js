export const PERMISSION_MODULES = [
    {
        key: "dashboard",
        title: "Dashboard & Notifications",
        titleBn: "ড্যাশবোর্ড ও নোটিফিকেশন",
        permissions: [
            { name: "dashboard.view", label: "View Dashboard & Quick Actions", labelBn: "ড্যাশবোর্ড ও দ্রুত বাটন" },
            { name: "dashboard.live_balances", label: "Live Cash & Bank Balances", labelBn: "নগদ ও ব্যাংক ব্যালেন্স" },
            { name: "dashboard.today_dues_summary", label: "Dues, Today's Work & Attendance", labelBn: "বাকি, আজকের কাজ ও হাজিরা" },
            { name: "dashboard.income_expense_kpis", label: "Stock Value & Income/Expense", labelBn: "স্টক মূল্য ও আয়-ব্যয়ের হিসাব" },
            { name: "dashboard.charts", label: "Charts & Trends", labelBn: "চার্ট ও ট্রেন্ড" },
            { name: "dashboard.insights", label: "Top Lists & Due Aging", labelBn: "শীর্ষ তালিকা ও বাকির মেয়াদ" },
            { name: "notifications.view", label: "Today's Entries & Notifications", labelBn: "আজকের এন্ট্রি ও নোটিফিকেশন" },
        ],
    },
    {
        key: "sales",
        title: "Sales & Sales Return",
        permissions: [
            { name: "sales.create", label: "Create New Sale" },
            { name: "sales.view", label: "View Sale List" },
            { name: "sales.edit", label: "Edit Sale Invoice" },
            { name: "sales.invoice_pdf", label: "Print Sale Invoice PDF" },
            { name: "sales_return.create", label: "Create Sales Return" },
            { name: "sales_return.view", label: "View Sales Return List" },
            { name: "sales_return.edit", label: "Edit Sales Return Invoice" },
            { name: "sales_return.invoice_pdf", label: "Print Sales Return Invoice PDF" },
        ],
    },
    {
        key: "purchase",
        title: "Purchase & Purchase Return",
        permissions: [
            { name: "purchase.create", label: "Create New Purchase" },
            { name: "purchase.view", label: "View Purchase List" },
            { name: "purchase.edit", label: "Edit Purchase Invoice" },
            { name: "purchase.invoice_pdf", label: "Print Purchase Invoice PDF" },
            { name: "purchase_return.create", label: "Create Purchase Return" },
            { name: "purchase_return.view", label: "View Purchase Return List" },
            { name: "purchase_return.edit", label: "Edit Purchase Return Invoice" },
            { name: "purchase_return.invoice_pdf", label: "Print Purchase Return Invoice PDF" },
        ],
    },
    {
        key: "products",
        title: "Products & Stock",
        permissions: [
            { name: "products.view", label: "View Product List & Stock" },
            { name: "products.view_buy_price", label: "View Buy Price in Product List" },
            { name: "products.view_sale_price", label: "View Sale Price in Product List" },
            { name: "products.create", label: "Create New Product" },
            { name: "products.edit", label: "Edit Product Details & Price" },
            { name: "products.delete", label: "Delete Product" },
            { name: "products.report_stock", label: "Stock & Low Stock Report" },
            { name: "products.report_price", label: "Product Price List Report" },
            { name: "products.report_movement", label: "Product Movement Report" },
            { name: "products.report_bonus", label: "Bonus Tracking Report" },
            { name: "products.report_damage", label: "Damage Tracking Report" },
            { name: "products.report_performance", label: "Product / Supplier Performance Report" },
        ],
    },
    {
        key: "customers",
        title: "Customers & Accounts",
        permissions: [
            { name: "customers.view", label: "View Customer List" },
            { name: "customers.performance", label: "View Customer Performance & Speed", labelBn: "কাস্টমার পারফরম্যান্স ও গতি দেখুন" },
            { name: "customers.create", label: "Create Customer" },
            { name: "customers.edit", label: "Edit Customer" },
            { name: "customers.delete", label: "Delete Customer" },
            { name: "customer_collection.create", label: "Post Customer Collection" },
            { name: "customer_adjustment.create", label: "Post Customer Adjustment" },
            { name: "customer_ledger.view", label: "View Customer Ledger" },
            { name: "customer_ledger.edit", label: "Edit Customer Collection / Adjustment" },
            { name: "customer_ledger.delete", label: "Delete Customer Ledger Entry" },
        ],
    },
    {
        key: "suppliers",
        title: "Suppliers & Accounts",
        permissions: [
            { name: "suppliers.view", label: "View Supplier List" },
            { name: "suppliers.performance", label: "View Supplier Performance & Speed", labelBn: "সাপ্লায়ার পারফরম্যান্স ও গতি দেখুন" },
            { name: "suppliers.create", label: "Create Supplier" },
            { name: "suppliers.edit", label: "Edit Supplier" },
            { name: "suppliers.delete", label: "Delete Supplier" },
            { name: "supplier_payment.create", label: "Post Supplier Payment" },
            { name: "supplier_adjustment.create", label: "Post Supplier Adjustment" },
            { name: "supplier_ledger.view", label: "View Supplier Ledger" },
            { name: "supplier_ledger.edit", label: "Edit Supplier Payment / Adjustment" },
            { name: "supplier_ledger.delete", label: "Delete Supplier Ledger Entry" },
        ],
    },
    {
        key: "employees",
        title: "Employees, Attendance & Payroll",
        permissions: [
            { name: "employees.view", label: "View Employee Portal / List" },
            { name: "employees.create", label: "Create Employee" },
            { name: "employees.edit", label: "Edit Employee" },
            { name: "employees.delete", label: "Delete Employee" },
            { name: "attendance.manage", label: "Take Daily Attendance" },
            { name: "attendance.report", label: "Monthly Attendance Report PDF" },
            { name: "salary.generate", label: "Generate Single / All Monthly Salary" },
            { name: "salary.pay", label: "Post Salary / Advance / Bonus / TA-DA" },
            { name: "employee_ledger.view", label: "View Employee Ledger" },
            { name: "employee_ledger.edit", label: "Edit Employee Salary Entry" },
            { name: "employee_ledger.delete", label: "Delete Employee Ledger Entry" },
        ],
    },
    {
        key: "loans",
        title: "Loan Management",
        permissions: [
            { name: "loans.view", label: "View Loan List & Ledger" },
            { name: "loans.create", label: "Create Loan" },
            { name: "loans.edit", label: "Edit Loan" },
            { name: "loans.delete", label: "Delete Loan" },
            { name: "loans.payment", label: "Post Loan Payment" },
            { name: "loans.interest_generate", label: "Generate Private Investor Interest" },
            { name: "loan_ledger.edit", label: "Edit Loan Payment Entry" },
            { name: "loan_ledger.delete", label: "Delete Loan Ledger Entry" },
        ],
    },
    {
        key: "daily_transaction",
        title: "Daily Transaction (Cash & Bank)",
        permissions: [
            { name: "daily_transaction.view", label: "View Daily Transaction List" },
            { name: "daily_transaction.create", label: "Create Income / Expense Entry" },
            { name: "daily_transaction.edit", label: "Edit Transaction Entry" },
            { name: "daily_transaction.delete", label: "Delete Transaction Entry" },
            { name: "daily_transaction.report", label: "Print Daily Cash & Bank PDF Report" },
            { name: "daily_transaction.opening_bank_balance", label: "Manage Opening Bank Balances" },
        ],
    },
    {
        key: "reports",
        title: "Reports & Profit Analysis",
        permissions: [
            { name: "reports.customer_product", label: "Customer-Product Performance Report" },
            { name: "reports.supplier_customer", label: "Supplier-Customer Performance Report" },
            { name: "reports.date_wise_sales", label: "Date-Wise Product Sales Report" },
            { name: "reports.invoice_wise_sales", label: "Invoice-Wise Sales Report" },
            { name: "reports.ledger_print", label: "Universal Ledger Print PDF" },
            { name: "reports.due_customer_supplier", label: "Customer & Supplier Due Summary Report" },
            { name: "reports.due_loan_employee", label: "Loan & Employee Due Summary Report" },
            { name: "reports.monthly_profit", label: "Monthly / Yearly Profit Report" },
            { name: "reports.customer_profit", label: "Customer Profit Report" },
            { name: "reports.pricing", label: "Master Pricing Report" },
            { name: "reports.profit_margin", label: "Profit Margin Report" },
        ],
    },
    {
        key: "settings_data",
        title: "Settings & Excel Data",
        permissions: [
            { name: "settings.view", label: "Access Settings Page" },
            { name: "settings.depot_profile", label: "Edit Depot Profile Settings" },
            { name: "data.export", label: "Excel Export" },
            { name: "data.import", label: "Excel Import" },
        ],
    },
];

export const ALL_PERMISSION_NAMES = PERMISSION_MODULES.flatMap((m) =>
    m.permissions.map((p) => p.name)
);

export const DEFAULT_ROLE_PERMISSIONS = {
    "super-admin": [...ALL_PERMISSION_NAMES],
    admin: ALL_PERMISSION_NAMES.filter(
        (name) =>
            !name.endsWith(".delete") &&
            name !== "daily_transaction.edit" &&
            name !== "daily_transaction.opening_bank_balance" &&
            name !== "customer_ledger.edit" &&
            name !== "supplier_ledger.edit" &&
            name !== "employee_ledger.edit" &&
            name !== "loan_ledger.edit" &&
            name !== "sales.edit" &&
            name !== "sales_return.edit" &&
            name !== "purchase.edit" &&
            name !== "purchase_return.edit"
    ),
    manager: [
        "dashboard.view",
        "notifications.view",
        "products.view",
        "products.report_stock",
        "customers.view",
        "customer_ledger.view",
        "suppliers.view",
        "supplier_ledger.view",
        "employees.view",
        "attendance.manage",
        "attendance.report",
        "reports.due_customer_supplier",
    ],
};
