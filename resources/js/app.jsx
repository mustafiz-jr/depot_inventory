import React, { useState, useEffect, useMemo, useRef } from "react";
import ReactDOM from "react-dom/client";
import axios from "axios";
import { BrowserRouter, Routes, Route, Link, useLocation, Navigate, useNavigate } from "react-router-dom";
import { useIdleTimer } from 'react-idle-timer';
import {
    LogOut, Users2Icon, Users, ShoppingBag, SettingsIcon,
    CreditCard, BarChart3, Truck, UserMinus, Wallet, FileText, LayoutDashboard, WarehouseIcon,
    Menu, Languages, LucideShoppingBag, RotateCcw, BadgeDollarSign, Undo2, MoveLeft, Search, Bell, Moon,
    UserCheck,
    CalendarCheck,
    DollarSign,
    DollarSignIcon,
    Sun,
    Languages as LanguagesIcon
} from "lucide-react";
import { BeatLoader, ClipLoader } from "react-spinners";

import "../css/app.css";
import "../css/index.css";

import UserList from "./components/user/UserList";
import UserForm from "./components/user/UserForm";
import DepotList from "./components/depot/DepotList";
import DepotForm from "./components/depot/DepotForm";
import CustomerList from "./components/customer/CustomerList";
import CustomerForm from "./components/customer/CustomerForm";
import PartyPerformanceView from "./components/party/PartyPerformanceView";
import Dashboard from "./components/Dashboard";
import SuperAdminDashboard from "./components/SuperAdminDashboard";
import EmployeeList from "./components/employee/EmployeeList";
import LoanList from "./components/loan/LoanList";
import SupplierList from "./components/supplier/SupplierList";
import RoleList from "./components/role/RoleList";
import RoleForm from "./components/role/RoleForm";
import CustomerCollection from "./components/customer/CustomerCollection";
import SupplierPayment from "./components/supplier/SupplierPayment";
import LoanPayment from "./components/loan/LoanPayment";
import LoanForm from "./components/loan/LoanForm";
import ProductList from "./components/product/ProductList";
import ProductForm from './components/product/ProductForm';
import EmployeeForm from "./components/employee/EmployeeForm";
import SupplierForm from "./components/supplier/SupplierForm";
import LedgerSelect from "./components/report/LedgerSelect";
import EmployeePayment from "./components/employee/EmployeePayment";
import EmployeeAttendance from "./components/employee/EmployeeAttendance";
import UniversalLedger from "./components/report/UniversalLedger";
import ProductReportSelection from "./components/product/ProductReportSelection";
import Purchase from "./components/purchase/Purchase";
import PurchaseCreate from "./components/purchase/PurchaseCreate";
import SalesPurchaseReport from "./components/report/SalesPurchaseReport";
import Sale from "./components/sale/Sale";
import NotificationButton from "./NotificationButton";
import PurchaseReturn from "./components/purchase/PurchaseReturn";
import PurchaseReturnCreate from "./components/purchase/PurchaseReturnCreate";
import SalesCreate from "./components/sale/SalesCreate";
import SalesReturn from "./components/sale/SalesReturn";
import SalesReturnCreate from "./components/sale/SalesReturnCreate";
import Settings from "./components/Settings/Settings";
import Sidebar from "./Sidebar";
import PurchaseList from "./components/purchase/PurchaseList";
import PurchaseReturnList from "./components/purchase/PurchaseReturnList";
import SaleList from "./components/sale/SaleList";
import SalesReturnList from "./components/sale/SalesReturnList";
import DailyTransactionForm from "./components/transaction/DailyTransactionForm";
import DailyTransactionList from "./components/transaction/DailyTransactionList";
import RolePermissionsPage from "./components/permission/RolePermissionsPage";
import DepotPermissionsPage from "./components/permission/DepotPermissionsPage";
import { PermissionProvider, usePermissions, ProtectedRoute, AccessDenied } from "./components/permission/PermissionContext";
import { ThemeProvider, useTheme } from "./context/ThemeContext";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";

const CLIENT_AUTH_KEYS = [
    'user_name',
    'user_role',
    'role_name',
    'user_email',
    'depot_name',
    'depot_username',
    'owner_name',
    'depot_id',
    'role_id',
    'token',
];

const clearClientAuth = () => {
    try {
        CLIENT_AUTH_KEYS.forEach((key) => localStorage.removeItem(key));
    } catch (_) { /* ignore */ }
    try {
        const justLoggedOut = sessionStorage.getItem('auth_just_logged_out');
        const expiredMsg = sessionStorage.getItem('auth_expired_msg');
        sessionStorage.clear();
        if (justLoggedOut) {
            sessionStorage.setItem('auth_just_logged_out', justLoggedOut);
        }
        if (expiredMsg) {
            sessionStorage.setItem('auth_expired_msg', expiredMsg);
        }
    } catch (_) { /* ignore */ }
};


