import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import {
    AlertTriangle,
    CheckCircle2,
    TrendingUp,
    Wallet,
    Clock,
    Phone,
    Search,
    ArrowRight,
    RefreshCw,
    BarChart3,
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
} from 'recharts';
import { useLanguage } from '../../context/LanguageContext';
import { sanitizePhone } from '../../utils/security';
import {
    StatusBadge,
    fmtMoney,
    fmtCompact,
    fmtNum,
    currencySymbol,
} from './partyStatusMeta';

const PartyPerformanceOverview = ({ kind = 'customer', selectedDepot = 'all' }) => {
    const navigate = useNavigate();
    const { lang } = useLanguage();
    const isBn = lang === 'bn';
    const isCustomer = kind === 'customer';
    const tk = currencySymbol(isBn);

    const [period, setPeriod] = useState('monthly');
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const reqIdRef = useRef(0);

    const apiPath = isCustomer
        ? '/api/customer-performance/overview'
        : '/api/supplier-performance/overview';
    const detailBase = isCustomer ? '/customer-performance' : '/supplier-performance';

    const fetchOverview = useCallback(async () => {
        const myReq = ++reqIdRef.current;
        setLoading(true);
        setError('');
        try {
            const params = { period };
            if (selectedDepot && selectedDepot !== 'all') {
                params.depot_id = selectedDepot;
            }
            const res = await axios.get(apiPath, { params });
            if (myReq === reqIdRef.current) {
                setData(res.data);
            }
        } catch (err) {
            if (myReq === reqIdRef.current) {
                setError(
                    err.response?.data?.message ||
                        (isBn ? 'পারফরম্যান্স ডাটা লোড করা যায়নি।' : 'Failed to load overview data.')
                );
            }
        } finally {
            if (myReq === reqIdRef.current) {
                setLoading(false);
            }
        }
    }, [apiPath, period, selectedDepot, isBn]);

    useEffect(() => {
        fetchOverview();
    }, [fetchOverview]);

    const periods = [
        { key: 'weekly', label: isBn ? 'সাপ্তাহিক (৭ দিন)' : 'Weekly (7d)' },
        { key: 'monthly', label: isBn ? 'মাসিক (চলতি)' : 'Monthly' },
        { key: 'half_yearly', label: isBn ? '৬ মাস' : 'Half-Yearly' },
        { key: 'yearly', label: isBn ? 'বাৎসরিক' : 'Yearly' },
    ];

    const filterChips = useMemo(() => {
        const sc = data?.status_counts || {};
        return [
            { key: 'all', label: isBn ? 'সব' : 'All', count: data?.kpis?.total_parties ?? 0 },
            { key: 'high_due', label: isBn ? 'বেশি বাকি' : 'High Due', count: data?.kpis?.parties_with_due ?? 0 },
            { key: 'slow', label: isBn ? 'দেরি হচ্ছে' : 'Slow', count: sc.slow ?? 0 },
            { key: 'normal', label: isBn ? 'নজর দিন' : 'Watch', count: sc.normal ?? 0 },
            { key: 'good', label: isBn ? 'ভালো / ক্লিয়ার' : 'Fast / Clear', count: (sc.fast ?? 0) + (sc.clear ?? 0) },
            { key: 'inactive', label: isBn ? 'লেনদেন বন্ধ' : 'Inactive', count: sc.inactive ?? 0 },
        ];
    }, [data, isBn]);

    const filteredRows = useMemo(() => {
        const rows = data?.rows || [];
        const q = searchTerm.trim().toLowerCase();
        return rows
            .filter((r) => {
                if (statusFilter === 'high_due') return r.current_due > 0.01;
                if (statusFilter === 'good') return r.status === 'fast' || r.status === 'clear';
                if (statusFilter !== 'all') return r.status === statusFilter;
                return true;
            })
            .filter((r) => {
                if (!q) return true;
                return (
                    (r.name || '').toLowerCase().includes(q) ||
                    (r.contact_person || '').toLowerCase().includes(q) ||
                    (r.phone || '').toLowerCase().includes(q)
                );
            })
            .sort((a, b) => {
                if (statusFilter === 'high_due') return b.current_due - a.current_due;
                return 0;
            });
    }, [data, statusFilter, searchTerm]);

    useEffect(() => {
        setCurrentPage(1);
    }, [statusFilter, searchTerm, period, selectedDepot, itemsPerPage]);

    const effectiveItemsPerPage = itemsPerPage === 'all' ? Math.max(filteredRows.length, 1) : Number(itemsPerPage);
    const totalPages = Math.max(1, Math.ceil(filteredRows.length / effectiveItemsPerPage));
    const safeCurrentPage = Math.min(currentPage, totalPages);
    const paginatedRows = useMemo(() => {
        const start = (safeCurrentPage - 1) * effectiveItemsPerPage;
        return filteredRows.slice(start, start + effectiveItemsPerPage);
    }, [filteredRows, safeCurrentPage, effectiveItemsPerPage]);

    const chartData = useMemo(() => {
        return (data?.trend || []).map((t) => ({
            name: isBn ? t.label_bn : t.label_en,
            volume: t.net,
            paid: t.real_paid,
        }));
    }, [data, isBn]);

    const kpis = data?.kpis || {};
    const volLabel = isCustomer
        ? isBn ? 'মোট বিক্রি (নিট)' : 'Net Sales'
        : isBn ? 'মোট কেনা (নিট)' : 'Net Purchase';
    const paidLabel = isCustomer
        ? isBn ? 'মোট আদায় (ক্যাশ/ব্যাংক)' : 'Collected (Real Cash)'
        : isBn ? 'মোট পরিশোধ (ক্যাশ/ব্যাংক)' : 'Paid (Real Cash)';
    const dueLabel = isCustomer
        ? isBn ? 'মোট বাকি পাওনা' : 'Total Receivable Due'
        : isBn ? 'মোট বকেয়া দেনা' : 'Total Payable Due';

    if (loading && !data) {
        return (
            <div className="p-8 text-center neu-card rounded-2xl text-sm text-[var(--text-muted)]">
                {isBn ? 'হিসাব তৈরি হচ্ছে...' : 'Loading performance overview...'}
            </div>
        );
    }

    if (error) {
        return (
            <div
                className="p-4 rounded border text-sm flex items-center justify-between gap-3"
                style={{
                    backgroundColor: 'var(--danger-bg, rgba(220,38,38,0.08))',
                    borderColor: 'var(--danger-border, rgba(220,38,38,0.3))',
                    color: 'var(--danger, #b91c1c)',
                }}
            >
                <span>{error}</span>
                <button
                    type="button"
                    onClick={fetchOverview}
                    className="px-3 py-1 rounded border border-current text-xs font-semibold"
                >
                    {isBn ? 'আবার চেষ্টা' : 'Retry'}
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {/* PERIOD BAR */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 sm:p-3 neu-card rounded-2xl">
                <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl max-w-full">
                    {periods.map((p) => {
                        const active = period === p.key;
                        return (
                            <button
                                key={p.key}
                                type="button"
                                onClick={() => setPeriod(p.key)}
                                className={`neu-tab-btn px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold cursor-pointer transition ${
                                    active ? 'neu-tab-btn--active' : ''
                                }`}
                            >
                                {p.label}
                            </button>
                        );
                    })}
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="tabular-nums font-medium">
                        {data?.period?.start_date} → {data?.period?.end_date}
                    </span>
                    <button
                        type="button"
                        onClick={fetchOverview}
                        disabled={loading}
                        className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)] cursor-pointer transition"
                        title={isBn ? 'রিফ্রেশ' : 'Refresh'}
                    >
                        <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            {/* 4 SIMPLE KPI CARDS */}
            <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))' }}>
                <div className="neu-card rounded-2xl p-3.5 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-semibold text-[var(--text-muted)]">{dueLabel}</span>
                        <div className="neu-well-inline w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ color: 'var(--primary)' }}>
                            <Wallet size={15} />
                        </div>
                    </div>
                    <div className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tabular-nums break-words">
                        {tk}{fmtMoney(kpis.total_due, isBn)}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-1">
                        {isBn
                            ? `মোট ${kpis.parties_with_due || 0} জনের কাছে বাকি আছে`
                            : `${kpis.parties_with_due || 0} ${isCustomer ? 'customers' : 'suppliers'} with balance`}
                    </div>
                </div>

                <div className="neu-card rounded-2xl p-3.5 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-semibold text-[var(--text-muted)]">{volLabel}</span>
                        <div className="neu-well-inline w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ color: 'var(--primary)' }}>
                            <TrendingUp size={15} />
                        </div>
                    </div>
                    <div className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tabular-nums break-words">
                        {tk}{fmtMoney(kpis.net_volume, isBn)}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-1">
                        {isBn
                            ? `ফেরত বাদ দিয়ে (${fmtNum(kpis.return_rate_pct, isBn)}% ফেরত)`
                            : `After returns (${fmtNum(kpis.return_rate_pct, isBn)}% return rate)`}
                    </div>
                </div>

                <div className="neu-card rounded-2xl p-3.5 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-semibold text-[var(--text-muted)]">{paidLabel}</span>
                        <div className="neu-well-inline w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ color: 'var(--success)' }}>
                            <CheckCircle2 size={15} />
                        </div>
                    </div>
                    <div className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tabular-nums break-words">
                        {tk}{fmtMoney(kpis.real_cash_paid, isBn)}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-1">
                        {kpis.ratio_note === 'old_due_recovery'
                            ? (isBn ? 'পুরনো বাকি আদায়/পরিশোধ' : 'Old balance recovery')
                            : kpis.ratio_pct !== null && kpis.ratio_pct !== undefined
                                ? (isBn
                                    ? `${fmtNum(kpis.ratio_pct, isBn)}% উঠে এসেছে • ছাড় ${tk}${fmtCompact(kpis.discount_adj, isBn)}`
                                    : `${fmtNum(kpis.ratio_pct, isBn)}% of net • Disc ${tk}${fmtCompact(kpis.discount_adj, isBn)}`)
                                : (isBn ? 'এই সময়ে কোনো লেনদেন নেই' : 'No activity in period')}
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => setStatusFilter(statusFilter === 'slow' ? 'all' : 'slow')}
                    className="neu-card rounded-2xl p-3.5 min-w-0 text-left transition cursor-pointer hover:opacity-95"
                    style={kpis.attention_count > 0 ? {
                        backgroundColor: 'var(--danger-bg, rgba(220,38,38,0.08))',
                        borderColor: 'var(--danger-border, rgba(220,38,38,0.35))',
                    } : undefined}
                >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-semibold" style={{ color: kpis.attention_count > 0 ? 'var(--danger, #b91c1c)' : 'var(--text-muted)' }}>
                            {isBn ? 'এখনই নজর দিন' : 'Needs Attention'}
                        </span>
                        <div
                            className="neu-well-inline w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                            style={{ color: kpis.attention_count > 0 ? 'var(--danger, #b91c1c)' : 'var(--text-muted)' }}
                        >
                            <AlertTriangle size={15} />
                        </div>
                    </div>
                    <div
                        className="text-lg sm:text-xl font-bold tabular-nums"
                        style={{ color: kpis.attention_count > 0 ? 'var(--danger, #b91c1c)' : 'var(--text-primary)' }}
                    >
                        {kpis.attention_count || 0} {isBn ? 'জন' : ''}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-1">
                        {isBn
                            ? '৩০+ দিন দেরি (ক্লিক করে ফিল্টার করুন)'
                            : 'Slow / 30+ days overdue (click to filter)'}
                    </div>
                </button>
            </div>

            {/* ACTION BOARDS: FOLLOW UP vs BEST */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                {/* Action Needed */}
                <div className="neu-card rounded-2xl overflow-hidden">
                    <div className="px-3 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-subtle)]">
                        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                            <Clock size={14} style={{ color: 'var(--danger)' }} />
                            <span>
                                {isCustomer
                                    ? (isBn ? 'আগে ফলো-আপ করুন' : 'Follow Up First')
                                    : (isBn ? 'আগে পরিশোধ পরিকল্পনা করুন' : 'Plan Payment First')}
                            </span>
                        </div>
                        <span className="text-[11px] text-[var(--text-muted)]">
                            {isBn ? 'বেশি বাকি ও দেরি' : 'High due & overdue'}
                        </span>
                    </div>
                    <div className="divide-y divide-[var(--border-subtle)]">
                        {(data?.action_needed || []).length === 0 ? (
                            <div className="p-4 text-xs text-[var(--text-muted)] text-center">
                                {isBn ? 'দারুণ! কোনো জরুরি বকেয়া নেই।' : 'Great! No urgent overdue accounts.'}
                            </div>
                        ) : (
                            data.action_needed.map((item) => (
                                <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[var(--bg-hover)] transition">
                                    <div className="min-w-0 flex-1">
                                        <div className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
                                            {item.name}
                                        </div>
                                        <div className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center gap-x-2">
                                            <span className="tabular-nums font-medium" style={{ color: 'var(--danger)' }}>
                                                {tk}{fmtCompact(item.current_due, isBn)}
                                            </span>
                                            <span>•</span>
                                            <span>
                                                {item.days_since_payment !== null
                                                    ? (isBn ? `${item.days_since_payment} দিন আগে শেষ টাকা` : `${item.days_since_payment}d since last pay`)
                                                    : (isBn ? 'এখনো পেমেন্ট হয়নি' : 'No payment yet')}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        {item.phone && (
                                            <a
                                                href={`tel:${sanitizePhone(item.phone)}`}
                                                className="neu-btn w-7 h-7 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)]"
                                                title={item.phone}
                                            >
                                                <Phone size={13} />
                                            </a>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => navigate(`${detailBase}/${item.id}`)}
                                            className="neu-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition text-[var(--primary)]"
                                        >
                                            {isBn ? 'দেখুন' : 'View'} <ArrowRight size={12} />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Best & Regular */}
                <div className="neu-card rounded-2xl overflow-hidden">
                    <div className="px-3 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-subtle)]">
                        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                            <CheckCircle2 size={14} style={{ color: 'var(--success)' }} />
                            <span>
                                {isCustomer
                                    ? (isBn ? 'সবচেয়ে নিয়মিত ও ভালো কাস্টমার' : 'Best & Regular Customers')
                                    : (isBn ? 'নিয়মিত ও ভালো লেনদেন' : 'Top Active Suppliers')}
                            </span>
                        </div>
                        <span className="text-[11px] text-[var(--text-muted)]">
                            {isBn ? 'বেশি লেনদেন, দ্রুত গতি' : 'High volume, fast pace'}
                        </span>
                    </div>
                    <div className="divide-y divide-[var(--border-subtle)]">
                        {(data?.best_parties || []).length === 0 ? (
                            <div className="p-4 text-xs text-[var(--text-muted)] text-center">
                                {isBn ? 'এই সময়ে কোনো ফাস্ট-মুভিং পার্টি নেই।' : 'No fast-moving active accounts in this period.'}
                            </div>
                        ) : (
                            data.best_parties.map((item) => (
                                <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[var(--bg-hover)] transition">
                                    <div className="min-w-0 flex-1">
                                        <div className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
                                            {item.name}
                                        </div>
                                        <div className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center gap-x-2">
                                            <span className="tabular-nums font-medium" style={{ color: 'var(--success)' }}>
                                                {tk}{fmtCompact(item.net, isBn)}
                                            </span>
                                            <span>•</span>
                                            <span>
                                                {item.current_due < -0.01
                                                    ? (isBn ? `অগ্রিম ${tk}${fmtCompact(Math.abs(item.current_due), isBn)}` : `Adv ${tk}${fmtCompact(Math.abs(item.current_due), isBn)}`)
                                                    : item.current_due <= 0.01
                                                        ? (isBn ? 'বাকি নেই' : 'All clear')
                                                        : (isBn ? `বাকি ${tk}${fmtCompact(item.current_due, isBn)}` : `Due ${tk}${fmtCompact(item.current_due, isBn)}`)}
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => navigate(`${detailBase}/${item.id}`)}
                                        className="neu-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition shrink-0 text-[var(--text-primary)]"
                                    >
                                        {isBn ? 'দেখুন' : 'View'} <ArrowRight size={12} />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* TREND BAR CHART */}
            <div className="neu-card rounded-2xl p-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                        <BarChart3 size={15} style={{ color: 'var(--primary)' }} />
                        <span>
                            {isCustomer
                                ? (isBn ? 'বিক্রি বনাম আদায় (ট্রেন্ড)' : 'Sales vs Collection Trend')
                                : (isBn ? 'কেনা বনাম পরিশোধ (ট্রেন্ড)' : 'Purchase vs Payment Trend')}
                        </span>
                    </div>
                    {kpis.avg_speed_days !== null && kpis.avg_speed_days !== undefined && (
                        <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                            {isBn
                                ? `গড় গতি: ${fmtNum(kpis.avg_speed_days, isBn)} দিন`
                                : `Avg pace: ${fmtNum(kpis.avg_speed_days, isBn)} days`}
                        </span>
                    )}
                </div>
                <div className="w-full h-[220px] sm:h-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                            <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                            <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} tickFormatter={(v) => fmtCompact(v, isBn)} width={56} />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: 'var(--bg-card)',
                                    borderColor: 'var(--border)',
                                    color: 'var(--text-primary)',
                                    fontSize: 12,
                                }}
                                labelStyle={{ color: 'var(--text-primary)', fontWeight: 600 }}
                                itemStyle={{ color: 'var(--text-primary)' }}
                                formatter={(val) => `${tk}${fmtMoney(val, isBn)}`}
                            />
                            <Legend wrapperStyle={{ fontSize: 12 }} />
                            <Bar
                                dataKey="volume"
                                name={isCustomer ? (isBn ? 'নিট বিক্রি' : 'Net Sales') : (isBn ? 'নিট কেনা' : 'Net Purchase')}
                                fill="#2563eb"
                                radius={[3, 3, 0, 0]}
                            />
                            <Bar
                                dataKey="paid"
                                name={isCustomer ? (isBn ? 'আদায়' : 'Collected') : (isBn ? 'পরিশোধ' : 'Paid')}
                                fill="#16a34a"
                                radius={[3, 3, 0, 0]}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* ALL PARTIES COMPARISON TABLE */}
            <div className="neu-card rounded-2xl overflow-hidden">
                <div className="p-3 border-b border-[var(--border-subtle)] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {filterChips.map((chip) => {
                            const active = statusFilter === chip.key;
                            return (
                                <button
                                    key={chip.key}
                                    type="button"
                                    onClick={() => setStatusFilter(chip.key)}
                                    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer tabular-nums ${
                                        active ? 'neu-btn-primary text-white' : 'neu-btn text-[var(--text-secondary)]'
                                    }`}
                                >
                                    {chip.label} ({chip.count})
                                </button>
                            );
                        })}
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto">
                        <div className="neu-well-inline flex items-center gap-2 px-3 h-10 rounded-xl w-full sm:w-64 min-w-0 border border-[var(--neu-bevel)] transition">
                            <Search size={15} className="text-[var(--text-muted)] shrink-0" />
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder={isBn ? 'নাম বা ফোন খুঁজুন...' : 'Search name or phone...'}
                                className="w-full h-full !bg-transparent !border-0 !shadow-none !p-0 outline-none text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                            />
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-xs text-[var(--text-muted)] whitespace-nowrap">
                                {isBn ? 'দেখান:' : 'Show:'}
                            </span>
                            <select
                                value={itemsPerPage}
                                onChange={(e) => setItemsPerPage(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                                className="neu-well-inline h-10 px-2.5 rounded-xl border border-[var(--neu-bevel)] text-xs font-semibold text-[var(--text-primary)] outline-none cursor-pointer"
                            >
                                <option value={10}>10</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                                <option value="all">{isBn ? 'সব' : 'All'}</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border)]">
                                <th className="py-2 px-3 text-left font-semibold">{isCustomer ? (isBn ? 'কাস্টমার' : 'Customer') : (isBn ? 'সাপ্লায়ার' : 'Supplier')}</th>
                                <th className="py-2 px-2.5 text-right font-semibold">{isCustomer ? (isBn ? 'নিট বিক্রি' : 'Net Sale') : (isBn ? 'নিট কেনা' : 'Net Purchase')}</th>
                                <th className="py-2 px-2.5 text-right font-semibold">{isCustomer ? (isBn ? 'আদায়' : 'Collected') : (isBn ? 'পরিশোধ' : 'Paid')}</th>
                                <th className="py-2 px-2.5 text-right font-semibold">{isBn ? 'এখন বাকি' : 'Current Due'}</th>
                                <th className="py-2 px-2.5 text-center font-semibold">{isBn ? 'শেষ টাকা' : 'Last Pay'}</th>
                                <th className="py-2 px-2.5 text-center font-semibold">{isBn ? 'অবস্থা' : 'Status'}</th>
                                <th className="py-2 px-3 text-center font-semibold">{isBn ? 'বিস্তারিত' : 'Action'}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)]">
                            {filteredRows.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-6 text-center text-[var(--text-muted)]">
                                        {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No matching records.'}
                                    </td>
                                </tr>
                            ) : (
                                paginatedRows.map((row) => (
                                    <tr
                                        key={row.id}
                                        onClick={() => navigate(`${detailBase}/${row.id}`)}
                                        className="hover:bg-[var(--bg-hover)] cursor-pointer transition"
                                    >
                                        <td className="py-2 px-3">
                                            <div className="font-semibold text-[var(--text-primary)]">{row.name}</div>
                                            <div className="text-[11px] text-[var(--text-muted)]">{row.phone || row.contact_person || '—'}</div>
                                        </td>
                                        <td className="py-2 px-2.5 text-right tabular-nums text-[var(--text-primary)]">
                                            {tk}{fmtCompact(row.net, isBn)}
                                        </td>
                                        <td className="py-2 px-2.5 text-right tabular-nums" style={{ color: 'var(--success)' }}>
                                            <div>{tk}{fmtCompact(row.real_paid, isBn)}</div>
                                            {row.ratio_note === 'old_due_recovery' ? (
                                                <div className="text-[11px] text-[var(--text-muted)]">{isBn ? 'পুরনো বাকি' : 'Old due'}</div>
                                            ) : row.ratio_pct !== null && (
                                                <div className="text-[11px] text-[var(--text-muted)]">{fmtNum(row.ratio_pct, isBn)}%</div>
                                            )}
                                        </td>
                                        <td className="py-2 px-2.5 text-right tabular-nums font-semibold" style={{ color: row.current_due < -0.01 ? 'var(--success)' : row.current_due > 0.01 ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                                            {row.current_due < -0.01
                                                ? (isBn ? `অগ্রিম ${tk}${fmtCompact(Math.abs(row.current_due), isBn)}` : `Adv ${tk}${fmtCompact(Math.abs(row.current_due), isBn)}`)
                                                : `${tk}${fmtCompact(row.current_due, isBn)}`}
                                        </td>
                                        <td className="py-2 px-2.5 text-center text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                                            {row.days_since_payment !== null
                                                ? (isBn ? `${row.days_since_payment} দিন আগে` : `${row.days_since_payment}d ago`)
                                                : '—'}
                                        </td>
                                        <td className="py-2 px-2.5 text-center">
                                            <StatusBadge status={row.status} kind={kind} isBn={isBn} compact />
                                        </td>
                                        <td className="py-2 px-3 text-center">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    navigate(`${detailBase}/${row.id}`);
                                                }}
                                                className="neu-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition text-[var(--primary)]"
                                            >
                                                {isBn ? 'দেখুন' : 'View'} <ArrowRight size={12} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-[var(--border-subtle)]">
                    {filteredRows.length === 0 ? (
                        <div className="p-5 text-center text-xs text-[var(--text-muted)]">
                            {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No matching records.'}
                        </div>
                    ) : (
                        paginatedRows.map((row) => (
                            <div
                                key={row.id}
                                onClick={() => navigate(`${detailBase}/${row.id}`)}
                                className="p-3 space-y-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{row.name}</div>
                                        <div className="text-[11px] text-[var(--text-muted)]">{row.phone || '—'}</div>
                                    </div>
                                    <StatusBadge status={row.status} kind={kind} isBn={isBn} compact />
                                </div>
                                <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-1.5 text-[11px] pt-1">
                                    <div className="bg-[var(--bg-subtle)] rounded px-2 py-1">
                                        <div className="text-[11px] text-[var(--text-muted)]">{isCustomer ? (isBn ? 'বিক্রি' : 'Sale') : (isBn ? 'কেনা' : 'Buy')}</div>
                                        <div className="font-semibold tabular-nums">{tk}{fmtCompact(row.net, isBn)}</div>
                                    </div>
                                    <div className="bg-[var(--bg-subtle)] rounded px-2 py-1">
                                        <div className="text-[11px] text-[var(--text-muted)]">{isCustomer ? (isBn ? 'আদায়' : 'Paid') : (isBn ? 'পে' : 'Paid')}</div>
                                        <div className="font-semibold tabular-nums" style={{ color: 'var(--success)' }}>{tk}{fmtCompact(row.real_paid, isBn)}</div>
                                    </div>
                                    <div className="bg-[var(--bg-subtle)] rounded px-2 py-1">
                                        <div className="text-[11px] text-[var(--text-muted)]">{row.current_due < -0.01 ? (isBn ? 'অগ্রিম' : 'Adv') : (isBn ? 'বাকি' : 'Due')}</div>
                                        <div className="font-semibold tabular-nums" style={{ color: row.current_due < -0.01 ? 'var(--success)' : 'var(--text-primary)' }}>{tk}{fmtCompact(Math.abs(row.current_due), isBn)}</div>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
                {/* Pagination Footer */}
                {filteredRows.length > 0 && (
                    <div className="px-3 py-2.5 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                        <span className="tabular-nums">
                            {isBn
                                ? `মোট ${filteredRows.length} টির মধ্যে ${(safeCurrentPage - 1) * effectiveItemsPerPage + 1}–${Math.min(safeCurrentPage * effectiveItemsPerPage, filteredRows.length)} দেখানো হচ্ছে`
                                : `Showing ${(safeCurrentPage - 1) * effectiveItemsPerPage + 1}–${Math.min(safeCurrentPage * effectiveItemsPerPage, filteredRows.length)} of ${filteredRows.length}`}
                        </span>
                        {totalPages > 1 && (
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    disabled={safeCurrentPage <= 1}
                                    className="neu-btn px-3 py-1 rounded-lg text-xs font-semibold disabled:opacity-40 cursor-pointer"
                                >
                                    {isBn ? 'আগের' : 'Prev'}
                                </button>
                                <span className="neu-well-inline px-2.5 py-1 rounded-lg text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                                    {safeCurrentPage} / {totalPages}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                    disabled={safeCurrentPage >= totalPages}
                                    className="neu-btn px-3 py-1 rounded-lg text-xs font-semibold disabled:opacity-40 cursor-pointer"
                                >
                                    {isBn ? 'পরের' : 'Next'}
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default PartyPerformanceOverview;
