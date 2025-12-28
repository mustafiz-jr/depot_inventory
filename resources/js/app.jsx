import React, { useState } from "react";
import ReactDOM from "react-dom/client";
import axios from "axios";
import { BrowserRouter, Routes, Route, Link, useLocation, Navigate } from "react-router-dom";
import {
    LogOut, Users2Icon, Users, ShoppingBag, Settings,
    CreditCard, BarChart3, ChevronRight, UserCheck,
    Truck, UserMinus, Wallet, FileText, LayoutDashboard,
    Menu, Languages, LucideShoppingBag, RotateCcw, BadgeDollarSign, Undo2, MoveLeft
} from "lucide-react";

// Components Import (Ensure paths are correct)
import UserList from "./components/user/UserList";
import CustomerList from "./components/customer/CustomerList";
import CustomerForm from "./components/customer/CustomerForm";
import Dashboard from "./components/Dashboard";
import EmployeeList from "./components/employee/EmployeeList";
import LoanList from "./components/loan/LoanList";
import SupplierList from "./components/supplier/SupplierList";
import RoleList from "./components/role/RoleList";
import CustomerCollection from "./components/customer/CustomerCollection";
import SupplierPayment from "./components/supplier/SupplierPayment";
import LoanPayment from "./components/loan/LoanPayment";
import LoanForm from "./components/loan/LoanForm";
import ProductList from "./components/product/ProductList";
import ProductForm from './components/product/ProductForm';

// logout function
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
// logout

const userName = localStorage.getItem("user_name");
const userRole = localStorage.getItem("user_role");
const userEmail = localStorage.getItem('user_email');
const userRoleId = localStorage.getItem('role_id');
const depotName = localStorage.getItem('depot_name');

const sidebarGroups = [
    {
        title: "Accounting",
        icon: CreditCard,
        items: [
            { id: 'customer-collection', name: 'Customer Collection', icon: Wallet, component: <CustomerCollection /> },
            { id: 'supplier-payment', name: 'Supplier Payment', icon: CreditCard, component: <SupplierPayment /> },
            { id: 'loan-repayment', name: 'Loan Repayment', icon: Wallet, component: <LoanPayment /> },
        ]
    },
    {
        title: "Sales & Purchase",
        icon: LucideShoppingBag,
        items: [
            { id: 'purchase-order', name: 'Purchase', icon: ShoppingBag, component: <p className="p-10 font-black">Purchase Page</p> },
            { id: 'purchase-return', name: 'Purchase Return', icon: RotateCcw, component: <p className="p-10 font-black">Purchase Return Page</p> },
            { id: 'sales-invoice', name: 'Sale', icon: BadgeDollarSign, component: <p className="p-10 font-black">Sale Page</p> },
            { id: 'sales-return', name: 'Sales Return', icon: Undo2, component: <p className="p-10 font-black">Sales Return Page</p> },
        ]
    },
    {
        title: "Setup",
        icon: Settings,
        items: [
            { id: 'user-management', name: 'User Management', icon: Users, component: <UserList /> },
            { id: 'role-permissions', name: 'Role Permissions', icon: Users2Icon, component: <RoleList /> },
            { id: 'customer-list', name: 'Customer List', icon: Truck, component: <CustomerList /> },
            { id: 'supplier-list', name: 'Supplier List', icon: UserCheck, component: <SupplierList /> },
            { id: 'employee-portal', name: 'Employee Portal', icon: Users, component: <EmployeeList /> },
            { id: 'product-inventory', name: 'Product Inventory', icon: ShoppingBag, component: <ProductList /> },
            { id: 'loan-list', name: 'Loan Tracking', icon: UserMinus, component: <LoanList /> },
        ]
    },
    {
        title: "Analytics",
        icon: BarChart3,
        items: [
            { id: 'stock-report', name: 'Stock Report', icon: FileText, component: <p className="p-10  text-xs tracking-widest">Generating Stock Data...</p> },
            { id: 'sales-purchase-analysis', name: 'Sales & Purchase', icon: FileText, component: <p className="p-10  text-xs tracking-widest">Compiling Transactional Logs...</p> },
        ]
    }
];