const authChannel = typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('app-auth')
    : null;


let logoutInProgress = false;

const broadcastLogout = () => {
    try { authChannel?.postMessage({ type: 'logout' }); } catch (_) { /* ignore */ }
    try { localStorage.setItem('app:logout', String(Date.now())); } catch (_) { /* ignore */ }
};

const handleLogout = async () => {
    if (logoutInProgress) return;
    logoutInProgress = true;

    try {
        await axios.post('/api/logout', null, { timeout: 5000 });
    } catch (_) {
        /* ignore network/401 errors and still finish client logout */
    } finally {
        clearClientAuth();
        broadcastLogout();
        window.location.replace('/login');
    }
};


axios.interceptors.response.use(
    (response) => response,
    async (error) => {
        const status = error.response?.status;
        const code = error.response?.data?.code;
        const originalConfig = error.config || {};
        const reqUrl = originalConfig.url || '';
        const onLogin = window.location.pathname.startsWith('/login');
        const isLogoutReq = reqUrl.includes('/api/logout');
        const isCheckPassReq = reqUrl.includes('/api/checkPass');

        // Auto-recover once on CSRF token mismatch (HTTP 419) without breaking session
        if (status === 419 && !originalConfig._csrfRetried && !reqUrl.includes('/sanctum/csrf-cookie')) {
            originalConfig._csrfRetried = true;
            try {
                await axios.get('/sanctum/csrf-cookie');
                return axios.request(originalConfig);
            } catch (_) { /* fall through */ }
        }

        const isSessionInvalid =
            code === 'SESSION_INVALID' ||
            code === 'CONTRACT_EXPIRED' ||
            (status === 401 && !isCheckPassReq);

        if (isSessionInvalid && !onLogin && !isLogoutReq && !logoutInProgress) {
            logoutInProgress = true;
            if (code === 'CONTRACT_EXPIRED' && error.response?.data?.message) {
                try {
                    sessionStorage.setItem('auth_expired_msg', error.response.data.message);
                } catch (_) { /* ignore */ }
            }
            broadcastLogout();
            clearClientAuth();
            window.location.replace('/login');
        }
        return Promise.reject(error);
    }
);


const buildSidebarGroups = (userRole, t) => [
    {
        title: t('group_accounting', 'Accounting'),
        icon: CreditCard,
        items: [
            { id: 'customer-accounts', name: t('nav_customer_accounts', 'Customer Accounts'), icon: Wallet, component: <CustomerCollection /> },
            { id: 'supplier-accounts', name: t('nav_supplier_accounts', 'Supplier Accounts'), icon: CreditCard, component: <SupplierPayment /> },
            { id: 'employee-payment', name: t('nav_employee_payment', 'Employee Payment'), icon: CreditCard, component: <EmployeePayment /> },
            { id: 'daily-transaction/create', name: t('nav_daily_transaction', 'Daily Transaction'), icon: DollarSign, component: <DailyTransactionForm /> },
            { id: 'loan-payment', name: t('nav_loan_payment', 'Loan payment'), icon: Wallet, component: <LoanPayment /> },
        ],
    },
    {
        title: t('group_sales_purchase', 'Sales & Purchase'),
        icon: LucideShoppingBag,
        items: [
            { id: 'sale', name: t('nav_sale_create', 'Sale Create'), icon: BadgeDollarSign, component: <Sale /> },
            { id: 'purchase', name: t('nav_purchase_create', 'Purchase Create'), icon: ShoppingBag, component: <Purchase /> },
            { id: 'sales-return', name: t('nav_sales_return_create', 'Sales Return Create'), icon: Undo2, component: <SalesReturn /> },
            { id: 'purchase-return', name: t('nav_purchase_return_create', 'Purchase Return Create'), icon: RotateCcw, component: <PurchaseReturn /> },
        ],
    },
    {
        title: t('group_setup', 'Setup'),
        icon: SettingsIcon,
        items: [
            ...(userRole === 'super-admin' ? [{ id: 'user-management', name: t('nav_user_management', 'User Management'), icon: Users, component: <UserList /> }] : []),
            ...(userRole === 'super-admin' ? [{ id: 'role-permissions', name: t('nav_role_management', 'Role Management'), icon: Users2Icon, component: <RoleList /> }] : []),
            ...(userRole === 'super-admin' ? [{ id: 'depot-management', name: t('nav_depot_management', 'Depot Management'), icon: WarehouseIcon, component: <DepotList /> }] : []),
            { id: 'customer-list', name: t('nav_customer_list', 'Customer List'), icon: Truck, component: <CustomerList /> },
            { id: 'supplier-list', name: t('nav_supplier_list', 'Supplier List'), icon: UserCheck, component: <SupplierList /> },
            { id: 'employee-portal', name: t('nav_employee_portal', 'Employee Portal'), icon: Users, component: <EmployeeList /> },
            { id: 'product-inventory', name: t('nav_product_list', 'Product List'), icon: ShoppingBag, component: <ProductList /> },
            { id: 'loan-list', name: t('nav_loan_tracking', 'Loan Tracking'), icon: UserMinus, component: <LoanList /> },
        ],
    },
    {
        title: t('group_analytics', 'Analytics'),
        icon: BarChart3,
        items: [
            { id: 'product-report', name: t('nav_product_report', 'Product Report'), icon: FileText, component: <ProductReportSelection /> },
            { id: 'sales-purchase-analysis', name: t('nav_sales_purchase_analysis', 'Sales & Purchase'), icon: FileText, component: <SalesPurchaseReport /> },
            { id: 'ledger-report', name: t('nav_ledger_reports', 'Ledger Reports'), icon: FileText, component: <LedgerSelect /> },
        ],
    },
];

