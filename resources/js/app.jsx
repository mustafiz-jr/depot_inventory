import React, { useState, useEffect, useRef, useCallback } from "react";
import ReactDOM from "react-dom/client";
import axios from "axios";
import { BrowserRouter, Routes, Route, Link, useLocation, Navigate, useNavigate } from "react-router-dom";
import { useIdleTimer } from 'react-idle-timer';
import {
    LogOut, Users2Icon, Users, ShoppingBag, SettingsIcon,
    CreditCard, BarChart3, ChevronRight, UserCheck,
    Truck, UserMinus, Wallet, FileText, LayoutDashboard, WarehouseIcon,
    Menu, Languages, LucideShoppingBag, RotateCcw, BadgeDollarSign, Undo2, MoveLeft, Search, Bell, Moon
} from "lucide-react";

import { BeatLoader } from "react-spinners";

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

const userName = localStorage.getItem("user_name") || "Mustafizur Rahman";
const userRole = localStorage.getItem("user_role") || "Admin";
const userEmail = localStorage.getItem('user_email') || "nirmalcnm10@gmail.com";
const depotName = localStorage.getItem('depot_name') || "Inventory Management";

const sidebarGroups = [
    {
        title: "Accounting",
        icon: CreditCard,
        items: [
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
            { id: 'purchase-supplier-select', name: 'Purchase', icon: ShoppingBag, component: <Purchase /> },
            { id: 'purchase-return', name: 'Purchase Return', icon: RotateCcw, component: <PurchaseReturn /> },
            { id: 'sale', name: 'Sale', icon: BadgeDollarSign, component: <Sale /> },
            { id: 'sales-return', name: 'Sales Return', icon: Undo2, component: <SalesReturn /> },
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
].filter(Boolean);

const SidebarAccordionGroup = ({ group, isOpen, toggleOpen, isSidebarOpen, currentPathId }) => {
    const contentRef = useRef(null);
    const [maxHeight, setMaxHeight] = useState('0px');

    const updateMaxHeight = useCallback(() => {
        if (isOpen && contentRef.current) {
            setMaxHeight(`${contentRef.current.scrollHeight}px`);
        } else {
            setMaxHeight('0px');
        }
    }, [isOpen]);

    useEffect(() => {
        updateMaxHeight();
        window.addEventListener('resize', updateMaxHeight);
        return () => window.removeEventListener('resize', updateMaxHeight);
    }, [updateMaxHeight]);

    return (
        <div className="mt-1">
            <button
                onClick={() => toggleOpen(group.title)}
                className={`w-full flex items-center py-2 ${isSidebarOpen ? "px-3 justify-between text-[12px] md:text-sm" : "justify-center"} sidebar-item`}
            >
                <div className="flex items-center gap-2">
                    <group.icon size={20} />
                    {isSidebarOpen && <span>{group.title}</span>}
                </div>
                {isSidebarOpen && (
                    <ChevronRight size={14} className={`transition-transform duration-300 ${isOpen ? "rotate-90" : ""}`} />
                )}
            </button>
            <div
                ref={contentRef}
                className="overflow-hidden transition-all duration-300 ease-in-out"
                style={{ maxHeight }}
            >
                <div className="sidebar-group-bg py-1">
                    {group.items.map((item) => (
                        <Link
                            key={item.id}
                            to={`/${item.id}`}
                            className={`flex items-center gap-2 py-1.5 px-4 text-[11px] md:text-[13px] sidebar-item ${currentPathId === item.id ? "active font-bold" : ""}`}
                        >
                            <item.icon size={14} />
                            <span className="truncate">{item.name}</span>
                        </Link>
                    ))}
                </div>
            </div>
        </div>
    );
};

const App = () => {
    const location = useLocation();
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [openGroups, setOpenGroups] = useState({ Setup: false, Accounting: false, Analytics: false });
    const [loading, setLoading] = useState(false);

    const navigate = useNavigate();

    const goSettings = () => {
        navigate('/settings');
    }

    const onIdle = () => {
        console.log('User is idle. Initiating auto logout...');
        handleLogout();
    };

    useIdleTimer({
        onIdle,
        timeout: 1000 * 60 * 120,
        throttle: 500,
        crossTab: true
    });

    useEffect(() => {
        const checkUserStatus = async () => {
            try {
                const response = await axios.get('/api/checkStatus');
                if (response.data.active === false) {
                    console.log("Account deactivated, logging out...");
                    handleLogout();
                }
            } catch (error) {
                console.log("User status check failed, logging out...");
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

    const currentPathId = location.pathname.split('/')[1] || 'dashboard';

    const handleGroupClick = (title) => {
        if (!isSidebarOpen) {
            setIsSidebarOpen(true);
            setOpenGroups(prev => ({ ...prev, [title]: true }));
        } else {
            setOpenGroups(prev => ({ ...prev, [title]: !prev[title] }));
        }
    };

    return (
        <div className="h-screen flex flex-col overflow-hidden antialiased">
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-30 md:hidden transition-opacity duration-300"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            <div className="flex flex-1 relative overflow-hidden">
                <aside
                    className={`
                       print:hidden sidebar transition-all duration-300 ease-in-out border-r border-white/5
        fixed md:relative inset-y-0 left-0 flex flex-col h-full
        ${isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}
        z-40 md:z-10
        ${isSidebarOpen ? "w-[40%] sm:w-[60%] md:w-60" : "w-[75%] sm:w-[60%] md:w-20"}
                    `}
                >
                    <div className={`p-3 border-b border-white/10 flex items-center gap-2 shrink-0 ${isSidebarOpen ? "flex-row" : "flex-col"}`}>
                        {isSidebarOpen ? (
                            <div className="transition-opacity duration-300">
                                <h4 className="font-bold text-[11px] md:text-xs truncate text-white">{userName}</h4>
                                <p className="text-[9px] md:text-xs truncate text-white/60">{userEmail}</p>
                            </div>
                        ) : (
                            <div className="w-7 h-7 rounded-full flex items-center justify-center bg-teal-600/30 text-white text-xs font-bold border border-white/20">
                                {userName.charAt(0)}
                            </div>
                        )}
                        <button
                            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                            className="hidden md:block p-2 rounded-lg active:scale-95"
                        >
                            <Menu size={22} className="text-(--accent)" />
                        </button>
                        <button
                            onClick={() => setIsSidebarOpen(false)}
                            className="md:hidden p-2 rounded-lg active:scale-95 ml-auto"
                        >
                            <svg className="size-5 text-white" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                            </svg>
                        </button>
                    </div>

                    <nav className="py-2 flex-1 overflow-y-auto">
                        <Link
                            to="/dashboard"
                            className={`flex items-center gap-2 py-2 ${isSidebarOpen ? "px-3 text-[12px] md:text-sm" : "justify-center"} sidebar-item ${currentPathId === "dashboard" ? "active" : ""}`}
                        >
                            <LayoutDashboard size={20} />
                            {isSidebarOpen && <span>Dashboard</span>}
                        </Link>

                        {sidebarGroups.map((group, idx) => (
                            <SidebarAccordionGroup
                                key={idx}
                                group={group}
                                isOpen={openGroups[group.title] || false}
                                toggleOpen={handleGroupClick}
                                isSidebarOpen={isSidebarOpen}
                                currentPathId={currentPathId}
                            />
                        ))}
                    </nav>
                </aside>

                <div className="flex-1 flex flex-col min-w-0 transition-all duration-300 main-bg">
                    <header className="print:hidden h-14 sm:h-16 flex justify-between items-center px-3 sm:px-6 header z-40">
                        <button
                            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                            className="md:hidden p-2 rounded-lg active:scale-95"
                        >
                            <Menu size={22} className="text-(--text-primary)" />
                        </button>
                        <div className="flex items-center gap-4">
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
                                    <button onClick={goSettings} title="Click to edit user data" className="btn hover:text-[var(--text-primary)] flex items-center justify-center">
                                        <SettingsIcon size={20} className="sm:w-5 sm:h-5" />
                                    </button>
                                    <button onClick={handleLogout} className="logout-btn flex items-center justify-center">
                                        <LogOut size={20} className="sm:w-5 sm:h-5" />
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
                                <Route path="/" element={<Navigate to="/dashboard" />} />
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
                                <Route path="/edit-customer-collection/:id" element={<CustomerCollection />} />
                                <Route path="/edit-supplier-payment/:id" element={<SupplierPayment />} />
                                <Route path="/employee-salary-edit/:id" element={<EmployeePayment />} />
                                <Route path="/loan-payment-edit/:id" element={<LoanPayment />} />
                                <Route path="/purchase-create" element={<PurchaseCreate />} />
                                <Route path="/purchase-return" element={<PurchaseReturn />} />
                                <Route path="/purchase-return-create" element={<PurchaseReturnCreate />} />
                                <Route path="/sale-create" element={<SalesCreate />} />
                                <Route path="/sales-return-create" element={<SalesReturnCreate />} />
                                <Route path="/settings" element={<Settings />} />
                                <Route path="*" element={<div className="flex flex-col items-center justify-center h-full text-slate-400">
                                    <div className="text-4xl font-bold mb-2">404</div>
                                    <div className="text-sm">Page Not Found</div>
                                </div>} />
                            </Routes>
                        </div>
                    </main>

                    <footer className="h-10 px-6 shrink-0 bg-white shadow flex items-center justify-between">
                        <div className="flex gap-4 text-xs text-slate-400 tracking-widest"></div>
                        <p className="text-[11px] text-slate-500 font-medium">
                            Developed by <strong className="text-[#567C8D] hover:underline cursor-pointer transition-colors">Torvex</strong> &copy; 2026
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
            <BrowserRouter>
                <App />
            </BrowserRouter>
        </React.StrictMode>
    );
}   