import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    ArrowLeft,
    BarChart3,
    Calendar,
    CalendarCheck,
    CheckCircle2,
    Clock,
    FileText,
    History,
    Printer,
    TrendingUp,
    User,
    Wallet,
    AlertTriangle,
    RefreshCw,
} from 'lucide-react';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Cell,
} from 'recharts';
import { useLanguage } from '../../context/LanguageContext';
import BalanceBadge from '../BalanceBadge';
import SweetAlert from '../form/SweetAlert';

const EFF_META = {
    good: { labelEn: 'Good', labelBn: 'ভালো', bg: 'var(--success-bg)', border: 'var(--success-border)', color: 'var(--success)' },
    normal: { labelEn: 'Normal', labelBn: 'স্বাভাবিক', bg: 'var(--warning-bg)', border: 'var(--warning-border, var(--border))', color: 'var(--warning)' },
    risky: { labelEn: 'Risky', labelBn: 'ঝুঁকিপূর্ণ', bg: 'var(--danger-bg)', border: 'var(--danger-border)', color: 'var(--danger)' },
    na: { labelEn: 'N/A', labelBn: 'প্রযোজ্য নয়', bg: 'var(--bg-subtle)', border: 'var(--border)', color: 'var(--text-muted)' },
};

const EffBadge = ({ status, pct, excess, isBn }) => {
    const m = EFF_META[status] || EFF_META.na;
    return (
        <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap"
            style={{ backgroundColor: m.bg, borderColor: m.border, color: m.color }}
        >
            <span>{pct !== null && pct !== undefined ? `${Number(pct).toFixed(1)}%` : ''} {isBn ? m.labelBn : m.labelEn}</span>
            {excess && <span className="underline">({isBn ? 'অতিরিক্ত' : 'Excess'})</span>}
        </span>
    );
};