const userRoleAtBoot = localStorage.getItem('user_role') || 'Role';
const depotUsernameAtBoot = localStorage.getItem('depot_username') || null;

const basename = (userRoleAtBoot === 'super-admin' || !depotUsernameAtBoot)
    ? '/'
    : `/${depotUsernameAtBoot}`;

if (basename !== '/' && window.location.pathname === '/') {
    window.location.replace(basename + '/dashboard');
}

const ROUTE_PERMISSIONS = {
    'customer-accounts': ['customer_collection.create', 'customer_adjustment.create'],
    'supplier-accounts': ['supplier_payment.create', 'supplier_adjustment.create'],
    'employee-payment': 'salary.pay',
    'daily-transaction/create': 'daily_transaction.create',
    'loan-payment': 'loans.payment',
    'sale': ['sales.create', 'sales.view'],
    'purchase': ['purchase.create', 'purchase.view'],
    'sales-return': ['sales_return.create', 'sales_return.view'],
    'purchase-return': ['purchase_return.create', 'purchase_return.view'],
    'customer-list': 'customers.view',
    'supplier-list': 'suppliers.view',
    'employee-portal': 'employees.view',
    'product-inventory': 'products.view',
    'loan-list': 'loans.view',
    'product-report': [
        'products.report_stock',
        'products.report_price',
        'products.report_movement',
        'products.report_bonus',
        'products.report_damage',
        'products.report_performance',
    ],
    'sales-purchase-analysis': [
        'reports.customer_product',
        'reports.supplier_customer',
        'reports.date_wise_sales',
        'reports.invoice_wise_sales',
    ],
    'ledger-report': [
        'customer_ledger.view',
        'supplier_ledger.view',
        'employee_ledger.view',
        'loans.view',
    ],
};

