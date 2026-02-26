import React, { useState, useEffect } from "react";
import ReactDOM from "react-dom/client";
import axios from "axios";
import { BrowserRouter, Routes, Route, Link, useLocation, Navigate } from "react-router-dom";
import {
    LogOut, Users2Icon, Users, ShoppingBag, Settings,
    CreditCard, BarChart3, ChevronRight, UserCheck,
    Truck, UserMinus, Wallet, FileText, LayoutDashboard, WarehouseIcon,
    Menu, Languages, LucideShoppingBag, RotateCcw, BadgeDollarSign, Undo2, MoveLeft, Search, Bell, Moon
} from "lucide-react";

import { BeatLoader } from "react-spinners";

import "../css/app.css";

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
import CustomerLedger from "./components/report/CustomerLedger";
import SupplierLedger from "./components/report/SupplierLedger";
import EmployeePayment from "./components/employee/EmployeePayment";
import EmployeeLedger from "./components/report/EmployeeLedger";
import SalaryInvoice from "./components/SalaryInvoice";
import LoanLedger from "./components/report/LoanLedger";
import ProductReportSelection from "./components/product/ProductReportSelection";
import StockReport from "./components/product/StockReport";
import PriceReport from "./components/product/PriceReport";
import SupplierSelect from "./components/purchase/SupplierSelect";
import PurchaseCreate from "./components/purchase/PurchaseCreate";
import SalesPurchaseReport from "./components/report/SalesPurchaseReport";
import SalePurchaseInvoice from "./components/SalePurchaseInvoice";
import Sale from "./components/sale/Sale";
import NotificationButton from "./NotificationButton";

const handleLogout = async () => {
    try {
        const response = await axios.post('/api/logout');
        localStorage.clear();
        if (response.data.status === 'success') {
            window.location.href = "/login";
        }
    } catch (error) {
        console.error("Logout failed", error);
        window.location.href = "/login";
    }
};

const userName = localStorage.getItem("user_name") || "Nirmal Kumar P";
const userRole = localStorage.getItem("user_role") || "Admin";
const userEmail = localStorage.getItem('user_email') || "nirmalcnm10@gmail.com";
const depotName = localStorage.getItem('depot_name') || "Inventory Management";

