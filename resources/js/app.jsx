import React, { useState, useEffect } from "react";
import ReactDOM from "react-dom/client";
import axios from "axios";
import { BrowserRouter, Routes, Route, Link, useLocation, Navigate, useNavigate } from "react-router-dom";
import { useIdleTimer } from 'react-idle-timer';
import {
    LogOut, Users2Icon, Users, ShoppingBag, SettingsIcon,
    CreditCard, BarChart3, Truck, UserMinus, Wallet, FileText, LayoutDashboard, WarehouseIcon,
    Menu, Languages, LucideShoppingBag, RotateCcw, BadgeDollarSign, Undo2, MoveLeft, Search, Bell, Moon,
    UserCheck,
    DollarSign,
    DollarSignIcon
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
import Dashboard from "./components/Dashboard";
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


const handleLogout = async () => {
    try {
        const response = await axios.post('/api/logout');
        localStorage.clear();
        if (response.data.status === 'success') {
            window.location.href = "/login";
        }
    } catch (error) {
        console.error("Logout failed", error);
        localStorage.clear();
        window.location.href = "/login";
    }
};

axios.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && (error.response.status === 401 || error.response.status === 403)) {
            localStorage.clear();
            window.location.href = "/login";
        }
        return Promise.reject(error);
    }
);
const userName = localStorage.getItem("user_name") || "User Name";
const userRole = localStorage.getItem("user_role") || "Role";
const userEmail = localStorage.getItem('user_email') || "companyemail@example.com";
const depotName = localStorage.getItem('depot_name') || "Company Name";
const depotUsername = localStorage.getItem('depot_username') || null;

const basename = (userRole === 'super-admin' || !depotUsername)
    ? '/'
    : `/${depotUsername}`;

if (basename !== '/' && window.location.pathname === '/') {
    window.location.replace(basename + '/dashboard');
}

const sidebarGroups = [
    {
        title: "Accounting",
        icon: CreditCard,
        items: [
            { id: 'daily-transaction/create', name: 'Daily Cash Flow', icon: DollarSign, component: <DailyTransactionForm /> },
            { id: 'customer-accounts', name: 'Customer Accounts', icon: Wallet, component: <CustomerCollection /> },
            { id: 'supplier-accounts', name: 'Supplier Accounts', icon: CreditCard, component: <SupplierPayment /> },
            { id: 'loan-payment', name: 'Loan payment', icon: Wallet, component: <LoanPayment /> },
            { id: 'employee-payment', name: 'Employee Payment', icon: CreditCard, component: <EmployeePayment /> },
        ]
    },
    ...(userRole !== 'super-admin' ? [{
        title: "Sales & Purchase",
        icon: LucideShoppingBag,
        items: [
            { id: 'purchase', name: 'Purchase Create', icon: ShoppingBag, component: <Purchase /> },
            { id: 'purchase-return', name: 'Purchase Return Create', icon: RotateCcw, component: <PurchaseReturn /> },
            { id: 'sale', name: 'Sale Create', icon: BadgeDollarSign, component: <Sale /> },
            { id: 'sales-return', name: 'Sales Return Create', icon: Undo2, component: <SalesReturn /> },
            { id: 'purchase-list', name: 'Purchase List', icon: ShoppingBag, component: <PurchaseList /> },
            { id: 'purchase-return-list', name: 'Purchase Return List', icon: RotateCcw, component: <PurchaseReturnList /> },
            { id: 'sale-list', name: 'Sale List', icon: BadgeDollarSign, component: <SaleList /> },
            { id: 'sales-return-list', name: 'Sales Return List', icon: Undo2, component: <SalesReturnList /> },
        ]
    }] : []),
    {
        title: "Setup",
        icon: SettingsIcon,
        items: [
            ...(userRole === 'super-admin' ? [{ id: 'user-management', name: 'User Management', icon: Users, component: <UserList /> }] : []),
            ...(userRole === 'super-admin' ? [{ id: 'role-permissions', name: 'Role Permissions', icon: Users2Icon, component: <RoleList /> }] : []),
            ...(userRole === 'super-admin' ? [{ id: 'depot-management', name: 'Depot Management', icon: WarehouseIcon, component: <DepotList /> }] : []),
            { id: 'customer-list', name: 'Customer List', icon: Truck, component: <CustomerList /> },
            { id: 'supplier-list', name: 'Supplier List', icon: UserCheck, component: <SupplierList /> },
            { id: 'employee-portal', name: 'Employee Portal', icon: Users, component: <EmployeeList /> },
            { id: 'product-inventory', name: 'Product List', icon: ShoppingBag, component: <ProductList /> },
            { id: 'loan-list', name: 'Loan Tracking', icon: UserMinus, component: <LoanList /> },
            { id: 'daily-transactions', name: 'Daily Cash Flow List', icon: DollarSignIcon, component: <DailyTransactionList /> },
        ]
    },
    {
        title: "Analytics",
        icon: BarChart3,
        items: [
            { id: 'product-report', name: 'Product Report', icon: FileText, component: <ProductReportSelection /> },
            { id: 'sales-purchase-analysis', name: 'Sales & Purchase', icon: FileText, component: <SalesPurchaseReport /> },
            { id: 'ledger-report', name: 'Ledger Reports', icon: FileText, component: <LedgerSelect /> },
        ]
    }
];