const PAGE_TRANSITIONS = [
    // Dashboard — centered zoom fade
    { prefixes: ['/dashboard'], cls: 'pt-zoom-fade' },

    // Returns MUST come before /sale and /purchase so each gets its own unique transition
    { prefixes: ['/sales-return-create', '/sales-return-edit/'], cls: 'pt-pop-in' },
    { prefixes: ['/sales-return'], cls: 'pt-slide-down' },
    { prefixes: ['/purchase-return-create', '/purchase-return-edit/'], cls: 'pt-pop-in' },
    { prefixes: ['/purchase-return'], cls: 'pt-slide-up' },

    // Sales & Invoicing — slide from right (forward / revenue)
    { prefixes: ['/sale-create', '/sale-edit/'], cls: 'pt-pop-in' },
    { prefixes: ['/sale-list', '/sale'], cls: 'pt-slide-right' },

    // Purchases & Incoming Stock — slide from left (incoming)
    { prefixes: ['/purchase-create', '/purchase-edit/'], cls: 'pt-pop-in' },
    { prefixes: ['/purchase-list', '/purchase'], cls: 'pt-slide-left' },

    // Customer Accounts & Lists
    { prefixes: ['/customer-accounts', '/dashboard/customer-payment/edit/'], cls: 'pt-flip-soft' },
    { prefixes: ['/customer-create', '/customer-update/'], cls: 'pt-pop-in' },
    { prefixes: ['/customer-'], cls: 'pt-slide-right' },

    // Supplier Accounts & Lists
    { prefixes: ['/supplier-accounts', '/dashboard/supplier-payment/edit/'], cls: 'pt-flip-soft' },
    { prefixes: ['/supplier-create', '/supplier-edit/'], cls: 'pt-pop-in' },
    { prefixes: ['/supplier-'], cls: 'pt-slide-left' },

    // Employee Payment & Portal
    { prefixes: ['/employee-payment', '/dashboard/employee-salary/edit/'], cls: 'pt-slide-down' },
    { prefixes: ['/employee-attendance'], cls: 'pt-curtain-up' },
    { prefixes: ['/employee-create', '/employee-update/'], cls: 'pt-pop-in' },
    { prefixes: ['/employee-'], cls: 'pt-slide-up' },

    // Product Inventory & Reports
    { prefixes: ['/products/create', '/products/edit/'], cls: 'pt-pop-in' },
    { prefixes: ['/product-inventory'], cls: 'pt-scale-rise' },
    { prefixes: ['/product-report'], cls: 'pt-focus-settle' },

    // Loans & Payments
    { prefixes: ['/loan-create', '/loan-update/'], cls: 'pt-pop-in' },
    { prefixes: ['/loan-payment', '/dashboard/loan-payment/edit/'], cls: 'pt-flip-soft' },
    { prefixes: ['/loan-'], cls: 'pt-flip-soft' },

    // Daily Transactions
    { prefixes: ['/daily-transaction/create'], cls: 'pt-pop-in' },
    { prefixes: ['/daily-transaction'], cls: 'pt-scale-rise' },

    // Analysis & Ledger Reports
    { prefixes: ['/sales-purchase-analysis'], cls: 'pt-focus-settle' },
    { prefixes: ['/ledger', '/ledger-report'], cls: 'pt-wipe-reveal' },

    // Settings
    { prefixes: ['/settings'], cls: 'pt-drift-diagonal' },

    // User Management
    { prefixes: ['/user-create', '/user-update/'], cls: 'pt-pop-in' },
    { prefixes: ['/user-'], cls: 'pt-flip-soft' },

    // Roles & Permissions
    { prefixes: ['/role-create', '/role-update/'], cls: 'pt-pop-in' },
    { prefixes: ['/role-permissions', '/permissions/', '/role-'], cls: 'pt-curtain-up' },

    // Depot Management
    { prefixes: ['/depot-create', '/depot-update/'], cls: 'pt-pop-in' },
    { prefixes: ['/depot-'], cls: 'pt-drift-diagonal' },
];

const getPageTransition = (pathname) => {
    const match = PAGE_TRANSITIONS.find((item) =>
        item.prefixes.some((p) => pathname.startsWith(p))
    );
    return match ? match.cls : 'pt-slide-up';
};

const SUPER_ADMIN_ONLY_ROUTES = new Set([
    'user-management',
    'role-permissions',
    'depot-management',
]);

