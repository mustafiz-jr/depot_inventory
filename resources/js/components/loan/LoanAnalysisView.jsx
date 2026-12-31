import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import {
    ArrowLeft, Loader2, Wallet, TrendingUp, Printer, Calendar,
    FileText, History, Layers, Info, Trash2, GitBranch, FileDown, ShieldCheck,
} from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import BalanceBadge from "../BalanceBadge";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";
import LoanLifecycleModal from "./LoanLifecycleModal";
import {
    SCHEDULE_STATUS_MAP,
    formatTk,
    getLoanCodeDisplay,
    isLegacyLoan,
} from "./loanUiHelpers";

const LoanAnalysisView = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { lang } = useLanguage();
    const isBn = lang === "bn";
    const { hasPermission } = usePermissions();

    const canPay = hasPermission("loans.payment");
    const canInterest = hasPermission("loans.interest_generate");
    const canSettleRenew = hasPermission("loans.settle_renew");
    const canLedgerDelete = hasPermission("loan_ledger.delete");
    const canSchedulePdf = hasPermission("loans.view") || hasPermission("loans.performance");
    const canCertPdf = hasPermission("loans.view") || canSettleRenew;

    const [activeTab, setActiveTab] = useState("summary");
    const [loading, setLoading] = useState(true);
    const [loan, setLoan] = useState(null);
    const [ledgerData, setLedgerData] = useState([]);
    const [openingDisplay, setOpeningDisplay] = useState(0);
    const [history, setHistory] = useState({ rate_histories: [], modifications: [] });

    const [modalAction, setModalAction] = useState(null);

    const fetchAll = useCallback(async () => {
        setLoading(true);
        try {
            const loanRes = await axios.get(`/api/loan-show/${id}`);
            const loanObj = loanRes.data?.data || loanRes.data;
            setLoan(loanObj);

            const startDate = loanObj?.start_date?.split("T")[0] || "2020-01-01";
            const endDate = new Date(Date.now() + 365 * 86400000).toISOString().split("T")[0];

            const [ledgerRes, histRes] = await Promise.allSettled([
                axios.get("/api/loan-ledger-show", {
                    params: { loan_id: id, start_date: startDate, end_date: endDate },
                }),
                axios.get(`/api/loan-history/${id}`),
            ]);

            if (ledgerRes.status === "fulfilled") {
                setLedgerData(Array.isArray(ledgerRes.value.data?.ledger_data) ? ledgerRes.value.data.ledger_data : []);
                setOpeningDisplay(Number(ledgerRes.value.data?.display_opening_balance || 0));
            }
            if (histRes.status === "fulfilled") {
                setHistory({
                    rate_histories: Array.isArray(histRes.value.data?.rate_histories) ? histRes.value.data.rate_histories : [],
                    modifications: Array.isArray(histRes.value.data?.modifications) ? histRes.value.data.modifications : [],
                });
            }
        } catch (err) {
            SweetAlert.error(
                isBn ? "ত্রুটি" : "Error",
                err.response?.data?.message || (isBn ? "লোনের বিস্তারিত আনা যায়নি।" : "Could not load loan details.")
            );
            navigate("/loan-list");
        } finally {
            setLoading(false);
        }
    }, [id, isBn, navigate]);

    useEffect(() => {
        fetchAll();
    }, [fetchAll]);

    const ledgerWithRunning = useMemo(() => {
        let running = openingDisplay;
        return ledgerData.map((row) => {
            const debit = Number(row.debit || 0);
            const credit = Number(row.credit || 0);
            running = Number((running + credit - debit).toFixed(2));
            return { ...row, running_display: running };
        });
    }, [ledgerData, openingDisplay]);

    const handleDeleteLedger = async (row) => {
        const res = await SweetAlert.confirm(
            isBn ? "লেজার এন্ট্রি মুছে ফেলবেন?" : "Delete Ledger Entry?",
            isBn ? "সংযুক্ত পেমেন্ট থাকলে তা-ও মুছে যাবে।" : "Protected entries cannot be deleted directly."
        );
        if (!res.isConfirmed) return;
        try {
            await axios.delete(`/api/loan-ledger-delete/${row.id}`, {
                params: { loan_id: loan.id, depot_id: loan.depot_id, payment_id: row.payment_id || undefined },
            });
            SweetAlert.toast(isBn ? "এন্ট্রি মুছে ফেলা হয়েছে।" : "Ledger entry deleted.", "success");
            fetchAll();
        } catch (err) {
            SweetAlert.error(
                isBn ? "মুছে ফেলা যায়নি" : "Cannot Delete",
                err.response?.data?.message || (isBn ? "এই এন্ট্রিটি সুরক্ষিত।" : "This entry is protected.")
            );
        }
    };

    if (loading || !loan) {
        return (
            <div className="flex items-center justify-center h-64 gap-2 text-sm text-[var(--text-muted)]">
                <Loader2 className="w-5 h-5 animate-spin text-[var(--primary)]" />
                {isBn ? "লোন বিশ্লেষণ লোড হচ্ছে..." : "Loading loan analysis..."}
            </div>
        );
    }

    const legacy = isLegacyLoan(loan);
    const schedules = Array.isArray(loan.schedules) ? loan.schedules : [];
    const remPrincipal = Number(loan.remaining_principal ?? loan.principal_amount ?? 0);
    const unpaidInterest = Number(loan.unpaid_interest ?? 0);
    const unpaidCharges = Number(loan.unpaid_charges ?? 0);
    const displayBal = typeof loan.display_balance === "number"
        ? loan.display_balance
        : -(Number(loan.current_balance_due) || 0);

    const closureMap = {
        paid_off: { en: "Paid Off", bn: "সম্পূর্ণ পরিশোধিত" },
        early_settled: { en: "Early Settled", bn: "আগাম নিষ্পত্তি" },
        renewed: { en: "Renewed", bn: "রিনিউকৃত" },
    };

    return (
        <div className="w-full p-3 sm:p-4 space-y-3.5">
            {/* HEADER */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="neu-well-inline px-2 py-0.5 rounded-lg text-xs font-bold text-[var(--primary)] tabular-nums">
                            {getLoanCodeDisplay(loan)}
                        </span>
                        <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-[var(--text-primary)] truncate">
                            {loan.lender_name}
                        </h1>
                        <span className={loan.status === "active" ? "active-badge" : loan.status === "completed" ? "success-badge" : "inactive-badge"}>
                            {loan.status}
                        </span>
                        {loan.closure_type && closureMap[loan.closure_type] && (
                            <span className="neu-chip px-2 py-0.5 rounded-full text-[11px] font-semibold text-[var(--info)]">
                                {isBn ? closureMap[loan.closure_type].bn : closureMap[loan.closure_type].en}
                            </span>
                        )}
                        {legacy && (
                            <span className="neu-chip px-2 py-0.5 rounded-full text-[11px] font-semibold text-[var(--text-muted)]">
                                {isBn ? "পুরোনো মোড" : "Old Mode"}
                            </span>
                        )}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] flex items-center gap-3 flex-wrap">
                        <span>{loan.lender_phone || "N/A"}</span>
                        <span>· {loan.lender_type === "bank" ? (isBn ? "ব্যাংক লোন" : "Bank Loan") : (isBn ? "প্রাইভেট ইনভেস্টর" : "Private Investor")}</span>
                        {loan.parent_loan_id && (
                            <button
                                type="button"
                                onClick={() => navigate(`/loan-analysis/${loan.parent_loan_id}`)}
                                className="inline-flex items-center gap-1 text-[var(--primary)] font-semibold hover:underline cursor-pointer"
                            >
                                <GitBranch size={12} /> {isBn ? `পূর্ববর্তী লোন #${loan.parent_loan_id}` : `Parent Loan #${loan.parent_loan_id}`}
                            </button>
                        )}
                    </div>
                </div>

                {/* ACTION BAR */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canPay && loan.status === "active" && (
                        <button
                            type="button"
                            onClick={() => navigate("/loan-payment")}
                            className="h-9 px-3.5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <Wallet size={14} /> {isBn ? "পেমেন্ট করুন" : "Pay"}
                        </button>
                    )}
                    {canInterest && loan.status === "active" && !legacy && (
                        <button
                            type="button"
                            onClick={() => setModalAction("accrue")}
                            className="h-9 px-3 rounded-xl neu-btn text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--warning)] cursor-pointer"
                        >
                            <TrendingUp size={14} /> {isBn ? "সুদ যোগ" : "Accrue Interest"}
                        </button>
                    )}
                    {canSchedulePdf && (
                        <button
                            type="button"
                            onClick={() => window.open(`/api/loan-schedule-pdf/${loan.id}`, "_blank")}
                            className="h-9 px-3 rounded-xl neu-btn text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--primary)] cursor-pointer"
                        >
                            <FileDown size={14} /> {isBn ? "শিডিউল PDF" : "Schedule PDF"}
                        </button>
                    )}
                    {canCertPdf && loan.status === "completed" && (
                        <button
                            type="button"
                            onClick={() => window.open(`/api/loan-closure-certificate-pdf/${loan.id}`, "_blank")}
                            className="h-9 px-3 rounded-xl neu-btn text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            style={{ color: "var(--success)" }}
                        >
                            <ShieldCheck size={14} /> {isBn ? "ক্লোজার সার্টিফিকেট" : "Closure Certificate"}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => navigate(`/ledger?type=loan&id=${loan.id}&start_date=${loan.start_date?.split("T")[0] || "2020-01-01"}&end_date=${new Date().toISOString().split("T")[0]}&depot_id=${loan.depot_id}`)}
                        className="h-9 px-3 rounded-xl neu-btn text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--text-primary)] cursor-pointer"
                    >
                        <Printer size={14} /> {isBn ? "লেজার প্রিন্ট" : "Print Ledger"}
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate("/loan-list")}
                        className="h-9 px-3 rounded-xl neu-btn text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--text-secondary)] cursor-pointer"
                    >
                        <ArrowLeft size={14} /> {isBn ? "লোন তালিকা" : "Back to Loans"}
                    </button>
                </div>
            </div>

            {/* 4 KPI CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <div className="neu-card p-3.5 rounded-2xl">
                    <div className="text-xs text-[var(--text-muted)]">{isBn ? "বাকি আসল" : "Remaining Principal"}</div>
                    <div className="text-xl font-bold mt-1 tabular-nums text-[var(--text-primary)]">{formatTk(remPrincipal)}</div>
                </div>
                <div className="neu-card p-3.5 rounded-2xl">
                    <div className="text-xs text-[var(--text-muted)]">{isBn ? "বাকি সুদ" : "Unpaid Interest"}</div>
                    <div className="text-xl font-bold mt-1 tabular-nums" style={{ color: "var(--warning)" }}>{formatTk(unpaidInterest)}</div>
                </div>
                <div className="neu-card p-3.5 rounded-2xl">
                    <div className="text-xs text-[var(--text-muted)]">{isBn ? "বাকি চার্জ" : "Unpaid Charges"}</div>
                    <div className="text-xl font-bold mt-1 tabular-nums" style={{ color: "var(--danger)" }}>{formatTk(unpaidCharges)}</div>
                </div>
                <div className="neu-card p-3.5 rounded-2xl flex flex-col justify-between">
                    <div className="text-xs text-[var(--text-muted)]">{isBn ? "সমাপনী ব্যালেন্স" : "Unified Closing Balance"}</div>
                    <div className="mt-1">
                        <BalanceBadge entity="loan" value={displayBal} isBn={isBn} showAmount />
                    </div>
                </div>
            </div>

            {/* 4 SUB-TABS */}
            <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl max-w-full">
                {[
                    { key: "summary", icon: Info, en: "Summary", bn: "সারসংক্ষেপ" },
                    { key: "schedule", icon: Calendar, en: "Schedule", bn: "কিস্তি তালিকা" },
                    { key: "ledger", icon: FileText, en: "Ledger", bn: "লেজার" },
                    { key: "history", icon: History, en: "History & Renewals", bn: "ইতিহাস ও রিনিউ" },
                ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => setActiveTab(tab.key)}
                            className={`neu-tab-btn px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                activeTab === tab.key ? "neu-tab-btn--active" : ""
                            }`}
                        >
                            <Icon size={14} /> {isBn ? tab.bn : tab.en}
                        </button>
                    );
                })}
            </div>

            {/* SUMMARY TAB */}
            {activeTab === "summary" && (
                <div className="neu-card p-4 rounded-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs sm:text-sm">
                    <div className="neu-well-inline p-3 rounded-xl">
                        <div className="text-[var(--text-muted)] text-xs">{isBn ? "মূল আসল" : "Original Principal"}</div>
                        <div className="font-bold tabular-nums mt-0.5">{formatTk(loan.principal_amount)}</div>
                    </div>
                    <div className="neu-well-inline p-3 rounded-xl">
                        <div className="text-[var(--text-muted)] text-xs">{isBn ? "সুদের হার" : "Interest Rate"}</div>
                        <div className="font-bold tabular-nums mt-0.5">
                            {loan.annual_interest_rate}% / {loan.rate_period === "monthly" ? (isBn ? "মাসিক" : "Monthly") : (isBn ? "বার্ষিক" : "Annual")} ({loan.interest_type})
                        </div>
                    </div>
                    <div className="neu-well-inline p-3 rounded-xl">
                        <div className="text-[var(--text-muted)] text-xs">{isBn ? "মেয়াদ ও দেয়ার দিন" : "Duration & Due Day"}</div>
                        <div className="font-bold tabular-nums mt-0.5">
                            {loan.loan_duration_value ? `${loan.loan_duration_value} ${loan.loan_duration_unit}` : (isBn ? "চলমান" : "Open-Ended")} · {isBn ? `প্রতি মাসের ${loan.due_day || "-"} তারিখ` : `Day ${loan.due_day || "-"}`}
                        </div>
                    </div>
                    <div className="neu-well-inline p-3 rounded-xl">
                        <div className="text-[var(--text-muted)] text-xs">{isBn ? "সুদ যোগের নিয়ম" : "Accrual Trigger"}</div>
                        <div className="font-bold mt-0.5">
                            {loan.accrual_trigger === "auto_on_due_day"
                                ? (isBn ? "নির্ধারিত তারিখে অটো যোগ" : "Auto-add on due date")
                                : (isBn ? "ম্যানুয়াল কনফার্মেশন" : "Manual Review")}
                        </div>
                    </div>
                    <div className="neu-well-inline p-3 rounded-xl">
                        <div className="text-[var(--text-muted)] text-xs">{isBn ? "মোট পরিশোধিত" : "Total Paid"}</div>
                        <div className="font-bold tabular-nums mt-0.5" style={{ color: "var(--success)" }}>
                            {formatTk(loan.total_paid_amount || 0)}
                        </div>
                    </div>
                    <div className="neu-well-inline p-3 rounded-xl">
                        <div className="text-[var(--text-muted)] text-xs">{isBn ? "শুরুর তারিখ" : "Start Date"}</div>
                        <div className="font-bold tabular-nums mt-0.5">{loan.start_date?.split("T")[0] || "N/A"}</div>
                    </div>
                    {loan.note && (
                        <div className="sm:col-span-2 lg:col-span-3 neu-well-inline p-3 rounded-xl text-xs text-[var(--text-secondary)]">
                            <b>{isBn ? "নোট:" : "Note:"}</b> {loan.note}
                        </div>
                    )}
                </div>
            )}

            {/* SCHEDULE TAB */}
            {activeTab === "schedule" && (
                <div className="neu-card rounded-2xl overflow-hidden">
                    {schedules.length === 0 ? (
                        <div className="p-8 text-center text-xs sm:text-sm text-[var(--text-muted)]">
                            {legacy
                                ? (isBn ? "পুরোনো ফরম্যাটের লোনে কিস্তির শিডিউল নেই।" : "No installment schedule exists for this Old Mode loan.")
                                : (isBn ? "কোনো কিস্তি পাওয়া যায়নি।" : "No schedules found.")}
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                                    <tr>
                                        <th className="px-3 py-2.5 text-left">#</th>
                                        <th className="px-3 py-2.5 text-left">{isBn ? "তারিখ" : "Due Date"}</th>
                                        <th className="px-3 py-2.5 text-right">{isBn ? "প্রারম্ভিক আসল" : "Opening P"}</th>
                                        <th className="px-3 py-2.5 text-right">{isBn ? "আসল" : "Principal"}</th>
                                        <th className="px-3 py-2.5 text-right">{isBn ? "সুদ" : "Interest"}</th>
                                        <th className="px-3 py-2.5 text-right">{isBn ? "চার্জ" : "Charge"}</th>
                                        <th className="px-3 py-2.5 text-right">{isBn ? "প্রত্যাশিত" : "Expected"}</th>
                                        <th className="px-3 py-2.5 text-right">{isBn ? "পরিশোধ" : "Paid"}</th>
                                        <th className="px-3 py-2.5 text-center">{isBn ? "অবস্থা" : "Status"}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {schedules.map((s) => {
                                        const st = SCHEDULE_STATUS_MAP[s.status] || SCHEDULE_STATUS_MAP.pending;
                                        return (
                                            <tr key={s.id} className="border-t border-[var(--border-subtle)] tabular-nums">
                                                <td className="px-3 py-2 font-semibold">{s.installment_no}</td>
                                                <td className="px-3 py-2">{s.due_date?.split("T")[0]}</td>
                                                <td className="px-3 py-2 text-right">{formatTk(s.opening_principal, 0)}</td>
                                                <td className="px-3 py-2 text-right">{formatTk(s.expected_principal, 0)}</td>
                                                <td className="px-3 py-2 text-right">{formatTk(s.expected_interest, 0)}</td>
                                                <td className="px-3 py-2 text-right">{formatTk(s.expected_charge, 0)}</td>
                                                <td className="px-3 py-2 text-right font-semibold">{formatTk(s.expected_total, 0)}</td>
                                                <td className="px-3 py-2 text-right font-semibold" style={{ color: "var(--success)" }}>{formatTk(s.paid_total, 0)}</td>
                                                <td className="px-3 py-2 text-center">
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold" style={{ color: st.color, backgroundColor: st.bg }}>
                                                        {isBn ? st.bn : st.en}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* LEDGER TAB */}
            {activeTab === "ledger" && (
                <div className="neu-card rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                                <tr>
                                    <th className="px-3 py-2.5 text-left">{isBn ? "তারিখ" : "Date"}</th>
                                    <th className="px-3 py-2.5 text-left">{isBn ? "রেফ" : "Ref"}</th>
                                    <th className="px-3 py-2.5 text-left">{isBn ? "ধরন" : "Entry Type"}</th>
                                    <th className="px-3 py-2.5 text-right">{isBn ? "আসল (+/-)" : "Principal"}</th>
                                    <th className="px-3 py-2.5 text-right">{isBn ? "সুদ (+/-)" : "Interest"}</th>
                                    <th className="px-3 py-2.5 text-right">{isBn ? "চার্জ (+/-)" : "Charge"}</th>
                                    <th className="px-3 py-2.5 text-right">{isBn ? "ডেবিট" : "Debit"}</th>
                                    <th className="px-3 py-2.5 text-right">{isBn ? "ক্রেডিট" : "Credit"}</th>
                                    <th className="px-3 py-2.5 text-right">{isBn ? "ব্যালেন্স" : "Balance"}</th>
                                    {canLedgerDelete && <th className="px-3 py-2.5 text-center">{isBn ? "মুছুন" : "Del"}</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {ledgerWithRunning.map((row) => (
                                    <tr key={row.id} className="border-t border-[var(--border-subtle)] tabular-nums">
                                        <td className="px-3 py-2">{row.date?.split("T")[0]}</td>
                                        <td className="px-3 py-2 font-medium">{row.reference_no}</td>
                                        <td className="px-3 py-2">
                                            <span className="neu-chip px-2 py-0.5 rounded-full text-[10px] font-semibold">
                                                {isBn ? (row.entry_label_bn || row.entry_type_display) : (row.entry_label_en || row.entry_type_display)}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2 text-right">{Number(row.principal_delta || 0) !== 0 ? formatTk(row.principal_delta, 0) : "—"}</td>
                                        <td className="px-3 py-2 text-right">{Number(row.interest_delta || 0) !== 0 ? formatTk(row.interest_delta, 0) : "—"}</td>
                                        <td className="px-3 py-2 text-right">{Number(row.charge_delta || 0) !== 0 ? formatTk(row.charge_delta, 0) : "—"}</td>
                                        <td className="px-3 py-2 text-right" style={{ color: "var(--danger)" }}>{Number(row.debit) > 0 ? formatTk(row.debit, 0) : "—"}</td>
                                        <td className="px-3 py-2 text-right" style={{ color: "var(--success)" }}>{Number(row.credit) > 0 ? formatTk(row.credit, 0) : "—"}</td>
                                        <td className="px-3 py-2 text-right font-bold" style={{ color: row.running_display < 0 ? "var(--danger)" : row.running_display > 0 ? "var(--success)" : "var(--text-primary)" }}>
                                            {row.running_display < 0 ? `-${formatTk(Math.abs(row.running_display), 0)}` : formatTk(row.running_display, 0)}
                                        </td>
                                        {canLedgerDelete && (
                                            <td className="px-3 py-2 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteLedger(row)}
                                                    className="p-1 rounded-lg hover:bg-[var(--danger-bg)] cursor-pointer"
                                                    style={{ color: "var(--danger)" }}
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* HISTORY & RENEWALS TAB */}
            {activeTab === "history" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    <div className="neu-card p-3.5 rounded-2xl space-y-2.5">
                        <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                            <TrendingUp size={15} className="text-[var(--primary)]" />
                            {isBn ? "সুদের হারের ইতিহাস" : "Interest Rate History"}
                        </h3>
                        {history.rate_histories.length === 0 ? (
                            <p className="text-xs text-[var(--text-muted)] py-4 text-center">{isBn ? "কোনো হার পরিবর্তন হয়নি।" : "No rate changes recorded."}</p>
                        ) : (
                            <div className="space-y-2">
                                {history.rate_histories.map((rh) => (
                                    <div key={rh.id} className="neu-well-inline p-2.5 rounded-xl text-xs space-y-0.5 tabular-nums">
                                        <div className="font-semibold text-[var(--text-primary)]">
                                            {rh.old_rate}% → {rh.new_rate}% ({rh.new_rate_period || "annual"})
                                        </div>
                                        <div className="text-[var(--text-muted)]">
                                            {isBn ? "কার্যকর মাস:" : "Effective from:"} {rh.effective_from_month} · {rh.changed_by?.name || "System"}
                                        </div>
                                        {rh.reason && <div className="text-[var(--text-secondary)]">{rh.reason}</div>}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="neu-card p-3.5 rounded-2xl space-y-2.5">
                        <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                            <Layers size={15} className="text-[var(--primary)]" />
                            {isBn ? "পরিবর্তন ও রিনিউ লগ" : "Modifications & Renewals"}
                        </h3>
                        {history.modifications.length === 0 ? (
                            <p className="text-xs text-[var(--text-muted)] py-4 text-center">{isBn ? "কোনো পরিবর্তন রেকর্ড নেই।" : "No modifications recorded."}</p>
                        ) : (
                            <div className="space-y-2">
                                {history.modifications.map((m) => (
                                    <div key={m.id} className="neu-well-inline p-2.5 rounded-xl text-xs space-y-0.5 tabular-nums">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-semibold text-[var(--text-primary)] uppercase">{String(m.action_type || "").replace(/_/g, " ")}</span>
                                            <span className="text-[var(--text-muted)]">{m.effective_date?.split("T")[0]}</span>
                                        </div>
                                        <div className="text-[var(--text-secondary)]">
                                            {formatTk(m.old_principal || 0, 0)} → {formatTk(m.new_principal || 0, 0)}
                                            {Number(m.cash_movement_amount || 0) > 0 && ` (Cash: ${formatTk(m.cash_movement_amount, 0)})`}
                                        </div>
                                        {m.related_loan && (
                                            <button
                                                type="button"
                                                onClick={() => navigate(`/loan-analysis/${m.related_loan.id}`)}
                                                className="text-[var(--primary)] font-semibold hover:underline cursor-pointer"
                                            >
                                                → {m.related_loan.loan_code || `LN-#${m.related_loan.id}`} ({m.related_loan.lender_name})
                                            </button>
                                        )}
                                        {m.reason && <div className="text-[var(--text-muted)]">{m.reason}</div>}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            <LoanLifecycleModal
                loan={loan}
                action={modalAction}
                onClose={() => setModalAction(null)}
                onSuccess={fetchAll}
                isBn={isBn}
            />
        </div>
    );
};

export default LoanAnalysisView;