const App = () => {
    const location = useLocation();
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [openGroups, setOpenGroups] = useState({ Setup: false, Accounting: false, Analytics: false });

    const currentPathId = location.pathname.split('/')[1] || 'dashboard';

    const toggleGroup = (title) => {
        setOpenGroups(prev => ({ ...prev, [title]: !prev[title] }));
    };

    return (
        <div className="h-screen flex flex-col font-sans bg-[#F9FAFB] overflow-hidden text-slate-800 antialiased">
            <header className="h-14 flex justify-between px-3 bg-[#07508f] text-white items-center shrink-0 z-50 border-b border-black/10 shadow-md">
                <div className="flex items-center gap-3">
                    <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-1.5 hover:bg-white/20 rounded transition-colors active:scale-95">
                        {isSidebarOpen ? <MoveLeft size={20} strokeWidth={2.5} /> : <Menu size={20} strokeWidth={2.5} />}
                    </button>
                    <div className="flex items-center gap-4 border-l border-white/20 pl-6">
                        <a href="/dashboard" title={depotName}>
                            {depotName}
                        </a>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <div className="md:flex items-center group">
                        <Languages size={14} className="text-white/60 group-hover:text-white transition-colors hidden md:block" />
                        <select className="bg-transparent p-3 text-sm font-black tracking-widest text-white/90 focus:outline-none cursor-pointer appearance-none pr-4">
                            <option className="text-slate-800 bg-white" value="en">EN</option>
                            <option className="text-slate-800 bg-white" value="bn">বাং</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-2 group">
                        <div className="text-right hidden sm:block">
                            <p className="text-sm font-black leading-none">{userRole}</p>
                            <p className="text-sm  text-white/60 tracking-tighter">{userEmail}</p>
                        </div>
                        <div className="w-8 h-8 bg-white/10 rounded-sm flex items-center justify-center border border-white/20">
                            <button onClick={handleLogout} title="Logout">
                                <LogOut size={16} strokeWidth={2.5} />
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            <div className="flex flex-1 relative overflow-hidden">
                <aside className={`bg-white transition-all duration-300 ease-in-out overflow-y-auto border-r border-[#F2EBD5] shadow-sm absolute inset-y-0 left-0 z-10 lg:relative lg:translate-x-0 ${isSidebarOpen ? "w-72" : "w-0 invisible"}`}>
                    <nav className="py-4">
                        <Link to="/dashboard" className={`w-full flex items-center gap-4  p-2 text-xs transition-all border-e mb-2 ${currentPathId === 'dashboard' ? "text-[#1A2E40] bg-gray-200 font-black border-gray-400" : "text-[#1A2E40] border-transparent hover:bg-slate-50"}`}>
                            <LayoutDashboard size={18} strokeWidth={2.5} />
                            <span className="tracking-[0.15em]">Dashboard</span>
                        </Link>

                        {sidebarGroups.map((group, idx) => (
                            <div key={idx} className="mb-2">
                                <button onClick={() => toggleGroup(group.title)} className="w-full p-2 flex justify-between items-center text-sm font-black hover:bg-slate-50 transition-colors">
                                    <div className="flex items-center gap-2"><group.icon size={14} strokeWidth={3} /> {group.title}</div>
                                    <ChevronRight size={14} strokeWidth={3} className={`transition-transform duration-300 ${openGroups[group.title] ? "rotate-90" : ""}`} />
                                </button>
                                <div className={`overflow-hidden transition-all duration-300 bg-slate-50/50 ${openGroups[group.title] ? "max-h-[600px] opacity-100" : "max-h-0 opacity-0"}`}>
                                    {group.items.map((item) => (
                                        <Link key={item.id} to={`/${item.id}`} className={`w-full flex items-center gap-4 px-10 py-3 text-sm transition-all border-e ${currentPathId === item.id ? "text-[#1A2E40] bg-gray-200 font-black border-gray-400" : "border-transparent hover:text-[#07508f] hover:bg-white hover:pl-11"}`}>
                                            <item.icon size={15} strokeWidth={2.5} />
                                            <span className="tracking-wider">{item.name}</span>
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </nav>
                </aside>

                <main className="flex-1 overflow-y-auto bg-slate-100/50 relative">
                    <div className="p-4 min-h-full">
                        <Routes>
                            <Route path="/" element={<Navigate to="/dashboard" />} />
                            <Route path="/dashboard" element={<Dashboard />} />

                            {sidebarGroups.flatMap(group => group.items.map(item => (
                                <Route key={item.id} path={`/${item.id}`} element={item.component} />
                            )))}

                            <Route path="/loan-form" element={<LoanForm />} />
                            <Route path="/loan-form/:id" element={<LoanForm />} />

                            <Route path="/add-customer" element={<CustomerForm />} />
                            <Route path="/edit-customer/:id" element={<CustomerForm />} />
                            <Route path="/products/create" element={<ProductForm />} />
                            <Route path="/products/edit/:id" element={<ProductForm />} />
                            <Route path="*" element={<div className="...">Error 404...</div>} />
                        </Routes>
                    </div>
                </main>
            </div>

            <footer className="h-10 shrink-0 flex items-center justify-between px-4 bg-gray-200 border-t border-[#F2EBD5] text-sm font-black tracking-[0.2em]">
                <span className="flex items-center gap-1.5 text-[#07508f]">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#07508f] animate-pulse"></div> System Active
                </span>
                <p>© 2025 Mustafizur Rahman</p>
            </footer>
        </div>
    );
};

// --- Bug Fix: Wrapped App with BrowserRouter ---
ReactDOM.createRoot(document.getElementById("app")).render(
    <React.StrictMode>
        <BrowserRouter>
            <App />
        </BrowserRouter>
    </React.StrictMode>
);