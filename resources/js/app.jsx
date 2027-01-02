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
import "../css/motion.css";
import Glass3DOverlay from "./components/Glass3DOverlay";

import UserList from "./components/user/UserList";
import UserForm from "./components/user/UserForm";
import DepotList from "./components/depot/DepotList";
import DepotForm from "./components/depot/DepotForm";
import CustomerList from "./components/customer/CustomerList";
import CustomerForm from "./components/customer/CustomerForm";
import { isSafeSlug } from "./utils/security";
import PartyPerformanceView from "./components/party/PartyPerformanceView";
import EmployeeAnalysisView from "./components/employee/EmployeeAnalysisView";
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
import LoanAnalysisView from "./components/loan/LoanAnalysisView";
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
    'depot_logo_url',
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
];

const userRoleAtBoot = localStorage.getItem('user_role') || 'Role';
const depotUsernameAtBoot = localStorage.getItem('depot_username') || null;

const safeDepotSlug = isSafeSlug(depotUsernameAtBoot) ? depotUsernameAtBoot : null;
const basename = (userRoleAtBoot === 'super-admin' || !safeDepotSlug)
    ? '/'
    : `/${safeDepotSlug}`;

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
    // Dashboard — centered depth push (SuperAdmin gets mt-super-bloom in render)
    { prefixes: ['/dashboard'], cls: 'mt-depth-push' },

    // Sales Returns — specific routes first
    { prefixes: ['/sales-return-create', '/sales-return-edit/'], cls: 'mt-return-sheet' },
    { prefixes: ['/sales-return-list'], cls: 'mt-return-ledger' },
    { prefixes: ['/sales-return'], cls: 'mt-return-drop' },

    // Purchase Returns — specific routes first
    { prefixes: ['/purchase-return-create', '/purchase-return-edit/'], cls: 'mt-pr-sheet' },
    { prefixes: ['/purchase-return-list'], cls: 'mt-pr-list' },
    { prefixes: ['/purchase-return'], cls: 'mt-pr-drop' },

    // Sales & Invoicing — forward revenue glide / 3D order tilt
    { prefixes: ['/sale-create', '/sale-edit/'], cls: 'mt-sale-order-tilt' },
    { prefixes: ['/sale-list'], cls: 'mt-sale-list-pan' },
    { prefixes: ['/sale'], cls: 'mt-sale-glide' },

    // Purchases & Incoming Stock — incoming left glide / reverse tilt
    { prefixes: ['/purchase-create', '/purchase-edit/'], cls: 'mt-purchase-order-tilt' },
    { prefixes: ['/purchase-list'], cls: 'mt-purchase-list-pan' },
    { prefixes: ['/purchase'], cls: 'mt-purchase-glide' },

    // Customer Accounts, Performance & Lists
    { prefixes: ['/customer-performance'], cls: 'mt-customer-perf-zoom' },
    { prefixes: ['/customer-accounts', '/dashboard/customer-payment/edit/'], cls: 'mt-customer-collect-rise' },
    { prefixes: ['/customer-create', '/customer-update/'], cls: 'mt-customer-card-flip' },
    { prefixes: ['/customer-'], cls: 'mt-customer-sweep' },

    // Supplier Accounts, Performance & Lists
    { prefixes: ['/supplier-performance'], cls: 'mt-supplier-perf-zoom' },
    { prefixes: ['/supplier-accounts', '/dashboard/supplier-payment/edit/'], cls: 'mt-supplier-pay-rise' },
    { prefixes: ['/supplier-create', '/supplier-edit/'], cls: 'mt-supplier-card-flip' },
    { prefixes: ['/supplier-'], cls: 'mt-supplier-sweep' },

    // Employee Analysis, Payment, Attendance & Portal
    { prefixes: ['/employee-analysis'], cls: 'mt-employee-analysis-bloom' },
    { prefixes: ['/employee-payment', '/dashboard/employee-salary/edit/'], cls: 'mt-employee-pay-slide' },
    { prefixes: ['/employee-attendance'], cls: 'mt-employee-attend-curtain' },
    { prefixes: ['/employee-create', '/employee-update/'], cls: 'mt-employee-form-pop' },
    { prefixes: ['/employee-'], cls: 'mt-employee-roster' },

    // Product Inventory & Reports
    { prefixes: ['/products/create', '/products/edit/'], cls: 'mt-product-form-snap' },
    { prefixes: ['/product-inventory'], cls: 'mt-product-vault' },
    { prefixes: ['/product-report'], cls: 'mt-product-report-focus' },

    // Loans & Payments
    { prefixes: ['/loan-create', '/loan-update/'], cls: 'mt-loan-form-pop' },
    { prefixes: ['/loan-payment', '/dashboard/loan-payment/edit/'], cls: 'mt-loan-pay-slide' },
    { prefixes: ['/loan-'], cls: 'mt-loan-flip' },

    // Daily Transactions
    { prefixes: ['/daily-transaction/create'], cls: 'mt-tx-form-push' },
    { prefixes: ['/daily-transaction'], cls: 'mt-tx-scale-rise' },

    // Analysis & Ledger Reports
    { prefixes: ['/sales-purchase-analysis'], cls: 'mt-report-focus' },
    { prefixes: ['/ledger-report'], cls: 'mt-ledger-select-drop' },
    { prefixes: ['/ledger'], cls: 'mt-ledger-pan' },

    // Settings
    { prefixes: ['/settings'], cls: 'mt-settings-drift' },

    // User Management
    { prefixes: ['/user-create', '/user-update/'], cls: 'mt-user-form-pop' },
    { prefixes: ['/user-'], cls: 'mt-user-reveal' },

    // Roles & Permissions
    { prefixes: ['/role-create', '/role-update/'], cls: 'mt-role-form-pop' },
    { prefixes: ['/permissions/'], cls: 'mt-perm-matrix-wave' },
    { prefixes: ['/role-permissions', '/role-'], cls: 'mt-role-curtain' },

    // Depot Management
    { prefixes: ['/depot-create', '/depot-update/'], cls: 'mt-depot-form-pop' },
    { prefixes: ['/depot-'], cls: 'mt-depot-drift' },
];