const App = () => {
    const location = useLocation();
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [loading, setLoading] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const navigate = useNavigate();
    const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

    useEffect(() => {
        const handleResize = () => {
            const mobile = window.innerWidth < 768;
            setIsMobile(mobile);
            if (mobile) {
                setIsSidebarOpen(false);
            }
        };
        window.addEventListener('resize', handleResize);
        handleResize();
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const goSettings = () => navigate('/settings');

    useIdleTimer({
        onIdle: handleLogout,
        timeout: 1000 * 60 * 120,
        throttle: 500,
        crossTab: true
    });

    useEffect(() => {
        const checkUserStatus = async () => {
            try {
                const response = await axios.get('/api/checkStatus');
                if (response.data.active === false) {
                    handleLogout();
                }
            } catch (error) {
                localStorage.clear();
                window.location.href = "/login";
            }
        };
        const statusInterval = setInterval(checkUserStatus, 60000);
        return () => clearInterval(statusInterval);
    }, []);

    useEffect(() => {
        setLoading(true);
        const timer = setTimeout(() => setLoading(false), 400);
        return () => clearTimeout(timer);
    }, [location.pathname]);

    const handleLogoutClick = () => {
        setIsLoggingOut(true);

        handleLogout();
    };

    return (
        <div className="h-screen flex flex-col overflow-hidden antialiased">
            <div className="flex flex-1 relative overflow-hidden">
                <Sidebar
                    isSidebarOpen={isSidebarOpen}
                    setIsSidebarOpen={setIsSidebarOpen}
                    sidebarGroups={sidebarGroups}
                    isMobile={isMobile}
                    onClose={() => setIsSidebarOpen(false)}
                />

                <div className="flex-1 flex flex-col min-w-0 transition-all duration-300 main-bg">
                    <header className="print:hidden h-14 sm:h-16 flex justify-between items-center px-3 sm:px-6 header z-40">
                        <div className="flex items-center gap-2">
                            {isMobile && !isSidebarOpen && (
                                <button
                                    onClick={() => setIsSidebarOpen(true)}
                                    className="p-2 rounded-lg active:scale-95"
                                >
                                    <Menu size={22} className="text-(--text-primary)" />
                                </button>
                            )}

                            {!isMobile && (
                                <button
                                    onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                                    className="p-2 rounded-lg active:scale-95"
                                >
                                    <Menu size={22} className="text-(--text-primary)" />
                                </button>
                            )}
                            <div className="md:hidden text-sm sm:text-base font-semibold text-(--text-primary)">
                                {new Date().toLocaleTimeString()}
                            </div>
                            <Link to="/dashboard" className="hidden md:block text-lg lg:text-xl font-bold text-(--text-primary)">
                                {depotName}
                            </Link>
                        </div>
                        <div className="flex items-center gap-2 sm:gap-4">
                            <div className="flex items-center gap-2 sm:gap-3 border-l pl-3 sm:pl-4 ml-2 border-slate-300">
                                <div className="hidden md:block">
                                    <NotificationButton />
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="hidden sm:block text-right">
                                        <p className="text-xs font-bold leading-none capitalize text-(--text-primary)">{userRole}</p>
                                    </div>
                                    {userRole === 'admin' ?
                                        <button onClick={goSettings} className="btn hover:text-[var(--text-primary)] flex items-center justify-center">
                                            <SettingsIcon size={20} />
                                        </button>
                                        : ''}
                                    <button
                                        onClick={handleLogoutClick}
                                        disabled={isLoggingOut}
                                        className="logout-btn flex items-center justify-center"
                                    >
                                        {isLoggingOut ? (
                                            <ClipLoader size={18} color="#567c8d" />
                                        ) : (
                                            <LogOut size={20} />
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </header>

                    <main className="flex-1 overflow-y-auto p-2 relative" style={{ background: "var(--bg-main)" }}>
                        {loading && (
                            <div className="absolute inset-0 z-9999 flex items-center justify-center bg-white/60 backdrop-blur-sm">
                                <BeatLoader color="#567C8D" size={15} margin={2} />
                            </div>
                        )}
                        <div className="max-w-[1600px] mx-auto">
                            <Routes>
                                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                                <Route path="/dashboard" element={<Dashboard />} />
                                {sidebarGroups.flatMap(group => group.items.map(item => (
                                    <Route key={item.id} path={`/${item.id}`} element={item.component} />
                                )))}
                                <Route path="/depot-create" element={<DepotForm />} />
                                <Route path="/depot-update/:id" element={<DepotForm />} />
                                <Route path="/loan-create" element={<LoanForm />} />
                                <Route path="/loan-update/:id" element={<LoanForm />} />
                                <Route path="/customer-create" element={<CustomerForm />} />
                                <Route path="/customer-update/:id" element={<CustomerForm />} />
                                <Route path="/products/create" element={<ProductForm />} />
                                <Route path="/products/edit/:id" element={<ProductForm />} />
                                <Route path="/employee-create" element={<EmployeeForm />} />
                                <Route path="/employee-update/:id" element={<EmployeeForm />} />
                                <Route path="/supplier-create" element={<SupplierForm />} />
                                <Route path="/supplier-edit/:id" element={<SupplierForm />} />
                                <Route path="/role-create" element={<RoleForm />} />
                                <Route path="/role-update/:id" element={<RoleForm />} />
                                <Route path="/user-create" element={<UserForm />} />
                                <Route path="/user-update/:id" element={<UserForm />} />
                                <Route path="/ledger" element={<UniversalLedger />} />
                                <Route path="/dashboard/customer-payment/edit/:id" element={<CustomerCollection />} />
                                <Route path="dashboard/supplier-payment/edit/:id" element={<SupplierPayment />} />
                                <Route path="dashboard/employee-salary/edit/:id" element={<EmployeePayment />} />
                                <Route path="dashboard/loan-payment/edit/:id" element={<LoanPayment />} />
                                <Route path="/purchase-create" element={<PurchaseCreate />} />
                                <Route path="/purchase-return" element={<PurchaseReturn />} />
                                <Route path="/purchase-return-create" element={<PurchaseReturnCreate />} />
                                <Route path="/sale-create" element={<SalesCreate />} />
                                <Route path="/sales-return-create" element={<SalesReturnCreate />} />
                                <Route path="/purchase-list" element={<PurchaseList />} />
                                <Route path="/purchase-return-list" element={<PurchaseReturnList />} />
                                <Route path="/sale-list" element={<SaleList />} />
                                <Route path="/sales-return-list" element={<SalesReturnList />} />
                                <Route path="/settings" element={<Settings />} />
                                <Route path="/daily-transaction/create" element={<DailyTransactionForm />} />
                                <Route path="/daily-transaction/:id" element={<DailyTransactionForm />} />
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
                            Developed &copy; Torvex
                        </p>
                    </footer>
                </div>
            </div>
        </div>
    );
};
const rootElement = document.getElementById("app");
if (rootElement) {
    ReactDOM.createRoot(rootElement).render(
        <React.StrictMode>
            <BrowserRouter basename={basename === '/' ? undefined : basename}>
                <App />
            </BrowserRouter>
        </React.StrictMode>
    );
}