const sidebarGroups = [
    {
        title: "Accounting",
        icon: CreditCard,
        items: [
            { id: 'customer-collection', name: 'Customer Collection', icon: Wallet, component: <CustomerCollection /> },
            { id: 'supplier-payment', name: 'Supplier Payment', icon: CreditCard, component: <SupplierPayment /> },
            { id: 'loan-payment', name: 'Loan payment', icon: Wallet, component: <LoanPayment /> },
            { id: 'employee-payment', name: 'Employee Payment', icon: CreditCard, component: <EmployeePayment /> },
        ]
    },
    ...(userRole !== 'super-admin' ? [{
        title: "Sales & Purchase",
        icon: LucideShoppingBag,
        items: [
            { id: 'purchase-supplier-select', name: 'Purchase', icon: ShoppingBag, component: <SupplierSelect /> },
            { id: 'purchase-return', name: 'Purchase Return', icon: RotateCcw, component: <p className="p-10 font-black">Purchase Return Page</p> },
            { id: 'sales-invoice', name: 'Sale', icon: BadgeDollarSign, component: <Sale /> },
            { id: 'sales-return', name: 'Sales Return', icon: Undo2, component: <p className="p-10 font-black">Sales Return Page</p> },
        ]
    }] : []),
    {
        title: "Setup",
        icon: Settings,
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


const App = () => {
    const location = useLocation();
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [openGroups, setOpenGroups] = useState({ Setup: false, Accounting: false, Analytics: false });
    const [loading, setLoading] = useState(false);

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
            <div className="flex flex-1 relative overflow-hidden">
                {/* Sidebar using Navy Variable */}
                <aside
                    className={`print:hidden sidebar transition-all duration-300 ease-in-out border-r border-white/5 absolute inset-y-0 left-0 z-50 lg:relative lg:translate-x-0 
                    ${isSidebarOpen ? "w-60" : "w-20"} ${!isSidebarOpen ? "flex items-center flex-col" : ""}`}
                >
                    {/* Sidebar Profile */}
                    <div className={`p-4 border-b items-center flex ${isSidebarOpen ? " flex-row" : "flex-col-reverse "} gap-2 border-white/10  transition-all duration-300 ${!isSidebarOpen && 'px-2 text-center'}`}>
                        {isSidebarOpen ? (
                            <div className="transition-opacity duration-300">
                                <h4 className="font-bold text-xs truncate text-white">{userName}</h4>
                                <p className="text-[10px] truncate text-white/60">{userEmail}</p>
                            </div>
                        ) : (
                            <div className="w-8 h-8 rounded-full mx-auto flex items-center justify-center bg-teal-600/30 text-white text-xs font-bold border border-white/20">
                                {userName.charAt(0)}
                            </div>
                        )}
                        <button
                            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                            className="p-2 rounded-lg transition-colors hover:text-[#F5EFEB] active:scale-95"
                            style={{ color: 'var(--text-primary)' }}
                        >
                            <Menu size={22} className="text-[#C8D9E6]" />
                        </button>
                    </div>

                    <nav className="py-4 overflow-x-hidden ">
                        {/* Dashboard Link */}
                        <Link
                            to="/dashboard"
                            className={`w-full flex items-center gap-3 p-3 rounded text-sm transition-all sidebar-item mb-1 
                            ${isSidebarOpen ? 'p-2' : 'justify-center'} 
                            ${currentPathId === 'dashboard' ? "active" : ""}`}
                        >
                            <LayoutDashboard size={22} strokeWidth={2} />
                            {isSidebarOpen && <span className="font-medium">Dashboard</span>}
                        </Link>

                        {sidebarGroups.map((group, idx) => (
                            <div key={idx} className="mb-1">
                                {/* Group Header Button */}
                                <button
                                    onClick={() => handleGroupClick(group.title)}
                                    title={!isSidebarOpen ? group.title : ""}
                                    className={`w-full sidebar-item py-2 flex items-center text-sm transition-colors group
                                    ${isSidebarOpen ? 'px-2 justify-between' : 'justify-center'}
                                    ${currentPathId.includes(group.title.toLowerCase()) ? 'active' : ''}`}
                                >
                                    <span className="flex items-center justify-between gap-3">
                                        <div className="flex gap-2">
                                            <group.icon size={22} strokeWidth={2} className="opacity-90" />
                                            {isSidebarOpen && <span className="font-medium">{group.title}</span>}
                                        </div>
                                        {isSidebarOpen && (
                                            <ChevronRight size={14} strokeWidth={2.5} className={`transition-transform duration-300 ${openGroups[group.title] ? "rotate-90" : ""}`} />
                                        )}
                                    </span>
                                </button>

                                {/* Group Items */}
                                {isSidebarOpen && openGroups[group.title] && (
                                    <div className="sidebar-group-bg py-2 transition-all">
                                        {group.items.map((item) => (

                                            <Link
                                                key={item.id}
                                                to={`/${item.id}`}
                                                className={`w-full flex flex-2 items-center gap-3 pl-3 pr-3 py-2 text-[13px] transition-all sidebar-item
                                                ${currentPathId === item.id ? "active font-bold" : ""}`}
                                            >
                                                <item.icon size={14} />
                                                <span className="truncate">{item.name}</span>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </nav>
                </aside>

                {/* Main Content Wrapper */}
                <div className="flex-1 flex flex-col min-w-0 transition-all duration-300 main-bg">

                    {/* Header */}
                    <header className="print:hidden h-16 flex justify-between items-center px-6 header z-40">
                        <div className="flex items-center gap-4">
                            <Link to={'/dashboard'} className="text-xl font-bold hidden md:block" style={{ color: 'var(--text-primary)' }}>{depotName}</Link>
                        </div>

                        <div className="flex items-center gap-4">
                            <div className="flex items-center gap-3 border-l pl-4 ml-2 border-slate-300">
                                <NotificationButton />
                                <div className="flex items-center gap-2 ml-2">
                                    <div className="text-right hidden sm:block">
                                        <p className="text-xs font-bold leading-none capitalize" style={{ color: 'var(--text-primary)' }}>{userRole}</p>
                                        <p className="text-[10px] text-slate-500">Welcome back!</p>
                                    </div>
                                    <div className="">
                                        <button
                                            onClick={handleLogout}
                                            className="logout-btn flex items-center justify-center"
                                        >
                                            <LogOut size={22} />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </header>

                    {/* Main Section */}
                    <main className="flex-1 overflow-y-auto p-6 relative" style={{ background: "var(--bg-main)" }}>
                        {loading && (
                            <div className="absolute inset-0 z-[9999] flex items-center justify-center bg-white/60 backdrop-blur-sm">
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
                                <Route path="/customer-ledger-show" element={<CustomerLedger />} />
                                <Route path="/ledger/:id" element={<CustomerLedger />} />
                                <Route path="/edit-customer-collection/:id" element={<CustomerCollection />} />
                                <Route path="/supplier-ledger-show" element={<SupplierLedger />} />
                                <Route path="/edit-supplier-payment/:id" element={<SupplierPayment />} />
                                <Route path="/employee-ledger-show" element={<EmployeeLedger />} />
                                <Route path="/employee-salary-edit/:id" element={<EmployeePayment />} />
                                <Route path="/employee-salary-invoice/:id" element={<SalaryInvoice />} />
                                <Route path="/loan-payment-edit/:id" element={<LoanPayment />} />
                                <Route path="/product-reports-view" element={<StockReport />} />
                                <Route path="/product-price-report-view" element={<PriceReport />} />
                                <Route path="/loan-ledger/:id" element={<LoanLedger />} />
                                <Route path="/purchase-create" element={<PurchaseCreate />} />
                                <Route path="/purchase-invoice/:id" element={<SalePurchaseInvoice />} />
                                <Route path="*" element={<div className="flex flex-col items-center justify-center h-full text-slate-400">
                                    <div className="text-4xl font-bold mb-2">404</div>
                                    <div className="text-sm">Page Not Found</div>
                                </div>} />
                            </Routes>
                        </div>
                    </main>

                    {/* Footer */}
                    <footer className=" h-10 px-6 shrink-0 bg-white border-t flex items-center justify-between">
                        <div className="flex gap-4 text-[10px] text-slate-400 uppercase tracking-widest">

                        </div>
                        <p className="text-[11px] text-slate-500 font-medium">Developed by <strong className="text-[#567C8D] hover:underline cursor-pointer transition-colors">Torvex</strong> &copy; 2026</p>
                    </footer>
                </div>
            </div>
        </div>
    );
};

// Rendering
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