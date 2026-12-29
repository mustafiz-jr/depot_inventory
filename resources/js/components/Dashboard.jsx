import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    LineChart, Line, PieChart, Pie, Cell
} from 'recharts';
import {
    TrendingDown, DollarSign, Calendar, Activity, Layers, Package, Bell, X,
    ShoppingBag, Users, Clock, RefreshCw, CreditCard, Banknote, Landmark,
    Smartphone, Wallet, Plus, ArrowLeftRight, UserCheck
} from 'lucide-react';  
import Table from './table/Table';
import { useLanguage } from '../context/LanguageContext';
import { usePermissions } from './permission/PermissionContext';

const CHART_COLORS = ['#3A9A8A', '#689FBE', '#5CB88A', '#D9A754', '#7F98A2'];

const Dashboard = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const { hasPermission, hasAnyPermission } = usePermissions();
    const canViewQuickActions = hasPermission('dashboard.view');
    const canViewLiveBalances = hasPermission('dashboard.live_balances');
    const canViewTodayDues = hasPermission('dashboard.today_dues_summary');
    const canViewKpis = hasPermission('dashboard.income_expense_kpis');
    const canViewCharts = hasPermission('dashboard.charts');
    const canViewInsights = hasPermission('dashboard.insights');
    const canViewNotifications = hasPermission('notifications.view');
    const isBn = lang === 'bn';
    const [stats, setStats] = useState({
        today_income: 0, this_month_income: 0, this_year_income: 0,
        today_expense: 0, this_month_expense: 0, this_year_expense: 0,
        total_stock_value: 0,
    });
    const [chartData, setChartData] = useState([]);
    const [todayIncomeEntries, setTodayIncomeEntries] = useState([]);
    const [todayExpenseEntries, setTodayExpenseEntries] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);

    const [topProducts, setTopProducts] = useState([]);
    const [topCustomers, setTopCustomers] = useState([]);
    const [customerAging, setCustomerAging] = useState({ '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 });
    const [supplierAging, setSupplierAging] = useState({ '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0 });
    const [inventoryTurnover, setInventoryTurnover] = useState({ turnover: 0, dio: 0 });
    const [salesVsPurchase, setSalesVsPurchase] = useState([]);
    const [paymentMethods, setPaymentMethods] = useState([]);
    const [forecast, setForecast] = useState([]);
    const [liquidBalances, setLiquidBalances] = useState({
        cash: 0, bank: 0, mobile_bank: 0, total: 0, visible: false,
    });
    const [operationalSummary, setOperationalSummary] = useState({
        total_customer_due: 0, total_supplier_due: 0,
        today_sales_amount: 0, today_sales_count: 0,
        today_purchase_amount: 0, today_purchase_count: 0,
        today_collection: 0, today_supplier_payment: 0,
    });
    const [attendanceSummary, setAttendanceSummary] = useState({
        visible: false, present: 0, half_day: 0, absent: 0, leave: 0, employees: [],
    });

    const [activeChartTab, setActiveChartTab] = useState('income_expense');
    const [showNotifications, setShowNotifications] = useState(false);
    const intervalRef = useRef(null);
    const notificationRef = useRef(null);

    const [incomePage, setIncomePage] = useState(1);
    const [expensePage, setExpensePage] = useState(1);

    const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);

    const fetchAllData = useCallback(async (showLoader = true) => {
        if (showLoader) setLoading(true);
        try {
            const res = await axios.get(`/api/dashboard?date=${selectedDate}`);
            const {
                stats: newStats,
                chartData: newChart,
                todayIncomeEntries: incomeEntries,
                todayExpenseEntries: expenseEntries,
                notifications: newNotifications,
                topProducts: tp,
                topCustomers: tc,
                customerAging: ca,
                supplierAging: sa,
                inventoryTurnover: it,
                salesVsPurchase: svp,
                paymentMethods: pm,
                forecast: fc,
                liquidBalances: lb,
                operationalSummary: op,
                attendanceSummary: att,
            } = res.data;

            setStats(newStats || {});
            setChartData(newChart || []);
            setTodayIncomeEntries(incomeEntries || []);
            setTodayExpenseEntries(expenseEntries || []);
            setNotifications(newNotifications || []);
            setTopProducts(tp || []);
            setTopCustomers(tc || []);
            setCustomerAging(ca || {});
            setSupplierAging(sa || {});
            setInventoryTurnover(it || { turnover: 0, dio: 0 });
            setSalesVsPurchase(svp || []);
            setPaymentMethods(pm || []);
            setForecast(fc || []);
            if (lb) setLiquidBalances(lb);
            if (op) setOperationalSummary(op);
            if (att) setAttendanceSummary(att);

            setIncomePage(1);
            setExpensePage(1);
        } catch (err) {
            console.error('Dashboard fetch error:', err);
        } finally {
            if (showLoader) setLoading(false);
        }
    }, [selectedDate]);

    useEffect(() => {
        fetchAllData(true);
        intervalRef.current = setInterval(() => fetchAllData(false), 60000);
        return () => clearInterval(intervalRef.current);
    }, [fetchAllData]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (notificationRef.current && !notificationRef.current.contains(event.target)) {
                setShowNotifications(false);
            }
        };
        if (showNotifications) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showNotifications]);

    const formatCurrency = (amount) => `৳${Number(amount || 0).toLocaleString('en-IN')}`;

    const dismissNotification = async (notificationId) => {
        try {
            await axios.post('/api/notifications/mark-read', { notification_id: notificationId });
            setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
        } catch (err) {
            console.error('Failed to dismiss notification', err);
        }
    };

    const unreadCount = notifications.length;

    const kpiCards = [
        { title: isBn ? "আজকের আয়" : "Today's Income", amount: stats.today_income, meta: isBn ? 'আজ' : 'Today', icon: DollarSign, tone: 'success' },
        { title: isBn ? "চলতি মাসের আয়" : "This Month Income", amount: stats.this_month_income, meta: isBn ? 'চলতি মাস' : 'Current month', icon: Calendar, tone: 'success' },
        { title: isBn ? "চলতি বছরের আয়" : "This Year Income", amount: stats.this_year_income, meta: isBn ? 'বছরের শুরু থেকে' : 'Year to date', icon: Activity, tone: 'success' },
        { title: isBn ? "আজকের ব্যয়" : "Today's Expense", amount: stats.today_expense, meta: isBn ? 'আজ' : 'Today', icon: TrendingDown, tone: 'danger' },
        { title: isBn ? "চলতি মাসের ব্যয়" : "This Month Expense", amount: stats.this_month_expense, meta: isBn ? 'চলতি মাস' : 'Current month', icon: Calendar, tone: 'danger' },
        { title: isBn ? "চলতি বছরের ব্যয়" : "This Year Expense", amount: stats.this_year_expense, meta: isBn ? 'বছরের শুরু থেকে' : 'Year to date', icon: Activity, tone: 'danger' },
    ];

    const tooltipStyle = {
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border)',
        borderRadius: '8px',
        color: 'var(--text-primary)',
        fontSize: '12px',
    };

    return (
        <div className="p-3 sm:p-4 lg:p-5 space-y-4">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
                <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                        <Layers size={18} />
                    </span>
                    <div>
                        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
                            {isBn ? 'বিজনেস ড্যাশবোর্ড' : 'Business Dashboard'}
                        </h1>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                            {loading
                                ? (isBn ? 'লাইভ ডেটা আপডেট হচ্ছে...' : 'Updating live data...')
                                : (isBn ? `${selectedDate} তারিখের তথ্য দেখাচ্ছে` : `Showing data for ${selectedDate}`)}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs focus:outline-none"
                    />

                    {canViewNotifications && (
                    <div className="relative" ref={notificationRef}>
                        <button
                            type="button"
                            onClick={() => setShowNotifications((p) => !p)}
                            className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] inline-flex items-center gap-1.5 relative"
                            aria-label="Notifications"
                        >
                            <Bell size={17} color="var(--primary)" />
                            {unreadCount > 0 && (
                                <span
                                    className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center text-white"
                                    style={{ backgroundColor: 'var(--danger)' }}
                                >
                                    {unreadCount}
                                </span>
                            )}
                        </button>

                        {showNotifications && (
                            <div
                                className="absolute right-0 top-[calc(100%+6px)] w-[300px] max-w-[85vw] max-h-[420px] overflow-y-auto rounded-lg p-2 z-50"
                                style={{
                                    backgroundColor: 'var(--bg-card)',
                                    border: '1px solid var(--border)',
                                    boxShadow: '0 10px 25px rgba(0, 0, 0, 0.22)',
                                }}
                            >
                                {notifications.length === 0 ? (
                                    <div className="p-4 text-center text-xs text-[var(--text-secondary)]">
                                        {isBn ? 'কোনো নতুন নোটিফিকেশন নেই' : 'No new notifications'}
                                    </div>
                                ) : (
                                    notifications.map((notif) => {
                                        let borderColor = 'var(--primary)';
                                        if (notif.type === 'danger') borderColor = 'var(--danger)';
                                        else if (notif.type === 'warning') borderColor = 'var(--warning)';
                                        else if (notif.type === 'success') borderColor = 'var(--success)';

                                        return (
                                            <div
                                                key={notif.id}
                                                className="flex justify-between items-start gap-2 p-2.5 rounded-md mb-1.5"
                                                style={{
                                                    borderLeft: `3px solid ${borderColor}`,
                                                    backgroundColor: 'var(--bg-subtle)',
                                                }}
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                                                        {notif.title}
                                                    </div>
                                                    <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 break-words">
                                                        {notif.message}
                                                    </div>
                                                    <div className="text-[10px] text-[var(--text-muted)] mt-1">
                                                        {new Date(notif.created_at).toLocaleString()}
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => dismissNotification(notif.id)}
                                                    className="p-1 shrink-0"
                                                    style={{ color: 'var(--danger)' }}
                                                    title="Dismiss"
                                                >
                                                    <X size={14} />
                                                </button>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>
                    )}
                </div>
            </div>

            {/* Quick Action Bar (Permission-Controlled) */}
            {canViewQuickActions && (() => {
                const actions = [
                    { show: hasPermission('sales.create'), label: isBn ? 'নতুন সেল' : 'New Sale', path: '/sale', icon: Plus, primary: true },
                    { show: hasPermission('purchase.create'), label: isBn ? 'নতুন ক্রয়' : 'New Purchase', path: '/purchase', icon: ShoppingBag },
                    { show: hasAnyPermission(['customer_collection.create', 'customer_adjustment.create']), label: isBn ? 'কালেকশন' : 'Collection', path: '/customer-accounts', icon: Wallet },
                    { show: hasPermission('daily_transaction.create'), label: isBn ? 'নতুন খরচ/আয়' : 'New Entry', path: '/daily-transaction/create', icon: DollarSign },
                    { show: hasPermission('daily_transaction.view'), label: isBn ? 'ক্যাশ ও ব্যাংক' : 'Cash & Bank', path: '/daily-transactions', icon: ArrowLeftRight },
                ].filter((a) => a.show);

                if (actions.length === 0) return null;

                return (
                    <div className="flex flex-wrap items-center gap-2">
                        {actions.map((act) => (
                            <button
                                key={act.path}
                                type="button"
                                onClick={() => navigate(act.path)}
                                className={`h-8 sm:h-9 px-3 sm:px-3.5 rounded-lg text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 border transition cursor-pointer ${
                                    act.primary
                                        ? 'bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white border-[var(--primary)]'
                                        : 'bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border-[var(--border)]'
                                }`}
                            >
                                <act.icon size={14} />
                                {act.label}
                            </button>
                        ))}
                    </div>
                );
            })()}

            {/* Live 3-Way Liquid Balance Strip */}
            {canViewLiveBalances && liquidBalances.visible && (
                <div
                    className="grid gap-2.5"
                    style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))' }}
                >
                    {[
                        { label: isBn ? 'হ্যান্ড ক্যাশ' : 'Hand Cash', val: liquidBalances.cash, icon: Banknote },
                        { label: isBn ? 'কর্পোরেট ব্যাংক' : 'Corporate Bank', val: liquidBalances.bank, icon: Landmark },
                        { label: isBn ? 'মোবাইল ব্যাংকিং' : 'Mobile Banking', val: liquidBalances.mobile_bank, icon: Smartphone },
                        { label: isBn ? 'মোট নগদ ও ব্যাংক' : 'Total Cash & Bank', val: liquidBalances.total, icon: Wallet, highlight: true },
                    ].map((b) => (
                        <div
                            key={b.label}
                            onClick={() => navigate('/daily-transactions')}
                            className="tvx-card p-3 sm:p-3.5 min-w-0 overflow-hidden cursor-pointer transition hover:border-[var(--primary)]"
                            style={b.highlight ? { backgroundColor: 'var(--primary-soft)', borderColor: 'var(--primary)' } : undefined}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span
                                    className={`font-semibold truncate ${b.highlight ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)]'}`}
                                    style={{ fontSize: 'clamp(0.72rem, 0.65rem + 0.3vw, 0.92rem)' }}
                                >
                                    {b.label}
                                </span>
                                <b.icon size={15} className="text-[var(--primary)] shrink-0" />
                            </div>
                            <div
                                className={`font-bold tabular-nums mt-1.5 leading-snug [overflow-wrap:anywhere] ${b.highlight ? 'text-[var(--primary)]' : 'text-[var(--text-primary)]'}`}
                                style={{ fontSize: 'clamp(0.95rem, 0.85rem + 0.6vw, 1.45rem)' }}
                            >
                                {formatCurrency(b.val)}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Direct Dues & Today's Operational Summary */}
            {canViewTodayDues && (
            <>
            <div
                className="grid gap-2.5"
                style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 185px), 1fr))' }}
            >
                <div className="tvx-card p-3 sm:p-3.5 min-w-0 overflow-hidden">
                    <div className="text-[var(--text-muted)] truncate" style={{ fontSize: 'clamp(0.7rem, 0.65rem + 0.28vw, 0.9rem)' }}>
                        {isBn ? 'মোট কাস্টমার বাকি' : 'Total Customer Due'}
                    </div>
                    <div className="font-bold tabular-nums mt-1 leading-snug [overflow-wrap:anywhere]" style={{ color: 'var(--danger)', fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.4rem)' }}>
                        {formatCurrency(operationalSummary.total_customer_due)}
                    </div>
                </div>
                <div className="tvx-card p-3 sm:p-3.5 min-w-0 overflow-hidden">
                    <div className="text-[var(--text-muted)] truncate" style={{ fontSize: 'clamp(0.7rem, 0.65rem + 0.28vw, 0.9rem)' }}>
                        {isBn ? 'মোট সাপ্লায়ার দেনা' : 'Total Supplier Due'}
                    </div>
                    <div className="font-bold tabular-nums mt-1 leading-snug [overflow-wrap:anywhere]" style={{ color: 'var(--warning)', fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.4rem)' }}>
                        {formatCurrency(operationalSummary.total_supplier_due)}
                    </div>
                </div>
                <div className="tvx-card p-3 sm:p-3.5 min-w-0 overflow-hidden">
                    <div className="text-[var(--text-muted)] truncate" style={{ fontSize: 'clamp(0.7rem, 0.65rem + 0.28vw, 0.9rem)' }}>
                        {isBn ? 'আজকের বিক্রি' : "Today's Sales"}
                    </div>
                    <div className="font-bold text-[var(--text-primary)] tabular-nums mt-1 leading-snug [overflow-wrap:anywhere]" style={{ fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.4rem)' }}>
                        {formatCurrency(operationalSummary.today_sales_amount)}
                    </div>
                    <div className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">
                        {operationalSummary.today_sales_count} {isBn ? 'টি চালান' : 'invoices'}
                    </div>
                </div>
                <div className="tvx-card p-3 sm:p-3.5 min-w-0 overflow-hidden">
                    <div className="text-[var(--text-muted)] truncate" style={{ fontSize: 'clamp(0.7rem, 0.65rem + 0.28vw, 0.9rem)' }}>
                        {isBn ? 'আজকের ক্রয়' : "Today's Purchase"}
                    </div>
                    <div className="font-bold text-[var(--text-primary)] tabular-nums mt-1 leading-snug [overflow-wrap:anywhere]" style={{ fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.4rem)' }}>
                        {formatCurrency(operationalSummary.today_purchase_amount)}
                    </div>
                    <div className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">
                        {operationalSummary.today_purchase_count} {isBn ? 'টি চালান' : 'invoices'}
                    </div>
                </div>
                <div className="tvx-card p-3 sm:p-3.5 min-w-0 overflow-hidden">
                    <div className="text-[var(--text-muted)] truncate" style={{ fontSize: 'clamp(0.7rem, 0.65rem + 0.28vw, 0.9rem)' }}>
                        {isBn ? 'আজকের কালেকশন' : "Today's Collection"}
                    </div>
                    <div className="font-bold tabular-nums mt-1 leading-snug [overflow-wrap:anywhere]" style={{ color: 'var(--success)', fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.4rem)' }}>
                        {formatCurrency(operationalSummary.today_collection)}
                    </div>
                </div>
                <div className="tvx-card p-3 sm:p-3.5 min-w-0 overflow-hidden">
                    <div className="text-[var(--text-muted)] truncate" style={{ fontSize: 'clamp(0.7rem, 0.65rem + 0.28vw, 0.9rem)' }}>
                        {isBn ? 'সাপ্লায়ার পেমেন্ট (আজ)' : "Supplier Paid (Today)"}
                    </div>
                    <div className="font-bold text-[var(--text-primary)] tabular-nums mt-1 leading-snug [overflow-wrap:anywhere]" style={{ fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.4rem)' }}>
                        {formatCurrency(operationalSummary.today_supplier_payment)}
                    </div>
                </div>
            </div>

            {/* Per-Employee Attendance List (Name, Designation, Status) */}
            {attendanceSummary.visible && Array.isArray(attendanceSummary.employees) && attendanceSummary.employees.length > 0 && (
                <div className="tvx-card !shadow-none overflow-hidden">
                    <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-bold text-[var(--primary)] inline-flex items-center gap-1.5">
                            <UserCheck size={15} />
                            {isBn ? `আজকের কর্মচারী হাজিরা (${selectedDate})` : `Today's Employee Attendance (${selectedDate})`}
                        </span>
                        <span className="text-[11px] sm:text-xs font-medium text-[var(--text-muted)] tabular-nums">
                            {isBn ? 'মোট সক্রিয়:' : 'Active:'} {attendanceSummary.employees.length}
                        </span>
                    </div>
                    <div className="overflow-x-auto max-h-[260px] overflow-y-auto">
                        <table className="w-full text-xs sm:text-[13px]">
                            <thead className="sticky top-0 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                                <tr className="text-[var(--text-muted)] text-left">
                                    <th className="py-2 px-3 w-10">#</th>
                                    <th className="py-2 px-3">{isBn ? 'নাম' : 'Name'}</th>
                                    <th className="py-2 px-3">{isBn ? 'পদবি' : 'Designation'}</th>
                                    <th className="py-2 px-3 text-right">{isBn ? 'হাজিরা' : 'Attendance'}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {attendanceSummary.employees.map((emp, idx) => {
                                    const badge = {
                                        full_day: {
                                            label: isBn ? 'উপস্থিত' : 'Present',
                                            bg: 'var(--success-bg)',
                                            border: 'var(--success-border)',
                                            color: 'var(--success)',
                                        },
                                        half_day: {
                                            label: isBn ? 'হাফ ডে' : 'Half Day',
                                            bg: 'var(--warning-bg)',
                                            border: 'var(--warning-border, var(--border))',
                                            color: 'var(--warning)',
                                        },
                                        absent: {
                                            label: isBn ? 'অনুপস্থিত' : 'Absent',
                                            bg: 'var(--danger-bg)',
                                            border: 'var(--danger-border)',
                                            color: 'var(--danger)',
                                        },
                                        leave: {
                                            label: isBn ? 'ছুটি' : 'Leave',
                                            bg: 'var(--bg-subtle)',
                                            border: 'var(--border)',
                                            color: 'var(--text-secondary)',
                                        },
                                        not_taken: {
                                            label: isBn ? 'নেওয়া হয়নি' : 'Not Taken',
                                            bg: 'var(--bg-subtle)',
                                            border: 'var(--border)',
                                            color: 'var(--text-muted)',
                                        },
                                    }[emp.status] || {
                                        label: emp.status,
                                        bg: 'var(--bg-subtle)',
                                        border: 'var(--border)',
                                        color: 'var(--text-muted)',
                                    };

                                    return (
                                        <tr key={emp.id} className="border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-hover)]">
                                            <td className="py-2 px-3 text-[var(--text-muted)] tabular-nums">{idx + 1}</td>
                                            <td className="py-2 px-3 font-medium text-[var(--text-primary)]">{emp.name}</td>
                                            <td className="py-2 px-3 text-[var(--text-secondary)]">{emp.designation || '—'}</td>
                                            <td className="py-2 px-3 text-right">
                                                <span
                                                    className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap"
                                                    style={{
                                                        backgroundColor: badge.bg,
                                                        borderColor: badge.border,
                                                        color: badge.color,
                                                    }}
                                                >
                                                    {badge.label}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
            </>
            )}

            {/* Row 1: Stock Value Highlight + 6 Income/Expense KPIs */}
            {canViewKpis && (
            <div className="grid grid-cols-1 2xl:grid-cols-12 gap-3">
                <div
                    className="2xl:col-span-3 tvx-card p-3.5 sm:p-4 flex flex-col justify-between min-w-0 overflow-hidden"
                    style={{
                        borderColor: 'var(--primary)',
                    }}
                >
                    <div className="flex items-center justify-between gap-2">
                        <span
                            className="font-bold text-[var(--primary)] leading-snug"
                            style={{ fontSize: 'clamp(0.9rem, 0.82rem + 0.38vw, 1.15rem)' }}
                        >
                            {t("present_stock_value", "Present Stock Value")}
                        </span>
                        <span className="w-8 h-8 rounded-lg bg-[var(--bg-card)] text-[var(--primary)] flex items-center justify-center border border-[var(--border)] shrink-0">
                            <Package size={16} />
                        </span>
                    </div>
                    <div className="mt-3 min-w-0">
                        <div
                            className="font-bold text-[var(--primary)] tabular-nums leading-tight [overflow-wrap:anywhere]"
                            style={{ fontSize: 'clamp(1.25rem, 1.05rem + 1.05vw, 2.15rem)' }}
                        >
                            {formatCurrency(stats.total_stock_value)}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 pt-2 border-t border-[var(--border)] text-xs sm:text-[13px] text-[var(--text-secondary)] tabular-nums">
                            <span>{isBn ? 'টার্নওভার' : 'Turnover'}: <strong className="text-[var(--text-primary)]">{inventoryTurnover.turnover}</strong></span>
                            <span>DIO: <strong className="text-[var(--text-primary)]">{inventoryTurnover.dio}d</strong></span>
                        </div>
                    </div>
                </div>

                <div
                    className="2xl:col-span-9 grid gap-2.5 sm:gap-3 min-w-0"
                    style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 195px), 1fr))' }}
                >
                    {kpiCards.map((card) => {
                        const isSuccess = card.tone === 'success';
                        const accentColor = isSuccess ? 'var(--success)' : 'var(--danger)';
                        const accentBg = isSuccess ? 'var(--success-bg)' : 'var(--danger-bg)';
                        return (
                            <div
                                key={card.title}
                                className="tvx-card p-3 sm:p-4 h-full flex flex-col justify-between min-w-0 overflow-hidden"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span
                                        className="text-[var(--text-secondary)] truncate"
                                        style={{ fontSize: 'clamp(0.72rem, 0.66rem + 0.3vw, 0.9rem)' }}
                                    >
                                        {card.title}
                                    </span>
                                    <span
                                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0"
                                        style={{ backgroundColor: accentBg, color: accentColor }}
                                    >
                                        <card.icon size={15} />
                                    </span>
                                </div>
                                <div className="mt-2 min-w-0">
                                    <div
                                        className="font-bold text-[var(--text-primary)] tabular-nums leading-snug [overflow-wrap:anywhere]"
                                        style={{ fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.42rem)' }}
                                    >
                                        {formatCurrency(card.amount)}
                                    </div>
                                    <div className="text-[10.5px] sm:text-xs text-[var(--text-muted)] mt-0.5">
                                        {card.meta}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
            )}

            {/* Row 2: Tabbed Chart Panel (8) + Payment Method Donut (4) */}
            {canViewCharts && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                <div className="lg:col-span-8 tvx-card p-3.5 sm:p-4 flex flex-col min-w-0 overflow-hidden">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
                        <h3 className="text-xs sm:text-[15px] font-semibold text-[var(--text-primary)]">
                            {t("financial_trends", "Financial Trends")}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {[
                                { key: 'income_expense', label: isBn ? 'আয় বনাম ব্যয় (৭ দিন)' : 'Income vs Expense (7D)', shortLabel: isBn ? '৭দিন আয়/ব্যয়' : '7D Inc/Exp' },
                                { key: 'sales_purchase', label: isBn ? 'বিক্রয় বনাম ক্রয় (৩০ দিন)' : 'Sales vs Purchase (30D)', shortLabel: isBn ? '৩০দিন ক্রয়/বিক্রয়' : '30D Sale/Pur' },
                                { key: 'forecast', label: isBn ? '৭ দিনের পূর্বাভাস' : '7-Day Forecast', shortLabel: isBn ? 'পূর্বাভাস' : '7D Forecast' },
                            ].map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveChartTab(tab.key)}
                                    className="px-2 sm:px-2.5 py-1.5 sm:py-1 rounded-md text-[10.5px] sm:text-xs font-semibold text-center whitespace-nowrap border transition"
                                    style={{
                                        backgroundColor: activeChartTab === tab.key ? 'var(--primary)' : 'var(--bg-subtle)',
                                        color: activeChartTab === tab.key ? '#fff' : 'var(--text-secondary)',
                                        borderColor: activeChartTab === tab.key ? 'var(--primary)' : 'var(--border)',
                                    }}
                                >
                                    <span className="sm:hidden">{tab.shortLabel}</span>
                                    <span className="hidden sm:inline">{tab.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="w-full h-[260px] sm:h-[310px]">
                        <ResponsiveContainer width="100%" height="100%">
                            {activeChartTab === 'income_expense' ? (
                                <BarChart data={chartData}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                                    <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(v)} />
                                    <Bar dataKey="income" fill="#3A9A8A" radius={[4, 4, 0, 0]} name={isBn ? "আয়" : "Income"} />
                                    <Bar dataKey="expense" fill="#E07A7A" radius={[4, 4, 0, 0]} name={isBn ? "ব্যয়" : "Expense"} />
                                </BarChart>
                            ) : activeChartTab === 'sales_purchase' ? (
                                <LineChart data={salesVsPurchase}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                                    <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(v)} />
                                    <Line type="monotone" dataKey="sales" stroke="#3A9A8A" strokeWidth={2.5} dot={false} name={isBn ? "বিক্রয়" : "Sales"} />
                                    <Line type="monotone" dataKey="purchase" stroke="#689FBE" strokeWidth={2.5} dot={false} name={isBn ? "ক্রয়" : "Purchase"} />
                                </LineChart>
                            ) : (
                                <LineChart data={forecast}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                                    <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(v)} />
                                    <Line type="monotone" dataKey="forecast" stroke="#689FBE" strokeWidth={2.5} strokeDasharray="5 5" name={isBn ? "পূর্বাভাস" : "Forecast"} />
                                </LineChart>
                            )}
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="lg:col-span-4 tvx-card p-3.5 sm:p-4 flex flex-col min-w-0 overflow-hidden">
                    <h4 className="text-xs sm:text-[15px] font-semibold text-[var(--text-primary)] flex items-center gap-2 mb-3">
                        <CreditCard size={15} className="text-[var(--primary)]" /> {t("payment_methods", "Payment Methods")}
                    </h4>
                    {paymentMethods.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center text-xs text-[var(--text-muted)]">
                            No data
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-between flex-1 gap-3">
                            <div className="w-[150px] h-[150px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={paymentMethods}
                                            dataKey="amount"
                                            nameKey="method"
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={40}
                                            outerRadius={68}
                                            paddingAngle={2}
                                        >
                                            {paymentMethods.map((_, index) => (
                                                <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatCurrency(v)} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="w-full space-y-1.5 text-xs sm:text-[13px]">
                                {paymentMethods.map((pm, idx) => (
                                    <div key={idx} className="flex items-center justify-between py-1 border-b border-[var(--border-subtle)] last:border-b-0">
                                        <span className="flex items-center gap-2 capitalize text-[var(--text-secondary)]">
                                            <span
                                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                                style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                                            />
                                            {pm.method}
                                        </span>
                                        <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                                            {formatCurrency(pm.amount)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
            )}

            {/* Row 3: 4 Equal-Height Insight Cards */}
            {canViewInsights && (
            <div
                className="grid gap-3"
                style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))' }}
            >
                <div className="tvx-card p-3.5 sm:p-4 h-full flex flex-col min-w-0 overflow-hidden">
                    <h4 className="text-xs sm:text-[13px] font-semibold tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5 pb-2 mb-2 border-b border-[var(--border)]">
                        <ShoppingBag size={14} className="text-[var(--primary)]" /> {isBn ? 'শীর্ষ প্রোডাক্ট' : 'Top Products'}
                    </h4>
                    {topProducts.length === 0 ? (
                        <p className="text-xs sm:text-[13px] text-[var(--text-muted)]">{isBn ? 'কোনো তথ্য নেই' : 'No data'}</p>
                    ) : (
                        <div className="space-y-1.5 max-h-[200px] overflow-y-auto text-xs sm:text-[13px]">
                            {topProducts.map((p, idx) => (
                                <div key={idx} className="flex justify-between gap-2 py-1 border-b border-[var(--border-subtle)] last:border-b-0">
                                    <span className="text-[var(--text-primary)] truncate">{p.name}</span>
                                    <span className="font-semibold text-[var(--text-primary)] tabular-nums shrink-0">{formatCurrency(p.revenue)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="tvx-card p-3.5 sm:p-4 h-full flex flex-col min-w-0 overflow-hidden">
                    <h4 className="text-xs sm:text-[13px] font-semibold tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5 pb-2 mb-2 border-b border-[var(--border)]">
                        <Users size={14} className="text-[var(--primary)]" /> {isBn ? 'শীর্ষ কাস্টমার' : 'Top Customers'}
                    </h4>
                    {topCustomers.length === 0 ? (
                        <p className="text-xs sm:text-[13px] text-[var(--text-muted)]">{isBn ? 'কোনো তথ্য নেই' : 'No data'}</p>
                    ) : (
                        <div className="space-y-1.5 max-h-[200px] overflow-y-auto text-xs sm:text-[13px]">
                            {topCustomers.map((c, idx) => (
                                <div key={idx} className="flex justify-between gap-2 py-1 border-b border-[var(--border-subtle)] last:border-b-0">
                                    <span className="text-[var(--text-primary)] truncate">{c.organization_name}</span>
                                    <span className="font-semibold text-[var(--text-primary)] tabular-nums shrink-0">{formatCurrency(c.total_spent)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="tvx-card p-3.5 sm:p-4 h-full flex flex-col min-w-0 overflow-hidden">
                    <h4 className="text-xs sm:text-[13px] font-semibold tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5 pb-2 mb-2 border-b border-[var(--border)]">
                        <Clock size={14} style={{ color: 'var(--danger)' }} /> {isBn ? 'কাস্টমার বাকি (মেয়াদ)' : 'Customer Aging'}
                    </h4>
                    {Object.keys(customerAging).length === 0 ? (
                        <p className="text-xs sm:text-[13px] text-[var(--text-muted)]">{isBn ? 'কোনো তথ্য নেই' : 'No data'}</p>
                    ) : (
                        <div className="space-y-1.5 text-xs sm:text-[13px]">
                            {Object.entries(customerAging).map(([bucket, amount]) => (
                                <div key={bucket} className="flex justify-between py-1 border-b border-[var(--border-subtle)] last:border-b-0">
                                    <span className="text-[var(--text-secondary)]">{bucket} {isBn ? 'দিন' : 'days'}</span>
                                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">{formatCurrency(amount)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="tvx-card p-3.5 sm:p-4 h-full flex flex-col min-w-0 overflow-hidden">
                    <h4 className="text-xs sm:text-[13px] font-semibold tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5 pb-2 mb-2 border-b border-[var(--border)]">
                        <Clock size={14} style={{ color: 'var(--warning)' }} /> {isBn ? 'সাপ্লায়ার বাকি (মেয়াদ)' : 'Supplier Aging'}
                    </h4>
                    {Object.keys(supplierAging).length === 0 ? (
                        <p className="text-xs sm:text-[13px] text-[var(--text-muted)]">{isBn ? 'কোনো তথ্য নেই' : 'No data'}</p>
                    ) : (
                        <div className="space-y-1.5 text-xs sm:text-[13px]">
                            {Object.entries(supplierAging).map(([bucket, amount]) => (
                                <div key={bucket} className="flex justify-between py-1 border-b border-[var(--border-subtle)] last:border-b-0">
                                    <span className="text-[var(--text-secondary)]">{bucket} {isBn ? 'দিন' : 'days'}</span>
                                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">{formatCurrency(amount)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            )}

            {/* Row 4: Today's Cashbook Tables */}
            {canViewNotifications && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="space-y-2 min-w-0">
                    <h4 className="text-xs font-semibold tracking-wider text-[var(--text-secondary)] pl-2 border-l-2" style={{ borderColor: 'var(--success)' }}>
                        {isBn ? 'আজকের আয়ের এন্ট্রি' : "Today's Income Entries"}
                    </h4>
                    <Table
                        columns={[
                            { header: isBn ? 'ক্যাটাগরি' : 'Category', key: 'type' },
                            { header: isBn ? 'রেফারেন্স' : 'Reference', key: 'reference' },
                            { header: isBn ? 'পরিমাণ' : 'Amount', key: 'amount', align: 'text-right', render: (row) => formatCurrency(row.amount) },
                        ]}
                        data={todayIncomeEntries.slice((incomePage - 1) * 5, incomePage * 5)}
                        totalItems={todayIncomeEntries.length}
                        itemsPerPage={5}
                        currentPage={incomePage}
                        setCurrentPage={setIncomePage}
                    />
                </div>

                <div className="space-y-2 min-w-0">
                    <h4 className="text-xs font-semibold tracking-wider text-[var(--text-secondary)] pl-2 border-l-2" style={{ borderColor: 'var(--danger)' }}>
                        {isBn ? 'আজকের ব্যয়ের এন্ট্রি' : "Today's Expense Entries"}
                    </h4>
                    <Table
                        columns={[
                            { header: isBn ? 'ক্যাটাগরি' : 'Category', key: 'type' },
                            { header: isBn ? 'রেফারেন্স' : 'Reference', key: 'reference' },
                            { header: isBn ? 'পরিমাণ' : 'Amount', key: 'amount', align: 'text-right', render: (row) => formatCurrency(row.amount) },
                        ]}
                        data={todayExpenseEntries.slice((expensePage - 1) * 5, expensePage * 5)}
                        totalItems={todayExpenseEntries.length}
                        itemsPerPage={5}
                        currentPage={expensePage}
                        setCurrentPage={setExpensePage}
                    />
                </div>
            </div>
            )}
        </div>
    );
};

export default Dashboard;