const fmt = (v) => Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const EmployeeAnalysisView = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { lang } = useLanguage();
    const isBn = lang === 'bn';

    const currentMonthDefault = new Date().toISOString().slice(0, 7);
    const [selectedMonth, setSelectedMonth] = useState(currentMonthDefault);
    const [archiveYear, setArchiveYear] = useState('');
    const [activeSubTab, setActiveSubTab] = useState('archive');
    const [scView, setScView] = useState('sales');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const fetchAnalysis = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = { month: selectedMonth };
            if (archiveYear) params.year = archiveYear;
            const res = await axios.get(`/api/employee-analysis/${id}`, { params });
            setData(res.data);
        } catch (err) {
            setError(err.response?.data?.message || (isBn ? 'ডেটা লোড করা যায়নি।' : 'Failed to load analysis.'));
        } finally {
            setLoading(false);
        }
    }, [id, selectedMonth, archiveYear, isBn]);

    useEffect(() => {
        fetchAnalysis();
    }, [fetchAnalysis]);

    // Keep sub-tab strictly aligned to employee type (Commission => Sales & Collection, Fixed => Attendance)
    useEffect(() => {
        if (!data) return;
        const isCommEmp = data?.effective_config?.salary_type === 'commission';
        if (isCommEmp && activeSubTab === 'attendance') {
            setActiveSubTab('sales');
        } else if (!isCommEmp && activeSubTab === 'sales') {
            setActiveSubTab('attendance');
        }
    }, [data, activeSubTab]);

    const openPdf = async (url, fallbackName = 'report.pdf') => {
        try {
            const res = await axios.get(url, { responseType: 'blob' });
            const blob = new Blob([res.data], { type: 'application/pdf' });
            const objUrl = window.URL.createObjectURL(blob);
            window.open(objUrl, '_blank', 'noopener,noreferrer');
            setTimeout(() => window.URL.revokeObjectURL(objUrl), 60000);
        } catch {
            SweetAlert.error(isBn ? 'ত্রুটি!' : 'Error!', isBn ? 'PDF তৈরি করতে সমস্যা হয়েছে।' : `Failed to load ${fallbackName}.`);
        }
    };

    const openMemoPdf = (ym) => {
        openPdf(`/api/employee-salary-memo?employee_id=${encodeURIComponent(id)}&month=${encodeURIComponent(ym)}&lang=${encodeURIComponent(lang)}`);
    };

    const openAttendancePdf = () => {
        openPdf(`/api/employee-attendance-monthly-report?employee_id=${encodeURIComponent(id)}&month=${encodeURIComponent(selectedMonth)}&lang=${encodeURIComponent(lang)}`);
    };

    const handleQuickGenerate = async (ym) => {
        const resConfirm = await SweetAlert.confirm(
            isBn ? `${ym} স্যালারি জেনারেট করবেন?` : `Generate salary for ${ym}?`,
            isBn ? 'স্ন্যাপশট ও লেজার এন্ট্রি তৈরি হবে।' : 'This will create the snapshot and ledger entry.'
        );
        if (!resConfirm.isConfirmed) return;
        try {
            const res = await axios.post('/api/single-employee-salary-generate', { employee_id: Number(id), month: ym });
            SweetAlert.toast(res.data?.message || (isBn ? 'জেনারেট হয়েছে!' : 'Generated!'), 'success');
            fetchAnalysis();
        } catch (err) {
            SweetAlert.error(isBn ? 'ত্রুটি!' : 'Error!', err.response?.data?.message || 'Generation failed.');
        }
    };

    if (loading && !data) {
        return (
            <div className="w-full p-6 text-center text-sm text-[var(--text-muted)]">
                {isBn ? 'কর্মচারীর অ্যানালাইসিস লোড হচ্ছে...' : 'Loading employee analysis...'}
            </div>
        );
    }

    if (error && !data) {
        return (
            <div className="w-full p-4 space-y-3">
                <button type="button" onClick={() => navigate('/employee-portal')} className="neu-btn h-9 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5">
                    <ArrowLeft size={14} /> {isBn ? 'ফিরে যান' : 'Back'}
                </button>
                <div className="neu-card rounded-2xl p-5 text-sm" style={{ color: 'var(--danger)' }}>{error}</div>
            </div>
        );
    }

    const emp = data?.employee || {};
    const effCfg = data?.effective_config || {};
    const kpis = data?.kpis || {};
    const isComm = effCfg.salary_type === 'commission';
    const sc = data?.sales_and_collection || {};
    const colMix = sc.collection_summary || {};
    const att = data?.attendance || {};
    const attSum = att.summary || {};
    const archive = data?.memo_archive || [];
    const histories = data?.history_and_adjustments?.salary_histories || [];
    const adjustments = data?.history_and_adjustments?.commission_adjustments || [];

    const attChartData = [
        { name: isBn ? 'উপস্থিত (P)' : 'Present (P)', count: attSum.P || 0, fill: '#16a34a' },
        { name: isBn ? 'হাফ ডে (H)' : 'Half Day (H)', count: attSum.H || 0, fill: '#d97706' },
        { name: isBn ? 'অনুপস্থিত (A)' : 'Absent (A)', count: attSum.A || 0, fill: '#dc2626' },
        { name: isBn ? 'ছুটি (L)' : 'Leave (L)', count: attSum.L || 0, fill: '#64748b' },
    ];

    const mixChartData = [
        { name: isBn ? 'ক্যাশ' : 'Cash', amount: colMix.cash || 0, fill: '#16a34a' },
        { name: isBn ? 'মোবাইল ব্যাংক' : 'Mobile Bank', amount: colMix.mobile_bank || 0, fill: '#7c3aed' },
        { name: isBn ? 'কর্পোরেট ব্যাংক' : 'Corporate Bank', amount: colMix.corporate_bank || 0, fill: '#2563eb' },
        ...(colMix.unspecified > 0 ? [{ name: isBn ? 'অনির্ধারিত' : 'Legacy', amount: colMix.unspecified, fill: '#64748b' }] : []),
    ];

    const years = Array.from(new Set(archive.map((a) => a.year_month.slice(0, 4))));
    const methodLabel = (m) => {
        if (m === 'cash') return isBn ? 'ক্যাশ' : 'Cash';
        if (m === 'mobile_bank') return isBn ? 'মোবাইল ব্যাংক' : 'Mobile Bank';
        if (m === 'corporate_bank') return isBn ? 'কর্পোরেট ব্যাংক' : 'Corporate Bank';
        return isBn ? 'অনির্ধারিত' : 'Legacy';
    };

    return (
        <div className="w-full p-3 sm:p-4 space-y-3.5">
            {/* COMPACT HEADER */}
            <div className="neu-card rounded-2xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <button
                        type="button"
                        onClick={() => navigate('/employee-portal')}
                        className="neu-btn w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 cursor-pointer"
                        title={isBn ? 'ফিরে যান' : 'Back'}
                    >
                        <ArrowLeft size={16} />
                    </button>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tracking-tight truncate">
                                {emp.name}
                            </h1>
                            <button
                                type="button"
                                onClick={() => setActiveSubTab('history')}
                                className="neu-well-inline px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer"
                                style={{ color: isComm ? '#7c3aed' : 'var(--primary)' }}
                                title={isBn ? 'হিস্টোরি দেখুন' : 'View salary type history'}
                            >
                                {isComm
                                    ? (isBn ? `কমিশন ${effCfg.commission_rate}%` : `Commission ${effCfg.commission_rate}%`)
                                    : (isBn ? 'ফিক্সড বেতন' : 'Fixed Salary')}
                            </button>
                        </div>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                            <span>{emp.designation}</span>
                            {emp.joining_date && <span>• {isBn ? 'যোগদান:' : 'Joined:'} {String(emp.joining_date).slice(0, 10)}</span>}
                            {emp.depot_name && <span>• {emp.depot_name}</span>}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <input
                        type="month"
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value)}
                        className="neu-well-inline h-9 px-3 rounded-xl border border-[var(--neu-bevel)] text-xs font-semibold text-[var(--text-primary)] outline-none"
                    />
                    <button
                        type="button"
                        onClick={() => openMemoPdf(selectedMonth)}
                        className="neu-btn h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--primary)] cursor-pointer"
                    >
                        <Printer size={14} /> {isBn ? 'মেমো PDF' : 'Memo PDF'}
                    </button>
                    <button
                        type="button"
                        onClick={openAttendancePdf}
                        className="neu-btn h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--text-primary)] cursor-pointer"
                    >
                        <CalendarCheck size={14} /> {isBn ? 'হাজিরা PDF' : 'Attendance PDF'}
                    </button>
                    <button
                        type="button"
                        onClick={fetchAnalysis}
                        className="neu-btn w-9 h-9 rounded-xl inline-flex items-center justify-center cursor-pointer"
                        title={isBn ? 'রিফ্রেশ' : 'Refresh'}
                    >
                        <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </div>

            {/* NEGATIVE NET SALE WARNING */}
            {isComm && kpis.negative_net_sale_warning && (
                <div className="rounded-2xl border p-3 flex items-center gap-2 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger-border)', color: 'var(--danger)' }}>
                    <AlertTriangle size={16} className="shrink-0" />
                    <span>
                        {isBn
                            ? `সতর্কতা: এ মাসে রিটার্ন বেশি হওয়ায় Net Sale নেগেটিভ (৳${fmt(kpis.net_sale)})। অনুগ্রহ করে অ্যাডমিন রিভিউ করুন।`
                            : `Warning: Net Sale is negative (${fmt(kpis.net_sale)}) due to high returns this month. Admin review recommended.`}
                    </span>
                </div>
            )}

            {/* 4 TOP KPI CARDS */}
            <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 215px), 1fr))' }}>
                {isComm ? (
                    <>
                        <div className="neu-card rounded-2xl p-3.5 min-w-0">
                            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                                <span>{isBn ? 'নিট বিক্রি ও কমিশন' : 'Net Sale & Commission'}</span>
                                <TrendingUp size={15} style={{ color: 'var(--primary)' }} />
                            </div>
                            <div className="text-lg font-bold text-[var(--text-primary)] tabular-nums mt-1">৳{fmt(kpis.net_sale)}</div>
                            <div className="text-[11px] font-semibold mt-1" style={{ color: 'var(--success)' }}>
                                {isBn ? 'অর্জিত কমিশন:' : 'Earned:'} ৳{fmt(kpis.earned_commission)}
                            </div>
                        </div>
                        <div className="neu-card rounded-2xl p-3.5 min-w-0">
                            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                                <span>{isBn ? 'মোট কালেকশন ও গতি' : 'Collection & Efficiency'}</span>
                                <CheckCircle2 size={15} style={{ color: 'var(--success)' }} />
                            </div>
                            <div className="text-lg font-bold text-[var(--text-primary)] tabular-nums mt-1">৳{fmt(kpis.total_collection)}</div>
                            <div className="mt-1.5">
                                <EffBadge status={kpis.efficiency_status} pct={kpis.efficiency_pct} excess={kpis.is_excess_recovery} isBn={isBn} />
                            </div>
                        </div>
                        <div className="neu-card rounded-2xl p-3.5 min-w-0">
                            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                                <span>{isBn ? 'পেমেন্ট মাধ্যম মিক্স' : 'Payment Mix'}</span>
                                <BarChart3 size={15} style={{ color: '#7c3aed' }} />
                            </div>
                            <div className="flex w-full h-2.5 rounded-full overflow-hidden mt-2.5 bg-[var(--bg-subtle)]">
                                <div style={{ width: `${colMix.cash_pct || 0}%`, backgroundColor: '#16a34a' }} />
                                <div style={{ width: `${colMix.mobile_bank_pct || 0}%`, backgroundColor: '#7c3aed' }} />
                                <div style={{ width: `${colMix.corporate_bank_pct || 0}%`, backgroundColor: '#2563eb' }} />
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 tabular-nums">
                                <span style={{ color: '#16a34a' }}>{isBn ? 'ক্যাশ' : 'Cash'} {colMix.cash_pct || 0}%</span>
                                <span style={{ color: '#7c3aed' }}>{isBn ? 'মোবাইল' : 'MFS'} {colMix.mobile_bank_pct || 0}%</span>
                                <span style={{ color: '#2563eb' }}>{isBn ? 'ব্যাংক' : 'Bank'} {colMix.corporate_bank_pct || 0}%</span>
                            </div>
                        </div>
                        <div className="neu-card rounded-2xl p-3.5 min-w-0">
                            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                                <span>{isBn ? 'বর্তমান নিট ব্যালেন্স' : 'Net Balance'}</span>
                                <Wallet size={15} style={{ color: 'var(--primary)' }} />
                            </div>
                            <div className="mt-2">
                                <BalanceBadge
                                    entity="employee"
                                    value={-(kpis.current_balance || 0)}
                                    isBn={isBn}
                                    showAmount
                                    compact
                                />
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-1">
                                {(kpis.current_balance || 0) > 0 ? (isBn ? 'বেতন-কমিশন দিতে হবে (-)' : 'Payable (-)') : (isBn ? 'অগ্রিম / পরিশোধিত (+)' : 'Advance / Settled (+)')}
                            </div>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="neu-card rounded-2xl p-3.5 min-w-0">
                            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                                <span>{isBn ? 'অর্জিত বেতন (মাসিক)' : 'Estimated Salary'}</span>
                                <Wallet size={15} style={{ color: 'var(--primary)' }} />
                            </div>
                            <div className="text-lg font-bold text-[var(--text-primary)] tabular-nums mt-1">৳{fmt(kpis.mtd_salary)}</div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-1">{isBn ? 'মূল বেতন:' : 'Basic:'} ৳{fmt(emp.salary)}</div>
                        </div>
                        <div className="neu-card rounded-2xl p-3.5 min-w-0">
                            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                                <span>{isBn ? 'হাজিরা পারফরম্যান্স' : 'Attendance Performance'}</span>
                                <CalendarCheck size={15} style={{ color: 'var(--success)' }} />
                            </div>
                            <div className="text-lg font-bold text-[var(--text-primary)] tabular-nums mt-1">
                                {attSum.P || 0}P / {attSum.A || 0}A / {attSum.H || 0}H
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <EffBadge
                                    status={kpis.attendance_status}
                                    pct={kpis.attendance_rate}
                                    excess={false}
                                    isBn={isBn}
                                />
                                <span
                                    className="text-[11px] font-semibold"
                                    style={{ color: kpis.friday_compliance_met ? 'var(--success)' : 'var(--warning)' }}
                                >
                                    {isBn
                                        ? `শুক্র: ${kpis.worked_fridays || 0}/${kpis.mandatory_fridays || 0}`
                                        : `Fri: ${kpis.worked_fridays || 0}/${kpis.mandatory_fridays || 0}`}
                                </span>
                            </div>
                        </div>
                        <div className="neu-card rounded-2xl p-3.5 min-w-0">
                            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                                <span>{isBn ? 'মোট অগ্রিম (এ মাস)' : 'Total Advance'}</span>
                                <Clock size={15} style={{ color: 'var(--warning)' }} />
                            </div>
                            <div className="text-lg font-bold text-[var(--text-primary)] tabular-nums mt-1">৳{fmt(kpis.total_advance)}</div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-1">{isBn ? 'পণ্য অ্যাডভান্সসহ' : 'Includes product advances'}</div>
                        </div>
                        <div className="neu-card rounded-2xl p-3.5 min-w-0">
                            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                                <span>{isBn ? 'বর্তমান নিট ব্যালেন্স' : 'Net Balance'}</span>
                                <User size={15} style={{ color: 'var(--primary)' }} />
                            </div>
                            <div className="mt-2">
                                <BalanceBadge
                                    entity="employee"
                                    value={-(kpis.current_balance || 0)}
                                    isBn={isBn}
                                    showAmount
                                    compact
                                />
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-1">
                                {(kpis.current_balance || 0) > 0 ? (isBn ? 'বেতন দিতে হবে (-)' : 'Payable (-)') : (isBn ? 'অগ্রিম / পরিশোধিত (+)' : 'Advance / Settled (+)')}
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* SUB-TABS (Role-specific Performance View) */}
            <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl max-w-full">
                {[
                    { key: 'archive', icon: FileText, label: isBn ? 'মেমো আর্কাইভ' : 'Memo Archive' },
                    ...(isComm
                        ? [{ key: 'sales', icon: BarChart3, label: isBn ? 'সেল ও কালেকশন (পারফরম্যান্স)' : 'Sales & Collection (Performance)' }]
                        : [{ key: 'attendance', icon: Calendar, label: isBn ? 'হাজিরা (পারফরম্যান্স)' : 'Attendance (Performance)' }]),
                    { key: 'history', icon: History, label: isBn ? 'হিস্টোরি ও অ্যাডজাস্টমেন্ট' : 'History & Adjustments' },
                ].map((tb) => {
                    const Icon = tb.icon;
                    return (
                        <button
                            key={tb.key}
                            type="button"
                            onClick={() => setActiveSubTab(tb.key)}
                            className={`neu-tab-btn px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                activeSubTab === tb.key ? 'neu-tab-btn--active' : ''
                            }`}
                        >
                            <Icon size={14} /> {tb.label}
                        </button>
                    );
                })}
            </div>

            {/* TAB 1: MEMO ARCHIVE */}
            {activeSubTab === 'archive' && (
                <div className="neu-card rounded-2xl overflow-hidden">
                    <div className="p-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--text-secondary)]">
                            {isBn ? 'মাসিক বেতন মেমো আর্কাইভ' : 'Monthly Salary Memo Archive'}
                        </span>
                        <select
                            value={archiveYear}
                            onChange={(e) => setArchiveYear(e.target.value)}
                            className="neu-well-inline h-8 px-2.5 rounded-lg border border-[var(--neu-bevel)] text-xs font-semibold text-[var(--text-primary)] outline-none"
                        >
                            <option value="">{isBn ? 'সকল বছর' : 'All Years'}</option>
                            {years.map((y) => <option key={y} value={y}>{y}</option>)}
                        </select>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead>
                                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                                    <th className="py-2.5 px-3 text-left">{isBn ? 'মাস' : 'Month'}</th>
                                    <th className="py-2.5 px-3 text-center">{isBn ? 'ধরন' : 'Type'}</th>
                                    <th className="py-2.5 px-3 text-right">{isBn ? 'জেনারেট' : 'Generated'}</th>
                                    <th className="py-2.5 px-3 text-right">{isBn ? 'পরিশোধ' : 'Paid'}</th>
                                    <th className="py-2.5 px-3 text-center">{isBn ? 'অবস্থা' : 'Status'}</th>
                                    <th className="py-2.5 px-3 text-center">{isBn ? 'অ্যাকশন' : 'Action'}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border-subtle)]">
                                {archive.map((row) => (
                                    <tr key={row.year_month} className="hover:bg-[var(--bg-hover)]">
                                        <td className="py-2 px-3 font-semibold tabular-nums">{row.year_month}</td>
                                        <td className="py-2 px-3 text-center">
                                            <span className="neu-well-inline px-2 py-0.5 rounded-full text-[11px] font-semibold">
                                                {row.type_used === 'commission' ? `${isBn ? 'কমিশন' : 'Comm'} ${row.commission_rate}%` : (isBn ? 'ফিক্সড' : 'Fixed')}
                                            </span>
                                        </td>
                                        <td className="py-2 px-3 text-right tabular-nums">৳{fmt(row.generated_amount)}</td>
                                        <td className="py-2 px-3 text-right tabular-nums">৳{fmt(row.paid_amount)}</td>
                                        <td className="py-2 px-3 text-center">
                                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold border"
                                                style={{
                                                    backgroundColor: row.status === 'paid' ? 'var(--success-bg)' : row.status === 'due' ? 'var(--warning-bg)' : 'var(--bg-subtle)',
                                                    borderColor: row.status === 'paid' ? 'var(--success-border)' : row.status === 'due' ? 'var(--warning-border, var(--border))' : 'var(--border)',
                                                    color: row.status === 'paid' ? 'var(--success)' : row.status === 'due' ? 'var(--warning)' : 'var(--text-muted)',
                                                }}>
                                                {row.is_paid_locked ? (isBn ? 'পেইড (লকড)' : 'Paid (Locked)') : row.status === 'paid' ? (isBn ? 'পরিশোধিত' : 'Paid') : row.status === 'due' ? (isBn ? 'বকেয়া' : 'Due') : (isBn ? 'জেনারেট হয়নি' : 'Not Generated')}
                                            </span>
                                        </td>
                                        <td className="py-2 px-3 text-center">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button type="button" onClick={() => openMemoPdf(row.year_month)} className="neu-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[var(--primary)] cursor-pointer">
                                                    {isBn ? 'PDF' : 'PDF'}
                                                </button>
                                                {row.status === 'not_generated' && (
                                                    <button type="button" onClick={() => handleQuickGenerate(row.year_month)} className="neu-btn-primary px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white cursor-pointer">
                                                        {isBn ? 'জেনারেট' : 'Generate'}
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 2: ATTENDANCE (Fixed Employee Performance) */}
            {!isComm && activeSubTab === 'attendance' && (
                <div className="space-y-3.5">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                        <div className="lg:col-span-5 neu-card rounded-2xl p-4 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[var(--text-secondary)]">
                                    {isBn ? 'হাজিরা পারফরম্যান্স বিশ্লেষণ' : 'Attendance Performance Breakdown'}
                                </span>
                                <EffBadge
                                    status={kpis.attendance_status}
                                    pct={kpis.attendance_rate}
                                    excess={false}
                                    isBn={isBn}
                                />
                            </div>
                            <div className="h-[190px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={attChartData}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} width={36} />
                                        <Tooltip />
                                        <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                                            {attChartData.map((entry, idx) => <Cell key={idx} fill={entry.fill} />)}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                                <span>
                                    {isBn
                                        ? `মূল্যায়িত দিন: ${attSum.evaluated_days || 0} (কার্যকর উপস্থিতি: ${attSum.effective_present_days || 0})`
                                        : `Evaluated: ${attSum.evaluated_days || 0}d (Effective: ${attSum.effective_present_days || 0}d)`}
                                </span>
                                <span className="font-semibold" style={{ color: kpis.friday_compliance_met ? 'var(--success)' : 'var(--warning)' }}>
                                    {isBn
                                        ? `শুক্রবার: ${kpis.worked_fridays || 0}/${kpis.mandatory_fridays || 0}`
                                        : `Fridays: ${kpis.worked_fridays || 0}/${kpis.mandatory_fridays || 0}`}
                                </span>
                            </div>
                        </div>

                        <div className="lg:col-span-7 neu-card rounded-2xl overflow-hidden">
                            <div className="p-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[var(--text-secondary)]">
                                    {isBn ? `${selectedMonth} দৈনিক হাজিরা` : `Daily Attendance — ${selectedMonth}`}
                                </span>
                                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                                    P: {attSum.P || 0} • A: {attSum.A || 0} • H: {attSum.H || 0} • L: {attSum.L || 0}
                                </span>
                            </div>
                            <div className="overflow-x-auto max-h-[320px] p-2">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                                            <th className="py-2 px-3 text-left">{isBn ? 'তারিখ' : 'Date'}</th>
                                            <th className="py-2 px-3 text-center">{isBn ? 'অবস্থা' : 'Status'}</th>
                                            <th className="py-2 px-3 text-right">{isBn ? 'দৈনিক হার' : 'Daily Rate'}</th>
                                            <th className="py-2 px-3 text-right">{isBn ? 'অর্জিত' : 'Earned'}</th>
                                            <th className="py-2 px-3 text-left">{isBn ? 'নোট' : 'Note'}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--border-subtle)]">
                                        {(att.records || []).length === 0 ? (
                                            <tr><td colSpan={5} className="py-6 text-center text-[var(--text-muted)]">{isBn ? 'কোনো হাজিরা পাওয়া যায়নি।' : 'No attendance records found.'}</td></tr>
                                        ) : (att.records || []).map((r) => (
                                            <tr key={r.date} className="hover:bg-[var(--bg-hover)]">
                                                <td className="py-2 px-3 tabular-nums font-medium">{r.date} {r.is_friday && <span className="text-[11px] font-bold text-[var(--primary)]">({isBn ? 'শুক্রবার' : 'Fri'})</span>}</td>
                                                <td className="py-2 px-3 text-center capitalize font-semibold">{r.status.replace('_', ' ')}</td>
                                                <td className="py-2 px-3 text-right tabular-nums">৳{fmt(r.daily_rate)}</td>
                                                <td className="py-2 px-3 text-right tabular-nums">৳{fmt(r.earned_amount)}</td>
                                                <td className="py-2 px-3 text-[var(--text-muted)]">{r.note || '—'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 3: SALES & COLLECTION (Commission Employee Performance) */}
            {isComm && activeSubTab === 'sales' && (
                <div className="space-y-3.5">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                        <div className="lg:col-span-5 neu-card rounded-2xl p-4 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-[var(--text-secondary)]">{isBn ? 'কালেকশন মাধ্যম' : 'Payment Mix'}</span>
                                <EffBadge status={sc.efficiency_status} pct={sc.efficiency_pct} excess={sc.is_excess_recovery} isBn={isBn} />
                            </div>
                            <div className="h-[190px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={mixChartData}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                                        <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} width={52} />
                                        <Tooltip formatter={(v) => `৳${fmt(v)}`} />
                                        <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                                            {mixChartData.map((entry, idx) => <Cell key={idx} fill={entry.fill} />)}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="lg:col-span-7 neu-card rounded-2xl overflow-hidden">
                            <div className="p-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                                <div className="neu-tab-track inline-flex gap-1 p-1 rounded-xl">
                                    <button type="button" onClick={() => setScView('sales')} className={`neu-tab-btn px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${scView === 'sales' ? 'neu-tab-btn--active' : ''}`}>
                                        {isBn ? 'সেল ও রিটার্ন হিস্টোরি' : 'Sale & Return History'}
                                    </button>
                                    <button type="button" onClick={() => setScView('collections')} className={`neu-tab-btn px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${scView === 'collections' ? 'neu-tab-btn--active' : ''}`}>
                                        {isBn ? 'কালেকশন হিস্টোরি' : 'Collection History'}
                                    </button>
                                </div>
                            </div>
                            <div className="overflow-x-auto max-h-[320px]">
                                {scView === 'sales' ? (
                                    <table className="w-full text-xs">
                                        <thead>
                                            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                                                <th className="py-2 px-3 text-left">{isBn ? 'তারিখ' : 'Date'}</th>
                                                <th className="py-2 px-3 text-left">{isBn ? 'রেফারেন্স' : 'Invoice / Ref'}</th>
                                                <th className="py-2 px-3 text-left">{isBn ? 'কাস্টমার' : 'Customer'}</th>
                                                <th className="py-2 px-3 text-right">{isBn ? 'পরিমাণ' : 'Amount'}</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[var(--border-subtle)]">
                                            {(sc.sale_and_return_history || []).length === 0 ? (
                                                <tr><td colSpan={4} className="py-6 text-center text-[var(--text-muted)]">{isBn ? 'কোনো সেল বা রিটার্ন নেই।' : 'No sales or returns found.'}</td></tr>
                                            ) : (sc.sale_and_return_history || []).map((r, i) => (
                                                <tr key={i} className="hover:bg-[var(--bg-hover)]">
                                                    <td className="py-2 px-3 tabular-nums">{r.date}</td>
                                                    <td className="py-2 px-3 font-mono font-semibold">{r.reference_no}</td>
                                                    <td className="py-2 px-3">{r.customer_name}</td>
                                                    <td className="py-2 px-3 text-right font-semibold tabular-nums" style={{ color: r.amount < 0 ? 'var(--danger)' : 'var(--text-primary)' }}>
                                                        {r.amount < 0 ? '-' : ''}৳{fmt(Math.abs(r.amount))}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                ) : (
                                    <table className="w-full text-xs">
                                        <thead>
                                            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                                                <th className="py-2 px-3 text-left">{isBn ? 'তারিখ' : 'Date'}</th>
                                                <th className="py-2 px-3 text-left">{isBn ? 'রেফারেন্স' : 'Ref'}</th>
                                                <th className="py-2 px-3 text-left">{isBn ? 'কাস্টমার' : 'Customer'}</th>
                                                <th className="py-2 px-3 text-center">{isBn ? 'মাধ্যম' : 'Method'}</th>
                                                <th className="py-2 px-3 text-right">{isBn ? 'পরিমাণ' : 'Amount'}</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[var(--border-subtle)]">
                                            {(sc.collection_history || []).length === 0 ? (
                                                <tr><td colSpan={5} className="py-6 text-center text-[var(--text-muted)]">{isBn ? 'কোনো কালেকশন নেই।' : 'No collections found.'}</td></tr>
                                            ) : (sc.collection_history || []).map((c, i) => (
                                                <tr key={i} className="hover:bg-[var(--bg-hover)]">
                                                    <td className="py-2 px-3 tabular-nums">{c.date}</td>
                                                    <td className="py-2 px-3 font-mono font-semibold">{c.reference_no}</td>
                                                    <td className="py-2 px-3">{c.customer_name}</td>
                                                    <td className="py-2 px-3 text-center">{methodLabel(c.method)}</td>
                                                    <td className="py-2 px-3 text-right font-semibold tabular-nums" style={{ color: 'var(--success)' }}>৳{fmt(c.amount)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 4: HISTORY & ADJUSTMENTS */}
            {activeSubTab === 'history' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
                    <div className="neu-card rounded-2xl overflow-hidden">
                        <div className="p-3 border-b border-[var(--border-subtle)] text-xs font-bold text-[var(--text-secondary)]">
                            {isBn ? 'স্যালারি টাইপ ও রেট হিস্টোরি' : 'Salary Type & Rate Timeline'}
                        </div>
                        <div className="divide-y divide-[var(--border-subtle)]">
                            {histories.length === 0 ? (
                                <div className="p-5 text-xs text-center text-[var(--text-muted)]">{isBn ? 'কোনো হিস্টোরি নেই।' : 'No history records.'}</div>
                            ) : histories.map((h) => (
                                <div key={h.id} className="p-3 text-xs space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-[var(--text-primary)]">
                                            {h.salary_type === 'commission' ? `${isBn ? 'কমিশন' : 'Commission'} (${h.commission_rate}%)` : `${isBn ? 'ফিক্সড' : 'Fixed'} (৳${fmt(h.base_salary)})`}
                                        </span>
                                        <span className="neu-well-inline px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums">{h.effective_from_month}</span>
                                    </div>
                                    <div className="text-[11px] text-[var(--text-muted)]">
                                        {h.reason || '—'} {h.changed_by?.name ? `• ${h.changed_by.name}` : ''}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="neu-card rounded-2xl overflow-hidden">
                        <div className="p-3 border-b border-[var(--border-subtle)] text-xs font-bold text-[var(--text-secondary)]">
                            {isBn ? 'ক্লোজড মাসের কমিশন অ্যাডজাস্টমেন্ট লগ' : 'Closed-Month Commission Adjustments'}
                        </div>
                        <div className="divide-y divide-[var(--border-subtle)]">
                            {adjustments.length === 0 ? (
                                <div className="p-5 text-xs text-center text-[var(--text-muted)]">{isBn ? 'কোনো অ্যাডজাস্টমেন্ট নেই।' : 'No adjustments logged.'}</div>
                            ) : adjustments.map((a) => (
                                <div key={a.id} className="p-3 text-xs space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-mono font-bold text-[var(--text-primary)]">{a.invoice_no} ({a.source_month} → {a.target_month || 'Next'})</span>
                                        <span className="font-bold tabular-nums" style={{ color: Number(a.adjustment_amount) >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                                            {Number(a.adjustment_amount) >= 0 ? '+' : ''}৳{fmt(a.adjustment_amount)}
                                        </span>
                                    </div>
                                    <div className="text-[11px] text-[var(--text-muted)]">
                                        {a.reason} • {a.is_applied ? (isBn ? 'সমন্বিত' : 'Applied') : (isBn ? 'অপেক্ষমান' : 'Pending')}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default EmployeeAnalysisView;
