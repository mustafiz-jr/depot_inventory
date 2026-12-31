import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
    TrendingUp,
    TrendingDown,
    Wallet,
    Scale,
    Clock,
    AlertTriangle,
    CheckCircle2,
    RefreshCw,
    BarChart3,
    PieChart as PieChartIcon,
    Package,
} from 'lucide-react';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    PieChart,
    Pie,
    Cell,
} from 'recharts';
import { useLanguage } from '../../context/LanguageContext';
import LoanSurvivalSection from '../loan/LoanSurvivalSection';
import { useNavigate } from 'react-router-dom';

const PIE_COLORS = [
    '#2563eb',
    '#16a34a',
    '#d97706',
    '#dc2626',
    '#7c3aed',
    '#0891b2',
    '#db2777',
    '#65a30d',
];

const EXPENSE_CAT_BN = {
    'Employee Salary': 'কর্মচারীর বেতন',
    'Transport Fee': 'পরিবহন খরচ',
    'Vehicle Service': 'গাড়ি সার্ভিসিং',
    'Office Expense': 'অফিস খরচ',
    'Hospitality Bill': 'আপ্যায়ন বিল',
    'Food Expenses': 'খাবার খরচ',
    'House Rent': 'ভাড়া',
    'Electricity Bill': 'বিদ্যুৎ বিল',
    'Internet Bill': 'ইন্টারনেট বিল',
    'Others Expense': 'অন্যান্য খরচ',
};