const App = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [loading, setLoading] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [showGoodbye, setShowGoodbye] = useState(false);
    const [goodbyeName] = useState(() => localStorage.getItem('user_name') || '');
    const [showLoginReveal, setShowLoginReveal] = useState(() => {
        try {
            if (sessionStorage.getItem('auth_just_logged_in') === '1') {
                sessionStorage.removeItem('auth_just_logged_in');
                return true;
            }
        } catch (_) { /* ignore */ }
        return false;
    });
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

    useEffect(() => {
        if (!showLoginReveal) return;
        const timer = setTimeout(() => setShowLoginReveal(false), 680);
        return () => clearTimeout(timer);
    }, [showLoginReveal]);

   
    const userRole = localStorage.getItem('user_role') || 'Role';
    const depotName = localStorage.getItem('depot_name') || 'Torvexpos';
    const { hasPermission, hasAnyPermission, loaded: permissionsLoaded, contract } = usePermissions();
    const showExpiryMarquee =
        userRole !== 'super-admin' &&
        contract &&
        !contract.is_expired &&
        contract.days_left !== null &&
        contract.days_left >= 0 &&
        contract.days_left <= 15;
    const { isDark, toggleTheme } = useTheme();
    const { lang, toggleLanguage, t } = useLanguage();

    const sidebarGroups = useMemo(() => {
        return buildSidebarGroups(userRole, t)
            .map((group) => ({
                ...group,
                items: group.items.filter((item) => {
                    const perm = ROUTE_PERMISSIONS[item.id];
                    if (!perm) return true;
                    return Array.isArray(perm) ? hasAnyPermission(perm) : hasPermission(perm);
                }),
            }))
            .filter((group) => group.items.length > 0);
    }, [userRole, hasPermission, hasAnyPermission, t]);

    const DASHBOARD_ANY_PERMISSIONS = [
        'dashboard.view',
        'dashboard.live_balances',
        'dashboard.today_dues_summary',
        'dashboard.income_expense_kpis',
        'dashboard.charts',
        'dashboard.insights',
        'notifications.view',
    ];
    const canAccessDashboard = userRole === 'super-admin' || hasAnyPermission(DASHBOARD_ANY_PERMISSIONS);

    const firstAccessiblePath = useMemo(() => {
        if (canAccessDashboard) {
            return '/dashboard';
        }
        const firstGroup = sidebarGroups.find((g) => g.items.length > 0);
        return firstGroup ? `/${firstGroup.items[0].id}` : null;
    }, [canAccessDashboard, sidebarGroups]);

   
    useEffect(() => {
        const handleResize = () => {
            const mobile = window.innerWidth < 768;
            setIsMobile(mobile);
            if (mobile) setIsSidebarOpen(false);
        };
        window.addEventListener('resize', handleResize);
        handleResize();
        return () => window.removeEventListener('resize', handleResize);
    }, []);

   
    useEffect(() => {
        const onMessage = (e) => {
            if (e?.data?.type === 'logout') {
                logoutInProgress = true;
                clearClientAuth();
                window.location.replace('/login');
            }
        };
        const onStorage = (e) => {
            if (e.key === 'app:logout') {
                logoutInProgress = true;
                clearClientAuth();
                window.location.replace('/login');
            }
        };
        authChannel?.addEventListener('message', onMessage);
        window.addEventListener('storage', onStorage);
        return () => {
            authChannel?.removeEventListener('message', onMessage);
            window.removeEventListener('storage', onStorage);
        };
    }, []);

  
    const lastUserActiveRef = useRef(Date.now());

    useIdleTimer({
        onIdle: handleLogout,
        onAction: () => {
            lastUserActiveRef.current = Date.now();
        },
        timeout: 1000 * 60 * 30,
        throttle: 500,
        crossTab: true,
        name: 'app-idle',
    });

    useEffect(() => {
        const checkUserStatus = async () => {
            if (logoutInProgress) return;
            try {
                const isRecentlyActive = (Date.now() - lastUserActiveRef.current) < 120000;
                const { data } = await axios.get('/api/checkStatus', {
                    params: isRecentlyActive ? { active: 1 } : undefined,
                });
                if (data?.active === false) {
                    handleLogout();
                }
            } catch (err) {
                /* ignore transient network errors; interceptor handles 401/CONTRACT_EXPIRED */
            }
        };
        const statusInterval = setInterval(checkUserStatus, 60000);
        const onVisibility = () => {
            if (document.visibilityState === 'visible') {
                checkUserStatus();
            }
        };
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            clearInterval(statusInterval);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, []);

   
    useEffect(() => {
        setLoading(true);
        const timer = setTimeout(() => setLoading(false), 220);
        return () => clearTimeout(timer);
    }, [location.pathname]);

    const goSettings = () => navigate('/settings');

    const handleLogoutClick = async () => {
        if (isLoggingOut || logoutInProgress) return;
        setIsLoggingOut(true);
        try {
            sessionStorage.setItem('auth_just_logged_out', '1');
        } catch (_) { /* ignore */ }
        // Fade dashboard down cleanly, slide solid Goodbye curtain down with zero flash
        setTimeout(() => setShowGoodbye(true), 160);
        await new Promise((resolve) => setTimeout(resolve, 1650));
        try {
            await handleLogout();
        } finally {
            setIsLoggingOut(false);
        }
    };

    return (
        <>
            {showGoodbye && (
                <div className="auth-goodbye-overlay">
                    <span
                        className="auth-welcome-step-1 w-14 h-14 rounded-2xl border flex items-center justify-center mb-1 overflow-hidden"
                        style={{
                            backgroundColor: isDark ? "rgba(255, 255, 255, 0.1)" : "rgba(59, 110, 140, 0.1)",
                            borderColor: isDark ? "rgba(255, 255, 255, 0.2)" : "rgba(59, 110, 140, 0.22)",
                        }}
                    >
                        <img
                            src="/favicon/android-chrome-192x192.png"
                            alt="Torvexpos"
                            className="w-full h-full object-contain"
                        />
                    </span>
                    <div
                        className="auth-welcome-step-1 text-xs font-semibold tracking-widest uppercase"
                        style={{ color: isDark ? "rgba(255, 255, 255, 0.72)" : "var(--text-secondary)" }}
                    >
                        {lang === 'bn' ? 'বিদায়' : 'Goodbye'}
                    </div>
                    <h2
                        className="auth-welcome-step-2 text-2xl sm:text-3xl font-bold tracking-tight"
                        style={{ color: isDark ? "#ffffff" : "var(--text-primary)" }}
                    >
                        {lang === 'bn' ? 'আবার দেখা হবে!' : 'See you soon!'}
                    </h2>
                    {goodbyeName && (
                        <div
                            className="auth-welcome-step-3 text-sm sm:text-base font-medium"
                            style={{ color: isDark ? "rgba(255, 255, 255, 0.88)" : "var(--text-secondary)" }}
                        >
                            {goodbyeName}
                        </div>
                    )}
                </div>
            )}
            <div className={`h-screen flex flex-col overflow-hidden antialiased ${isLoggingOut ? 'auth-logout-break' : ''}`}>
            {showLoginReveal && <div className="auth-curtain-reveal" />}
            <div className="flex flex-1 relative overflow-hidden">
                <Sidebar
                    isSidebarOpen={isSidebarOpen}
                    setIsSidebarOpen={setIsSidebarOpen}
                    sidebarGroups={sidebarGroups}
                    isMobile={isMobile}
                    onClose={() => setIsSidebarOpen(false)}
                    showDashboard={canAccessDashboard}
                    showSettings={userRole === 'admin' && hasPermission('settings.view')}
                    onSettingsClick={goSettings}
                    onLogoutClick={handleLogoutClick}
                    isLoggingOut={isLoggingOut}
                    userRole={userRole}
                />

                <div className="flex-1 flex flex-col min-w-0 transition-all duration-300 main-bg">
                    <header className="print:hidden min-h-[56px] flex justify-between items-center px-3 sm:px-5 header z-40">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <button
                                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                                className="w-9 h-9 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] flex items-center justify-center transition shrink-0"
                                aria-label="Toggle Menu"
                            >
                                <Menu size={18} strokeWidth={1.85} />
                            </button>
                            <Link to="/dashboard" className="hidden md:flex flex-col leading-tight min-w-0">
                                <span className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)] truncate">
                                    {depotName}
                                </span>
                                {localStorage.getItem('owner_name') && (
                                    <span className="text-[11px] font-medium text-[var(--text-muted)] truncate">
                                        {localStorage.getItem('owner_name')}
                                    </span>
                                )}
                            </Link>
                        </div>
                        <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3 py-1 sm:py-0">
                            <div className="flex items-center gap-1.5 sm:gap-2">
                                <button
                                    type="button"
                                    onClick={toggleLanguage}
                                    title="Switch Language (EN / বাংলা)"
                                    className="px-2 py-0.5 sm:py-1 text-[11px] sm:text-xs font-semibold rounded-md border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition"
                                >
                                    {lang === 'en' ? 'বাং' : 'EN'}
                                </button>
                                <button
                                    type="button"
                                    onClick={toggleTheme}
                                    title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
                                    className="p-1 sm:p-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition"
                                >
                                    {isDark ? <Sun size={15} /> : <Moon size={15} />}
                                </button>
                            </div>
                            {(userRole === 'super-admin' || hasPermission('notifications.view')) && (
                                <div className="flex items-center sm:border-l sm:pl-3 sm:border-[var(--border)]">
                                    <NotificationButton />
                                </div>
                            )}
                        </div>
                    </header>

                    <main className="flex-1 overflow-y-auto overflow-x-hidden p-2 relative" style={{ background: "var(--bg-main)" }}>
                        {showExpiryMarquee && (
                            <div
                                className="mb-2 rounded border px-3 py-1.5 text-xs font-semibold flex items-center gap-2 print:hidden"
                                style={{
                                    backgroundColor: "var(--warning-bg)",
                                    borderColor: "var(--warning-border, var(--warning))",
                                    color: "var(--warning)",
                                }}
                            >
                                <Bell size={14} className="shrink-0" />
                                <div className="tvx-marquee-wrap flex-1 min-w-0">
                                    <span className="tvx-marquee-track">
                                        {lang === 'bn'
                                            ? contract.days_left === 0
                                                ? `সতর্কবার্তা: আপনার ডিপোর কনট্রাক্টের মেয়াদ আজ (${contract.expiry_date}) রাত ১২:০০ টায় শেষ হবে! অনুগ্রহ করে দ্রুত সাবস্ক্রিপশন ফি পরিশোধ করে কনট্রাক্ট নবায়ন করুন।`
                                                : `সতর্কবার্তা: আপনার ডিপোর কনট্রাক্টের মেয়াদ শেষ হতে আর মাত্র ${contract.days_left} দিন বাকি আছে (মেয়াদ: ${contract.expiry_date})। রাত ১২:০০ টায় অটো-লক এড়াতে অনুগ্রহ করে সাবস্ক্রিপশন ফি পরিশোধ করে কনট্রাক্ট নবায়ন করুন।`
                                            : contract.days_left === 0
                                                ? `Reminder: Your depot contract expires tonight (${contract.expiry_date}) at 12:00 AM! Please pay the subscription fee to renew your contract and avoid lockout.`
                                                : `Reminder: Only ${contract.days_left} day(s) remaining before your depot contract expires (${contract.expiry_date}). Please pay the subscription fee to renew before midnight lock.`}
                                    </span>
                                </div>
                            </div>
                        )}
                        <div
                            key={location.pathname}
                            className={`max-w-[1600px] mx-auto ${getPageTransition(location.pathname)}`}
                        >
                            <Routes>
                                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                                <Route
                                    path="/dashboard"
                                    element={
                                        userRole === 'super-admin' ? (
                                            <SuperAdminDashboard />
                                        ) : !permissionsLoaded ? (
                                            <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                                                {lang === 'bn' ? 'পারমিশন যাচাই হচ্ছে...' : 'Checking permissions...'}
                                            </div>
                                        ) : hasAnyPermission(DASHBOARD_ANY_PERMISSIONS) ? (
                                            <Dashboard />
                                        ) : firstAccessiblePath && firstAccessiblePath !== '/dashboard' ? (
                                            <Navigate to={firstAccessiblePath} replace />
                                        ) : (
                                            <AccessDenied
                                                message={
                                                    lang === 'bn'
                                                        ? 'আপনার ডিপো প্যাকেজে কোনো মডিউল চালু নেই।'
                                                        : 'No modules are enabled for your depot package.'
                                                }
                                            />
                                        )
                                    }
                                />
                                {sidebarGroups.flatMap(group => group.items.map(item => {
                                    const reqPerm = ROUTE_PERMISSIONS[item.id];
                                    return (
                                        <Route
                                            key={item.id}
                                            path={`/${item.id}`}
                                            element={
                                                <ProtectedRoute
                                                    permission={Array.isArray(reqPerm) ? undefined : reqPerm}
                                                    anyOf={Array.isArray(reqPerm) ? reqPerm : undefined}
                                                    superAdminOnly={SUPER_ADMIN_ONLY_ROUTES.has(item.id)}
                                                >
                                                    {item.component}
                                                </ProtectedRoute>
                                            }
                                        />
                                    );
                                }))}
                                <Route path="/depot-create" element={<ProtectedRoute superAdminOnly><DepotForm /></ProtectedRoute>} />
                                <Route path="/depot-update/:id" element={<ProtectedRoute superAdminOnly><DepotForm /></ProtectedRoute>} />
                                <Route path="/permissions/depots" element={<ProtectedRoute superAdminOnly><DepotPermissionsPage /></ProtectedRoute>} />
                                <Route path="/permissions/depots/:depotId" element={<ProtectedRoute superAdminOnly><DepotPermissionsPage /></ProtectedRoute>} />
                                <Route path="/permissions/roles" element={<ProtectedRoute superAdminOnly><RolePermissionsPage /></ProtectedRoute>} />
                                <Route path="/permissions/roles/:roleId" element={<ProtectedRoute superAdminOnly><RolePermissionsPage /></ProtectedRoute>} />
                                <Route path="/loan-create" element={<ProtectedRoute permission="loans.create"><LoanForm /></ProtectedRoute>} />
                                <Route path="/loan-update/:id" element={<ProtectedRoute permission="loans.edit"><LoanForm /></ProtectedRoute>} />
                                <Route path="/customer-create" element={<ProtectedRoute permission="customers.create"><CustomerForm /></ProtectedRoute>} />
                                <Route path="/customer-update/:id" element={<ProtectedRoute permission="customers.edit"><CustomerForm /></ProtectedRoute>} />
                                <Route path="/customer-performance/:id" element={<ProtectedRoute permission="customers.performance"><PartyPerformanceView kind="customer" /></ProtectedRoute>} />
                                <Route path="/products/create" element={<ProtectedRoute permission="products.create"><ProductForm /></ProtectedRoute>} />
                                <Route path="/products/edit/:id" element={<ProtectedRoute permission="products.edit"><ProductForm /></ProtectedRoute>} />
                                <Route path="/employee-create" element={<ProtectedRoute permission="employees.create"><EmployeeForm /></ProtectedRoute>} />
                                <Route path="/employee-update/:id" element={<ProtectedRoute permission="employees.edit"><EmployeeForm /></ProtectedRoute>} />
                                <Route path="/supplier-create" element={<ProtectedRoute permission="suppliers.create"><SupplierForm /></ProtectedRoute>} />
                                <Route path="/supplier-edit/:id" element={<ProtectedRoute permission="suppliers.edit"><SupplierForm /></ProtectedRoute>} />
                                <Route path="/supplier-performance/:id" element={<ProtectedRoute permission="suppliers.performance"><PartyPerformanceView kind="supplier" /></ProtectedRoute>} />
                                <Route path="/role-create" element={<ProtectedRoute superAdminOnly><RoleForm /></ProtectedRoute>} />
                                <Route path="/role-update/:id" element={<ProtectedRoute superAdminOnly><RoleForm /></ProtectedRoute>} />
                                <Route path="/user-create" element={<ProtectedRoute superAdminOnly><UserForm /></ProtectedRoute>} />
                                <Route path="/user-update/:id" element={<ProtectedRoute superAdminOnly><UserForm /></ProtectedRoute>} />
                                <Route path="/ledger" element={<ProtectedRoute anyOf={['reports.ledger_print', 'customer_ledger.view', 'supplier_ledger.view', 'employee_ledger.view', 'loans.view']}><UniversalLedger /></ProtectedRoute>} />
                                <Route path="/dashboard/customer-payment/edit/:id" element={<ProtectedRoute permission="customer_ledger.edit"><CustomerCollection /></ProtectedRoute>} />
                                <Route path="/dashboard/supplier-payment/edit/:id" element={<ProtectedRoute permission="supplier_ledger.edit"><SupplierPayment /></ProtectedRoute>} />
                                <Route path="/dashboard/employee-salary/edit/:id" element={<ProtectedRoute permission="employee_ledger.edit"><EmployeePayment /></ProtectedRoute>} />
                                <Route path="/dashboard/loan-payment/edit/:id" element={<ProtectedRoute permission="loan_ledger.edit"><LoanPayment /></ProtectedRoute>} />
                                <Route path="/purchase-create" element={<ProtectedRoute permission="purchase.create"><PurchaseCreate /></ProtectedRoute>} />
                                <Route path="/purchase-edit/:id" element={<ProtectedRoute permission="purchase.edit"><PurchaseCreate /></ProtectedRoute>} />
                                <Route path="/purchase-return-create" element={<ProtectedRoute permission="purchase_return.create"><PurchaseReturnCreate /></ProtectedRoute>} />
                                <Route path="/purchase-return-edit/:id" element={<ProtectedRoute permission="purchase_return.edit"><PurchaseReturnCreate /></ProtectedRoute>} />
                                <Route path="/sale-create" element={<ProtectedRoute permission="sales.create"><SalesCreate /></ProtectedRoute>} />
                                <Route path="/sale-edit/:id" element={<ProtectedRoute permission="sales.edit"><SalesCreate /></ProtectedRoute>} />
                                <Route path="/sales-return-create" element={<ProtectedRoute permission="sales_return.create"><SalesReturnCreate /></ProtectedRoute>} />
                                <Route path="/sales-return-edit/:id" element={<ProtectedRoute permission="sales_return.edit"><SalesReturnCreate /></ProtectedRoute>} />
                                <Route path="/purchase-list" element={<ProtectedRoute permission="purchase.view"><PurchaseList /></ProtectedRoute>} />
                                <Route path="/purchase-return-list" element={<ProtectedRoute permission="purchase_return.view"><PurchaseReturnList /></ProtectedRoute>} />
                                <Route path="/sale-list" element={<ProtectedRoute permission="sales.view"><SaleList /></ProtectedRoute>} />
                                <Route path="/sales-return-list" element={<ProtectedRoute permission="sales_return.view"><SalesReturnList /></ProtectedRoute>} />
                                <Route path="/settings" element={<ProtectedRoute permission="settings.view"><Settings /></ProtectedRoute>} />
                                <Route path="/daily-transactions" element={<ProtectedRoute permission="daily_transaction.view"><DailyTransactionList /></ProtectedRoute>} />
                                <Route path="/daily-transaction/:id" element={<ProtectedRoute permission="daily_transaction.edit"><DailyTransactionForm /></ProtectedRoute>} />
                                <Route path="/employee-attendance" element={<ProtectedRoute permission="attendance.manage"><EmployeeAttendance /></ProtectedRoute>} />
                                <Route path="*" element={<div className="flex flex-col items-center justify-center h-full text-slate-400">
                                    <div className="text-4xl font-bold mb-2">404</div>
                                    <div className="text-sm">Page Not Found</div>
                                </div>} />
                            </Routes>
                        </div>
                    </main>

                    <footer className="h-10 px-6 shrink-0 bg-[var(--border)] flex items-center justify-between">
                        <div className="flex gap-4 text-xs text-slate-400 tracking-widest"></div>
                        <p className="text-[11px] text-slate-500 font-medium">
                            Developed by &copy;Mustafizur Rahman
                        </p>
                    </footer>
                </div>
            </div>
        </div>
        </>
    );
};

const rootElement = document.getElementById("app");
if (rootElement) {
    ReactDOM.createRoot(rootElement).render(
        <React.StrictMode>
            <ThemeProvider>
                <LanguageProvider>
                    <BrowserRouter basename={basename === '/' ? undefined : basename}>
                        <PermissionProvider>
                            <App />
                        </PermissionProvider>
                    </BrowserRouter>
                </LanguageProvider>
            </ThemeProvider>
        </React.StrictMode>
    );
}