const getPageTransition = (pathname, isSuperAdmin = false) => {
    if (pathname === '/dashboard' && isSuperAdmin) return 'mt-super-bloom';
    const match = PAGE_TRANSITIONS.find((item) =>
        item.prefixes.some((p) => pathname.startsWith(p))
    );
    return match ? match.cls : 'mt-mist-dissolve';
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
    const { hasPermission, hasAnyPermission, loaded: permissionsLoaded, contract, isImpersonating, impersonatingAdminName } = usePermissions();
    const [returningToAdmin, setReturningToAdmin] = useState(false);

    const handleBannerReturnToAdmin = async () => {
        if (returningToAdmin) return;
        setReturningToAdmin(true);
        try {
            const res = await axios.post('/api/return-to-admin');
            if (res.data?.status === 'success') {
                const u = res.data?.user;
                const roleNameRaw = u?.role?.name || '';
                const formattedRole = roleNameRaw.toLowerCase().replace(/\s+/g, '-');
                localStorage.setItem('user_name', u?.name || '');
                localStorage.setItem('user_email', u?.email || '');
                localStorage.setItem('user_role', u?.role?.slug || formattedRole);
                localStorage.setItem('role_name', roleNameRaw);
                localStorage.setItem('role_id', String(u?.role_id ?? '1'));
                localStorage.removeItem('depot_id');
                localStorage.removeItem('depot_name');
                localStorage.removeItem('owner_name');
                localStorage.removeItem('depot_username');
                localStorage.removeItem('depot_logo_url');
                localStorage.removeItem('impersonating_admin_name');
                window.location.replace(res.data.redirect || '/dashboard');
            }
        } catch (err) {
            localStorage.removeItem('impersonating_admin_name');
            window.location.reload();
        } finally {
            setReturningToAdmin(false);
        }
    };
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
        const timer = setTimeout(() => setLoading(false), 320);
        return () => clearTimeout(timer);
    }, [location.pathname]);

    const getRouteLoadingLabel = (pathname) => {
        const p = String(pathname || '').toLowerCase();
        const bn = lang === 'bn';
        const routes = [
            { match: '/dashboard', en: 'Loading Dashboard...', bn: 'ড্যাশবোর্ড লোড হচ্ছে...' },
            { match: '/customer-performance', en: 'Loading Customer Performance...', bn: 'কাস্টমার পারফরম্যান্স লোড হচ্ছে...' },
            { match: '/supplier-performance', en: 'Loading Supplier Performance...', bn: 'সাপ্লায়ার পারফরম্যান্স লোড হচ্ছে...' },
            { match: '/employee-analysis', en: 'Loading Employee Analysis...', bn: 'কর্মচারী অ্যানালাইসিস লোড হচ্ছে...' },
            { match: '/sales-return-list', en: 'Loading Sales Return List...', bn: 'সেলস রিটার্ন তালিকা লোড হচ্ছে...' },
            { match: '/sales-return', en: 'Loading Sales Return...', bn: 'সেলস রিটার্ন লোড হচ্ছে...' },
            { match: '/sale-list', en: 'Loading Sale List...', bn: 'বিক্রয় তালিকা লোড হচ্ছে...' },
            { match: '/sale-create', en: 'Loading Sale Form...', bn: 'বিক্রয় ফর্ম লোড হচ্ছে...' },
            { match: '/sale-edit', en: 'Loading Sale Editor...', bn: 'বিক্রয় সম্পাদনা লোড হচ্ছে...' },
            { match: '/sale', en: 'Loading Product Sale...', bn: 'পণ্য বিক্রয় লোড হচ্ছে...' },
            { match: '/purchase-return-list', en: 'Loading Purchase Return List...', bn: 'পারচেজ রিটার্ন তালিকা লোড হচ্ছে...' },
            { match: '/purchase-return', en: 'Loading Purchase Return...', bn: 'পারচেজ রিটার্ন লোড হচ্ছে...' },
            { match: '/purchase-list', en: 'Loading Purchase List...', bn: 'ক্রয় তালিকা লোড হচ্ছে...' },
            { match: '/purchase-create', en: 'Loading Purchase Form...', bn: 'ক্রয় ফর্ম লোড হচ্ছে...' },
            { match: '/purchase-edit', en: 'Loading Purchase Editor...', bn: 'ক্রয় সম্পাদনা লোড হচ্ছে...' },
            { match: '/purchase', en: 'Loading Purchase...', bn: 'পণ্য ক্রয় লোড হচ্ছে...' },
            { match: '/customer-accounts', en: 'Loading Customer Collection...', bn: 'কাস্টমার কালেকশন লোড হচ্ছে...' },
            { match: '/customer-list', en: 'Loading Customer List...', bn: 'কাস্টমার তালিকা লোড হচ্ছে...' },
            { match: '/customer-create', en: 'Loading Customer Form...', bn: 'কাস্টমার ফর্ম লোড হচ্ছে...' },
            { match: '/customer-update', en: 'Loading Customer Form...', bn: 'কাস্টমার ফর্ম লোড হচ্ছে...' },
            { match: '/supplier-accounts', en: 'Loading Supplier Payment...', bn: 'সাপ্লায়ার পেমেন্ট লোড হচ্ছে...' },
            { match: '/supplier-list', en: 'Loading Supplier List...', bn: 'সাপ্লায়ার তালিকা লোড হচ্ছে...' },
            { match: '/supplier-create', en: 'Loading Supplier Form...', bn: 'সাপ্লায়ার ফর্ম লোড হচ্ছে...' },
            { match: '/supplier-edit', en: 'Loading Supplier Form...', bn: 'সাপ্লায়ার ফর্ম লোড হচ্ছে...' },
            { match: '/products', en: 'Loading Products...', bn: 'পণ্য তালিকা লোড হচ্ছে...' },
            { match: '/employee-attendance', en: 'Loading Attendance...', bn: 'হাজিরা লোড হচ্ছে...' },
            { match: '/employee-payment', en: 'Loading Employee Payment...', bn: 'কর্মচারী পেমেন্ট লোড হচ্ছে...' },
            { match: '/employee', en: 'Loading Employee Portal...', bn: 'কর্মচারী পোর্টাল লোড হচ্ছে...' },
            { match: '/loan-payment', en: 'Loading Loan Payment...', bn: 'লোন পেমেন্ট লোড হচ্ছে...' },
            { match: '/loan-analysis', en: 'Loading Loan Analysis...', bn: 'লোন বিশ্লেষণ লোড হচ্ছে...' },
            { match: '/loan', en: 'Loading Loan Management...', bn: 'লোন ম্যানেজমেন্ট লোড হচ্ছে...' },
            { match: '/daily-transaction', en: 'Loading Daily Transactions...', bn: 'দৈনিক লেনদেন লোড হচ্ছে...' },
            { match: '/ledger', en: 'Loading Ledger Statement...', bn: 'লেজার বিবরণী লোড হচ্ছে...' },
            { match: '/user-management', en: 'Loading User Management...', bn: 'ইউজার ম্যানেজমেন্ট লোড হচ্ছে...' },
            { match: '/user-create', en: 'Loading User Form...', bn: 'ইউজার ফর্ম লোড হচ্ছে...' },
            { match: '/user-update', en: 'Loading User Form...', bn: 'ইউজার ফর্ম লোড হচ্ছে...' },
            { match: '/role-permissions', en: 'Loading Role Management...', bn: 'রোল ম্যানেজমেন্ট লোড হচ্ছে...' },
            { match: '/role-create', en: 'Loading Role Form...', bn: 'রোল ফর্ম লোড হচ্ছে...' },
            { match: '/role-update', en: 'Loading Role Form...', bn: 'রোল ফর্ম লোড হচ্ছে...' },
            { match: '/permissions', en: 'Loading Permissions...', bn: 'পারমিশন লোড হচ্ছে...' },
            { match: '/depot-management', en: 'Loading Depot Management...', bn: 'ডিপো ম্যানেজমেন্ট লোড হচ্ছে...' },
            { match: '/depot-create', en: 'Loading Depot Form...', bn: 'ডিপো ফর্ম লোড হচ্ছে...' },
            { match: '/depot-update', en: 'Loading Depot Form...', bn: 'ডিপো ফর্ম লোড হচ্ছে...' },
            { match: '/settings', en: 'Loading Settings...', bn: 'সেটিংস লোড হচ্ছে...' },
        ];
        const found = routes.find((r) => p.includes(r.match));
        if (found) return bn ? found.bn : found.en;
        return bn ? 'পেজ লোড হচ্ছে...' : 'Loading Page...';
    };

    const goSettings = () => navigate('/settings');

    const handleLogoutClick = async () => {
        if (isLoggingOut || logoutInProgress) return;
        setIsLoggingOut(true);
        try {
            sessionStorage.setItem('auth_just_logged_out', '1');
        } catch (_) { /* ignore */ }
        // Show solid Goodbye overlay immediately and keep it covering the screen until /login loads
        setShowGoodbye(true);
        await new Promise((resolve) => setTimeout(resolve, 1300));
        try {
            await handleLogout();
        } finally {
            setIsLoggingOut(false);
        }
    };

    return (
        <>
            {loading && !showGoodbye && (
                <div
                    className="fixed inset-0 z-[9990] flex items-center justify-center pointer-events-none backdrop-blur-sm transition-opacity duration-200"
                    style={{
                        backgroundColor: isDark ? 'rgba(11, 20, 25, 0.35)' : 'rgba(226, 236, 243, 0.38)',
                    }}
                    aria-live="polite"
                    aria-busy="true"
                >
                    <div
                        className="neu-route-loader flex flex-col items-center gap-3 px-7 py-5 rounded-3xl border backdrop-blur-md"
                        style={{
                            backgroundColor: isDark ? 'rgba(19, 33, 41, 0.86)' : 'rgba(232, 239, 244, 0.9)',
                            borderColor: isDark ? 'rgba(94, 234, 212, 0.16)' : 'rgba(255, 255, 255, 0.82)',
                            boxShadow: 'var(--neu-shadow-lg)',
                        }}
                    >
                        <div className="neu-icon-well w-12 h-12 rounded-2xl flex items-center justify-center text-[var(--primary)]">
                            <ClipLoader color="var(--primary)" size={24} speedMultiplier={0.95} />
                        </div>
                        <span className="text-xs sm:text-[13px] font-semibold text-[var(--text-primary)] tracking-wide whitespace-nowrap">
                            {getRouteLoadingLabel(location.pathname)}
                        </span>
                    </div>
                </div>
            )}
            {showGoodbye && (
                <Glass3DOverlay
                    variant="goodbye"
                    title={
                        goodbyeName
                            ? lang === 'bn'
                                ? `শুভ বিদায়, ${goodbyeName}`
                                : `Goodbye, ${goodbyeName}`
                            : lang === 'bn'
                                ? 'শুভ বিদায়'
                                : 'Goodbye'
                    }
                    subtitle={lang === 'bn' ? 'আবার দেখা হবে!' : 'See you soon!'}
                    tagline={
                        lang === 'bn'
                            ? 'সেশন নিরাপদে বন্ধ হচ্ছে…'
                            : 'Securely signing you out…'
                    }
                    duration={1650}
                />
            )}
            <div className={`neu-shell h-screen flex flex-col overflow-hidden antialiased ${isLoggingOut ? 'auth-logout-break' : ''}`}>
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

                <div className="flex-1 flex flex-col min-w-0 transition-all duration-300 main-bg neu-shell-body">
                    <header className="print:hidden neu-shell-header min-h-[56px] sm:min-h-[60px] flex justify-between items-center gap-2 px-2.5 sm:px-5 py-1.5 sm:py-0 z-40 max-w-full">
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                            <button
                                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                                className="neu-shell-btn w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
                                aria-label="Toggle Menu"
                            >
                                <Menu size={18} strokeWidth={1.9} />
                            </button>
                            <Link to="/dashboard" className="flex items-center leading-tight min-w-0 neu-shell-brand">
                                <span
                                    className="text-[13px] sm:text-[15px] lg:text-base font-bold tracking-tight text-[var(--text-primary)] truncate max-w-[160px] sm:max-w-[260px] lg:max-w-[360px]"
                                    title={depotName}
                                >
                                    {depotName}
                                </span>
                            </Link>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-3 min-w-0">
                            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                                <button
                                    type="button"
                                    onClick={toggleLanguage}
                                    title="Switch Language (EN / বাংলা)"
                                    className="neu-shell-btn neu-shell-btn-pill px-2.5 h-8 sm:h-9 text-[11px] sm:text-xs font-semibold rounded-xl shrink-0"
                                >
                                    {lang === 'en' ? 'বাং' : 'EN'}
                                </button>
                                <button
                                    type="button"
                                    onClick={toggleTheme}
                                    title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
                                    className="neu-shell-btn w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0"
                                >
                                    {isDark ? <Sun size={15} /> : <Moon size={15} />}
                                </button>
                            </div>
                            {(userRole === 'super-admin' || hasPermission('notifications.view')) && (
                                <div className="flex items-center sm:pl-3 neu-shell-notif-sep shrink-0 max-w-full">
                                    <NotificationButton />
                                </div>
                            )}
                        </div>
                    </header>

                    <main className="flex-1 overflow-y-auto overflow-x-hidden p-1.5 sm:p-3 lg:p-4 relative neu-shell-main min-w-0 max-w-full">
                        {isImpersonating && (
                            <div
                                className="mb-2.5 neu-card rounded-xl px-3.5 py-2 border flex flex-wrap items-center justify-between gap-2 print:hidden"
                                style={{
                                    backgroundColor: 'var(--info-bg)',
                                    borderColor: 'var(--info-border)',
                                }}
                            >
                                <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2 min-w-0">
                                    <span
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{ backgroundColor: 'var(--primary)' }}
                                    />
                                    <span className="truncate">
                                        {lang === 'bn'
                                            ? `সুপার অ্যাডমিন ফুল অ্যাক্সেস (${impersonatingAdminName || 'Super Admin'}) — ${localStorage.getItem('depot_name') || 'Depot'}`
                                            : `Super Admin Full Access (${impersonatingAdminName || 'Super Admin'}) — ${localStorage.getItem('depot_name') || 'Depot'}`}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    disabled={returningToAdmin}
                                    onClick={handleBannerReturnToAdmin}
                                    className="h-7 px-3 rounded-lg neu-btn-primary text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                                >
                                    {returningToAdmin
                                        ? (lang === 'bn' ? 'ফিরছে...' : 'Returning...')
                                        : (lang === 'bn' ? 'সুপার অ্যাডমিনে ফিরুন' : 'Return to Admin')}
                                </button>
                            </div>
                        )}
                        {showExpiryMarquee && (
                            <div
                                className="mb-2 neu-shell-marquee rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center gap-2.5 print:hidden"
                            >
                                <span className="neu-shell-marquee-icon w-6 h-6 rounded-lg flex items-center justify-center shrink-0">
                                    <Bell size={13} />
                                </span>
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
                            className={`max-w-[1600px] w-full min-w-0 mx-auto ${getPageTransition(location.pathname, userRole === 'super-admin')}`}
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
                                <Route path="/loan-analysis/:id" element={<ProtectedRoute anyOf={['loans.view', 'loans.performance']}><LoanAnalysisView /></ProtectedRoute>} />
                                <Route path="/customer-create" element={<ProtectedRoute permission="customers.create"><CustomerForm /></ProtectedRoute>} />
                                <Route path="/customer-update/:id" element={<ProtectedRoute permission="customers.edit"><CustomerForm /></ProtectedRoute>} />
                                <Route path="/customer-performance/:id" element={<ProtectedRoute permission="customers.performance"><PartyPerformanceView kind="customer" /></ProtectedRoute>} />
                                <Route path="/products/create" element={<ProtectedRoute permission="products.create"><ProductForm /></ProtectedRoute>} />
                                <Route path="/products/edit/:id" element={<ProtectedRoute permission="products.edit"><ProductForm /></ProtectedRoute>} />
                                <Route path="/employee-create" element={<ProtectedRoute permission="employees.create"><EmployeeForm /></ProtectedRoute>} />
                                <Route path="/employee-update/:id" element={<ProtectedRoute permission="employees.edit"><EmployeeForm /></ProtectedRoute>} />
                                <Route path="/employee-analysis/:id" element={<ProtectedRoute permission="employees.performance"><EmployeeAnalysisView /></ProtectedRoute>} />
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

                    <footer className="neu-shell-footer h-10 px-6 shrink-0 flex items-center justify-between">
                        <div className="flex gap-4 text-xs tracking-widest"></div>
                        <p className="text-[11px] font-medium neu-shell-footer-text">
                            Developed by &copy;Mustafizur Rahman
                        </p>
                    </footer>
                </div>
            </div>
        </div>
        <style>{`
            /* =====================================================================
               Torvexpos Unified 3D Neumorphic (Soft UI) Design System
               Single Source of Truth — Light ("Matte Mist") & Dark ("Deep Ocean")
               ===================================================================== */
            :root {
                --neu-bg: #e8eff4;
                --neu-surface: #e8eff4;
                --neu-surface-deep: #dfe8ef;
                --neu-light: rgba(255, 255, 255, 0.92);
                --neu-dark: rgba(163, 181, 196, 0.56);
                --neu-dark-strong: rgba(146, 166, 184, 0.68);
                --neu-inset-dark: rgba(158, 177, 193, 0.52);
                --neu-inset-light: rgba(255, 255, 255, 0.88);
                --neu-bevel: rgba(255, 255, 255, 0.68);

                --neu-radius-sm: 10px;
                --neu-radius-md: 14px;
                --neu-radius-lg: 18px;
                --neu-radius-xl: 22px;

                --neu-shadow-xs: 2.5px 2.5px 6px var(--neu-dark), -2.5px -2.5px 6px var(--neu-light);
                --neu-shadow-sm: 4px 4px 9px var(--neu-dark), -3.5px -3.5px 8px var(--neu-light);
                --neu-shadow-md: 6px 6px 14px var(--neu-dark), -6px -6px 14px var(--neu-light);
                --neu-shadow-lg: 10px 14px 28px var(--neu-dark-strong), -6px -6px 18px var(--neu-light);
                --neu-inset-sm: inset 2.5px 2.5px 5.5px var(--neu-inset-dark), inset -2.5px -2.5px 5.5px var(--neu-inset-light);
                --neu-inset-md: inset 3.5px 3.5px 8px var(--neu-inset-dark), inset -3px -3px 7px var(--neu-inset-light);
            }

            :root[data-theme="dark"] {
                --neu-bg: #132129;
                --neu-surface: #132129;
                --neu-surface-deep: #101d24;
                --neu-light: rgba(40, 66, 80, 0.58);
                --neu-dark: rgba(4, 10, 14, 0.72);
                --neu-dark-strong: rgba(2, 6, 9, 0.86);
                --neu-inset-dark: rgba(3, 8, 12, 0.76);
                --neu-inset-light: rgba(42, 68, 82, 0.40);
                --neu-bevel: rgba(120, 180, 190, 0.08);
            }

            /* Remap surface tokens across the authenticated app shell */
            html, body {
                background-color: var(--neu-bg);
                max-width: 100%;
                overflow-x: hidden;
            }
            .neu-shell {
                --bg-main: var(--neu-bg);
                --bg-sidebar: var(--neu-surface-deep);
                --bg-card: var(--neu-surface);
                --bg-subtle: var(--neu-surface-deep);
                --bg-header: var(--neu-surface);
                --bg-hover: color-mix(in srgb, var(--primary) 9%, var(--neu-surface));
                --neu-shell-bg: var(--neu-bg);
                --neu-shell-light: var(--neu-light);
                --neu-shell-dark: var(--neu-dark);
                --neu-shell-inset-dark: var(--neu-inset-dark);
                --neu-shell-inset-light: var(--neu-inset-light);
                --neu-shell-border: var(--neu-bevel);
                background: var(--neu-bg);
                max-width: 100vw;
                overflow-x: hidden;
            }
            /* Prevent CSS Grid & Flexbox children from blowing past viewport width */
            .neu-shell .grid > *,
            .neu-shell [class*="col-span-"] {
                min-width: 0;
            }
            .neu-shell .overflow-x-auto {
                max-width: 100%;
                -webkit-overflow-scrolling: touch;
                overscroll-behavior-x: contain;
            }
            /* Fluid responsive typography & readable wrapping across every breakpoint */
            .neu-shell h1 {
                font-size: clamp(1.05rem, 0.92rem + 0.55vw, 1.35rem);
                overflow-wrap: anywhere;
            }
            .neu-shell h2 {
                overflow-wrap: anywhere;
            }
            .neu-shell .tvx-card,
            .neu-shell .neu-card {
                max-width: 100%;
                min-width: 0;
            }
            .neu-shell button {
                max-width: 100%;
            }
            .neu-shell .recharts-responsive-container {
                min-width: 0 !important;
                max-width: 100% !important;
            }
            /* Touch-friendly tap targets & zero-overflow controls on mobile (<= 640px) */
            @media (max-width: 640px) {
                .neu-shell input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="color"]):not(.react-select__input),
                .neu-shell select,
                .neu-shell .form-control,
                .neu-shell .react-select__control {
                    min-height: 40px !important;
                    font-size: 14px !important;
                }
                .neu-shell .neu-btn,
                .neu-shell .neu-btn-primary,
                .neu-shell .btn-primary {
                    min-height: 38px;
                }
                .neu-shell .neu-well-inline input,
                .neu-shell .neu-well-inline .form-control {
                    min-height: 0 !important;
                    height: 100% !important;
                }
                .neu-shell .neu-shell-footer {
                    padding-left: 12px;
                    padding-right: 12px;
                    height: auto;
                    min-height: 36px;
                    justify-content: center;
                }
                .neu-shell .neu-shell-btn {
                    min-width: 34px;
                }
                .neu-shell .neu-clock-pill {
                    padding: 4px 8px;
                    gap: 5px;
                }
            }
            /* Compact 320px phone guardrails */
            @media (max-width: 360px) {
                .neu-shell .neu-clock-pill span {
                    font-size: 10.5px;
                }
                .neu-shell .neu-clock-icon {
                    width: 18px;
                    height: 18px;
                }
            }

            /* Shell Layout */
            .neu-shell-header {
                background: var(--neu-surface) !important;
                border-bottom: 1px solid var(--neu-bevel) !important;
                box-shadow:
                    0 8px 18px -10px var(--neu-dark),
                    inset 0 -1px 0 color-mix(in srgb, var(--neu-dark) 22%, transparent);
                transition: background-color 0.25s ease, box-shadow 0.25s ease;
            }
            :root[data-theme="dark"] .neu-shell-header {
                box-shadow:
                    0 10px 22px -10px rgba(0, 0, 0, 0.78),
                    inset 0 1px 0 rgba(255, 255, 255, 0.04),
                    inset 0 -1px 0 rgba(0, 0, 0, 0.45);
            }
            .neu-shell-btn {
                background: var(--neu-surface);
                color: var(--text-primary);
                border: 1px solid var(--neu-bevel);
                box-shadow: var(--neu-shadow-sm);
                cursor: pointer;
                transition: box-shadow 0.2s cubic-bezier(0.22, 1, 0.36, 1), transform 0.16s ease, color 0.2s ease;
            }
            .neu-shell-btn:hover {
                color: var(--primary);
                box-shadow: var(--neu-shadow-md);
                transform: translateY(-1px);
            }
            .neu-shell-btn:active {
                transform: translateY(0) scale(0.97);
                box-shadow: var(--neu-inset-sm);
            }
            .neu-shell-btn:focus-visible {
                outline: 2px solid var(--primary);
                outline-offset: 2px;
            }
            .neu-shell-brand {
                padding: 4px 10px;
                border-radius: 12px;
                transition: box-shadow 0.2s ease;
            }
            .neu-shell-brand:hover {
                box-shadow: var(--neu-inset-sm);
            }
            .neu-clock-pill {
                background: var(--neu-surface);
                border: 1px solid var(--neu-bevel);
                box-shadow: var(--neu-inset-sm);
            }
            .neu-clock-icon {
                background: var(--neu-surface);
                box-shadow: var(--neu-shadow-xs);
            }
            .neu-shell-notif-sep { position: relative; }
            @media (min-width: 640px) {
                .neu-shell-notif-sep::before {
                    content: "";
                    position: absolute;
                    left: 0;
                    top: 50%;
                    transform: translateY(-50%);
                    height: 22px;
                    width: 2px;
                    border-radius: 999px;
                    background: linear-gradient(90deg, var(--neu-dark), var(--neu-light));
                    opacity: 0.55;
                }
            }
            .neu-shell-main {
                background: var(--neu-bg);
                transition: background-color 0.28s ease;
            }
            .neu-shell-marquee {
                background: var(--warning-bg);
                color: var(--warning);
                border: 1px solid var(--warning-border, var(--warning));
                box-shadow: var(--neu-inset-sm);
            }
            .neu-shell-marquee-icon {
                background: var(--neu-surface);
                color: var(--warning);
                box-shadow: var(--neu-shadow-xs);
            }
            .neu-shell-footer {
                background: var(--neu-surface);
                border-top: 1px solid var(--neu-bevel);
                box-shadow:
                    inset 0 2px 6px -2px var(--neu-inset-dark),
                    0 -4px 12px -8px var(--neu-dark);
            }
            .neu-shell-footer-text { color: var(--text-muted); }

            /* =====================================================================
               Unified Reusable Neumorphic Surface, Control & Typography Primitives
               ===================================================================== */
            .neu-card,
            .neu-shell .tvx-card,
            .neu-shell .ui-card,
            .neu-shell .page-section,
            .neu-shell .widget-card,
            .neu-shell .chart-card {
                background: var(--neu-surface) !important;
                border-radius: var(--neu-radius-lg) !important;
                border: 1px solid var(--neu-bevel) !important;
                box-shadow: var(--neu-shadow-md) !important;
                transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease, border-color 0.2s ease;
            }
            .neu-card--subtle {
                border-radius: var(--neu-radius-md) !important;
                box-shadow: var(--neu-shadow-sm) !important;
            }
            .neu-card--elev {
                box-shadow: var(--neu-shadow-lg) !important;
            }
            .neu-card--interactive:hover {
                transform: translateY(-2px);
                border-color: color-mix(in srgb, var(--primary) 30%, var(--neu-bevel)) !important;
                box-shadow: var(--neu-shadow-lg) !important;
            }
            .neu-card--interactive:active {
                transform: translateY(0) scale(0.99);
                box-shadow: var(--neu-inset-md) !important;
            }
            .neu-card--accent,
            .neu-card--hero {
                background: linear-gradient(148deg, color-mix(in srgb, var(--primary) 13%, var(--neu-surface)), var(--neu-surface)) !important;
                border-color: color-mix(in srgb, var(--primary) 30%, var(--neu-bevel)) !important;
            }
            .neu-shell .ui-card-soft,
            .neu-well {
                background: color-mix(in srgb, var(--neu-surface) 94%, var(--neu-inset-dark));
                border: 1px solid var(--neu-bevel);
                border-radius: var(--neu-radius-md);
                box-shadow: var(--neu-inset-md);
            }
            .neu-well-inline,
            .neu-chip {
                background: color-mix(in srgb, var(--neu-surface) 94%, var(--neu-inset-dark));
                box-shadow: var(--neu-inset-sm);
            }
            .neu-icon-well {
                background: var(--neu-surface);
                border: 1px solid var(--neu-bevel);
                box-shadow: var(--neu-shadow-xs);
            }
            .neu-icon-well--lg { box-shadow: var(--neu-shadow-sm); }
            .neu-icon-well--primary {
                color: var(--primary);
                background: linear-gradient(145deg, color-mix(in srgb, var(--primary) 14%, var(--neu-surface)), var(--neu-surface));
            }
            .neu-modal-surface {
                background: var(--neu-surface) !important;
                border: 1px solid var(--neu-bevel) !important;
                border-radius: var(--neu-radius-xl) !important;
                box-shadow: var(--neu-shadow-lg) !important;
            }

            /* Unified Recessed Inputs, Selects & Textareas (All Forms, Lists & Filters) */
            .neu-shell input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="color"]):not(.react-select__input),
            .neu-shell select,
            .neu-shell textarea,
            .neu-shell .form-control,
            .neu-input-control,
            .neu-input-inset {
                background: var(--neu-surface) !important;
                color: var(--text-primary) !important;
                border: 1px solid var(--neu-bevel) !important;
                border-radius: 12px !important;
                box-shadow: var(--neu-inset-sm) !important;
                transition: box-shadow 0.2s ease, border-color 0.2s ease, background-color 0.2s ease;
            }
            .neu-shell input[type="checkbox"],
            .neu-shell input[type="radio"] {
                accent-color: var(--primary);
            }
            .neu-shell input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not(.react-select__input):focus,
            .neu-shell select:focus,
            .neu-shell textarea:focus,
            .neu-shell .form-control:focus,
            .neu-input-control:focus,
            .neu-input-inset:focus {
                outline: none !important;
                border-color: color-mix(in srgb, var(--primary) 55%, transparent) !important;
                box-shadow:
                    var(--neu-inset-sm),
                    0 0 0 3px color-mix(in srgb, var(--primary) 18%, transparent) !important;
            }
            /* Keep React-Select's internal typing input flat & transparent */
            .neu-shell .react-select__input,
            .neu-shell [class*="react-select"] input {
                background: transparent !important;
                border: none !important;
                box-shadow: none !important;
                border-radius: 0 !important;
            }
            /* Tactile Input Icon Well & Password Toggle */
            .neu-input-icon {
                background: var(--neu-surface);
                box-shadow: var(--neu-shadow-xs);
                transition: color 0.2s ease, box-shadow 0.2s ease;
            }
            .neu-input-field:focus-within .neu-input-icon {
                color: var(--primary) !important;
                box-shadow: var(--neu-inset-sm);
            }
            .neu-input-toggle {
                background: var(--neu-surface) !important;
                box-shadow: var(--neu-shadow-xs);
                transition: color 0.18s ease, box-shadow 0.18s ease;
            }
            .neu-input-toggle:hover { color: var(--primary) !important; }
            .neu-input-toggle:active { box-shadow: var(--neu-inset-sm); }
            .neu-input-loading {
                background: var(--neu-surface-deep) !important;
                box-shadow: var(--neu-inset-sm) !important;
            }

            /* Unified React-Select Soft UI Treatment (Covers all 42 components!) */
            .neu-shell .react-select__control {
                background: var(--neu-surface) !important;
                border: 1px solid var(--neu-bevel) !important;
                border-radius: 12px !important;
                min-height: 40px !important;
                box-shadow: var(--neu-inset-sm) !important;
                transition: box-shadow 0.2s ease, border-color 0.2s ease;
            }
            .neu-shell .react-select__control--is-focused {
                border-color: color-mix(in srgb, var(--primary) 55%, transparent) !important;
                box-shadow:
                    var(--neu-inset-sm),
                    0 0 0 3px color-mix(in srgb, var(--primary) 18%, transparent) !important;
            }
            .neu-shell .react-select__indicator-separator {
                background-color: color-mix(in srgb, var(--neu-dark) 32%, transparent) !important;
            }
            .neu-shell .react-select__menu,
            .neu-shell .react-select__menu-portal .react-select__menu {
                background: var(--neu-surface) !important;
                border: 1px solid var(--neu-bevel) !important;
                border-radius: 14px !important;
                overflow: hidden !important;
                box-shadow: var(--neu-shadow-lg) !important;
                padding: 4px !important;
            }
            .neu-shell .react-select__option {
                background: transparent !important;
                color: var(--text-primary) !important;
                border-radius: 9px !important;
                margin: 2px 0 !important;
                transition: background-color 0.14s ease, box-shadow 0.14s ease;
            }
            .neu-shell .react-select__option--is-focused {
                background: color-mix(in srgb, var(--primary) 12%, var(--neu-surface)) !important;
                color: var(--primary) !important;
            }
            .neu-shell .react-select__option--is-selected {
                background: linear-gradient(145deg, color-mix(in srgb, var(--primary) 90%, #ffffff), var(--primary-dark)) !important;
                color: #ffffff !important;
                box-shadow: 2px 2px 6px color-mix(in srgb, var(--primary) 40%, transparent) !important;
            }
            .neu-shell .react-select__multi-value {
                background: var(--neu-surface) !important;
                border-radius: 8px !important;
                box-shadow: var(--neu-shadow-xs) !important;
            }
            .neu-shell .react-select__single-value,
            .neu-shell .react-select__input-container {
                color: var(--text-primary) !important;
            }
            .neu-shell .react-select__placeholder {
                color: var(--text-muted) !important;
            }
            /* Also cover portaled react-select menus rendered directly under body */
            body > div > .react-select__menu,
            body > div > [class*="menu"] .react-select__menu-list {
                background: var(--neu-surface) !important;
                border: 1px solid var(--neu-bevel) !important;
                border-radius: 14px !important;
                box-shadow: var(--neu-shadow-lg) !important;
                padding: 4px !important;
            }
            body > div > .react-select__menu .react-select__option {
                background: transparent !important;
                color: var(--text-primary) !important;
                border-radius: 9px !important;
            }
            body > div > .react-select__menu .react-select__option--is-focused {
                background: color-mix(in srgb, var(--primary) 12%, var(--neu-surface)) !important;
                color: var(--primary) !important;
            }
            body > div > .react-select__menu .react-select__option--is-selected {
                background: linear-gradient(145deg, color-mix(in srgb, var(--primary) 90%, #ffffff), var(--primary-dark)) !important;
                color: #ffffff !important;
            }

            /* Unified Tactile Buttons */
            .neu-btn,
            .neu-shell .btn {
                background: var(--neu-surface);
                color: var(--text-primary);
                border: 1px solid var(--neu-bevel);
                border-radius: 12px;
                box-shadow: var(--neu-shadow-sm);
                cursor: pointer;
                transition: transform 0.16s ease, box-shadow 0.2s ease, color 0.18s ease, background-color 0.18s ease;
            }
            .neu-btn:hover:not(:disabled),
            .neu-shell .btn:hover:not(:disabled) {
                color: var(--primary);
                transform: translateY(-1px);
                box-shadow: var(--neu-shadow-md);
            }
            .neu-btn:active:not(:disabled),
            .neu-shell .btn:active:not(:disabled) {
                transform: translateY(0) scale(0.97);
                box-shadow: var(--neu-inset-sm);
            }
            .neu-btn--success {
                color: var(--success) !important;
                background: linear-gradient(145deg, color-mix(in srgb, var(--success) 13%, var(--neu-surface)), var(--neu-surface));
                border-color: color-mix(in srgb, var(--success) 28%, var(--neu-bevel));
            }
            .neu-btn--success:hover:not(:disabled) {
                color: #ffffff !important;
                background: linear-gradient(145deg, color-mix(in srgb, var(--success) 88%, #ffffff), var(--success));
            }
            .neu-btn--info {
                color: var(--info) !important;
                background: linear-gradient(145deg, color-mix(in srgb, var(--info) 13%, var(--neu-surface)), var(--neu-surface));
                border-color: color-mix(in srgb, var(--info) 28%, var(--neu-bevel));
            }
            .neu-btn--info:hover:not(:disabled) {
                color: #ffffff !important;
                background: linear-gradient(145deg, color-mix(in srgb, var(--info) 88%, #ffffff), var(--info));
            }
            .neu-btn--danger {
                color: var(--danger) !important;
                background: linear-gradient(145deg, color-mix(in srgb, var(--danger) 12%, var(--neu-surface)), var(--neu-surface));
                border-color: color-mix(in srgb, var(--danger) 28%, var(--neu-bevel));
            }
            .neu-btn--danger:hover:not(:disabled) {
                color: #ffffff !important;
                background: linear-gradient(145deg, color-mix(in srgb, var(--danger) 88%, #ffffff), var(--danger));
            }
            .neu-btn-primary,
            .neu-shell .btn-primary {
                background: linear-gradient(145deg, color-mix(in srgb, var(--primary) 90%, #ffffff), var(--primary-dark)) !important;
                color: #ffffff !important;
                border: 1px solid color-mix(in srgb, var(--primary) 55%, rgba(255, 255, 255, 0.35)) !important;
                border-radius: 12px;
                box-shadow:
                    4px 5px 12px color-mix(in srgb, var(--primary) 42%, var(--neu-dark)),
                    -3px -3px 8px var(--neu-light),
                    inset 0 1px 0 rgba(255, 255, 255, 0.28) !important;
                transition: transform 0.16s ease, box-shadow 0.2s ease, filter 0.18s ease;
            }
            .neu-btn-primary:hover:not(:disabled),
            .neu-shell .btn-primary:hover:not(:disabled) {
                filter: brightness(1.06);
                transform: translateY(-1.5px);
                box-shadow:
                    5px 6px 15px color-mix(in srgb, var(--primary) 48%, var(--neu-dark)),
                    -3px -3px 9px var(--neu-light) !important;
            }
            .neu-btn-primary:active:not(:disabled),
            .neu-shell .btn-primary:active:not(:disabled) {
                transform: translateY(0) scale(0.97);
                filter: brightness(0.96);
            }
            .neu-shell .btn-confirm {
                background: linear-gradient(145deg, color-mix(in srgb, var(--success) 90%, #ffffff), var(--success)) !important;
                color: #ffffff !important;
                border: none !important;
                box-shadow: 4px 5px 11px color-mix(in srgb, var(--success) 38%, var(--neu-dark)), -2px -2px 7px var(--neu-light) !important;
            }
            .neu-shell .btn-warning {
                background: linear-gradient(145deg, color-mix(in srgb, var(--warning) 90%, #ffffff), var(--warning)) !important;
                color: #ffffff !important;
                border: none !important;
                box-shadow: 4px 5px 11px color-mix(in srgb, var(--warning) 36%, var(--neu-dark)), -2px -2px 7px var(--neu-light) !important;
            }
            .neu-shell .btn-edit {
                color: var(--primary);
            }
            .neu-shell .btn-edit:hover:not(:disabled) {
                background: color-mix(in srgb, var(--warning) 18%, var(--neu-surface)) !important;
                color: var(--warning) !important;
            }
            .neu-shell .btn-delete {
                color: var(--danger);
            }
            .neu-shell .btn-delete:hover:not(:disabled) {
                background: color-mix(in srgb, var(--danger) 16%, var(--neu-surface)) !important;
                color: var(--danger) !important;
            }

            /* Unified Soft UI Status Pill Badges */
            .neu-shell .active-badge,
            .neu-shell .inactive-badge,
            .neu-shell .warning-badge,
            .neu-shell .info-badge,
            .neu-shell .success-badge {
                border-radius: 9999px !important;
                padding: 3px 10px !important;
                box-shadow: var(--neu-shadow-xs) !important;
            }

            /* Tactile Tab Tracks */
            .neu-tab-track {
                background: var(--neu-surface-deep);
                border-radius: 14px;
                padding: 4px;
                box-shadow: var(--neu-inset-sm);
            }
            .neu-tab-btn {
                color: var(--text-secondary);
                background: transparent;
                border: 1px solid transparent;
                border-radius: 10px;
                cursor: pointer;
                transition: background-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
            }
            .neu-tab-btn:hover { color: var(--text-primary); }
            .neu-tab-btn--active {
                background: linear-gradient(145deg, color-mix(in srgb, var(--primary) 90%, #ffffff), var(--primary-dark));
                color: #ffffff;
                box-shadow: 2.5px 2.5px 6px color-mix(in srgb, var(--primary) 40%, var(--neu-dark)), -1.5px -1.5px 4px var(--neu-light);
            }

            /* Clean Embedded Table Depth Inside Feature Cards */
            .neu-shell .ui-table {
                background: transparent;
            }
            .neu-shell .overflow-x-auto > table {
                background: transparent;
            }

            /* Balanced Soft SweetAlert2 Modals & Toasts (Portaled under body) */
            body .swal2-container.swal2-backdrop-show:not(:has(.neu-swal-toast)):not(.swal2-top-end):not(.swal2-top-start):not(.swal2-bottom-end):not(.swal2-bottom-start):not(.swal2-top):not(.swal2-bottom) {
                background: rgba(15, 35, 52, 0.34) !important;
                backdrop-filter: blur(4px);
                -webkit-backdrop-filter: blur(4px);
            }
            body .swal2-container.neu-swal-toast-container,
            body .swal2-container.swal2-top-end,
            body .swal2-container.swal2-top-start,
            body .swal2-container.swal2-bottom-end,
            body .swal2-container.swal2-bottom-start,
            body .swal2-container.swal2-backdrop-show:has(.neu-swal-toast) {
                background: transparent !important;
                background-color: transparent !important;
                box-shadow: none !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
                pointer-events: none !important;
            }
            body .swal2-popup.neu-swal-toast {
                pointer-events: auto !important;
            }
            body .swal2-popup.neu-swal-popup {
                background: color-mix(in srgb, var(--neu-surface) 92%, var(--neu-surface-deep)) !important;
                color: var(--text-primary) !important;
                border: 1px solid color-mix(in srgb, var(--neu-dark) 26%, transparent) !important;
                border-radius: 22px !important;
                box-shadow:
                    0 18px 40px -12px rgba(15, 35, 52, 0.22),
                    0 4px 12px -2px rgba(15, 35, 52, 0.10) !important;
            }
            body .swal2-popup.neu-swal-toast {
                background: color-mix(in srgb, var(--neu-surface) 92%, var(--neu-surface-deep)) !important;
                color: var(--text-primary) !important;
                border: 1px solid color-mix(in srgb, var(--neu-dark) 28%, transparent) !important;
                border-radius: 16px !important;
                box-shadow:
                    0 10px 24px -8px rgba(15, 35, 52, 0.18),
                    0 2px 6px rgba(15, 35, 52, 0.08) !important;
            }
            body .swal2-popup .swal2-timer-progress-bar {
                background: color-mix(in srgb, var(--primary) 52%, transparent) !important;
                height: 3px !important;
            }
            body .swal2-popup .swal2-icon {
                opacity: 0.88 !important;
            }
            :root[data-theme="dark"] body .swal2-popup.neu-swal-popup,
            :root[data-theme="dark"] body .swal2-popup.neu-swal-toast {
                background: var(--neu-surface) !important;
                border-color: var(--neu-bevel) !important;
                box-shadow: var(--neu-shadow-lg) !important;
            }
            :root[data-theme="dark"] body .swal2-container.swal2-backdrop-show:not(:has(.neu-swal-toast)):not(.swal2-top-end):not(.swal2-top-start):not(.swal2-bottom-end):not(.swal2-bottom-start):not(.swal2-top):not(.swal2-bottom) {
                background: rgba(5, 12, 18, 0.58) !important;
            }
            body .swal2-popup .neu-swal-btn {
                border: none !important;
                border-radius: 12px !important;
                box-shadow: 0 4px 10px -3px rgba(15, 35, 52, 0.22) !important;
                transition: transform 0.16s ease, box-shadow 0.18s ease, filter 0.18s ease !important;
            }
            body .swal2-popup .neu-swal-btn:hover {
                transform: translateY(-1px) !important;
                filter: brightness(0.95) !important;
            }
            body .swal2-popup .neu-swal-btn:active {
                transform: translateY(0) scale(0.96) !important;
            }
            body .swal2-popup .neu-swal-input {
                background: var(--neu-surface-deep, var(--bg-subtle)) !important;
                border: 1px solid color-mix(in srgb, var(--neu-dark) 28%, transparent) !important;
                border-radius: 12px !important;
                box-shadow: var(--neu-inset-sm) !important;
                color: var(--text-primary) !important;
            }
            body .swal2-popup .neu-swal-input:focus {
                outline: none !important;
                box-shadow: var(--neu-inset-sm), 0 0 0 3px color-mix(in srgb, var(--primary) 18%, transparent) !important;
            }

            /* Print-Safe Flattening: Reports & Ledgers Print Cleanly on Paper */
            @media print {
                html, body, .neu-shell, .neu-shell-main,
                .neu-card, .neu-shell .tvx-card, .neu-shell .ui-card,
                .neu-shell .page-section, .neu-shell .widget-card, .neu-shell .chart-card,
                .neu-btn, .neu-btn-primary, .neu-well, .neu-icon-well,
                .neu-shell input, .neu-shell select, .neu-shell textarea, .neu-shell .form-control {
                    background: #ffffff !important;
                    box-shadow: none !important;
                    border-color: #cbd5e1 !important;
                }
            }

            /* Reduced Motion Accessibility */
            @media (prefers-reduced-motion: reduce) {
                .neu-shell-header,
                .neu-shell-btn,
                .neu-shell-brand,
                .neu-shell-main,
                .neu-card,
                .neu-shell .tvx-card,
                .neu-btn,
                .neu-btn-primary,
                .neu-shell .btn,
                .neu-tab-btn,
                .neu-shell input,
                .neu-shell select,
                .neu-shell textarea {
                    transition: none !important;
                }
            }
        `}</style>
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