const ExecutiveAnalytics = ({ selectedDepot }) => {
    const { lang } = useLanguage();
    const isBn = lang === 'bn';
    const navigate = useNavigate();

    const [period, setPeriod] = useState('this_month');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const fmt = (val) =>
        Number(val || 0).toLocaleString(isBn ? 'bn-BD' : 'en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

    const fmtCompact = (val) =>
        Number(val || 0).toLocaleString(isBn ? 'bn-BD' : 'en-US', {
            maximumFractionDigits: 0,
        });

    const tk = isBn ? '৳' : 'TK ';

    const fetchAnalytics = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = { period };
            if (selectedDepot) params.depot_id = selectedDepot;
            const res = await axios.get('/api/executive-analytics', { params });
            setData(res.data);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    (isBn ? 'ব্যবসার হিসাব লোড করা যায়নি।' : 'Failed to load business summary.')
            );
        } finally {
            setLoading(false);
        }
    }, [period, selectedDepot, isBn]);

    useEffect(() => {
        fetchAnalytics();
    }, [fetchAnalytics]);

    const statusMeta = {
        green: {
            label: isBn ? 'ভালো ও লাভজনক অবস্থা' : 'Healthy & Profitable',
            bg: 'var(--success-bg)',
            border: 'var(--success-border)',
            color: 'var(--success)',
        },
        yellow: {
            label: isBn ? 'নজর রাখা দরকার' : 'Needs Attention',
            bg: 'var(--warning-bg)',
            border: 'var(--warning-border, var(--border))',
            color: 'var(--warning)',
        },
        red: {
            label: isBn ? 'জরুরি পদক্ষেপ দরকার' : 'Urgent Attention',
            bg: 'var(--danger-bg)',
            border: 'var(--danger-border)',
            color: 'var(--danger)',
        },
    };

    const periodButtons = [
        { value: 'this_month', label: isBn ? 'চলতি মাস' : 'This Month' },
        { value: 'last_month', label: isBn ? 'গত মাস' : 'Last Month' },
        { value: 'last_3_months', label: isBn ? 'গত ৩ মাস' : '3 Months' },
        { value: 'this_year', label: isBn ? 'চলতি বছর' : 'This Year' },
    ];

    const st = statusMeta[data?.meta?.status || 'green'] || statusMeta.green;

    const pnl = data?.pnl || {};
    const liq = data?.liquidity || {};
    const be = data?.breakeven || {};
    const eff = data?.efficiency || {};
    const alerts = data?.alerts || [];
    const trend = data?.monthly_trend || [];
    const expenses = (data?.expense_breakdown || []).map((item) => ({
        ...item,
        displayName: isBn ? EXPENSE_CAT_BN[item.category] || item.category : item.category,
    }));
    const topProducts = data?.top_products || [];

    return (
        <div className="space-y-4">
            {/* Header & Period Switcher */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                <div className="flex flex-wrap items-center gap-3">
                    <span className="neu-well-inline w-10 h-10 rounded-xl text-[var(--primary)] flex items-center justify-center shrink-0">
                        <BarChart3 size={19} />
                    </span>
                    <div>
                        <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] leading-tight">
                            {isBn
                                ? 'লাভ-ক্ষতি ও ব্যবসার সারসংক্ষেপ'
                                : 'Profit & Loss Summary'}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                            {data?.meta?.start_date
                                ? `${data.meta.start_date} → ${data.meta.end_date} (${data.meta.period_days} ${isBn ? 'দিন' : 'days'})`
                                : isBn
                                    ? 'ডিপোর আসল আয়, খরচ ও লাভের সহজ হিসাব'
                                    : 'Simple summary of sales, costs, and net profit'}
                        </p>
                    </div>
                    {data && (
                        <span
                            className="text-[11px] font-bold px-3 py-1 rounded-full border inline-flex items-center gap-1.5"
                            style={{
                                backgroundColor: st.bg,
                                borderColor: st.border,
                                color: st.color,
                            }}
                        >
                            <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: st.color }}
                            />
                            {st.label}
                        </span>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl max-w-full">
                        {periodButtons.map((btn) => (
                            <button
                                key={btn.value}
                                type="button"
                                onClick={() => setPeriod(btn.value)}
                                className={`neu-tab-btn px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold cursor-pointer transition ${
                                    period === btn.value ? 'neu-tab-btn--active' : ''
                                }`}
                            >
                                {btn.label}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={fetchAnalytics}
                        disabled={loading}
                        className="neu-btn w-9 h-9 rounded-xl text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer disabled:opacity-50 transition"
                        title={isBn ? 'রিফ্রেশ' : 'Refresh'}
                    >
                        <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            {error && (
                <div
                    className="p-3 rounded border text-xs sm:text-sm font-medium"
                    style={{
                        backgroundColor: 'var(--danger-bg)',
                        borderColor: 'var(--danger-border)',
                        color: 'var(--danger)',
                    }}
                >
                    {error}
                </div>
            )}

            {loading && !data ? (
                <div className="py-10 text-center text-xs sm:text-sm text-[var(--text-muted)]">
                    {isBn ? 'লাভ-ক্ষতির হিসাব তৈরি হচ্ছে...' : 'Loading business summary...'}
                </div>
            ) : data ? (
                <>
                    {/* SMART ALERTS */}
                    {alerts.length > 0 && (
                        <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))' }}>
                            {alerts.map((al) => {
                                const c = statusMeta[al.level] || statusMeta.yellow;
                                return (
                                    <div
                                        key={al.code}
                                        className="rounded-2xl border p-3 flex items-start gap-2.5 min-w-0"
                                        style={{
                                            backgroundColor: c.bg,
                                            borderColor: c.border,
                                            color: c.color,
                                        }}
                                    >
                                        {al.level === 'green' ? (
                                            <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                                        ) : (
                                            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                                        )}
                                        <div className="min-w-0">
                                            <div className="text-xs font-bold leading-snug">
                                                {isBn ? al.title_bn : al.title_en}
                                            </div>
                                            <div className="text-[11px] sm:text-xs opacity-90 mt-0.5 leading-snug break-words">
                                                {isBn ? al.msg_bn : al.msg_en}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* CORE PROFIT & LOSS CARDS */}
                    <div
                        className="grid gap-3"
                        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))' }}
                    >
                        <div className="neu-card dr-card-tilt dr-stagger-1 rounded-2xl p-3.5 min-w-0 overflow-hidden">
                            <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                                {isBn ? 'নিট বিক্রি (রিটার্ন বাদে)' : 'Net Sales (after returns)'}
                            </div>
                            <div
                                className="font-bold text-[var(--text-primary)] tabular-nums mt-1 [overflow-wrap:anywhere]"
                                style={{ fontSize: 'clamp(1rem, 0.88rem + 0.35vw, 1.2rem)' }}
                            >
                                {tk}{fmt(pnl.net_sales)}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-1">
                                {isBn ? 'রিটার্ন:' : 'Returns:'} {tk}{fmtCompact(pnl.sales_returns)}
                            </div>
                        </div>

                        <div className="neu-card dr-card-tilt dr-stagger-1 rounded-2xl p-3.5 min-w-0 overflow-hidden">
                            <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                                {isBn ? 'মোট লাভ (খরচ বাদ দেওয়ার আগে)' : 'Total Profit (before expenses)'}
                            </div>
                            <div
                                className="font-bold text-green-600 tabular-nums mt-1 [overflow-wrap:anywhere]"
                                style={{ fontSize: 'clamp(1rem, 0.88rem + 0.35vw, 1.2rem)' }}
                            >
                                {tk}{fmt(pnl.gross_profit)}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-1">
                                {isBn ? 'লাভের হার:' : 'Profit %:'} <span className="font-semibold text-[var(--text-primary)]">{pnl.gross_margin_pct}%</span>
                            </div>
                        </div>

                        <div className="neu-card dr-card-tilt dr-stagger-1 rounded-2xl p-3.5 min-w-0 overflow-hidden">
                            <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                                {isBn ? 'দৈনন্দিন খরচ ও লোনের সুদ' : 'Running Costs & Interest'}
                            </div>
                            <div
                                className="font-bold text-red-600 tabular-nums mt-1 [overflow-wrap:anywhere]"
                                style={{ fontSize: 'clamp(1rem, 0.88rem + 0.35vw, 1.2rem)' }}
                            >
                                {tk}{fmt(pnl.total_expenses ?? pnl.operating_expenses)}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-1">
                                {isBn ? 'স্থির:' : 'Fixed:'} {tk}{fmtCompact(pnl.fixed_costs)} • {isBn ? 'চলতি:' : 'Other:'} {tk}{fmtCompact(pnl.variable_costs)}
                                {(pnl.loan_interest_cost || 0) > 0 && (
                                    <> • {isBn ? 'সুদ:' : 'Int:'} {tk}{fmtCompact(pnl.loan_interest_cost)}</>
                                )}
                            </div>
                        </div>

                        <div
                            className="neu-card dr-card-tilt dr-stagger-4 rounded-2xl p-3.5 min-w-0 overflow-hidden"
                            style={{
                                backgroundColor: pnl.net_profit >= 0 ? 'var(--success-bg)' : 'var(--danger-bg)',
                                borderColor: pnl.net_profit >= 0 ? 'var(--success-border)' : 'var(--danger-border)',
                            }}
                        >
                            <div className="text-[11px] font-semibold inline-flex items-center gap-1" style={{ color: pnl.net_profit >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                                {pnl.net_profit >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                                {isBn ? 'নিট লাভ (হাতে থাকা)' : 'Final Net Profit'}
                            </div>
                            <div
                                className="font-bold tabular-nums mt-1 [overflow-wrap:anywhere]"
                                style={{
                                    color: pnl.net_profit >= 0 ? 'var(--success)' : 'var(--danger)',
                                    fontSize: 'clamp(1rem, 0.88rem + 0.35vw, 1.2rem)',
                                }}
                            >
                                {tk}{fmt(pnl.net_profit)}
                            </div>
                            <div className="text-[11px] mt-1 font-medium" style={{ color: pnl.net_profit >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                                {isBn ? 'নিট লাভের হার:' : 'Net Profit %:'} {pnl.net_margin_pct}%
                            </div>
                        </div>
                    </div>

                    {/* SIMPLE BUSINESS HEALTH INDICATORS */}
                    <div
                        className="grid gap-2.5"
                        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))' }}
                    >
                        {/* Sales Needed to Cover Costs */}
                        <div className="tvx-card p-3 min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--primary)]">
                                <Scale size={14} /> {isBn ? 'খরচ তুলতে ন্যূনতম বিক্রি' : 'Sales Needed to Cover Costs'}
                            </div>
                            <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5 mb-1.5">
                                {isBn ? 'ভাড়া, বেতন ও নিয়মিত বিল তুলতে যত বিক্রি লাগবে' : 'Minimum sales to cover rent, salary & bills'}
                            </p>
                            <div className="text-base font-bold text-[var(--text-primary)] tabular-nums">
                                {be.break_even_sales !== null ? `${tk}${fmt(be.break_even_sales)}` : (isBn ? 'প্রযোজ্য নয়' : 'N/A')}
                            </div>
                            {be.progress_pct !== null && (
                                <div className="mt-2">
                                    <div className="flex justify-between text-[10.5px] text-[var(--text-muted)] mb-1">
                                        <span>{isBn ? 'অর্জন হয়েছে' : 'Reached'}</span>
                                        <span className="font-semibold text-[var(--text-primary)]">{be.progress_pct}%</span>
                                    </div>
                                    <div className="w-full h-2 rounded-full bg-[var(--bg-subtle)] border border-[var(--border)] overflow-hidden">
                                        <div
                                            className="h-full rounded-full transition-all"
                                            style={{
                                                width: `${Math.min(100, be.progress_pct)}%`,
                                                backgroundColor: be.progress_pct >= 100 ? '#16a34a' : '#d97706',
                                            }}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Available Business Funds & Cash Days Left */}
                        <div className="tvx-card p-3 min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--primary)]">
                                <Wallet size={14} /> {isBn ? 'চালু মূলধন ও ক্যাশ চলবে' : 'Available Business Funds'}
                            </div>
                            <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5 mb-1.5">
                                {isBn ? 'নগদ, মাল ও বাকি থেকে সাপ্লায়ার দেনা বাদ দিয়ে' : 'Cash, stock & dues minus supplier dues'}
                            </p>
                            <div className="text-base font-bold text-[var(--text-primary)] tabular-nums">
                                {tk}{fmt(liq.working_capital)}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-1.5 space-y-0.5">
                                <div>{isBn ? 'মোট নগদ ও ব্যাংক:' : 'Total Cash & Bank:'} <span className="font-semibold text-[var(--text-primary)]">{tk}{fmtCompact(liq.total_liquid_balance)}</span></div>
                                <div>
                                    {isBn ? 'দৈনিক গড় খরচ:' : 'Daily Cost:'} {tk}{fmtCompact(liq.daily_burn_rate)} •{' '}
                                    <span className="font-semibold text-[var(--primary)]">
                                        {liq.runway_days !== null ? `${liq.runway_days} ${isBn ? 'দিন চলবে' : 'days left'}` : (isBn ? 'প্রযোজ্য নয়' : 'N/A')}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Cash Return Cycle */}
                        <div className="tvx-card p-3 min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--primary)]">
                                <Clock size={14} /> {isBn ? 'টাকা ঘুরে আসার সময়' : 'Cash Return Cycle'}
                            </div>
                            <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5 mb-1.5">
                                {isBn ? 'মাল কেনা থেকে বিক্রি হয়ে ক্যাশ হাতে আসতে গড় দিন' : 'Average days from buying stock to getting cash'}
                            </p>
                            <div className="text-base font-bold text-[var(--text-primary)] tabular-nums">
                                {eff.ccc_days} {isBn ? 'দিন' : 'days'}
                            </div>
                            <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-1.5 mt-2 text-center">
                                <div className="rounded-xl neu-well-inline p-1.5">
                                    <div className="text-[11px] text-[var(--text-muted)]">{isBn ? 'মাল বিক্রি' : 'Stock'}</div>
                                    <div className="text-xs font-bold text-[var(--text-primary)] tabular-nums">{eff.dio}d</div>
                                </div>
                                <div className="rounded-xl neu-well-inline p-1.5">
                                    <div className="text-[11px] text-[var(--text-muted)]">{isBn ? 'বাকি আদায়' : 'Due In'}</div>
                                    <div className="text-xs font-bold text-[var(--text-primary)] tabular-nums">{eff.dso}d</div>
                                </div>
                                <div className="rounded-xl neu-well-inline p-1.5">
                                    <div className="text-[11px] text-[var(--text-muted)]">{isBn ? 'দেনা শোধ' : 'Pay Out'}</div>
                                    <div className="text-xs font-bold text-[var(--text-primary)] tabular-nums">{eff.dpo}d</div>
                                </div>
                            </div>
                        </div>

                        {/* Stock Profit Return */}
                        <div className="tvx-card p-3 min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--primary)]">
                                <Package size={14} /> {isBn ? 'স্টকের ওপর লাভের রিটার্ন' : 'Stock Profit Return'}
                            </div>
                            <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5 mb-1.5">
                                {isBn ? 'স্টকে ১ টাকা খাটালে বছরে কত গুণ লাভ আসে' : 'Yearly profit earned per 1 TK kept in stock'}
                            </p>
                            <div className="text-base font-bold text-[var(--text-primary)] tabular-nums">
                                {eff.gmroi}x
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-1.5 space-y-0.5">
                                <div>{isBn ? 'স্টকের কেনা দাম:' : 'Stock Cost:'} <span className="font-semibold text-[var(--text-primary)]">{tk}{fmtCompact(liq.inventory_cost_value)}</span></div>
                                <div>{isBn ? 'বাকি / দেনা:' : 'Cust. / Supp. Due:'} {tk}{fmtCompact(liq.receivables)} / {tk}{fmtCompact(liq.payables)}</div>
                            </div>
                        </div>
                    </div>

                    {/* CHARTS: 6-MONTH TREND & EXPENSE BREAKDOWN */}
                    <div
                        className="grid gap-3"
                        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))' }}
                    >
                        <div className="tvx-card p-3 min-w-0">
                            <div className="text-xs font-bold text-[var(--primary)] mb-2 flex items-center gap-1.5">
                                <BarChart3 size={14} /> {isBn ? 'গত ৬ মাসের লাভ, খরচ ও নিট লাভ' : '6-Month Profit, Costs & Net Profit'}
                            </div>
                            <div className="w-full h-60">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={trend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                                        <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                                        <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                                        <Tooltip
                                            contentStyle={{
                                                backgroundColor: 'var(--bg-card)',
                                                borderColor: 'var(--border)',
                                                fontSize: '12px',
                                                color: 'var(--text-primary)',
                                            }}
                                            formatter={(value) => `${tk}${fmt(value)}`}
                                        />
                                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                                        <Bar dataKey="gross_profit" name={isBn ? 'মোট লাভ' : 'Total Profit'} fill="#2563eb" radius={[3, 3, 0, 0]} />
                                        <Bar dataKey="opex" name={isBn ? 'দৈনন্দিন খরচ' : 'Running Costs'} fill="#dc2626" radius={[3, 3, 0, 0]} />
                                        <Bar dataKey="net_profit" name={isBn ? 'নিট লাভ' : 'Net Profit'} fill="#16a34a" radius={[3, 3, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="tvx-card p-3 min-w-0">
                            <div className="text-xs font-bold text-[var(--primary)] mb-2 flex items-center gap-1.5">
                                <PieChartIcon size={14} /> {isBn ? 'কোন খাতে কত খরচ হয়েছে' : 'Costs by Category'}
                            </div>
                            {expenses.length === 0 ? (
                                <div className="h-60 flex items-center justify-center text-xs text-[var(--text-muted)]">
                                    {isBn ? 'এই সময়ে কোনো দৈনন্দিন খরচ নেই।' : 'No running costs recorded in this period.'}
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                                    <div className="w-full h-52">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <PieChart>
                                                <Pie
                                                    data={expenses}
                                                    dataKey="amount"
                                                    nameKey="displayName"
                                                    cx="50%"
                                                    cy="50%"
                                                    innerRadius={38}
                                                    outerRadius={68}
                                                    paddingAngle={2}
                                                >
                                                    {expenses.map((_, idx) => (
                                                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                                                    ))}
                                                </Pie>
                                                <Tooltip
                                                    contentStyle={{
                                                        backgroundColor: 'var(--bg-card)',
                                                        borderColor: 'var(--border)',
                                                        fontSize: '12px',
                                                        color: 'var(--text-primary)',
                                                    }}
                                                    formatter={(value) => `${tk}${fmt(value)}`}
                                                />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    </div>
                                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                                        {expenses.map((item, idx) => (
                                            <div key={item.category} className="flex items-center justify-between gap-2 text-[11px]">
                                                <span className="inline-flex items-center gap-1.5 min-w-0 truncate text-[var(--text-primary)]">
                                                    <span
                                                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                                                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                                                    />
                                                    <span className="truncate">{item.displayName}</span>
                                                </span>
                                                <span className="font-semibold tabular-nums shrink-0 text-[var(--text-secondary)]">
                                                    {item.share}%
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* TOP 5 MOST PROFITABLE PRODUCTS */}
                    {topProducts.length > 0 && (
                        <div className="tvx-card overflow-hidden">
                            <div className="px-3 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] text-xs font-bold text-[var(--primary)]">
                                {isBn ? 'সবচেয়ে বেশি লাভ দেওয়া ৫টি পণ্য' : 'Top 5 Most Profitable Products'}
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="border-b border-[var(--border)] text-[var(--text-muted)] text-left">
                                            <th className="py-2 px-3">{isBn ? 'পণ্য' : 'Product'}</th>
                                            <th className="py-2 px-3 text-right">{isBn ? 'বিক্রি' : 'Qty'}</th>
                                            <th className="py-2 px-3 text-right">{isBn ? 'মোট বিক্রি' : 'Sales'}</th>
                                            <th className="py-2 px-3 text-right">{isBn ? 'লাভ' : 'Profit'}</th>
                                            <th className="py-2 px-3 text-right">{isBn ? 'লাভের হার' : 'Profit %'}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {topProducts.map((p) => (
                                            <tr key={p.id} className="border-b border-[var(--border-subtle)] last:border-b-0">
                                                <td className="py-2 px-3 text-[var(--text-primary)] font-medium">
                                                    {p.name} <span className="text-[10px] text-[var(--text-muted)]">({p.code})</span>
                                                </td>
                                                <td className="py-2 px-3 text-right tabular-nums text-[var(--text-secondary)]">{p.sold_qty}</td>
                                                <td className="py-2 px-3 text-right tabular-nums text-[var(--text-primary)]">{tk}{fmt(p.revenue)}</td>
                                                <td className="py-2 px-3 text-right tabular-nums font-semibold text-green-600">{tk}{fmt(p.profit)}</td>
                                                <td className="py-2 px-3 text-right tabular-nums font-semibold text-[var(--primary)]">{p.margin}%</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* LOAN SURVIVAL & DSCR SNAPSHOT (ONLY when backend grants loans.performance) */}
                    {data?.can_view_loan_survival === true && data?.survival_summary && (
                        <div className="mt-4">
                            <LoanSurvivalSection
                                depotId={selectedDepot || data?.meta?.depot_id}
                                externalData={data.survival_summary}
                                compact
                                showControls={false}
                                onOpenFull={() => navigate('/loan-list')}
                            />
                        </div>
                    )}
                </>
            ) : null}
        </div>
    );
};

export default ExecutiveAnalytics;
