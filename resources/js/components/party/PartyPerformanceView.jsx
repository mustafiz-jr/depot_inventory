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
    User,
    Building2,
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
import BalanceBadge from '../BalanceBadge';
import Swal from 'sweetalert2';
import { sanitizePhone } from '../../utils/security';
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
    const buckets = data?.buckets || [];
    const recentInvoices = data?.recent_invoices || [];
    const recentPayments = data?.recent_payments || [];
    const topProducts = data?.top_products || [];
    const paymentMethods = data?.payment_methods || [];

    const verdictStyle = useMemo(() => {
        const tone = verdict?.tone || 'gray';
        if (tone === 'green') {
            return {
                bg: 'var(--success-bg)',
                border: 'var(--success-border)',
                color: 'var(--success)',
                Icon: CheckCircle2,
            };
        }
        if (tone === 'yellow') {
            return {
                bg: 'var(--warning-bg)',
                border: 'var(--warning-border)',
                color: 'var(--warning)',
                Icon: Clock,
            };
        }
        if (tone === 'red') {
            return {
                bg: 'var(--danger-bg)',
                border: 'var(--danger-border)',
                color: 'var(--danger)',
                Icon: AlertTriangle,
            };
        }
        return {
            bg: 'var(--bg-subtle)',
            border: 'var(--neu-bevel, var(--border))',
            color: 'var(--text-secondary)',
            Icon: Clock,
        };
    }, [verdict]);

    const chartRows = useMemo(() => {
        return buckets.map((b) => ({
            name: isBn ? b.label_bn : b.label_en,
            volume: b.net,
            paid: b.real_paid,
            closing_due: b.closing_due,
            speed_days: b.speed_days,
        }));
    }, [buckets, isBn]);

    const tooltipContentStyle = useMemo(
        () => ({
            backgroundColor: 'var(--neu-surface, var(--bg-card))',
            borderColor: 'var(--neu-bevel, var(--border))',
            borderRadius: '12px',
            boxShadow: 'var(--neu-shadow-md)',
            color: 'var(--text-primary)',
            fontSize: 12,
            padding: '8px 12px',
        }),
        []
    );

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

    const handleOpenLedgerModal = async () => {
        const today = new Date().toISOString().split('T')[0];
        const firstOfMonth = `${today.slice(0, 7)}-01`;
        const defaultStart = startDate || data?.period?.start_date || firstOfMonth;
        const defaultEnd = endDate || data?.period?.end_date || today;

        const result = await Swal.fire({
            width: 'min(390px, calc(100vw - 24px))',
            padding: '1.25rem 1.1rem',
            background: 'var(--neu-surface, var(--bg-card))',
            color: 'var(--text-primary)',
            title: isBn
                ? (isCustomer ? 'কাস্টমার লেজার' : 'সাপ্লায়ার লেজার')
                : (isCustomer ? 'Customer Ledger' : 'Supplier Ledger'),
            html: `
                <div style="text-align:left; display:flex; flex-direction:column; gap:12px; margin-top:4px;">
                    <div>
                        <label for="ledger-start-date" style="display:block; font-size:12px; font-weight:600; color:var(--text-secondary); margin-bottom:4px;">
                            ${isBn ? 'শুরুর তারিখ' : 'Start Date'}
                        </label>
                        <input id="ledger-start-date" type="date" value="${defaultStart}"
                            class="neu-well-inline"
                            style="width:100%; height:40px; padding:0 12px; border-radius:12px; border:1px solid var(--neu-bevel, var(--border)); color:var(--text-primary); font-size:13px; outline:none;" />
                    </div>
                    <div>
                        <label for="ledger-end-date" style="display:block; font-size:12px; font-weight:600; color:var(--text-secondary); margin-bottom:4px;">
                            ${isBn ? 'শেষ তারিখ' : 'End Date'}
                        </label>
                        <input id="ledger-end-date" type="date" value="${defaultEnd}"
                            class="neu-well-inline"
                            style="width:100%; height:40px; padding:0 12px; border-radius:12px; border:1px solid var(--neu-bevel, var(--border)); color:var(--text-primary); font-size:13px; outline:none;" />
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: isBn ? 'লেজার তৈরি করুন' : 'Generate Ledger',
            cancelButtonText: isBn ? 'বাতিল' : 'Cancel',
            confirmButtonColor: 'var(--primary)',
            cancelButtonColor: 'var(--danger)',
            focusConfirm: false,
            customClass: {
                popup: 'neu-swal-popup !rounded-[22px] !font-sans',
                title: 'neu-swal-title !text-sm sm:!text-base !font-bold !text-[var(--text-primary)]',
                actions: '!gap-2.5 !mt-3',
                confirmButton: 'neu-swal-btn neu-swal-confirm !rounded-xl !px-4 !py-2 !min-h-[38px] !text-xs !font-semibold !m-0',
                cancelButton: 'neu-swal-btn neu-swal-cancel !rounded-xl !px-4 !py-2 !min-h-[38px] !text-xs !font-semibold !m-0',
            },
            preConfirm: () => {
                const sDate = document.getElementById('ledger-start-date')?.value;
                const eDate = document.getElementById('ledger-end-date')?.value;
                if (!sDate || !eDate) {
                    Swal.showValidationMessage(isBn ? 'শুরু ও শেষ তারিখ নির্বাচন করুন।' : 'Please select both start and end dates.');
                    return false;
                }
                if (sDate > eDate) {
                    Swal.showValidationMessage(isBn ? 'শুরুর তারিখ শেষ তারিখের পরে হতে পারবে না।' : 'Start date cannot be after end date.');
                    return false;
                }
                return { start: sDate, end: eDate };
            },
        });

        if (!result.isConfirmed || !result.value) return;
        const { start, end } = result.value;
        const depotParam = party?.depot_id || localStorage.getItem('depot_id') || '';
        const query = new URLSearchParams({
            type: kind,
            id: String(id),
            start_date: start,
            end_date: end,
            ...(depotParam ? { depot_id: String(depotParam) } : {}),
        }).toString();
        navigate(`/ledger?${query}`);
    };

    if (loading && !data) {
        return (
            <div className="w-full p-2.5 sm:p-3">
                <div className="neu-card rounded-2xl p-10 flex flex-col items-center justify-center gap-3 text-center">
                    <div className="neu-icon-well w-11 h-11 rounded-xl flex items-center justify-center text-[var(--primary)]">
                        <RefreshCw size={18} className="animate-spin" />
                    </div>
                    <p className="text-sm font-medium text-[var(--text-muted)]">
                        {isBn ? 'সম্পূর্ণ রিপোর্ট তৈরি হচ্ছে...' : 'Loading 360° performance view...'}
                    </p>
                </div>
            </div>
        );
    }

    if (error && !data) {
        return (
            <div className="w-full p-2.5 sm:p-3 space-y-3">
                <button
                    type="button"
                    onClick={() => navigate(backPath)}
                    className="neu-btn h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--text-primary)] cursor-pointer"
                >
                    <ArrowLeft size={14} /> {isBn ? 'তালিকায় ফিরুন' : 'Back to List'}
                </button>
                <div
                    className="neu-card rounded-2xl p-4 border flex items-start gap-2.5 text-sm"
                    style={{
                        backgroundColor: 'var(--danger-bg)',
                        borderColor: 'var(--danger-border)',
                        color: 'var(--danger)',
                    }}
                >
                    <AlertTriangle size={17} className="shrink-0 mt-0.5" />
                    <span>{error}</span>
                </div>
            </div>
        );
    }

    const VerdictIcon = verdictStyle.Icon;

    return (
        <div className="neu-party-perf w-full p-2.5 sm:p-3 space-y-3">
            {/* TOP HEADER + DIRECT ACTIONS */}
            <div className="neu-card rounded-2xl p-3 sm:p-3.5 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => navigate(backPath)}
                            className="neu-btn w-9 h-9 rounded-xl inline-flex items-center justify-center text-[var(--text-primary)] shrink-0 cursor-pointer print:hidden"
                            title={isBn ? 'তালিকায় ফিরুন' : 'Back to List'}
                        >
                            <ArrowLeft size={15} />
                        </button>
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-base sm:text-lg lg:text-xl font-bold text-[var(--text-primary)] tracking-tight leading-tight break-words">
                                    {party?.name}
                                </h1>
                                <StatusBadge status={party?.status} kind={kind} isBn={isBn} />
                            </div>
                            <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                                {party?.contact_person && (
                                    <span className="inline-flex items-center gap-1">
                                        <User size={12} className="shrink-0 text-[var(--primary)]" />
                                        {party.contact_person}
                                    </span>
                                )}
                                {party?.phone && (
                                    <span className="inline-flex items-center gap-1 tabular-nums">
                                        <Phone size={12} className="shrink-0 text-[var(--primary)]" />
                                        {party.phone}
                                    </span>
                                )}
                                {party?.depot_name && (
                                    <span className="inline-flex items-center gap-1">
                                        <Building2 size={12} className="shrink-0 text-[var(--primary)]" />
                                        {party.depot_name}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Quick Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 print:hidden shrink-0">
                        {party?.phone && (
                            <a
                                href={`tel:${sanitizePhone(party.phone)}`}
                                className="neu-btn h-9 px-3 rounded-xl text-[var(--text-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                            >
                                <Phone size={13} /> {isBn ? 'কল করুন' : 'Call'}
                            </a>
                        )}
                        {canCollectOrPay && (
                            <button
                                type="button"
                                onClick={() => navigate(isCustomer ? '/customer-accounts' : '/supplier-accounts')}
                                className="neu-btn neu-btn--success h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                            >
                                <Wallet size={13} />
                                {isCustomer ? (isBn ? 'টাকা আদায়' : 'Collect') : (isBn ? 'পেমেন্ট' : 'Pay')}
                            </button>
                        )}
                        {canNewInvoice && (
                            <button
                                type="button"
                                onClick={() => navigate(isCustomer ? '/sale-create' : '/purchase-create')}
                                className="neu-btn-primary h-9 px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                            >
                                <ShoppingBag size={13} />
                                {isCustomer ? (isBn ? 'নতুন সেল' : 'New Sale') : (isBn ? 'নতুন পারচেজ' : 'New Purchase')}
                            </button>
                        )}
                        {canLedger && (
                            <button
                                type="button"
                                onClick={handleOpenLedgerModal}
                                className="neu-btn h-9 px-3 rounded-xl text-[var(--text-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                            >
                                <FileText size={13} /> {isBn ? 'লেজার' : 'Ledger'}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="neu-btn w-9 h-9 rounded-xl text-[var(--text-secondary)] inline-flex items-center justify-center shrink-0 cursor-pointer"
                            title={isBn ? 'প্রিন্ট' : 'Print'}
                        >
                            <Printer size={14} />
                        </button>
                    </div>
                </div>

                {/* 1-LINE PLAIN LANGUAGE VERDICT BOX */}
                {verdict && (
                    <div
                        className="rounded-xl border px-3.5 py-2.5 flex items-start sm:items-center gap-2.5 text-xs sm:text-[13px] font-medium"
                        style={{
                            backgroundColor: verdictStyle.bg,
                            borderColor: verdictStyle.border,
                            color: verdictStyle.color,
                            boxShadow: 'var(--neu-inset-sm)',
                        }}
                    >
                        <VerdictIcon size={16} className="shrink-0 mt-0.5 sm:mt-0" />
                        <span className="leading-snug">{isBn ? verdict.message_bn : verdict.message_en}</span>
                    </div>
                )}
            </div>

            {/* PERIOD SWITCHER */}
            <div className="neu-card rounded-2xl p-2.5 sm:p-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5 print:hidden">
                <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl max-w-full">
                    {periodButtons.map((btn) => {
                        const active = period === btn.key;
                        return (
                            <button
                                key={btn.key}
                                type="button"
                                onClick={() => setPeriod(btn.key)}
                                className={`neu-tab-btn px-3 py-1.5 min-h-[32px] rounded-lg text-xs font-semibold transition cursor-pointer ${
                                    active ? 'neu-tab-btn--active' : ''
                                }`}
                            >
                                {btn.label}
                            </button>
                        );
                    })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {period === 'custom' ? (
                        <>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                <Calendar size={14} className="text-[var(--primary)] shrink-0" />
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="neu-well-inline h-9 px-2.5 rounded-xl border border-[var(--neu-bevel)] text-xs text-[var(--text-primary)] outline-none"
                                />
                                <span className="text-[var(--text-muted)] font-semibold">→</span>
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="neu-well-inline h-9 px-2.5 rounded-xl border border-[var(--neu-bevel)] text-xs text-[var(--text-primary)] outline-none"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={fetchDetail}
                                className="neu-btn-primary h-9 px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center justify-center cursor-pointer"
                            >
                                {isBn ? 'দেখুন' : 'Apply'}
                            </button>
                        </>
                    ) : (
                        <span className="neu-well-inline h-9 px-3 rounded-xl border border-[var(--neu-bevel)] inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                            <Calendar size={13} className="text-[var(--primary)] shrink-0" />
                            <span>{data?.period?.start_date} → {data?.period?.end_date}</span>
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={fetchDetail}
                        disabled={loading}
                        className="neu-btn w-9 h-9 rounded-xl inline-flex items-center justify-center text-[var(--text-secondary)] shrink-0 cursor-pointer"
                        title={isBn ? 'রিফ্রেশ' : 'Refresh'}
                    >
                        <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            {/* 4 SIMPLE KPI CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <div className="neu-card rounded-2xl p-3.5 sm:p-4 min-w-0 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-muted)] leading-snug">
                            {isCustomer ? (isBn ? 'মোট বিক্রি (নিট)' : 'Net Sales') : (isBn ? 'মোট কেনা (নিট)' : 'Net Purchase')}
                        </span>
                        <div className="neu-icon-well w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ color: 'var(--primary)' }}>
                            <TrendingUp size={16} />
                        </div>
                    </div>
                    <div className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tabular-nums tracking-tight break-words">
                        {tk}{fmtMoney(kpis.net, isBn)}
                    </div>
                    <div className="pt-1.5 border-t border-[var(--border-subtle)] text-[11px] sm:text-xs font-medium text-[var(--text-muted)] tabular-nums">
                        {isBn
                            ? `ফেরত ${tk}${fmtCompact(kpis.return_amt, isBn)} (${fmtNum(kpis.return_rate_pct, isBn)}%)`
                            : `Returns ${tk}${fmtCompact(kpis.return_amt, isBn)} (${fmtNum(kpis.return_rate_pct, isBn)}%)`}
                    </div>
                </div>

                <div className="neu-card rounded-2xl p-3.5 sm:p-4 min-w-0 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-muted)] leading-snug">
                            {isCustomer ? (isBn ? 'মোট আদায় (ক্যাশ/ব্যাংক)' : 'Collected (Real Cash)') : (isBn ? 'মোট পরিশোধ (ক্যাশ/ব্যাংক)' : 'Paid (Real Cash)')}
                        </span>
                        <div className="neu-icon-well w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ color: 'var(--success)' }}>
                            <CheckCircle2 size={16} />
                        </div>
                    </div>
                    <div className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tabular-nums tracking-tight break-words">
                        {tk}{fmtMoney(kpis.real_paid, isBn)}
                    </div>
                    <div className="pt-1.5 border-t border-[var(--border-subtle)] text-[11px] sm:text-xs font-medium text-[var(--text-muted)] tabular-nums">
                        {kpis.ratio_note === 'old_due_recovery'
                            ? (isBn ? 'পুরনো বাকি আদায়/পরিশোধ' : 'Old balance recovery')
                            : kpis.ratio_pct !== null && kpis.ratio_pct !== undefined
                                ? (isBn
                                    ? `${fmtNum(kpis.ratio_pct, isBn)}% • ছাড়/গিফট ${tk}${fmtCompact(kpis.discount_adj, isBn)}`
                                    : `${fmtNum(kpis.ratio_pct, isBn)}% • Disc/Gift ${tk}${fmtCompact(kpis.discount_adj, isBn)}`)
                                : (isBn ? 'এই সময়ে কোনো লেনদেন নেই' : 'No activity')}
                    </div>
                </div>

                <div className="neu-card rounded-2xl p-3.5 sm:p-4 min-w-0 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-muted)] leading-snug">
                            {(kpis.closing_due || 0) < -0.01
                                ? (isBn ? 'অগ্রিম জমা আছে' : 'Advance Balance')
                                : (isBn ? 'এখন বাকি আছে' : 'Current Closing Due')}
                        </span>
                        <div
                            className="neu-icon-well w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                            style={{ color: (kpis.closing_due || 0) < -0.01 ? 'var(--success)' : 'var(--primary)' }}
                        >
                            <Wallet size={16} />
                        </div>
                    </div>
                    <div className="mt-1">
                        <BalanceBadge
                            entity={isCustomer ? 'customer' : 'supplier'}
                            value={isCustomer ? (kpis.closing_due || 0) : -(kpis.closing_due || 0)}
                            isBn={isBn}
                            showAmount
                            compact
                        />
                    </div>
                    <div
                        className="pt-1.5 border-t border-[var(--border-subtle)] text-[11px] sm:text-xs font-medium tabular-nums"
                        style={{ color: (kpis.due_change || 0) > 0 ? 'var(--danger)' : 'var(--success)' }}
                    >
                        {isBn
                            ? `শুরুর চেয়ে ${(kpis.due_change || 0) > 0 ? '↑ বেড়েছে' : (kpis.due_change || 0) < 0 ? '↓ কমেছে' : 'অপরিবর্তিত'} ${tk}${fmtCompact(Math.abs(kpis.due_change || 0), isBn)}`
                            : `${(kpis.due_change || 0) > 0 ? '↑ Up' : (kpis.due_change || 0) < 0 ? '↓ Down' : 'Flat'} ${tk}${fmtCompact(Math.abs(kpis.due_change || 0), isBn)} vs start`}
                    </div>
                </div>

                <div className="neu-card rounded-2xl p-3.5 sm:p-4 min-w-0 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-muted)] leading-snug">
                            {isCustomer ? (isBn ? 'টাকা ফেরার গতি' : 'Collection Speed') : (isBn ? 'পরিশোধের গতি' : 'Payment Speed')}
                        </span>
                        <div className="neu-icon-well w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ color: 'var(--warning)' }}>
                            <Clock size={16} />
                        </div>
                    </div>
                    <div className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tabular-nums tracking-tight">
                        {kpis.speed_days !== null && kpis.speed_days !== undefined
                            ? (isBn ? `গড়ে ${fmtNum(kpis.speed_days, isBn)} দিন` : `Avg ${fmtNum(kpis.speed_days, isBn)} days`)
                            : (isBn ? 'হিসাব হয়নি' : 'N/A')}
                    </div>
                    <div className="pt-1.5 border-t border-[var(--border-subtle)] text-[11px] sm:text-xs font-medium text-[var(--text-muted)] tabular-nums">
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
            <div className="neu-card rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="neu-well-inline px-3 py-1.5 rounded-xl border border-[var(--neu-bevel)] inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <Receipt size={13} className="text-[var(--primary)] shrink-0" />
                        <strong className="text-[var(--text-primary)] tabular-nums">{kpis.invoice_count || 0}</strong>
                        <span>{isBn ? 'টি ইনভয়েস' : 'invoices'}</span>
                        {kpis.avg_invoice_gap_days !== null && kpis.avg_invoice_gap_days !== undefined && (
                            <span className="text-[var(--text-muted)] tabular-nums">
                                ({isBn ? `গড়ে ${fmtNum(kpis.avg_invoice_gap_days, isBn)} দিন পরপর` : `every ${fmtNum(kpis.avg_invoice_gap_days, isBn)}d`})
                            </span>
                        )}
                    </span>

                    <span className="neu-well-inline px-3 py-1.5 rounded-xl border border-[var(--neu-bevel)] inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <Wallet size={13} className="text-[var(--success)] shrink-0" />
                        <strong className="text-[var(--text-primary)] tabular-nums">{kpis.payment_count || 0}</strong>
                        <span>{isBn ? 'বার টাকা জমা/পে' : 'payments'}</span>
                        {kpis.avg_payment_gap_days !== null && kpis.avg_payment_gap_days !== undefined && (
                            <span className="text-[var(--text-muted)] tabular-nums">
                                ({isBn ? `গড়ে ${fmtNum(kpis.avg_payment_gap_days, isBn)} দিন পরপর` : `every ${fmtNum(kpis.avg_payment_gap_days, isBn)}d`})
                            </span>
                        )}
                    </span>
                </div>

                {paymentMethods.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                        {paymentMethods.map((m) => (
                            <span
                                key={m.method}
                                className="px-2.5 py-1 rounded-full border text-[11px] font-semibold tabular-nums"
                                style={{
                                    backgroundColor: m.is_non_cash ? 'var(--warning-bg)' : 'var(--bg-subtle)',
                                    borderColor: m.is_non_cash ? 'var(--warning-border)' : 'var(--neu-bevel, var(--border))',
                                    color: m.is_non_cash ? 'var(--warning)' : 'var(--text-secondary)',
                                    boxShadow: 'var(--neu-shadow-xs)',
                                }}
                            >
                                {getMethodLabel(m.method, isBn)}: {tk}{fmtCompact(m.total, isBn)}
                            </span>
                        ))}
                    </div>
                )}
            </div>

            {/* 2 CHARTS */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="neu-card rounded-2xl overflow-hidden flex flex-col">
                    <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] flex items-center gap-2.5">
                        <div className="neu-icon-well w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ color: 'var(--primary)' }}>
                            <BarChart3 size={15} />
                        </div>
                        <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                            {isCustomer
                                ? (isBn ? 'বিক্রি বনাম আদায়' : 'Sales vs Collection')
                                : (isBn ? 'কেনা বনাম পরিশোধ' : 'Purchase vs Payment')}
                        </span>
                    </div>
                    <div className="p-3 sm:p-3.5 flex-1">
                        {chartRows.length === 0 ? (
                            <div className="h-[230px] sm:h-[260px] flex items-center justify-center text-xs text-[var(--text-muted)]">
                                {isBn ? 'চার্ট দেখানোর মতো কোনো ডেটা নেই।' : 'No chart data for this period.'}
                            </div>
                        ) : (
                            <div className="w-full h-[230px] sm:h-[260px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={chartRows} margin={{ top: 10, right: 10, left: 0, bottom: 4 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                                        <XAxis
                                            dataKey="name"
                                            tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                                            axisLine={false}
                                            tickLine={false}
                                        />
                                        <YAxis
                                            tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                                            tickFormatter={(v) => fmtCompact(v, isBn)}
                                            axisLine={false}
                                            tickLine={false}
                                            width={58}
                                        />
                                        <Tooltip
                                            cursor={{ fill: 'rgba(128, 128, 128, 0.08)' }}
                                            contentStyle={tooltipContentStyle}
                                            labelStyle={{ color: 'var(--text-primary)', fontWeight: 600, marginBottom: 4 }}
                                            itemStyle={{ color: 'var(--text-primary)' }}
                                            formatter={(val) => `${tk}${fmtMoney(val, isBn)}`}
                                        />
                                        <Legend wrapperStyle={{ fontSize: 11.5, paddingTop: 6 }} />
                                        <Bar
                                            dataKey="volume"
                                            name={isCustomer ? (isBn ? 'নিট বিক্রি' : 'Net Sale') : (isBn ? 'নিট কেনা' : 'Net Purchase')}
                                            fill="var(--primary)"
                                            radius={[6, 6, 0, 0]}
                                            maxBarSize={38}
                                        />
                                        <Bar
                                            dataKey="paid"
                                            name={isCustomer ? (isBn ? 'আদায়' : 'Collected') : (isBn ? 'পরিশোধ' : 'Paid')}
                                            fill="var(--success)"
                                            radius={[6, 6, 0, 0]}
                                            maxBarSize={38}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>
                </div>

                <div className="neu-card rounded-2xl overflow-hidden flex flex-col">
                    <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] flex items-center gap-2.5">
                        <div className="neu-icon-well w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ color: 'var(--danger)' }}>
                            <LineChartIcon size={15} />
                        </div>
                        <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                            {isBn ? 'বাকি ও গতির পরিবর্তন' : 'Closing Due Trend'}
                        </span>
                    </div>
                    <div className="p-3 sm:p-3.5 flex-1">
                        {chartRows.length === 0 ? (
                            <div className="h-[230px] sm:h-[260px] flex items-center justify-center text-xs text-[var(--text-muted)]">
                                {isBn ? 'চার্ট দেখানোর মতো কোনো ডেটা নেই।' : 'No chart data for this period.'}
                            </div>
                        ) : (
                            <div className="w-full h-[230px] sm:h-[260px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={chartRows} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                                        <XAxis
                                            dataKey="name"
                                            tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                                            axisLine={false}
                                            tickLine={false}
                                        />
                                        <YAxis
                                            tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                                            tickFormatter={(v) => fmtCompact(v, isBn)}
                                            axisLine={false}
                                            tickLine={false}
                                            width={58}
                                        />
                                        <Tooltip
                                            contentStyle={tooltipContentStyle}
                                            labelStyle={{ color: 'var(--text-primary)', fontWeight: 600, marginBottom: 4 }}
                                            itemStyle={{ color: 'var(--text-primary)' }}
                                            formatter={(val) => `${tk}${fmtMoney(val, isBn)}`}
                                        />
                                        <Legend wrapperStyle={{ fontSize: 11.5, paddingTop: 6 }} />
                                        <Line
                                            type="monotone"
                                            dataKey="closing_due"
                                            name={isBn ? 'পিরিয়ড শেষে বাকি' : 'Closing Due'}
                                            stroke="var(--danger)"
                                            strokeWidth={2.5}
                                            dot={{ r: 3.5, fill: 'var(--neu-surface, var(--bg-card))', stroke: 'var(--danger)', strokeWidth: 2 }}
                                            activeDot={{ r: 5.5, fill: 'var(--danger)', stroke: 'var(--neu-surface, var(--bg-card))', strokeWidth: 2 }}
                                        />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* BOTTOM 3 CLEAN TABS */}
            <div className="neu-card rounded-2xl overflow-hidden">
                <div className="p-2.5 sm:p-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2.5 print:hidden">
                    <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl max-w-full">
                        {[
                            { key: 'breakdown', label: isBn ? 'সময়ভিত্তিক হিসাব' : 'Period Breakdown', Icon: Calendar, count: buckets.length },
                            { key: 'history', label: isBn ? 'ইনভয়েস ও পেমেন্ট' : 'Invoices & Payments', Icon: Receipt, count: recentInvoices.length + recentPayments.length },
                            { key: 'products', label: isBn ? 'বেশি চলা পণ্য' : 'Top Products', Icon: Package, count: topProducts.length },
                        ].map((tab) => {
                            const active = activeTab === tab.key;
                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveTab(tab.key)}
                                    className={`neu-tab-btn px-3 py-1.5 min-h-[32px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                                        active ? 'neu-tab-btn--active' : ''
                                    }`}
                                >
                                    <tab.Icon size={13} />
                                    <span>{tab.label}</span>
                                    <span
                                        className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums leading-none ${
                                            active ? 'bg-white/20 text-white' : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                                        }`}
                                    >
                                        {tab.count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {activeTab === 'history' && (
                        <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl">
                            <button
                                type="button"
                                onClick={() => setHistorySub('invoices')}
                                className={`neu-tab-btn px-3 py-1.5 min-h-[30px] rounded-lg text-xs font-semibold cursor-pointer tabular-nums ${
                                    historySub === 'invoices' ? 'neu-tab-btn--active' : ''
                                }`}
                            >
                                {isBn ? 'ইনভয়েস ও ফেরত' : 'Invoices & Returns'} ({recentInvoices.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setHistorySub('payments')}
                                className={`neu-tab-btn px-3 py-1.5 min-h-[30px] rounded-lg text-xs font-semibold cursor-pointer tabular-nums ${
                                    historySub === 'payments' ? 'neu-tab-btn--active' : ''
                                }`}
                            >
                                {isBn ? 'পেমেন্ট / ছাড়' : 'Payments / Disc'} ({recentPayments.length})
                            </button>
                        </div>
                    )}

                    {activeTab === 'products' && isCustomer && hasPermission('reports.customer_product') && (
                        <button
                            type="button"
                            onClick={() => navigate('/sales-purchase-analysis')}
                            className="neu-btn h-9 px-3 rounded-xl text-[var(--primary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <FileText size={13} />
                            {isBn ? 'প্রোডাক্ট ভিত্তিক PDF রিপোর্ট' : 'Open Product PDF Report'}
                        </button>
                    )}
                </div>

                {/* TAB 1: PERIOD BREAKDOWN */}
                {activeTab === 'breakdown' && (
                    <>
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="text-[var(--text-secondary)] border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider">
                                        <th className="py-2.5 px-3.5 text-left font-semibold">{isBn ? 'সময়' : 'Period'}</th>
                                        <th className="py-2.5 px-3 text-right font-semibold">{isCustomer ? (isBn ? 'বিক্রি' : 'Gross') : (isBn ? 'কেনা' : 'Gross')}</th>
                                        <th className="py-2.5 px-3 text-right font-semibold">{isBn ? 'ফেরত' : 'Return'}</th>
                                        <th className="py-2.5 px-3 text-right font-semibold">{isCustomer ? (isBn ? 'আদায়' : 'Collected') : (isBn ? 'পরিশোধ' : 'Paid')}</th>
                                        <th className="py-2.5 px-3 text-right font-semibold">{isBn ? 'ছাড়/গিফট' : 'Disc/Gift'}</th>
                                        <th className="py-2.5 px-3 text-right font-semibold">{isBn ? 'বাকি' : 'Closing Due'}</th>
                                        <th className="py-2.5 px-3 text-center font-semibold">{isBn ? 'গড়ে দিন' : 'Speed'}</th>
                                        <th className="py-2.5 px-3.5 text-center font-semibold">{isBn ? 'অবস্থা' : 'Status'}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {buckets.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="py-8 text-center text-[var(--text-muted)]">
                                                {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No breakdown data found.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        buckets.map((b) => (
                                            <tr key={b.key} className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-hover)]/60 transition-colors">
                                                <td className="py-2.5 px-3.5 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                                                    {isBn ? b.label_bn : b.label_en}
                                                </td>
                                                <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-primary)]">
                                                    {tk}{fmtMoney(b.gross, isBn)}
                                                </td>
                                                <td className="py-2.5 px-3 text-right tabular-nums font-medium text-red-800 dark:text-red-400">
                                                    {b.return_amt > 0 ? `${tk}${fmtMoney(b.return_amt, isBn)}` : '—'}
                                                </td>
                                                <td className="py-2.5 px-3 text-right tabular-nums font-medium" style={{ color: 'var(--success)' }}>
                                                    <div>{tk}{fmtMoney(b.real_paid, isBn)}</div>
                                                    {b.ratio_note === 'old_due_recovery' ? (
                                                        <div className="text-[11px] font-normal text-[var(--text-muted)]">{isBn ? 'পুরনো বাকি' : 'Old due'}</div>
                                                    ) : b.ratio_pct !== null && (
                                                        <div className="text-[11px] font-normal text-[var(--text-muted)]">{fmtNum(b.ratio_pct, isBn)}%</div>
                                                    )}
                                                </td>
                                                <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-muted)]">
                                                    {b.discount_adj > 0 ? `${tk}${fmtMoney(b.discount_adj, isBn)}` : '—'}
                                                </td>
                                                <td
                                                    className="py-2.5 px-3 text-right tabular-nums font-bold"
                                                    style={{ color: b.closing_due < -0.01 ? 'var(--success)' : 'var(--text-primary)' }}
                                                >
                                                    {b.closing_due < -0.01
                                                        ? (isBn ? `অগ্রিম ${tk}${fmtMoney(Math.abs(b.closing_due), isBn)}` : `Adv ${tk}${fmtMoney(Math.abs(b.closing_due), isBn)}`)
                                                        : `${tk}${fmtMoney(b.closing_due, isBn)}`}
                                                </td>
                                                <td className="py-2.5 px-3 text-center tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                                                    {b.speed_days !== null && b.speed_days !== undefined
                                                        ? (isBn ? `${fmtNum(b.speed_days, isBn)} দিন` : `${fmtNum(b.speed_days, isBn)}d`)
                                                        : '—'}
                                                </td>
                                                <td className="py-2.5 px-3.5 text-center">
                                                    <StatusBadge status={b.status} kind={kind} isBn={isBn} compact />
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Breakdown Cards */}
                        <div className="md:hidden p-2.5 space-y-2">
                            {buckets.length === 0 ? (
                                <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                                    {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No breakdown data found.'}
                                </div>
                            ) : (
                                buckets.map((b) => (
                                    <div key={b.key} className="neu-well-inline rounded-xl border border-[var(--neu-bevel)] p-3 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-bold text-[var(--text-primary)]">{isBn ? b.label_bn : b.label_en}</span>
                                            <StatusBadge status={b.status} kind={kind} isBn={isBn} compact />
                                        </div>
                                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                                            <div>
                                                <span className="text-[var(--text-muted)] block">{isCustomer ? (isBn ? 'বিক্রি' : 'Gross') : (isBn ? 'কেনা' : 'Gross')}</span>
                                                <span className="font-semibold tabular-nums text-[var(--text-primary)]">{tk}{fmtMoney(b.gross, isBn)}</span>
                                            </div>
                                            <div>
                                                <span className="text-[var(--text-muted)] block">{isBn ? 'ফেরত' : 'Return'}</span>
                                                <span className="font-semibold tabular-nums text-red-800 dark:text-red-400">
                                                    {b.return_amt > 0 ? `${tk}${fmtMoney(b.return_amt, isBn)}` : '—'}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-[var(--text-muted)] block">{isCustomer ? (isBn ? 'আদায়' : 'Collected') : (isBn ? 'পরিশোধ' : 'Paid')}</span>
                                                <span className="font-semibold tabular-nums" style={{ color: 'var(--success)' }}>{tk}{fmtMoney(b.real_paid, isBn)}</span>
                                            </div>
                                            <div>
                                                <span className="text-[var(--text-muted)] block">{isBn ? 'বাকি' : 'Closing Due'}</span>
                                                <span className="font-bold tabular-nums" style={{ color: b.closing_due < -0.01 ? 'var(--success)' : 'var(--text-primary)' }}>
                                                    {b.closing_due < -0.01
                                                        ? (isBn ? `অগ্রিম ${tk}${fmtMoney(Math.abs(b.closing_due), isBn)}` : `Adv ${tk}${fmtMoney(Math.abs(b.closing_due), isBn)}`)
                                                        : `${tk}${fmtMoney(b.closing_due, isBn)}`}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </>
                )}

                {/* TAB 2: INVOICES & PAYMENTS */}
                {activeTab === 'history' && (
                    historySub === 'invoices' ? (
                        <>
                            <div className="hidden md:block overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="text-[var(--text-secondary)] border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider">
                                            <th className="py-2.5 px-3.5 text-left font-semibold">{isBn ? 'তারিখ' : 'Date'}</th>
                                            <th className="py-2.5 px-3 text-left font-semibold">{isBn ? 'চালান নং' : 'Ref No.'}</th>
                                            <th className="py-2.5 px-3 text-center font-semibold">{isBn ? 'ধরন' : 'Type'}</th>
                                            <th className="py-2.5 px-3 text-right font-semibold">{isBn ? 'মোট' : 'Total'}</th>
                                            <th className="py-2.5 px-3 text-right font-semibold">{isBn ? 'নগদ জমা' : 'Paid'}</th>
                                            <th className="py-2.5 px-3.5 text-right font-semibold">{isBn ? 'বাকি' : 'Due'}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {recentInvoices.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="py-8 text-center text-[var(--text-muted)]">
                                                    {isBn ? 'কোনো ইনভয়েস নেই।' : 'No invoices found.'}
                                                </td>
                                            </tr>
                                        ) : (
                                            recentInvoices.map((inv) => (
                                                <tr key={`${inv.kind}-${inv.id}`} className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-hover)]/60 transition-colors">
                                                    <td className="py-2.5 px-3.5 whitespace-nowrap tabular-nums text-[var(--text-secondary)]">{inv.date}</td>
                                                    <td className="py-2.5 px-3">
                                                        <span
                                                            className={`neu-well-inline px-2 py-0.5 rounded-lg text-[11px] font-mono font-semibold ${
                                                                inv.kind === 'return'
                                                                    ? 'text-red-800 dark:text-red-400'
                                                                    : 'text-[var(--primary)]'
                                                            }`}
                                                        >
                                                            {inv.ref_no}
                                                        </span>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-center">
                                                        <span
                                                            className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border inline-block"
                                                            style={inv.kind === 'return'
                                                                ? { backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger-border)', color: 'var(--danger)' }
                                                                : { backgroundColor: 'var(--primary-soft)', borderColor: 'var(--neu-bevel, var(--border))', color: 'var(--primary)' }}
                                                        >
                                                            {inv.kind === 'return' ? (isBn ? 'ফেরত' : 'Return') : isCustomer ? (isBn ? 'বিক্রি' : 'Sale') : (isBn ? 'কেনা' : 'Purchase')}
                                                        </span>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-primary)]">{tk}{fmtMoney(inv.total_amount, isBn)}</td>
                                                    <td className="py-2.5 px-3 text-right tabular-nums font-medium" style={{ color: 'var(--success)' }}>{tk}{fmtMoney(inv.paid_amount, isBn)}</td>
                                                    <td className="py-2.5 px-3.5 text-right tabular-nums font-bold text-[var(--text-primary)]">{tk}{fmtMoney(inv.due_amount, isBn)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile Invoice Cards */}
                            <div className="md:hidden p-2.5 space-y-2">
                                {recentInvoices.length === 0 ? (
                                    <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                                        {isBn ? 'কোনো ইনভয়েস নেই।' : 'No invoices found.'}
                                    </div>
                                ) : (
                                    recentInvoices.map((inv) => (
                                        <div key={`${inv.kind}-${inv.id}`} className="neu-well-inline rounded-xl border border-[var(--neu-bevel)] p-3 space-y-2">
                                            <div className="flex items-center justify-between gap-2">
                                                <span
                                                    className={`font-mono text-xs font-semibold ${
                                                        inv.kind === 'return' ? 'text-red-800 dark:text-red-400' : 'text-[var(--primary)]'
                                                    }`}
                                                >
                                                    {inv.ref_no}
                                                </span>
                                                <span
                                                    className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold border"
                                                    style={inv.kind === 'return'
                                                        ? { backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger-border)', color: 'var(--danger)' }
                                                        : { backgroundColor: 'var(--primary-soft)', borderColor: 'var(--neu-bevel, var(--border))', color: 'var(--primary)' }}
                                                >
                                                    {inv.kind === 'return' ? (isBn ? 'ফেরত' : 'Return') : isCustomer ? (isBn ? 'বিক্রি' : 'Sale') : (isBn ? 'কেনা' : 'Purchase')}
                                                </span>
                                            </div>
                                            <div className="text-[11px] text-[var(--text-muted)] tabular-nums">{inv.date}</div>
                                            <div className="grid grid-cols-3 gap-2 text-[11px]">
                                                <div>
                                                    <span className="text-[var(--text-muted)] block">{isBn ? 'মোট' : 'Total'}</span>
                                                    <span className="font-semibold tabular-nums">{tk}{fmtCompact(inv.total_amount, isBn)}</span>
                                                </div>
                                                <div>
                                                    <span className="text-[var(--text-muted)] block">{isBn ? 'নগদ জমা' : 'Paid'}</span>
                                                    <span className="font-semibold tabular-nums" style={{ color: 'var(--success)' }}>{tk}{fmtCompact(inv.paid_amount, isBn)}</span>
                                                </div>
                                                <div>
                                                    <span className="text-[var(--text-muted)] block">{isBn ? 'বাকি' : 'Due'}</span>
                                                    <span className="font-bold tabular-nums">{tk}{fmtCompact(inv.due_amount, isBn)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="hidden md:block overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="text-[var(--text-secondary)] border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider">
                                            <th className="py-2.5 px-3.5 text-left font-semibold">{isBn ? 'তারিখ' : 'Date'}</th>
                                            <th className="py-2.5 px-3 text-center font-semibold">{isBn ? 'ধরন' : 'Type'}</th>
                                            <th className="py-2.5 px-3 text-center font-semibold">{isBn ? 'মাধ্যম' : 'Method'}</th>
                                            <th className="py-2.5 px-3 text-right font-semibold">{isBn ? 'টাকা' : 'Amount'}</th>
                                            <th className="py-2.5 px-3.5 text-left font-semibold">{isBn ? 'নোট' : 'Note'}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {recentPayments.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} className="py-8 text-center text-[var(--text-muted)]">
                                                    {isBn ? 'কোনো পেমেন্ট নেই।' : 'No payments found.'}
                                                </td>
                                            </tr>
                                        ) : (
                                            recentPayments.map((p) => (
                                                <tr key={p.id} className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-hover)]/60 transition-colors">
                                                    <td className="py-2.5 px-3.5 whitespace-nowrap tabular-nums text-[var(--text-secondary)]">{p.date}</td>
                                                    <td className="py-2.5 px-3 text-center">
                                                        <span
                                                            className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border inline-block"
                                                            style={p.is_non_cash
                                                                ? { backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning-border)', color: 'var(--warning)' }
                                                                : { backgroundColor: 'var(--success-bg)', borderColor: 'var(--success-border)', color: 'var(--success)' }}
                                                        >
                                                            {p.transaction_type === 'adjustment'
                                                                ? (isBn ? 'অ্যাডজাস্টমেন্ট' : 'Adjustment')
                                                                : p.is_non_cash
                                                                    ? (isBn ? 'ছাড়/গিফট' : 'Non-Cash')
                                                                    : (isBn ? 'আসল টাকা' : 'Cash/Bank')}
                                                        </span>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-center text-[var(--text-secondary)]">{getMethodLabel(p.payment_method, isBn)}</td>
                                                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[var(--text-primary)]">{tk}{fmtMoney(p.amount, isBn)}</td>
                                                    <td className="py-2.5 px-3.5 text-[var(--text-muted)]">{p.note || '—'}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile Payment Cards */}
                            <div className="md:hidden p-2.5 space-y-2">
                                {recentPayments.length === 0 ? (
                                    <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                                        {isBn ? 'কোনো পেমেন্ট নেই।' : 'No payments found.'}
                                    </div>
                                ) : (
                                    recentPayments.map((p) => (
                                        <div key={p.id} className="neu-well-inline rounded-xl border border-[var(--neu-bevel)] p-3 space-y-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-bold tabular-nums text-[var(--text-primary)]">{tk}{fmtMoney(p.amount, isBn)}</span>
                                                <span
                                                    className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold border"
                                                    style={p.is_non_cash
                                                        ? { backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning-border)', color: 'var(--warning)' }
                                                        : { backgroundColor: 'var(--success-bg)', borderColor: 'var(--success-border)', color: 'var(--success)' }}
                                                >
                                                    {p.transaction_type === 'adjustment'
                                                        ? (isBn ? 'অ্যাডজাস্টমেন্ট' : 'Adjustment')
                                                        : p.is_non_cash
                                                            ? (isBn ? 'ছাড়/গিফট' : 'Non-Cash')
                                                            : (isBn ? 'আসল টাকা' : 'Cash/Bank')}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                                                <span className="tabular-nums">{p.date}</span>
                                                <span>{getMethodLabel(p.payment_method, isBn)}</span>
                                            </div>
                                            {p.note && <div className="text-[11px] text-[var(--text-secondary)] pt-0.5">{p.note}</div>}
                                        </div>
                                    ))
                                )}
                            </div>
                        </>
                    )
                )}

                {/* TAB 3: TOP PRODUCTS */}
                {activeTab === 'products' && (
                    <>
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="text-[var(--text-secondary)] border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider">
                                        <th className="py-2.5 px-3.5 text-left font-semibold">{isBn ? 'পণ্য' : 'Product'}</th>
                                        <th className="py-2.5 px-3 text-right font-semibold">{isBn ? 'পরিমাণ (কার্টন)' : 'Qty (Ctn)'}</th>
                                        <th className="py-2.5 px-3 text-right font-semibold">{isBn ? 'পরিমাণ (পিস)' : 'Qty (Pcs)'}</th>
                                        <th className="py-2.5 px-3 text-right font-semibold">{isBn ? 'ফেরত' : 'Return'}</th>
                                        <th className="py-2.5 px-3.5 text-right font-semibold">{isBn ? 'নিট মূল্য' : 'Net Value'}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {topProducts.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="py-8 text-center text-[var(--text-muted)]">
                                                {isBn ? 'কোনো পণ্যের লেনদেন নেই।' : 'No product movement in this period.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        topProducts.map((pr) => (
                                            <tr key={pr.product_id} className="border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-hover)]/60 transition-colors">
                                                <td className="py-2.5 px-3.5">
                                                    <div className="font-semibold text-[var(--text-primary)]">{pr.name}</div>
                                                    {pr.code && <div className="text-[11px] font-mono text-[var(--text-muted)]">{pr.code}</div>}
                                                </td>
                                                <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-primary)]">{fmtNum(pr.qty_ctn, isBn)}</td>
                                                <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-primary)]">{fmtNum(pr.qty_pcs, isBn)}</td>
                                                <td className="py-2.5 px-3 text-right tabular-nums font-medium text-red-800 dark:text-red-400">
                                                    {pr.return_amount > 0 ? `${tk}${fmtMoney(pr.return_amount, isBn)}` : '—'}
                                                </td>
                                                <td className="py-2.5 px-3.5 text-right tabular-nums font-bold text-[var(--text-primary)]">{tk}{fmtMoney(pr.net_amount, isBn)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Product Cards */}
                        <div className="md:hidden p-2.5 space-y-2">
                            {topProducts.length === 0 ? (
                                <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                                    {isBn ? 'কোনো পণ্যের লেনদেন নেই।' : 'No product movement in this period.'}
                                </div>
                            ) : (
                                topProducts.map((pr) => (
                                    <div key={pr.product_id} className="neu-well-inline rounded-xl border border-[var(--neu-bevel)] p-3 space-y-1.5">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="text-xs font-semibold text-[var(--text-primary)] truncate">{pr.name}</div>
                                                {pr.code && <div className="text-[11px] font-mono text-[var(--text-muted)]">{pr.code}</div>}
                                            </div>
                                            <span className="text-xs font-bold tabular-nums text-[var(--text-primary)] shrink-0">{tk}{fmtMoney(pr.net_amount, isBn)}</span>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                                            <span>{isBn ? 'কার্টন' : 'Ctn'}: <strong className="text-[var(--text-primary)]">{fmtNum(pr.qty_ctn, isBn)}</strong></span>
                                            <span>{isBn ? 'পিস' : 'Pcs'}: <strong className="text-[var(--text-primary)]">{fmtNum(pr.qty_pcs, isBn)}</strong></span>
                                            {pr.return_amount > 0 && (
                                                <span className="text-red-800 dark:text-red-400 font-medium">
                                                    {isBn ? 'ফেরত' : 'Ret'}: {tk}{fmtMoney(pr.return_amount, isBn)}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </>
                )}
            </div>

            <style>{`
                @media (min-width: 1024px) {
                    .neu-party-perf h1 {
                        font-size: 1.45rem !important;
                    }
                    .neu-party-perf .text-\\[11px\\] {
                        font-size: 0.78rem !important;
                    }
                    .neu-party-perf .text-xs {
                        font-size: 0.83rem !important;
                    }
                    .neu-party-perf .text-\\[13px\\] {
                        font-size: 0.9rem !important;
                    }
                    .neu-party-perf table th {
                        font-size: 0.76rem !important;
                    }
                    .neu-party-perf table td {
                        font-size: 0.85rem !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default PartyPerformanceView;
