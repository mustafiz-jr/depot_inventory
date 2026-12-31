import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    LineChart, Line, PieChart, Pie, Cell
} from 'recharts';
import {
    TrendingUp, TrendingDown, DollarSign, Calendar, Activity, Layers, Package, Bell, BellOff, X,
    ShoppingBag, Users, Clock, RefreshCw, CreditCard, Banknote, Landmark,
    Smartphone, Wallet, Plus, ArrowLeftRight, UserCheck,
    AlertCircle, AlertTriangle, CheckCircle2, Info, Lock, Unlock, BarChart3
} from 'lucide-react';
import Table from './table/Table';
import SweetAlert from './form/SweetAlert';
import ExecutiveAnalytics from './Settings/ExecutiveAnalytics';
import MonthlyYearlyProfit from './Settings/MonthlyYearlyProfit';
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
    const [dashboardMode, setDashboardMode] = useState('overview');
    const [insightsUnlocked, setInsightsUnlocked] = useState(false);
    const [verifyingInsights, setVerifyingInsights] = useState(false);
    const authDepotId = localStorage.getItem('depot_id') || '';
    const [showNotifications, setShowNotifications] = useState(false);

    const handleSwitchDashboardMode = async (mode) => {
        if (mode === 'overview') {
            setDashboardMode('overview');
            return;
        }
        if (insightsUnlocked) {
            setDashboardMode('insights');
            return;
        }
        const password = await SweetAlert.passwordPrompt(
            isBn ? 'পাসওয়ার্ড যাচাই' : 'Protected Analytics',
            isBn
                ? 'লাভ-ক্ষতি ও ব্যবসায়িক বিশ্লেষণ দেখতে আপনার অ্যাকাউন্ট পাসওয়ার্ড দিন।'
                : 'Enter your account password to unlock Business Insights & Profit Reports.'
        );
        if (password === undefined) return;
        setVerifyingInsights(true);
        try {
            const res = await axios.post('/api/checkPass', { password });
            if (res.data?.success) {
                setInsightsUnlocked(true);
                setDashboardMode('insights');
                SweetAlert.toast(isBn ? 'বিজনেস ইনসাইটস আনলক হয়েছে!' : 'Business Insights unlocked!', 'success');
            } else {
                SweetAlert.toast(res.data?.message || (isBn ? 'পাসওয়ার্ড মেলেনি!' : 'Password mismatched!'), 'error');
            }
        } catch (error) {
            SweetAlert.toast(error.response?.data?.message || (isBn ? 'পাসওয়ার্ড যাচাই ব্যর্থ হয়েছে।' : 'Password verification failed.'), 'error');
        } finally {
            setVerifyingInsights(false);
        }
    };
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
        <div className="neu-dashboard p-3 sm:p-4 lg:p-5 space-y-4">
            {/* Header */}
            <div className="neu-dash-header flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3">
                <div className="flex items-center gap-3">
                    <span className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Layers size={19} />
                    </span>
                    <div>
                        <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)] leading-tight">
                            {dashboardMode === 'insights'
                                ? (isBn ? 'বিজনেস ইনসাইটস' : 'Business Insights')
                                : (isBn ? 'বিজনেস ড্যাশবোর্ড' : 'Business Dashboard')}
                        </h1>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                            {dashboardMode === 'insights'
                                ? (isBn ? 'লাভ-ক্ষতি, খরচ বিশ্লেষণ ও মাসিক/বার্ষিক প্রফিট রিপোর্ট (পাসওয়ার্ড সুরক্ষিত)' : 'P&L summary, expense analytics & profit reports (password protected)')
                                : loading
                                    ? (isBn ? 'লাইভ ডেটা আপডেট হচ্ছে...' : 'Updating live data...')
                                    : (isBn ? `${selectedDate} তারিখের তথ্য দেখাচ্ছে` : `Showing data for ${selectedDate}`)}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
                    {/* Overview | Business Insights (Protected) Toggle */}
                    <div className="neu-tab-track inline-flex items-center gap-1 p-1 rounded-xl shrink-0">
                        <button
                            type="button"
                            onClick={() => handleSwitchDashboardMode('overview')}
                            className={`neu-tab-btn px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-[30px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                dashboardMode === 'overview' ? 'neu-tab-btn--active' : ''
                            }`}
                        >
                            <Layers size={13} />
                            <span>{isBn ? 'ওভারভিউ' : 'Overview'}</span>
                        </button>
                        <button
                            type="button"
                            disabled={verifyingInsights}
                            onClick={() => handleSwitchDashboardMode('insights')}
                            className={`neu-tab-btn px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-[30px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                                dashboardMode === 'insights' ? 'neu-tab-btn--active' : ''
                            }`}
                        >
                            {insightsUnlocked ? <Unlock size={13} /> : <Lock size={13} />}
                            <span>{isBn ? 'বিজনেস ইনসাইটস' : 'Business Insights'}</span>
                        </button>
                    </div>

                    {dashboardMode === 'insights' && insightsUnlocked && (
                        <button
                            type="button"
                            onClick={() => {
                                setInsightsUnlocked(false);
                                setDashboardMode('overview');
                                SweetAlert.toast(isBn ? 'বিজনেস ইনসাইটস লক করা হয়েছে।' : 'Business Insights locked.', 'info');
                            }}
                            className="neu-btn h-10 sm:h-9 px-3 rounded-xl text-[var(--warning)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            title={isBn ? 'পুনরায় লক করুন' : 'Lock again'}
                        >
                            <Lock size={14} /> {isBn ? 'লক' : 'Lock'}
                        </button>
                    )}

                    {dashboardMode === 'overview' && (
                        <input
                            type="date"
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="neu-input-inset h-10 sm:h-9 px-3 rounded-xl text-[var(--text-primary)] text-xs font-medium focus:outline-none flex-1 sm:flex-none min-w-0 max-w-full"
                        />
                    )}

                    {canViewNotifications && (
                    <div className="relative shrink-0" ref={notificationRef}>
                        <button
                            type="button"
                            onClick={() => setShowNotifications((p) => !p)}
                            className="neu-btn h-10 sm:h-9 px-3 rounded-xl text-[var(--text-primary)] inline-flex items-center gap-1.5 relative"
                            aria-label="Notifications"
                        >
                            <Bell size={17} color="var(--primary)" />
                            {unreadCount > 0 && (
                                <span
                                    className="neu-badge-glow absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center text-white"
                                    style={{ backgroundColor: 'var(--danger)' }}
                                >
                                    {unreadCount}
                                </span>
                            )}
                        </button>

                        {showNotifications && (
                            <div
                                className="neu-popover fixed inset-x-3 mx-auto top-[128px] sm:inset-x-auto sm:mx-0 sm:absolute sm:right-0 sm:top-[calc(100%+10px)] w-[min(370px,calc(100vw-24px))] rounded-[20px] overflow-hidden z-50 flex flex-col"
                            >
                                {/* Notification Panel Header */}
                                <div className="neu-notif-header flex items-center justify-between gap-2 px-3.5 py-3">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="neu-icon-well neu-icon-well--primary w-8 h-8 rounded-xl flex items-center justify-center shrink-0">
                                            <Bell size={15} />
                                        </span>
                                        <div className="min-w-0">
                                            <h3 className="text-[13px] sm:text-sm font-bold text-[var(--text-primary)] leading-tight truncate">
                                                {isBn ? 'নোটিফিকেশন' : 'Notifications'}
                                            </h3>
                                            <p className="text-[11px] text-[var(--text-muted)] leading-tight mt-0.5 tabular-nums">
                                                {unreadCount > 0
                                                    ? (isBn ? `${unreadCount}টি অপঠিত বার্তা` : `${unreadCount} unread update${unreadCount > 1 ? 's' : ''}`)
                                                    : (isBn ? 'সব কিছু আপডেট আছে' : 'You are all caught up')}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        {unreadCount > 0 && (
                                            <span
                                                className="neu-chip px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums"
                                                style={{ color: 'var(--danger)' }}
                                            >
                                                {unreadCount}
                                            </span>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => setShowNotifications(false)}
                                            className="neu-icon-btn w-8 h-8 sm:w-7 sm:h-7 rounded-xl inline-flex items-center justify-center text-[var(--text-secondary)]"
                                            aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
                                        >
                                            <X size={14} />
                                        </button>
                                    </div>
                                </div>

                                {/* Notification Items Body */}
                                <div className="neu-notif-list max-h-[min(390px,56vh)] overflow-y-auto p-3 space-y-2.5">
                                    {notifications.length === 0 ? (
                                        <div className="py-8 px-4 flex flex-col items-center justify-center text-center">
                                            <span className="neu-well-inline w-12 h-12 rounded-2xl flex items-center justify-center text-[var(--text-muted)] mb-2.5">
                                                <BellOff size={20} />
                                            </span>
                                            <p className="text-xs font-semibold text-[var(--text-primary)]">
                                                {isBn ? 'কোনো নতুন নোটিফিকেশন নেই' : 'No new notifications'}
                                            </p>
                                            <p className="text-[11px] text-[var(--text-muted)] mt-1">
                                                {isBn ? 'নতুন কোনো আপডেট এলে এখানে দেখা যাবে।' : 'New alerts and reminders will appear here.'}
                                            </p>
                                        </div>
                                    ) : (
                                        notifications.map((notif) => {
                                            const tone =
                                                notif.type === 'danger'
                                                    ? {
                                                        color: 'var(--danger)',
                                                        bg: 'var(--danger-bg)',
                                                        border: 'var(--danger-border)',
                                                        tag: isBn ? 'জরুরি' : 'Urgent',
                                                        Icon: AlertCircle,
                                                    }
                                                    : notif.type === 'warning'
                                                        ? {
                                                            color: 'var(--warning)',
                                                            bg: 'var(--warning-bg)',
                                                            border: 'var(--warning-border, var(--border))',
                                                            tag: isBn ? 'সতর্কতা' : 'Alert',
                                                            Icon: AlertTriangle,
                                                        }
                                                        : notif.type === 'success'
                                                            ? {
                                                                color: 'var(--success)',
                                                                bg: 'var(--success-bg)',
                                                                border: 'var(--success-border)',
                                                                tag: isBn ? 'সফল' : 'Success',
                                                                Icon: CheckCircle2,
                                                            }
                                                            : {
                                                                color: 'var(--primary)',
                                                                bg: 'var(--primary-soft)',
                                                                border: 'color-mix(in srgb, var(--primary) 28%, transparent)',
                                                                tag: isBn ? 'তথ্য' : 'Info',
                                                                Icon: Info,
                                                            };
                                            const ToneIcon = tone.Icon;

                                            return (
                                                <div
                                                    key={notif.id}
                                                    className="neu-notif-item group flex items-start gap-2.5 p-3 rounded-2xl"
                                                >
                                                    {/* Extruded Semantic Icon Well */}
                                                    <span
                                                        className="neu-icon-well w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                                                        style={{
                                                            backgroundColor: tone.bg,
                                                            color: tone.color,
                                                            borderColor: tone.border,
                                                        }}
                                                    >
                                                        <ToneIcon size={16} strokeWidth={2.1} />
                                                    </span>

                                                    {/* Structured Content */}
                                                    <div className="min-w-0 flex-1 space-y-1">
                                                        <div className="flex flex-wrap items-center gap-1.5 pr-1">
                                                            <span className="text-[12.5px] font-bold text-[var(--text-primary)] leading-snug break-words">
                                                                {notif.title}
                                                            </span>
                                                            <span
                                                                className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10.5px] font-semibold leading-none border whitespace-nowrap"
                                                                style={{
                                                                    backgroundColor: tone.bg,
                                                                    borderColor: tone.border,
                                                                    color: tone.color,
                                                                }}
                                                            >
                                                                {tone.tag}
                                                            </span>
                                                        </div>
                                                        <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed break-words">
                                                            {notif.message}
                                                        </p>
                                                        <div className="flex items-center gap-1.5 pt-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                                                            <Clock size={11} className="shrink-0 opacity-80" />
                                                            <span>
                                                                {new Date(notif.created_at).toLocaleString(isBn ? 'bn-BD' : 'en-US', {
                                                                    day: '2-digit',
                                                                    month: 'short',
                                                                    hour: '2-digit',
                                                                    minute: '2-digit',
                                                                })}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {/* Tactile Dismiss Button */}
                                                    <button
                                                        type="button"
                                                        onClick={() => dismissNotification(notif.id)}
                                                        className="neu-notif-dismiss w-8 h-8 sm:w-7 sm:h-7 rounded-xl inline-flex items-center justify-center shrink-0"
                                                        title={isBn ? 'মুছে ফেলুন' : 'Dismiss'}
                                                        aria-label={isBn ? 'নোটিফিকেশন মুছে ফেলুন' : 'Dismiss notification'}
                                                    >
                                                        <X size={13} />
                                                    </button>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                    )}
                </div>
            </div>

            {dashboardMode === 'insights' && insightsUnlocked ? (
                <div className="space-y-4">
                    <div className="neu-card p-3.5 sm:p-4">
                        <ExecutiveAnalytics selectedDepot={authDepotId} />
                    </div>
                    <div className="max-w-2xl">
                        <MonthlyYearlyProfit externalDepot={authDepotId} requirePassword={false} />
                    </div>
                </div>
            ) : (
            <>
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
                    <div className="flex flex-wrap items-center gap-2.5">
                        {actions.map((act) => (
                            <button
                                key={act.path}
                                type="button"
                                onClick={() => navigate(act.path)}
                                className={`h-9 px-3.5 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                    act.primary
                                        ? 'neu-btn-primary text-white'
                                        : 'neu-btn text-[var(--text-primary)]'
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
                    className="grid gap-3.5"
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
                            className={`neu-card neu-card--interactive p-3.5 sm:p-4 min-w-0 overflow-hidden cursor-pointer ${
                                b.highlight ? 'neu-card--accent' : ''
                            }`}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span
                                    className={`font-semibold truncate ${b.highlight ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)]'}`}
                                    style={{ fontSize: 'clamp(0.72rem, 0.65rem + 0.3vw, 0.92rem)' }}
                                >
                                    {b.label}
                                </span>
                                <span className={`neu-icon-well w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${b.highlight ? 'neu-icon-well--primary' : ''}`}>
                                    <b.icon size={15} className="text-[var(--primary)] shrink-0" />
                                </span>
                            </div>
                            <div
                                className={`font-bold tabular-nums mt-2 leading-snug [overflow-wrap:anywhere] ${b.highlight ? 'text-[var(--primary)]' : 'text-[var(--text-primary)]'}`}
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
                className="grid gap-3.5"
                style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 185px), 1fr))' }}
            >
                <div className="neu-card neu-card--subtle p-3.5 sm:p-4 min-w-0 overflow-hidden">
                    <div className="text-[var(--text-muted)] font-medium truncate" style={{ fontSize: 'clamp(0.7rem, 0.65rem + 0.28vw, 0.9rem)' }}>
                        {isBn ? 'মোট কাস্টমার বাকি' : 'Total Customer Due'}
                    </div>
                    <div className="font-bold tabular-nums mt-1.5 leading-snug [overflow-wrap:anywhere]" style={{ color: 'var(--danger)', fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.4rem)' }}>
                        {formatCurrency(operationalSummary.total_customer_due)}
                    </div>
                </div>
                <div className="neu-card neu-card--subtle p-3.5 sm:p-4 min-w-0 overflow-hidden">
                    <div className="text-[var(--text-muted)] font-medium truncate" style={{ fontSize: 'clamp(0.7rem, 0.65rem + 0.28vw, 0.9rem)' }}>
                        {isBn ? 'মোট সাপ্লায়ার দেনা' : 'Total Supplier Due'}
                    </div>
                    <div className="font-bold tabular-nums mt-1.5 leading-snug [overflow-wrap:anywhere]" style={{ color: 'var(--warning)', fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.4rem)' }}>
                        {formatCurrency(operationalSummary.total_supplier_due)}
                    </div>
                </div>
                <div className="neu-card neu-card--subtle p-3.5 sm:p-4 min-w-0 overflow-hidden">
                    <div className="text-[var(--text-muted)] font-medium truncate" style={{ fontSize: 'clamp(0.7rem, 0.65rem + 0.28vw, 0.9rem)' }}>
                        {isBn ? 'আজকের বিক্রি' : "Today's Sales"}
                    </div>
                    <div className="font-bold text-[var(--text-primary)] tabular-nums mt-1.5 leading-snug [overflow-wrap:anywhere]" style={{ fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.4rem)' }}>
                        {formatCurrency(operationalSummary.today_sales_amount)}
                    </div>
                    <div className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">
                        {operationalSummary.today_sales_count} {isBn ? 'টি চালান' : 'invoices'}
                    </div>
                </div>
                <div className="neu-card neu-card--subtle p-3.5 sm:p-4 min-w-0 overflow-hidden">
                    <div className="text-[var(--text-muted)] font-medium truncate" style={{ fontSize: 'clamp(0.7rem, 0.65rem + 0.28vw, 0.9rem)' }}>
                        {isBn ? 'আজকের ক্রয়' : "Today's Purchase"}
                    </div>
                    <div className="font-bold text-[var(--text-primary)] tabular-nums mt-1.5 leading-snug [overflow-wrap:anywhere]" style={{ fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.4rem)' }}>
                        {formatCurrency(operationalSummary.today_purchase_amount)}
                    </div>
                    <div className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">
                        {operationalSummary.today_purchase_count} {isBn ? 'টি চালান' : 'invoices'}
                    </div>
                </div>
                <div className="neu-card neu-card--subtle p-3.5 sm:p-4 min-w-0 overflow-hidden">
                    <div className="text-[var(--text-muted)] font-medium truncate" style={{ fontSize: 'clamp(0.7rem, 0.65rem + 0.28vw, 0.9rem)' }}>
                        {isBn ? 'আজকের কালেকশন' : "Today's Collection"}
                    </div>
                    <div className="font-bold tabular-nums mt-1.5 leading-snug [overflow-wrap:anywhere]" style={{ color: 'var(--success)', fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.4rem)' }}>
                        {formatCurrency(operationalSummary.today_collection)}
                    </div>
                </div>
                <div className="neu-card neu-card--subtle p-3.5 sm:p-4 min-w-0 overflow-hidden">
                    <div className="text-[var(--text-muted)] font-medium truncate" style={{ fontSize: 'clamp(0.7rem, 0.65rem + 0.28vw, 0.9rem)' }}>
                        {isBn ? 'সাপ্লায়ার পেমেন্ট (আজ)' : "Supplier Paid (Today)"}
                    </div>
                    <div className="font-bold text-[var(--text-primary)] tabular-nums mt-1.5 leading-snug [overflow-wrap:anywhere]" style={{ fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.4rem)' }}>
                        {formatCurrency(operationalSummary.today_supplier_payment)}
                    </div>
                </div>
            </div>

            {/* Per-Employee Attendance List (Name, Designation, Status) */}
            {attendanceSummary.visible && Array.isArray(attendanceSummary.employees) && attendanceSummary.employees.length > 0 && (
                <div className="neu-card overflow-hidden p-3 sm:p-3.5">
                    <div className="px-1.5 pb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-bold text-[var(--primary)] inline-flex items-center gap-2">
                            <span className="neu-icon-well w-7 h-7 rounded-lg flex items-center justify-center shrink-0">
                                <UserCheck size={14} />
                            </span>
                            {isBn ? `আজকের কর্মচারী হাজিরা (${selectedDate})` : `Today's Employee Attendance (${selectedDate})`}
                        </span>
                        <span className="neu-chip text-[11px] sm:text-xs font-semibold text-[var(--text-secondary)] tabular-nums px-2.5 py-1 rounded-full">
                            {isBn ? 'মোট সক্রিয়:' : 'Active:'} {attendanceSummary.employees.length}
                        </span>
                    </div>
                    <div className="neu-well overflow-x-auto max-h-[260px] overflow-y-auto rounded-xl">
                        <table className="w-full text-xs sm:text-[13px]">
                            <thead className="sticky top-0 neu-table-head">
                                <tr className="text-[var(--text-muted)] text-left">
                                    <th className="py-2.5 px-3 w-10">#</th>
                                    <th className="py-2.5 px-3">{isBn ? 'নাম' : 'Name'}</th>
                                    <th className="py-2.5 px-3">{isBn ? 'পদবি' : 'Designation'}</th>
                                    <th className="py-2.5 px-3 text-right">{isBn ? 'হাজিরা' : 'Attendance'}</th>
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
                                        <tr key={emp.id} className="neu-table-row">
                                            <td className="py-2 px-3 text-[var(--text-muted)] tabular-nums">{idx + 1}</td>
                                            <td className="py-2 px-3 font-medium text-[var(--text-primary)]">{emp.name}</td>
                                            <td className="py-2 px-3 text-[var(--text-secondary)]">{emp.designation || '—'}</td>
                                            <td className="py-2 px-3 text-right">
                                                <span
                                                    className="neu-pill inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full border whitespace-nowrap"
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
            <div className="grid grid-cols-1 2xl:grid-cols-12 gap-3.5">
                <div
                    className="2xl:col-span-3 neu-card neu-card--hero dr-kpi-lift dr-stagger-1 p-4 flex flex-col justify-between min-w-0 overflow-hidden"
                >
                    <div className="flex items-center justify-between gap-2">
                        <span
                            className="font-bold text-[var(--primary)] leading-snug"
                            style={{ fontSize: 'clamp(0.9rem, 0.82rem + 0.38vw, 1.15rem)' }}
                        >
                            {t("present_stock_value", "Present Stock Value")}
                        </span>
                        <span className="neu-icon-well neu-icon-well--primary w-9 h-9 rounded-xl text-[var(--primary)] flex items-center justify-center shrink-0">
                            <Package size={17} />
                        </span>
                    </div>
                    <div className="mt-3 min-w-0">
                        <div
                            className="font-bold text-[var(--primary)] tabular-nums leading-tight [overflow-wrap:anywhere]"
                            style={{ fontSize: 'clamp(1.25rem, 1.05rem + 1.05vw, 2.15rem)' }}
                        >
                            {formatCurrency(stats.total_stock_value)}
                        </div>
                        <div className="neu-well-inline flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 px-3 py-2 rounded-xl text-xs sm:text-[13px] text-[var(--text-secondary)] tabular-nums">
                            <span>{isBn ? 'টার্নওভার' : 'Turnover'}: <strong className="text-[var(--text-primary)]">{inventoryTurnover.turnover}</strong></span>
                            <span>DIO: <strong className="text-[var(--text-primary)]">{inventoryTurnover.dio}d</strong></span>
                        </div>
                    </div>
                </div>

                <div
                    className="2xl:col-span-9 grid gap-3 sm:gap-3.5 min-w-0"
                    style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 195px), 1fr))' }}
                >
                    {kpiCards.map((card, idx) => {
                        const isSuccess = card.tone === 'success';
                        const accentColor = isSuccess ? 'var(--success)' : 'var(--danger)';
                        const accentBg = isSuccess ? 'var(--success-bg)' : 'var(--danger-bg)';
                        return (
                            <div
                                key={card.title}
                                className="neu-card neu-card--subtle dr-kpi-pop p-3.5 sm:p-4 h-full flex flex-col justify-between min-w-0 overflow-hidden"
                                style={{ '--dr-i': Math.min(idx + 1, 7) }}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span
                                        className="text-[var(--text-secondary)] font-medium truncate"
                                        style={{ fontSize: 'clamp(0.72rem, 0.66rem + 0.3vw, 0.9rem)' }}
                                    >
                                        {card.title}
                                    </span>
                                    <span
                                        className="neu-icon-well w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                                        style={{ backgroundColor: accentBg, color: accentColor }}
                                    >
                                        <card.icon size={15} />
                                    </span>
                                </div>
                                <div className="mt-2.5 min-w-0">
                                    <div
                                        className="font-bold text-[var(--text-primary)] tabular-nums leading-snug [overflow-wrap:anywhere]"
                                        style={{ fontSize: 'clamp(0.95rem, 0.85rem + 0.55vw, 1.42rem)' }}
                                    >
                                        {formatCurrency(card.amount)}
                                    </div>
                                    <div className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">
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
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                <div className="lg:col-span-8 neu-card p-3.5 sm:p-4 flex flex-col min-w-0 overflow-hidden">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
                        <h3 className="text-xs sm:text-[15px] font-bold text-[var(--text-primary)]">
                            {t("financial_trends", "Financial Trends")}
                        </h3>
                        <div className="neu-tab-track flex flex-wrap items-center gap-1 p-1 rounded-xl">
                            {[
                                { key: 'income_expense', label: isBn ? 'আয় বনাম ব্যয় (৭ দিন)' : 'Income vs Expense (7D)', shortLabel: isBn ? '৭দিন আয়/ব্যয়' : '7D Inc/Exp' },
                                { key: 'sales_purchase', label: isBn ? 'বিক্রয় বনাম ক্রয় (৩০ দিন)' : 'Sales vs Purchase (30D)', shortLabel: isBn ? '৩০দিন ক্রয়/বিক্রয়' : '30D Sale/Pur' },
                                { key: 'forecast', label: isBn ? '৭ দিনের পূর্বাভাস' : '7-Day Forecast', shortLabel: isBn ? 'পূর্বাভাস' : '7D Forecast' },
                            ].map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveChartTab(tab.key)}
                                    className={`neu-tab-btn px-3 py-1.5 min-h-[34px] rounded-lg text-[11px] sm:text-xs font-semibold text-center whitespace-nowrap ${
                                        activeChartTab === tab.key ? 'neu-tab-btn--active' : ''
                                    }`}
                                >
                                    <span className="sm:hidden">{tab.shortLabel}</span>
                                    <span className="hidden sm:inline">{tab.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="neu-well dr-chart-draw rounded-2xl p-2 sm:p-3 w-full h-[235px] sm:h-[295px] lg:h-[320px] min-w-0 max-w-full overflow-hidden">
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

                <div className="lg:col-span-4 neu-card dr-card-tilt dr-stagger-2 p-3.5 sm:p-4 flex flex-col min-w-0 overflow-hidden">
                    <h4 className="text-xs sm:text-[15px] font-bold text-[var(--text-primary)] flex items-center gap-2 mb-3">
                        <span className="neu-icon-well w-7 h-7 rounded-lg flex items-center justify-center shrink-0">
                            <CreditCard size={14} className="text-[var(--primary)]" />
                        </span>
                        {t("payment_methods", "Payment Methods")}
                    </h4>
                    {paymentMethods.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center text-xs text-[var(--text-muted)]">
                            No data
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-between flex-1 gap-3">
                            <div className="neu-donut-well w-[166px] h-[166px] rounded-full flex items-center justify-center">
                                <div className="w-[148px] h-[148px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={paymentMethods}
                                                dataKey="amount"
                                                nameKey="method"
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={40}
                                                outerRadius={66}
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
                            </div>
                            <div className="w-full space-y-1.5 text-xs sm:text-[13px]">
                                {paymentMethods.map((pm, idx) => (
                                    <div key={idx} className="neu-list-row flex items-center justify-between px-2.5 py-1.5 rounded-lg">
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
                className="grid gap-3.5 items-stretch"
                style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))' }}
            >
                <div className="neu-card p-3.5 sm:p-4 h-full flex flex-col min-w-0 overflow-hidden">
                    <h4 className="neu-section-title text-xs sm:text-[13px] font-bold tracking-wide text-[var(--text-secondary)] flex items-center gap-2 pb-2.5 mb-2">
                        <span className="neu-icon-well w-7 h-7 rounded-lg flex items-center justify-center shrink-0">
                            <ShoppingBag size={13} className="text-[var(--primary)]" />
                        </span>
                        {isBn ? 'শীর্ষ প্রোডাক্ট' : 'Top Products'}
                    </h4>
                    {topProducts.length === 0 ? (
                        <p className="text-xs sm:text-[13px] text-[var(--text-muted)]">{isBn ? 'কোনো তথ্য নেই' : 'No data'}</p>
                    ) : (
                        <div className="space-y-1.5 max-h-[200px] overflow-y-auto text-xs sm:text-[13px] pr-0.5">
                            {topProducts.map((p, idx) => (
                                <div key={idx} className="neu-list-row flex justify-between gap-2 px-2.5 py-1.5 rounded-lg">
                                    <span className="text-[var(--text-primary)] truncate">{p.name}</span>
                                    <span className="font-semibold text-[var(--text-primary)] tabular-nums shrink-0">{formatCurrency(p.revenue)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="neu-card p-3.5 sm:p-4 h-full flex flex-col min-w-0 overflow-hidden">
                    <h4 className="neu-section-title text-xs sm:text-[13px] font-bold tracking-wide text-[var(--text-secondary)] flex items-center gap-2 pb-2.5 mb-2">
                        <span className="neu-icon-well w-7 h-7 rounded-lg flex items-center justify-center shrink-0">
                            <Users size={13} className="text-[var(--primary)]" />
                        </span>
                        {isBn ? 'শীর্ষ কাস্টমার' : 'Top Customers'}
                    </h4>
                    {topCustomers.length === 0 ? (
                        <p className="text-xs sm:text-[13px] text-[var(--text-muted)]">{isBn ? 'কোনো তথ্য নেই' : 'No data'}</p>
                    ) : (
                        <div className="space-y-1.5 max-h-[200px] overflow-y-auto text-xs sm:text-[13px] pr-0.5">
                            {topCustomers.map((c, idx) => (
                                <div key={idx} className="neu-list-row flex justify-between gap-2 px-2.5 py-1.5 rounded-lg">
                                    <span className="text-[var(--text-primary)] truncate">{c.organization_name}</span>
                                    <span className="font-semibold text-[var(--text-primary)] tabular-nums shrink-0">{formatCurrency(c.total_spent)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="neu-card p-3.5 sm:p-4 h-full flex flex-col min-w-0 overflow-hidden">
                    <h4 className="neu-section-title text-xs sm:text-[13px] font-bold tracking-wide text-[var(--text-secondary)] flex items-center gap-2 pb-2.5 mb-2">
                        <span className="neu-icon-well w-7 h-7 rounded-lg flex items-center justify-center shrink-0">
                            <Clock size={13} style={{ color: 'var(--danger)' }} />
                        </span>
                        {isBn ? 'কাস্টমার বাকি (মেয়াদ)' : 'Customer Aging'}
                    </h4>
                    {Object.keys(customerAging).length === 0 ? (
                        <p className="text-xs sm:text-[13px] text-[var(--text-muted)]">{isBn ? 'কোনো তথ্য নেই' : 'No data'}</p>
                    ) : (
                        <div className="space-y-1.5 text-xs sm:text-[13px]">
                            {Object.entries(customerAging).map(([bucket, amount]) => (
                                <div key={bucket} className="neu-list-row flex justify-between px-2.5 py-1.5 rounded-lg">
                                    <span className="text-[var(--text-secondary)]">{bucket} {isBn ? 'দিন' : 'days'}</span>
                                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">{formatCurrency(amount)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="neu-card p-3.5 sm:p-4 h-full flex flex-col min-w-0 overflow-hidden">
                    <h4 className="neu-section-title text-xs sm:text-[13px] font-bold tracking-wide text-[var(--text-secondary)] flex items-center gap-2 pb-2.5 mb-2">
                        <span className="neu-icon-well w-7 h-7 rounded-lg flex items-center justify-center shrink-0">
                            <Clock size={13} style={{ color: 'var(--warning)' }} />
                        </span>
                        {isBn ? 'সাপ্লায়ার বাকি (মেয়াদ)' : 'Supplier Aging'}
                    </h4>
                    {Object.keys(supplierAging).length === 0 ? (
                        <p className="text-xs sm:text-[13px] text-[var(--text-muted)]">{isBn ? 'কোনো তথ্য নেই' : 'No data'}</p>
                    ) : (
                        <div className="space-y-1.5 text-xs sm:text-[13px]">
                            {Object.entries(supplierAging).map(([bucket, amount]) => (
                                <div key={bucket} className="neu-list-row flex justify-between px-2.5 py-1.5 rounded-lg">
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
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch">
                <div className="neu-card p-3.5 sm:p-4 space-y-2.5 min-w-0 flex flex-col">
                    <h4 className="text-xs sm:text-[13px] font-bold tracking-wide text-[var(--text-secondary)] flex items-center gap-2">
                        <span className="neu-icon-well w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--success-bg)', color: 'var(--success)' }}>
                            <TrendingUp size={13} />
                        </span>
                        {isBn ? 'আজকের আয়ের এন্ট্রি' : "Today's Income Entries"}
                    </h4>
                    <div className="neu-table-shell rounded-xl overflow-hidden flex-1">
                        <Table
                            columns={[
                                { header: isBn ? 'ক্যাটাগরি' : 'Category', key: 'type' },
                                {
                                    header: isBn ? 'রেফারেন্স' : 'Reference',
                                    key: 'reference',
                                    render: (row) => row.reference ? (
                                        <span className="neu-well-inline px-2 py-0.5 rounded-lg text-xs font-mono font-semibold text-[var(--primary)] whitespace-nowrap">
                                            {row.reference}
                                        </span>
                                    ) : <span className="text-[var(--text-muted)]">—</span>,
                                },
                                {
                                    header: isBn ? 'পরিমাণ' : 'Amount',
                                    key: 'amount',
                                    align: 'text-right',
                                    render: (row) => (
                                        <span className="font-bold text-green-600 tabular-nums whitespace-nowrap">
                                            {formatCurrency(row.amount)}
                                        </span>
                                    ),
                                },
                            ]}
                            data={todayIncomeEntries.slice((incomePage - 1) * 5, incomePage * 5)}
                            totalItems={todayIncomeEntries.length}
                            itemsPerPage={5}
                            currentPage={incomePage}
                            setCurrentPage={setIncomePage}
                        />
                    </div>
                </div>

                <div className="neu-card p-3.5 sm:p-4 space-y-2.5 min-w-0 flex flex-col">
                    <h4 className="text-xs sm:text-[13px] font-bold tracking-wide text-[var(--text-secondary)] flex items-center gap-2">
                        <span className="neu-icon-well w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger)' }}>
                            <TrendingDown size={13} />
                        </span>
                        {isBn ? 'আজকের ব্যয়ের এন্ট্রি' : "Today's Expense Entries"}
                    </h4>
                    <div className="neu-table-shell rounded-xl overflow-hidden flex-1">
                        <Table
                            columns={[
                                { header: isBn ? 'ক্যাটাগরি' : 'Category', key: 'type' },
                                {
                                    header: isBn ? 'রেফারেন্স' : 'Reference',
                                    key: 'reference',
                                    render: (row) => row.reference ? (
                                        <span className="neu-well-inline px-2 py-0.5 rounded-lg text-xs font-mono font-semibold text-[var(--primary)] whitespace-nowrap">
                                            {row.reference}
                                        </span>
                                    ) : <span className="text-[var(--text-muted)]">—</span>,
                                },
                                {
                                    header: isBn ? 'পরিমাণ' : 'Amount',
                                    key: 'amount',
                                    align: 'text-right',
                                    render: (row) => (
                                        <span className="font-bold text-red-600 tabular-nums whitespace-nowrap">
                                            {formatCurrency(row.amount)}
                                        </span>
                                    ),
                                },
                            ]}
                            data={todayExpenseEntries.slice((expensePage - 1) * 5, expensePage * 5)}
                            totalItems={todayExpenseEntries.length}
                            itemsPerPage={5}
                            currentPage={expensePage}
                            setCurrentPage={setExpensePage}
                        />
                    </div>
                </div>
            </div>
            )}
            </>
            )}

            <style>{`
                .neu-dashboard {
                    background: var(--neu-bg);
                    border-radius: var(--neu-radius-lg);
                    min-height: 100%;
                    color: var(--text-primary);
                    transition: background-color 0.25s ease;
                }
                .neu-dash-header {
                    position: relative;
                }
                .neu-dash-header::after {
                    content: "";
                    position: absolute;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    height: 2px;
                    border-radius: 999px;
                    background: linear-gradient(90deg, var(--neu-dark), var(--neu-light), transparent);
                    opacity: 0.35;
                }
                .neu-card {
                    background: var(--neu-surface);
                    border-radius: 18px;
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        6px 6px 14px var(--neu-dark),
                        -6px -6px 14px var(--neu-light);
                    transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease, border-color 0.2s ease;
                }
                .neu-card--subtle {
                    border-radius: 16px;
                    box-shadow:
                        4.5px 4.5px 11px var(--neu-dark),
                        -4.5px -4.5px 11px var(--neu-light);
                }
                .neu-card--interactive:hover {
                    transform: translateY(-2px);
                    border-color: color-mix(in srgb, var(--primary) 30%, var(--neu-bevel));
                    box-shadow:
                        8px 8px 18px var(--neu-dark),
                        -7px -7px 16px var(--neu-light);
                }
                .neu-card--interactive:active {
                    transform: translateY(0) scale(0.99);
                    box-shadow:
                        inset 3px 3px 7px var(--neu-inset-dark),
                        inset -3px -3px 7px var(--neu-inset-light);
                }
                .neu-card--accent {
                    background: linear-gradient(145deg, color-mix(in srgb, var(--primary) 13%, var(--neu-surface)), var(--neu-surface));
                    border-color: color-mix(in srgb, var(--primary) 30%, var(--neu-bevel));
                }
                .neu-card--hero {
                    background: linear-gradient(150deg, color-mix(in srgb, var(--primary) 14%, var(--neu-surface)), var(--neu-surface));
                    border-color: color-mix(in srgb, var(--primary) 32%, var(--neu-bevel));
                    box-shadow:
                        7px 7px 16px var(--neu-dark),
                        -6px -6px 14px var(--neu-light);
                }
                .neu-icon-well {
                    background: var(--neu-surface);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        3px 3px 6px var(--neu-dark),
                        -2.5px -2.5px 6px var(--neu-light);
                }
                .neu-icon-well--lg {
                    box-shadow:
                        4px 4px 9px var(--neu-dark),
                        -3.5px -3.5px 8px var(--neu-light);
                }
                .neu-icon-well--primary {
                    color: var(--primary);
                    background: linear-gradient(145deg, color-mix(in srgb, var(--primary) 14%, var(--neu-surface)), var(--neu-surface));
                }
                .neu-well {
                    background: color-mix(in srgb, var(--neu-surface) 94%, var(--neu-inset-dark));
                    box-shadow:
                        inset 3.5px 3.5px 8px var(--neu-inset-dark),
                        inset -3px -3px 7px var(--neu-inset-light);
                    border: 1px solid var(--neu-bevel);
                }
                .neu-well-inline {
                    background: color-mix(in srgb, var(--neu-surface) 94%, var(--neu-inset-dark));
                    box-shadow:
                        inset 2.5px 2.5px 5px var(--neu-inset-dark),
                        inset -2px -2px 5px var(--neu-inset-light);
                }
                .neu-donut-well {
                    background: var(--neu-surface);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        inset 5px 5px 11px var(--neu-inset-dark),
                        inset -5px -5px 11px var(--neu-inset-light);
                }
                .neu-input-inset {
                    background: var(--neu-surface) !important;
                    border: 1px solid var(--neu-bevel) !important;
                    color: var(--text-primary) !important;
                    box-shadow:
                        inset 3px 3px 6px var(--neu-inset-dark),
                        inset -2.5px -2.5px 6px var(--neu-inset-light);
                    transition: box-shadow 0.2s ease, border-color 0.2s ease;
                }
                .neu-input-inset:focus {
                    border-color: color-mix(in srgb, var(--primary) 50%, transparent) !important;
                    box-shadow:
                        inset 3px 3px 6px var(--neu-inset-dark),
                        inset -2.5px -2.5px 6px var(--neu-inset-light),
                        0 0 0 3px color-mix(in srgb, var(--primary) 16%, transparent);
                }
                .neu-btn {
                    background: var(--neu-surface);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        4px 4px 9px var(--neu-dark),
                        -3.5px -3.5px 8px var(--neu-light);
                    transition: transform 0.16s ease, box-shadow 0.2s ease, color 0.18s ease, border-color 0.18s ease;
                }
                .neu-btn:hover {
                    color: var(--primary);
                    transform: translateY(-1.5px);
                    box-shadow:
                        5.5px 5.5px 12px var(--neu-dark),
                        -4.5px -4.5px 10px var(--neu-light);
                }
                .neu-btn:active {
                    transform: translateY(0) scale(0.97);
                    box-shadow:
                        inset 3px 3px 6px var(--neu-inset-dark),
                        inset -2.5px -2.5px 6px var(--neu-inset-light);
                }
                .neu-btn:focus-visible,
                .neu-btn-primary:focus-visible,
                .neu-tab-btn:focus-visible {
                    outline: 2px solid var(--primary);
                    outline-offset: 2px;
                }
                .neu-btn-primary {
                    background: linear-gradient(145deg, color-mix(in srgb, var(--primary) 90%, #ffffff), var(--primary-dark));
                    border: 1px solid color-mix(in srgb, var(--primary) 55%, rgba(255, 255, 255, 0.35));
                    box-shadow:
                        4px 5px 12px color-mix(in srgb, var(--primary) 42%, var(--neu-dark)),
                        -3px -3px 8px var(--neu-light),
                        inset 0 1px 0 rgba(255, 255, 255, 0.3);
                    transition: transform 0.16s ease, box-shadow 0.2s ease, filter 0.18s ease;
                }
                .neu-btn-primary:hover {
                    filter: brightness(1.06);
                    transform: translateY(-1.5px);
                    box-shadow:
                        5px 6px 15px color-mix(in srgb, var(--primary) 48%, var(--neu-dark)),
                        -3px -3px 9px var(--neu-light);
                }
                .neu-btn-primary:active {
                    transform: translateY(0) scale(0.97);
                    filter: brightness(0.97);
                }
                .neu-badge-glow {
                    box-shadow: 0 3px 8px color-mix(in srgb, var(--danger) 55%, transparent);
                }
                @keyframes neuPopIn {
                    from { opacity: 0; transform: translate3d(0, -6px, 0) scale(0.97); }
                    to   { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
                }
                .neu-popover {
                    background: var(--neu-surface);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        12px 16px 32px var(--neu-dark-strong),
                        -7px -7px 18px var(--neu-light);
                    animation: neuPopIn 0.2s cubic-bezier(0.22, 1, 0.36, 1) both;
                }
                .neu-notif-header {
                    background: var(--neu-surface-deep, var(--neu-surface));
                    border-bottom: 1px solid color-mix(in srgb, var(--neu-dark) 22%, transparent);
                    box-shadow: 0 3px 8px -5px var(--neu-dark);
                    position: relative;
                    z-index: 1;
                }
                .neu-notif-list {
                    scrollbar-width: thin;
                    -webkit-overflow-scrolling: touch;
                    overscroll-behavior: contain;
                }
                .neu-notif-item {
                    background: var(--neu-surface);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        4px 4px 10px var(--neu-dark),
                        -3.5px -3.5px 8px var(--neu-light);
                    transition: transform 0.16s ease, box-shadow 0.2s ease, border-color 0.2s ease;
                }
                .neu-notif-item:hover {
                    transform: translateY(-1px);
                    border-color: color-mix(in srgb, var(--primary) 26%, var(--neu-bevel));
                    box-shadow:
                        5.5px 5.5px 13px var(--neu-dark),
                        -4.5px -4.5px 10px var(--neu-light);
                }
                .neu-notif-dismiss {
                    background: var(--neu-surface);
                    color: var(--text-muted);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        2.5px 2.5px 5px var(--neu-dark),
                        -2px -2px 5px var(--neu-light);
                    cursor: pointer;
                    transition: color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease, transform 0.15s ease;
                }
                .neu-notif-dismiss:hover {
                    color: var(--danger);
                    background: color-mix(in srgb, var(--danger) 12%, var(--neu-surface));
                    transform: scale(1.04);
                }
                .neu-notif-dismiss:active {
                    transform: scale(0.95);
                    box-shadow:
                        inset 2px 2px 4px var(--neu-inset-dark),
                        inset -2px -2px 4px var(--neu-inset-light);
                }
                .neu-icon-btn {
                    background: var(--neu-surface);
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        2.5px 2.5px 5px var(--neu-dark),
                        -2px -2px 5px var(--neu-light);
                    cursor: pointer;
                    transition: color 0.18s ease, box-shadow 0.18s ease;
                }
                .neu-icon-btn:hover {
                    color: var(--primary);
                }
                .neu-icon-btn:active {
                    box-shadow:
                        inset 1.5px 1.5px 3px var(--neu-inset-dark),
                        inset -1.5px -1.5px 3px var(--neu-inset-light);
                }
                @media (prefers-reduced-motion: reduce) {
                    .neu-popover,
                    .neu-notif-item,
                    .neu-notif-dismiss {
                        animation: none !important;
                        transition: none !important;
                    }
                }
                .neu-tab-track {
                    background: color-mix(in srgb, var(--neu-surface) 92%, var(--neu-inset-dark));
                    box-shadow:
                        inset 2.5px 2.5px 5.5px var(--neu-inset-dark),
                        inset -2.5px -2.5px 5.5px var(--neu-inset-light);
                }
                .neu-tab-btn {
                    color: var(--text-secondary);
                    background: transparent;
                    border: 1px solid transparent;
                    cursor: pointer;
                    transition: background-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
                }
                .neu-tab-btn:hover {
                    color: var(--text-primary);
                }
                .neu-tab-btn--active {
                    background: linear-gradient(145deg, color-mix(in srgb, var(--primary) 90%, #ffffff), var(--primary-dark));
                    color: #ffffff;
                    border-color: color-mix(in srgb, var(--primary) 45%, transparent);
                    box-shadow:
                        2.5px 2.5px 6px color-mix(in srgb, var(--primary) 40%, var(--neu-dark)),
                        -1.5px -1.5px 4px var(--neu-light);
                }
                .neu-section-title {
                    border-bottom: 1px solid var(--neu-bevel);
                    box-shadow: 0 1px 0 color-mix(in srgb, var(--neu-dark) 22%, transparent);
                }
                .neu-list-row {
                    background: color-mix(in srgb, var(--neu-surface) 95%, var(--neu-inset-dark));
                    box-shadow:
                        inset 1.5px 1.5px 3px var(--neu-inset-dark),
                        inset -1.5px -1.5px 3px var(--neu-inset-light);
                    transition: transform 0.15s ease, box-shadow 0.15s ease;
                }
                .neu-list-row:hover {
                    box-shadow:
                        2px 2px 5px var(--neu-dark),
                        -2px -2px 5px var(--neu-light);
                }
                .neu-table-head {
                    background: var(--neu-surface);
                    box-shadow: 0 2px 5px -2px var(--neu-dark);
                }
                .neu-table-row {
                    border-bottom: 1px solid color-mix(in srgb, var(--neu-dark) 22%, transparent);
                    transition: background-color 0.15s ease;
                }
                .neu-table-row:last-child {
                    border-bottom: none;
                }
                .neu-table-row:hover {
                    background: color-mix(in srgb, var(--primary) 7%, transparent);
                }
                .neu-chip {
                    background: var(--neu-surface);
                    box-shadow:
                        inset 2px 2px 4px var(--neu-inset-dark),
                        inset -2px -2px 4px var(--neu-inset-light);
                }
                .neu-pill {
                    box-shadow:
                        1.5px 1.5px 3.5px var(--neu-dark),
                        -1.5px -1.5px 3.5px var(--neu-light);
                }
                .neu-table-shell {
                    background: color-mix(in srgb, var(--neu-surface) 95%, var(--neu-inset-dark));
                    border: 1px solid var(--neu-bevel);
                    box-shadow:
                        inset 3px 3px 6px var(--neu-inset-dark),
                        inset -2.5px -2.5px 6px var(--neu-inset-light);
                }
                .neu-table-shell > div {
                    background: transparent !important;
                    border: none !important;
                    box-shadow: none !important;
                }
                @media (prefers-reduced-motion: reduce) {
                    .neu-dashboard,
                    .neu-card,
                    .neu-btn,
                    .neu-btn-primary,
                    .neu-input-inset,
                    .neu-tab-btn,
                    .neu-list-row,
                    .neu-table-row {
                        transition: none !important;
                    }
                    .neu-card--interactive:hover,
                    .neu-btn:hover,
                    .neu-btn-primary:hover {
                        transform: none !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default Dashboard;
