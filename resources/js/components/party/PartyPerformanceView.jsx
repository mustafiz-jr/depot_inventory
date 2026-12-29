import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router-dom';
import {
    ArrowLeft,
    Phone,
    Wallet,
    ShoppingBag,
    FileText,
    Printer,
    TrendingUp,
    CheckCircle2,
    Clock,
    AlertTriangle,
    RefreshCw,
    BarChart3,
    LineChart as LineChartIcon,
    Package,
    Receipt,
    Calendar,
} from 'lucide-react';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
} from 'recharts';
import { useLanguage } from '../../context/LanguageContext';
import { usePermissions } from '../permission/PermissionContext';
import {
    StatusBadge,
    fmtMoney,
    fmtCompact,
    fmtNum,
    currencySymbol,
    getMethodLabel,
} from './partyStatusMeta';

const PartyPerformanceView = ({ kind = 'customer' }) => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const isBn = lang === 'bn';
    const isCustomer = kind === 'customer';
    const tk = currencySymbol(isBn);

    const [period, setPeriod] = useState('monthly');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [activeTab, setActiveTab] = useState('breakdown'); // breakdown | history | products
    const [historySub, setHistorySub] = useState('invoices'); // invoices | payments
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const reqIdRef = useRef(0);

    const apiPath = isCustomer
        ? `/api/customer-performance/${id}`
        : `/api/supplier-performance/${id}`;
    const backPath = isCustomer ? '/customer-list' : '/supplier-list';

    const fetchDetail = useCallback(async () => {
        const myReq = ++reqIdRef.current;
        setLoading(true);
        setError('');
        try {
            const params = { period };
            if (period === 'custom') {
                if (startDate) params.start_date = startDate;
                if (endDate) params.end_date = endDate;
            }
            const res = await axios.get(apiPath, { params });
            if (myReq !== reqIdRef.current) return;
            setData(res.data);
            if (!startDate && res.data?.period?.start_date) {
                setStartDate(res.data.period.start_date);
            }
            if (!endDate && res.data?.period?.end_date) {
                setEndDate(res.data.period.end_date);
            }
        } catch (err) {
            if (myReq !== reqIdRef.current) return;
            setError(
                err.response?.data?.message ||
                    (isBn ? 'তথ্য লোড করা যায়নি।' : 'Failed to load party performance.')
            );
        } finally {
            if (myReq === reqIdRef.current) {
                setLoading(false);
            }
        }
    }, [apiPath, period, startDate, endDate, isBn]);

    useEffect(() => {
        setData(null);
        setPeriod('monthly');
        setStartDate('');
        setEndDate('');
    }, [id]);

    useEffect(() => {
        if (period === 'custom' && (!startDate || !endDate)) return;
        fetchDetail();
    }, [period, id]); // eslint-disable-line react-hooks/exhaustive-deps

    const party = data?.party;
    const kpis = data?.kpis || {};
    const verdict = data?.verdict;

    const verdictStyle = useMemo(() => {
        const tone = verdict?.tone || 'gray';
        if (tone === 'green') {
            return {
                bg: 'var(--success-bg, rgba(22,163,74,0.1))',
                border: 'var(--success-border, rgba(22,163,74,0.35))',
                color: 'var(--success, #15803d)',
                Icon: CheckCircle2,
            };
        }
        if (tone === 'yellow') {
            return {
                bg: 'var(--warning-bg, rgba(217,119,6,0.1))',
                border: 'var(--warning-border, rgba(217,119,6,0.35))',
                color: 'var(--warning, #b45309)',
                Icon: Clock,
            };
        }
        if (tone === 'red') {
            return {
                bg: 'var(--danger-bg, rgba(220,38,38,0.1))',
                border: 'var(--danger-border, rgba(220,38,38,0.35))',
                color: 'var(--danger, #b91c1c)',
                Icon: AlertTriangle,
            };
        }
        return {
            bg: 'var(--bg-subtle)',
            border: 'var(--border)',
            color: 'var(--text-secondary)',
            Icon: Clock,
        };
    }, [verdict]);

    const chartRows = useMemo(() => {
        return (data?.buckets || []).map((b) => ({
            name: isBn ? b.label_bn : b.label_en,
            volume: b.net,
            paid: b.real_paid,
            closing_due: b.closing_due,
            speed_days: b.speed_days,
        }));
    }, [data, isBn]);

    const periodButtons = [
        { key: 'weekly', label: isBn ? 'সাপ্তাহিক' : 'Weekly' },
        { key: 'monthly', label: isBn ? 'মাসিক' : 'Monthly' },
        { key: 'half_yearly', label: isBn ? '৬ মাস' : 'Half-Yearly' },
        { key: 'yearly', label: isBn ? 'বাৎসরিক' : 'Yearly' },
        { key: 'custom', label: isBn ? 'কাস্টম' : 'Custom' },
    ];

    const canCollectOrPay = isCustomer
        ? hasPermission('customer_collection.create')
        : hasPermission('supplier_payment.create');
    const canNewInvoice = isCustomer
        ? hasPermission('sales.create')
        : hasPermission('purchase.create');
    const canLedger = isCustomer
        ? hasPermission('customer_ledger.view')
        : hasPermission('supplier_ledger.view');

    if (loading && !data) {
        return (
            <div className="w-full p-6 text-center text-sm text-[var(--text-muted)]">
                {isBn ? 'সম্পূর্ণ রিপোর্ট তৈরি হচ্ছে...' : 'Loading 360° performance view...'}
            </div>
        );
    }

    if (error && !data) {
        return (
            <div className="w-full p-4 space-y-3">
                <button
                    type="button"
                    onClick={() => navigate(backPath)}
                    className="px-3 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                    <ArrowLeft size={14} /> {isBn ? 'তালিকায় ফিরুন' : 'Back to List'}
                </button>
                <div
                    className="p-4 rounded border text-sm"
                    style={{
                        backgroundColor: 'var(--danger-bg, rgba(220,38,38,0.1))',
                        borderColor: 'var(--danger-border, rgba(220,38,38,0.35))',
                        color: 'var(--danger, #b91c1c)',
                    }}
                >
                    {error}
                </div>
            </div>
        );
    }

    const VerdictIcon = verdictStyle.Icon;

    return (
        <div className="w-full p-2.5 sm:p-3 space-y-3">
            {/* TOP HEADER + DIRECT ACTIONS */}
            <div className="rounded border border-[var(--border)] bg-[var(--bg-card)] p-3 space-y-2.5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                        <button
                            type="button"
                            onClick={() => navigate(backPath)}
                            className="p-2 rounded border border-[var(--border)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] shrink-0 cursor-pointer print:hidden"
                            title={isBn ? 'তালিকায় ফিরুন' : 'Back to List'}
                        >
                            <ArrowLeft size={15} />
                        </button>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight break-words">
                                    {party?.name}
                                </h1>
                                <StatusBadge status={party?.status} kind={kind} isBn={isBn} />
                            </div>
                            <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5">
                                {party?.contact_person && <span>{party.contact_person}</span>}
                                {party?.phone && <span>• {party.phone}</span>}
                                {party?.depot_name && <span>• {party.depot_name}</span>}
                            </div>
                        </div>
                    </div>

                    {/* Quick Action Buttons */}
                    <div className="flex flex-wrap items-center gap-1.5 print:hidden">
                        {party?.phone && (
                            <a
                                href={`tel:${party.phone}`}
                                className="h-8 px-3 rounded border border-[var(--border)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                                <Phone size={13} /> {isBn ? 'কল করুন' : 'Call'}
                            </a>
                        )}
                        {canCollectOrPay && (
                            <button
                                type="button"
                                onClick={() => navigate(isCustomer ? '/customer-accounts' : '/supplier-accounts')}
                                className="h-8 px-3 rounded text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer bg-green-600 hover:bg-green-700"
                            >
                                <Wallet size={13} />
                                {isCustomer ? (isBn ? 'টাকা আদায়' : 'Collect') : (isBn ? 'পেমেন্ট' : 'Pay')}
                            </button>
                        )}
                        {canNewInvoice && (
                            <button
                                type="button"
                                onClick={() => navigate(isCustomer ? '/sale-create' : '/purchase-create')}
                                className="h-8 px-3 rounded text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                style={{ backgroundColor: 'var(--primary)' }}
                            >
                                <ShoppingBag size={13} />
                                {isCustomer ? (isBn ? 'নতুন সেল' : 'New Sale') : (isBn ? 'নতুন পারচেজ' : 'New Purchase')}
                            </button>
                        )}
                        {canLedger && (
                            <button
                                type="button"
                                onClick={() => navigate('/ledger')}
                                className="h-8 px-3 rounded border border-[var(--border)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                                <FileText size={13} /> {isBn ? 'লেজার' : 'Ledger'}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="h-8 px-2.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            title={isBn ? 'প্রিন্ট' : 'Print'}
                        >
                            <Printer size={13} />
                        </button>
                    </div>
                </div>

                {/* 1-LINE PLAIN LANGUAGE VERDICT BOX */}
                {verdict && (
                    <div
                        className="rounded border px-3 py-2 flex items-start sm:items-center gap-2 text-xs sm:text-sm font-medium"
                        style={{
                            backgroundColor: verdictStyle.bg,
                            borderColor: verdictStyle.border,
                            color: verdictStyle.color,
                        }}
                    >
                        <VerdictIcon size={16} className="shrink-0 mt-0.5 sm:mt-0" />
                        <span>{isBn ? verdict.message_bn : verdict.message_en}</span>
                    </div>
                )}
            </div>

            {/* PERIOD SWITCHER */}
            <div className="rounded border border-[var(--border)] bg-[var(--bg-card)] p-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 print:hidden">
                <div className="flex flex-wrap items-center gap-1.5">
                    {periodButtons.map((btn) => {
                        const active = period === btn.key;
                        return (
                            <button
                                key={btn.key}
                                type="button"
                                onClick={() => setPeriod(btn.key)}
                                className="px-3 py-1.5 rounded text-xs font-semibold border transition cursor-pointer"
                                style={{
                                    backgroundColor: active ? 'var(--primary)' : 'var(--bg-subtle)',
                                    borderColor: active ? 'var(--primary)' : 'var(--border)',
                                    color: active ? '#ffffff' : 'var(--text-secondary)',
                                }}
                            >
                                {btn.label}
                            </button>
                        );
                    })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {period === 'custom' && (
                        <>
                            <div className="flex items-center gap-1 text-xs">
                                <Calendar size={13} className="text-[var(--text-muted)]" />
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="h-8 px-2 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-xs text-[var(--text-primary)]"
                                />
                                <span className="text-[var(--text-muted)]">→</span>
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="h-8 px-2 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-xs text-[var(--text-primary)]"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={fetchDetail}
                                className="h-8 px-3 rounded text-white text-xs font-semibold cursor-pointer"
                                style={{ backgroundColor: 'var(--primary)' }}
                            >
                                {isBn ? 'দেখুন' : 'Apply'}
                            </button>
                        </>
                    )}
                    {period !== 'custom' && (
                        <span className="text-xs text-[var(--text-muted)] tabular-nums">
                            {data?.period?.start_date} → {data?.period?.end_date}
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={fetchDetail}
                        disabled={loading}
                        className="p-1.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
                        title={isBn ? 'রিফ্রেশ' : 'Refresh'}
                    >
                        <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            {/* 4 SIMPLE KPI CARDS */}
            <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
                <div className="rounded border border-[var(--border)] bg-[var(--bg-card)] p-3 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-[var(--text-muted)]">
                            {isCustomer ? (isBn ? 'মোট বিক্রি (নিট)' : 'Net Sales') : (isBn ? 'মোট কেনা (নিট)' : 'Net Purchase')}
                        </span>
                        <TrendingUp size={15} style={{ color: 'var(--primary)' }} />
                    </div>
                    <div className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tabular-nums break-words">
                        {tk}{fmtMoney(kpis.net, isBn)}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-1">
                        {isBn
                            ? `ফেরত ${tk}${fmtCompact(kpis.return_amt, isBn)} (${fmtNum(kpis.return_rate_pct, isBn)}%)`
                            : `Returns ${tk}${fmtCompact(kpis.return_amt, isBn)} (${fmtNum(kpis.return_rate_pct, isBn)}%)`}
                    </div>
                </div>

                <div className="rounded border border-[var(--border)] bg-[var(--bg-card)] p-3 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-[var(--text-muted)]">
                            {isCustomer ? (isBn ? 'মোট আদায় (ক্যাশ/ব্যাংক)' : 'Collected (Real Cash)') : (isBn ? 'মোট পরিশোধ (ক্যাশ/ব্যাংক)' : 'Paid (Real Cash)')}
                        </span>
                        <CheckCircle2 size={15} style={{ color: 'var(--success)' }} />
                    </div>
                    <div className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tabular-nums break-words">
                        {tk}{fmtMoney(kpis.real_paid, isBn)}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-1">
                        {kpis.ratio_note === 'old_due_recovery'
                            ? (isBn ? 'পুরনো বাকি আদায়/পরিশোধ' : 'Old balance recovery')
                            : kpis.ratio_pct !== null && kpis.ratio_pct !== undefined
                                ? (isBn
                                    ? `${fmtNum(kpis.ratio_pct, isBn)}% • ছাড়/গিফট ${tk}${fmtCompact(kpis.discount_adj, isBn)}`
                                    : `${fmtNum(kpis.ratio_pct, isBn)}% • Disc/Gift ${tk}${fmtCompact(kpis.discount_adj, isBn)}`)
                                : (isBn ? 'এই সময়ে কোনো লেনদেন নেই' : 'No activity')}
                    </div>
                </div>

                <div className="rounded border border-[var(--border)] bg-[var(--bg-card)] p-3 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-[var(--text-muted)]">
                            {(kpis.closing_due || 0) < -0.01
                                ? (isBn ? 'অগ্রিম জমা আছে' : 'Advance Balance')
                                : (isBn ? 'এখন বাকি আছে' : 'Current Closing Due')}
                        </span>
                        <Wallet size={15} style={{ color: 'var(--primary)' }} />
                    </div>
                    <div className="text-lg sm:text-xl font-bold tabular-nums break-words" style={{ color: (kpis.closing_due || 0) < -0.01 ? 'var(--success)' : 'var(--text-primary)' }}>
                        {tk}{fmtMoney(Math.abs(kpis.closing_due || 0), isBn)}
                    </div>
                    <div className="text-[11px] mt-1 tabular-nums" style={{ color: (kpis.due_change || 0) > 0 ? 'var(--danger, #b91c1c)' : 'var(--success, #15803d)' }}>
                        {isBn
                            ? `শুরুর চেয়ে ${(kpis.due_change || 0) > 0 ? '↑ বেড়েছে' : (kpis.due_change || 0) < 0 ? '↓ কমেছে' : 'অপরিবর্তিত'} ${tk}${fmtCompact(Math.abs(kpis.due_change || 0), isBn)}`
                            : `${(kpis.due_change || 0) > 0 ? '↑ Up' : (kpis.due_change || 0) < 0 ? '↓ Down' : 'Flat'} ${tk}${fmtCompact(Math.abs(kpis.due_change || 0), isBn)} vs start`}
                    </div>
                </div>

                <div className="rounded border border-[var(--border)] bg-[var(--bg-card)] p-3 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-[var(--text-muted)]">
                            {isCustomer ? (isBn ? 'টাকা ফেরার গতি' : 'Collection Speed') : (isBn ? 'পরিশোধের গতি' : 'Payment Speed')}
                        </span>
                        <Clock size={15} style={{ color: 'var(--warning)' }} />
                    </div>
                    <div className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tabular-nums">
                        {kpis.speed_days !== null && kpis.speed_days !== undefined
                            ? (isBn ? `গড়ে ${fmtNum(kpis.speed_days, isBn)} দিন` : `Avg ${fmtNum(kpis.speed_days, isBn)} days`)
                            : (isBn ? 'হিসাব হয়নি' : 'N/A')}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-1">
                        {kpis.speed_delta_days !== null && kpis.speed_delta_days !== undefined
                            ? (kpis.speed_delta_days > 0
                                ? (isBn ? `আগের চেয়ে ${fmtNum(kpis.speed_delta_days, isBn)} দিন ধীর` : `${fmtNum(kpis.speed_delta_days, isBn)}d slower vs prev`)
                                : kpis.speed_delta_days < 0
                                    ? (isBn ? `আগের চেয়ে ${fmtNum(Math.abs(kpis.speed_delta_days), isBn)} দিন দ্রুত` : `${fmtNum(Math.abs(kpis.speed_delta_days), isBn)}d faster vs prev`)
                                    : (isBn ? 'আগের সময়ের সমান গতি' : 'Same pace as previous'))
                            : (party?.days_since_payment !== null && party?.days_since_payment !== undefined
                                ? (isBn ? `শেষ টাকা ${party.days_since_payment} দিন আগে` : `Last pay ${party.days_since_payment}d ago`)
                                : (isBn ? 'ক্যাশ/ব্যাংক পেমেন্ট নেই' : 'No cash/bank payment yet'))}
                    </div>
                </div>
            </div>

            {/* QUICK RHYTHM & PAYMENT METHOD STRIP */}
            <div className="rounded border border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                <span className="text-[var(--text-secondary)]">
                    <strong className="text-[var(--text-primary)]">{kpis.invoice_count || 0}</strong>{' '}
                    {isBn ? 'টি ইনভয়েস' : 'invoices'}
                    {kpis.avg_invoice_gap_days !== null && kpis.avg_invoice_gap_days !== undefined && (
                        <span className="text-[var(--text-muted)]">
                            {' '}({isBn ? `গড়ে ${fmtNum(kpis.avg_invoice_gap_days, isBn)} দিন পরপর` : `every ${fmtNum(kpis.avg_invoice_gap_days, isBn)}d`})
                        </span>
                    )}
                </span>
                <span className="text-[var(--border)]">|</span>
                <span className="text-[var(--text-secondary)]">
                    <strong className="text-[var(--text-primary)]">{kpis.payment_count || 0}</strong>{' '}
                    {isBn ? 'বার টাকা জমা/পে' : 'payments'}
                    {kpis.avg_payment_gap_days !== null && kpis.avg_payment_gap_days !== undefined && (
                        <span className="text-[var(--text-muted)]">
                            {' '}({isBn ? `গড়ে ${fmtNum(kpis.avg_payment_gap_days, isBn)} দিন পরপর` : `every ${fmtNum(kpis.avg_payment_gap_days, isBn)}d`})
                        </span>
                    )}
                </span>
                {(data?.payment_methods || []).length > 0 && (
                    <>
                        <span className="text-[var(--border)]">|</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {data.payment_methods.map((m) => (
                                <span
                                    key={m.method}
                                    className="px-2 py-0.5 rounded-full border text-[10.5px] font-medium tabular-nums"
                                    style={{
                                        backgroundColor: m.is_non_cash ? 'var(--warning-bg, rgba(217,119,6,0.1))' : 'var(--bg-subtle)',
                                        borderColor: m.is_non_cash ? 'var(--warning-border, rgba(217,119,6,0.3))' : 'var(--border)',
                                        color: m.is_non_cash ? 'var(--warning, #b45309)' : 'var(--text-secondary)',
                                    }}
                                >
                                    {getMethodLabel(m.method, isBn)}: {tk}{fmtCompact(m.total, isBn)}
                                </span>
                            ))}
                        </div>
                    </>
                )}
            </div>

            {/* 2 CHARTS */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                <div className="rounded border border-[var(--border)] bg-[var(--bg-card)] p-3">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--text-primary)] mb-2">
                        <BarChart3 size={15} style={{ color: 'var(--primary)' }} />
                        <span>
                            {isCustomer
                                ? (isBn ? 'বিক্রি বনাম আদায়' : 'Sales vs Collection')
                                : (isBn ? 'কেনা বনাম পরিশোধ' : 'Purchase vs Payment')}
                        </span>
                    </div>
                    <div className="w-full h-[220px] sm:h-[250px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartRows} margin={{ top: 8, right: 10, left: 0, bottom: 4 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                                <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} />
                                <YAxis tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} tickFormatter={(v) => fmtCompact(v, isBn)} width={56} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)', fontSize: 12 }}
                                    labelStyle={{ color: 'var(--text-primary)', fontWeight: 600 }}
                                    itemStyle={{ color: 'var(--text-primary)' }}
                                    formatter={(val) => `${tk}${fmtMoney(val, isBn)}`}
                                />
                                <Legend wrapperStyle={{ fontSize: 11.5 }} />
                                <Bar
                                    dataKey="volume"
                                    name={isCustomer ? (isBn ? 'নিট বিক্রি' : 'Net Sale') : (isBn ? 'নিট কেনা' : 'Net Purchase')}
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

                <div className="rounded border border-[var(--border)] bg-[var(--bg-card)] p-3">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--text-primary)] mb-2">
                        <LineChartIcon size={15} style={{ color: 'var(--danger)' }} />
                        <span>{isBn ? 'বাকি ও গতির পরিবর্তন' : 'Closing Due Trend'}</span>
                    </div>
                    <div className="w-full h-[220px] sm:h-[250px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartRows} margin={{ top: 8, right: 10, left: 0, bottom: 4 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                                <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} />
                                <YAxis tick={{ fontSize: 10.5, fill: 'var(--text-muted)' }} tickFormatter={(v) => fmtCompact(v, isBn)} width={56} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--text-primary)', fontSize: 12 }}
                                    labelStyle={{ color: 'var(--text-primary)', fontWeight: 600 }}
                                    itemStyle={{ color: 'var(--text-primary)' }}
                                    formatter={(val) => `${tk}${fmtMoney(val, isBn)}`}
                                />
                                <Legend wrapperStyle={{ fontSize: 11.5 }} />
                                <Line
                                    type="monotone"
                                    dataKey="closing_due"
                                    name={isBn ? 'পিরিয়ড শেষে বাকি' : 'Closing Due'}
                                    stroke="#dc2626"
                                    strokeWidth={2}
                                    dot={{ r: 3 }}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* BOTTOM 3 CLEAN TABS */}
            <div className="rounded border border-[var(--border)] bg-[var(--bg-card)] overflow-hidden">
                <div className="px-2.5 pt-2 border-b border-[var(--border)] flex flex-wrap items-center gap-1 print:hidden">
                    {[
                        { key: 'breakdown', label: isBn ? 'সময়ভিত্তিক হিসাব' : 'Period Breakdown', Icon: Calendar },
                        { key: 'history', label: isBn ? 'ইনভয়েস ও পেমেন্ট' : 'Invoices & Payments', Icon: Receipt },
                        { key: 'products', label: isBn ? 'বেশি চলা পণ্য' : 'Top Products', Icon: Package },
                    ].map((tab) => {
                        const active = activeTab === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setActiveTab(tab.key)}
                                className="px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 border-b-2 transition cursor-pointer"
                                style={{
                                    borderColor: active ? 'var(--primary)' : 'transparent',
                                    color: active ? 'var(--primary)' : 'var(--text-secondary)',
                                }}
                            >
                                <tab.Icon size={13} /> {tab.label}
                            </button>
                        );
                    })}
                </div>

                {/* TAB 1: PERIOD BREAKDOWN */}
                {activeTab === 'breakdown' && (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border)]">
                                    <th className="py-2 px-3 text-left font-semibold">{isBn ? 'সময়' : 'Period'}</th>
                                    <th className="py-2 px-2.5 text-right font-semibold">{isCustomer ? (isBn ? 'বিক্রি' : 'Gross') : (isBn ? 'কেনা' : 'Gross')}</th>
                                    <th className="py-2 px-2.5 text-right font-semibold">{isBn ? 'ফেরত' : 'Return'}</th>
                                    <th className="py-2 px-2.5 text-right font-semibold">{isCustomer ? (isBn ? 'আদায়' : 'Collected') : (isBn ? 'পরিশোধ' : 'Paid')}</th>
                                    <th className="py-2 px-2.5 text-right font-semibold">{isBn ? 'ছাড়/গিফট' : 'Disc/Gift'}</th>
                                    <th className="py-2 px-2.5 text-right font-semibold">{isBn ? 'বাকি' : 'Closing Due'}</th>
                                    <th className="py-2 px-2.5 text-center font-semibold">{isBn ? 'গড়ে দিন' : 'Speed'}</th>
                                    <th className="py-2 px-2.5 text-center font-semibold">{isBn ? 'অবস্থা' : 'Status'}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border-subtle)]">
                                {(data?.buckets || []).map((b) => (
                                    <tr key={b.key} className="hover:bg-[var(--bg-hover)]">
                                        <td className="py-2 px-3 font-medium text-[var(--text-primary)] whitespace-nowrap">
                                            {isBn ? b.label_bn : b.label_en}
                                        </td>
                                        <td className="py-2 px-2.5 text-right tabular-nums">{tk}{fmtMoney(b.gross, isBn)}</td>
                                        <td className="py-2 px-2.5 text-right tabular-nums" style={{ color: 'var(--danger)' }}>
                                            {b.return_amt > 0 ? `${tk}${fmtMoney(b.return_amt, isBn)}` : '—'}
                                        </td>
                                        <td className="py-2 px-2.5 text-right tabular-nums" style={{ color: 'var(--success)' }}>
                                            <div>{tk}{fmtMoney(b.real_paid, isBn)}</div>
                                            {b.ratio_note === 'old_due_recovery' ? (
                                                <div className="text-[10px] text-[var(--text-muted)]">{isBn ? 'পুরনো বাকি' : 'Old due'}</div>
                                            ) : b.ratio_pct !== null && (
                                                <div className="text-[10px] text-[var(--text-muted)]">{fmtNum(b.ratio_pct, isBn)}%</div>
                                            )}
                                        </td>
                                        <td className="py-2 px-2.5 text-right tabular-nums text-[var(--text-muted)]">
                                            {b.discount_adj > 0 ? `${tk}${fmtMoney(b.discount_adj, isBn)}` : '—'}
                                        </td>
                                        <td className="py-2 px-2.5 text-right tabular-nums font-semibold" style={{ color: b.closing_due < -0.01 ? 'var(--success)' : 'var(--text-primary)' }}>
                                            {b.closing_due < -0.01
                                                ? (isBn ? `অগ্রিম ${tk}${fmtMoney(Math.abs(b.closing_due), isBn)}` : `Adv ${tk}${fmtMoney(Math.abs(b.closing_due), isBn)}`)
                                                : `${tk}${fmtMoney(b.closing_due, isBn)}`}
                                        </td>
                                        <td className="py-2 px-2.5 text-center tabular-nums whitespace-nowrap">
                                            {b.speed_days !== null && b.speed_days !== undefined
                                                ? (isBn ? `${fmtNum(b.speed_days, isBn)} দিন` : `${fmtNum(b.speed_days, isBn)}d`)
                                                : '—'}
                                        </td>
                                        <td className="py-2 px-2.5 text-center">
                                            <StatusBadge status={b.status} kind={kind} isBn={isBn} compact />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* TAB 2: INVOICES & PAYMENTS */}
                {activeTab === 'history' && (
                    <div className="p-2.5 space-y-2.5">
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setHistorySub('invoices')}
                                className="px-3 py-1 rounded text-xs font-semibold border cursor-pointer"
                                style={{
                                    backgroundColor: historySub === 'invoices' ? 'var(--primary)' : 'var(--bg-subtle)',
                                    borderColor: historySub === 'invoices' ? 'var(--primary)' : 'var(--border)',
                                    color: historySub === 'invoices' ? '#fff' : 'var(--text-secondary)',
                                }}
                            >
                                {isBn ? 'ইনভয়েস ও ফেরত' : 'Invoices & Returns'} ({(data?.recent_invoices || []).length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setHistorySub('payments')}
                                className="px-3 py-1 rounded text-xs font-semibold border cursor-pointer"
                                style={{
                                    backgroundColor: historySub === 'payments' ? 'var(--primary)' : 'var(--bg-subtle)',
                                    borderColor: historySub === 'payments' ? 'var(--primary)' : 'var(--border)',
                                    color: historySub === 'payments' ? '#fff' : 'var(--text-secondary)',
                                }}
                            >
                                {isBn ? 'পেমেন্ট / ছাড়' : 'Payments / Disc'} ({(data?.recent_payments || []).length})
                            </button>
                        </div>

                        {historySub === 'invoices' ? (
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border)]">
                                            <th className="py-2 px-2.5 text-left font-semibold">{isBn ? 'তারিখ' : 'Date'}</th>
                                            <th className="py-2 px-2.5 text-left font-semibold">{isBn ? 'চালান নং' : 'Ref No.'}</th>
                                            <th className="py-2 px-2.5 text-center font-semibold">{isBn ? 'ধরন' : 'Type'}</th>
                                            <th className="py-2 px-2.5 text-right font-semibold">{isBn ? 'মোট' : 'Total'}</th>
                                            <th className="py-2 px-2.5 text-right font-semibold">{isBn ? 'নগদ জমা' : 'Paid'}</th>
                                            <th className="py-2 px-2.5 text-right font-semibold">{isBn ? 'বাকি' : 'Due'}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--border-subtle)]">
                                        {(data?.recent_invoices || []).length === 0 ? (
                                            <tr><td colSpan={6} className="py-5 text-center text-[var(--text-muted)]">{isBn ? 'কোনো ইনভয়েস নেই।' : 'No invoices found.'}</td></tr>
                                        ) : (
                                            data.recent_invoices.map((inv) => (
                                                <tr key={`${inv.kind}-${inv.id}`} className="hover:bg-[var(--bg-hover)]">
                                                    <td className="py-2 px-2.5 whitespace-nowrap tabular-nums">{inv.date}</td>
                                                    <td className="py-2 px-2.5 font-medium text-[var(--text-primary)]">{inv.ref_no}</td>
                                                    <td className="py-2 px-2.5 text-center">
                                                        <span
                                                            className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold border"
                                                            style={inv.kind === 'return'
                                                                ? { backgroundColor: 'var(--danger-bg, rgba(220,38,38,0.12))', borderColor: 'var(--danger-border, rgba(220,38,38,0.3))', color: 'var(--danger)' }
                                                                : { backgroundColor: 'var(--primary-soft)', borderColor: 'var(--border)', color: 'var(--primary)' }}
                                                        >
                                                            {inv.kind === 'return' ? (isBn ? 'ফেরত' : 'Return') : isCustomer ? (isBn ? 'বিক্রি' : 'Sale') : (isBn ? 'কেনা' : 'Purchase')}
                                                        </span>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-right tabular-nums">{tk}{fmtMoney(inv.total_amount, isBn)}</td>
                                                    <td className="py-2 px-2.5 text-right tabular-nums" style={{ color: 'var(--success)' }}>{tk}{fmtMoney(inv.paid_amount, isBn)}</td>
                                                    <td className="py-2 px-2.5 text-right tabular-nums font-semibold">{tk}{fmtMoney(inv.due_amount, isBn)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border)]">
                                            <th className="py-2 px-2.5 text-left font-semibold">{isBn ? 'তারিখ' : 'Date'}</th>
                                            <th className="py-2 px-2.5 text-center font-semibold">{isBn ? 'ধরন' : 'Type'}</th>
                                            <th className="py-2 px-2.5 text-center font-semibold">{isBn ? 'মাধ্যম' : 'Method'}</th>
                                            <th className="py-2 px-2.5 text-right font-semibold">{isBn ? 'টাকা' : 'Amount'}</th>
                                            <th className="py-2 px-2.5 text-left font-semibold">{isBn ? 'নোট' : 'Note'}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--border-subtle)]">
                                        {(data?.recent_payments || []).length === 0 ? (
                                            <tr><td colSpan={5} className="py-5 text-center text-[var(--text-muted)]">{isBn ? 'কোনো পেমেন্ট নেই।' : 'No payments found.'}</td></tr>
                                        ) : (
                                            data.recent_payments.map((p) => (
                                                <tr key={p.id} className="hover:bg-[var(--bg-hover)]">
                                                    <td className="py-2 px-2.5 whitespace-nowrap tabular-nums">{p.date}</td>
                                                    <td className="py-2 px-2.5 text-center">
                                                        <span
                                                            className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold border"
                                                            style={p.is_non_cash
                                                                ? { backgroundColor: 'var(--warning-bg, rgba(217,119,6,0.12))', borderColor: 'var(--warning-border, rgba(217,119,6,0.3))', color: 'var(--warning)' }
                                                                : { backgroundColor: 'var(--success-bg, rgba(22,163,74,0.12))', borderColor: 'var(--success-border, rgba(22,163,74,0.3))', color: 'var(--success)' }}
                                                        >
                                                            {p.transaction_type === 'adjustment'
                                                                ? (isBn ? 'অ্যাডজাস্টমেন্ট' : 'Adjustment')
                                                                : p.is_non_cash
                                                                    ? (isBn ? 'ছাড়/গিফট' : 'Non-Cash')
                                                                    : (isBn ? 'আসল টাকা' : 'Cash/Bank')}
                                                        </span>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-center">{getMethodLabel(p.payment_method, isBn)}</td>
                                                    <td className="py-2 px-2.5 text-right tabular-nums font-semibold">{tk}{fmtMoney(p.amount, isBn)}</td>
                                                    <td className="py-2 px-2.5 text-[var(--text-muted)]">{p.note || '—'}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 3: TOP PRODUCTS */}
                {activeTab === 'products' && (
                    <div className="p-2.5 space-y-2">
                        {isCustomer && hasPermission('reports.customer_product') && (
                            <div className="flex justify-end">
                                <button
                                    type="button"
                                    onClick={() => navigate('/sales-purchase-analysis')}
                                    className="px-3 py-1.5 rounded border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                    style={{
                                        backgroundColor: 'var(--primary-soft)',
                                        borderColor: 'var(--primary)',
                                        color: 'var(--primary)',
                                    }}
                                >
                                    <FileText size={13} />
                                    {isBn ? 'প্রোডাক্ট ভিত্তিক PDF রিপোর্ট' : 'Open Product PDF Report'}
                                </button>
                            </div>
                        )}
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border)]">
                                        <th className="py-2 px-3 text-left font-semibold">{isBn ? 'পণ্য' : 'Product'}</th>
                                        <th className="py-2 px-2.5 text-right font-semibold">{isBn ? 'পরিমাণ (কার্টন)' : 'Qty (Ctn)'}</th>
                                        <th className="py-2 px-2.5 text-right font-semibold">{isBn ? 'পরিমাণ (পিস)' : 'Qty (Pcs)'}</th>
                                        <th className="py-2 px-2.5 text-right font-semibold">{isBn ? 'ফেরত' : 'Return'}</th>
                                        <th className="py-2 px-3 text-right font-semibold">{isBn ? 'নিট মূল্য' : 'Net Value'}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--border-subtle)]">
                                    {(data?.top_products || []).length === 0 ? (
                                        <tr><td colSpan={5} className="py-5 text-center text-[var(--text-muted)]">{isBn ? 'কোনো পণ্যের লেনদেন নেই।' : 'No product movement in this period.'}</td></tr>
                                    ) : (
                                        data.top_products.map((pr) => (
                                            <tr key={pr.product_id} className="hover:bg-[var(--bg-hover)]">
                                                <td className="py-2 px-3">
                                                    <div className="font-semibold text-[var(--text-primary)]">{pr.name}</div>
                                                    <div className="text-[10.5px] text-[var(--text-muted)]">{pr.code}</div>
                                                </td>
                                                <td className="py-2 px-2.5 text-right tabular-nums">{fmtNum(pr.qty_ctn, isBn)}</td>
                                                <td className="py-2 px-2.5 text-right tabular-nums">{fmtNum(pr.qty_pcs, isBn)}</td>
                                                <td className="py-2 px-2.5 text-right tabular-nums" style={{ color: 'var(--danger)' }}>
                                                    {pr.return_amount > 0 ? `${tk}${fmtMoney(pr.return_amount, isBn)}` : '—'}
                                                </td>
                                                <td className="py-2 px-3 text-right tabular-nums font-semibold">{tk}{fmtMoney(pr.net_amount, isBn)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PartyPerformanceView;
