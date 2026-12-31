import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import {
    ShieldCheck, AlertTriangle, HelpCircle, Printer, Loader2,
    TrendingUp, Wallet, ArrowRight, Info,
} from "lucide-react";
import {
    ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis,
    CartesianGrid, Tooltip, Legend,
} from "recharts";
import { useLanguage } from "../../context/LanguageContext";
import { formatTk } from "./loanUiHelpers";

const Tip = ({ text }) => {
    const [open, setOpen] = useState(false);
    return (
        <span className="relative inline-flex items-center ml-1">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                onMouseEnter={() => setOpen(true)}
                onMouseLeave={() => setOpen(false)}
                className="text-[var(--text-muted)] hover:text-[var(--primary)] cursor-pointer"
                aria-label="Info"
            >
                <HelpCircle size={12} />
            </button>
            {open && (
                <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-52 p-2 rounded-lg neu-card border border-[var(--neu-bevel)] text-[10px] font-normal text-[var(--text-primary)] z-50 leading-snug">
                    {text}
                </span>
            )}
        </span>
    );
};

const LoanSurvivalSection = ({
    depotId = null,
    compact = false,
    initialMonth = null,
    externalData = null,
    showControls = true,
    onOpenFull = null,
}) => {
    const { lang } = useLanguage();
    const isBn = lang === "bn";

    const currentYM = initialMonth || new Date().toISOString().slice(0, 7);
    const lastYM = (() => {
        const d = new Date();
        d.setMonth(d.getMonth() - 1);
        return d.toISOString().slice(0, 7);
    })();

    const [periodMode, setPeriodMode] = useState("this_month");
    const [startDate, setStartDate] = useState(`${currentYM}-01`);
    const [endDate, setEndDate] = useState(new Date().toISOString().split("T")[0]);
    const [rangeError, setRangeError] = useState("");
    const [data, setData] = useState(externalData || null);
    const [loading, setLoading] = useState(!externalData);
    const [error, setError] = useState("");
    const [chartMetric, setChartMetric] = useState("free_remaining");

    useEffect(() => {
        if (externalData) {
            setData(externalData);
            setLoading(false);
        }
    }, [externalData]);

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = userRole === "super-admin" || localStorage.getItem("role_id") === "1";
    const needsDepotSelection = isSuperAdmin && (!depotId || depotId === "all") && !externalData;

    const fetchSurvival = useCallback(async () => {
        if (externalData && compact) return;
        if (needsDepotSelection) {
            setLoading(false);
            setError("");
            setData(null);
            return;
        }
        setRangeError("");
        setError("");

        const params = {};
        if (depotId && depotId !== "all") params.depot_id = depotId;

        if (periodMode === "this_month") {
            params.month = currentYM;
        } else if (periodMode === "last_month") {
            params.month = lastYM;
        } else {
            if (!startDate || !endDate) {
                setRangeError(isBn ? "শুরু ও শেষ তারিখ দিন।" : "Select start and end dates.");
                return;
            }
            const diffDays = Math.round((new Date(endDate) - new Date(startDate)) / 86400000);
            if (diffDays < 0) {
                setRangeError(isBn ? "শেষের তারিখ শুরুর আগে হতে পারবে না।" : "End date must be on or after start date.");
                return;
            }
            if (diffDays > 366) {
                setRangeError(isBn ? "সর্বোচ্চ ৩৬৬ দিনের রেঞ্জ নির্বাচন করা যাবে।" : "Date range cannot exceed 366 days.");
                return;
            }
            params.start_date = startDate;
            params.end_date = endDate;
        }

        setLoading(true);
        try {
            const res = await axios.get("/api/loan-survival", { params });
            setData(res.data?.data || null);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    (isBn ? "সার্ভাইভাল ডাটা লোড করা যায়নি।" : "Could not load survival & DSCR data.")
            );
            setData(null);
        } finally {
            setLoading(false);
        }
    }, [compact, externalData, needsDepotSelection, depotId, periodMode, currentYM, lastYM, startDate, endDate, isBn]);

    useEffect(() => {
        if (!externalData || !compact) {
            fetchSurvival();
        }
    }, [fetchSurvival, externalData, compact]);

    const openPdf = () => {
        const params = new URLSearchParams();
        if (depotId && depotId !== "all") params.set("depot_id", depotId);
        if (periodMode === "this_month") params.set("month", currentYM);
        else if (periodMode === "last_month") params.set("month", lastYM);
        else {
            params.set("start_date", startDate);
            params.set("end_date", endDate);
        }
        window.open(`/api/loan-survival-pdf?${params.toString()}`, "_blank");
    };

    if (needsDepotSelection) {
        return (
            <div className="neu-card rounded-2xl p-4 text-xs sm:text-sm text-[var(--text-secondary)] flex items-center gap-2">
                <Info size={16} className="text-[var(--primary)] shrink-0" />
                <span>
                    {isBn
                        ? "ব্যবসার টিকে থাকা ও DSCR বিশ্লেষণ দেখতে প্রথমে একটি ডিপো নির্বাচন করুন।"
                        : "Select a specific depot to view Loan Survival & DSCR analysis."}
                </span>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="neu-card rounded-2xl p-6 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                <Loader2 size={16} className="animate-spin text-[var(--primary)]" />
                {isBn ? "ব্যবসার টিকে থাকা ও DSCR হিসাব হচ্ছে..." : "Calculating business survival & DSCR..."}
            </div>
        );
    }

    if (error) {
        return (
            <div className="neu-card rounded-2xl p-4 text-xs text-[var(--text-secondary)] flex items-center gap-2">
                <Info size={15} style={{ color: "var(--warning)" }} className="shrink-0" />
                <span>{error}</span>
            </div>
        );
    }

    if (!data) return null;

    const wf = data.waterfall || {};
    const ds = data.debt_service || {};
    const cb = data.cash_basis || {};
    const lb = cb.liquid_balances || {};
    const dscr = data.dscr || {};
    const loans = Array.isArray(data.loan_breakdown) ? data.loan_breakdown : [];
    const trend = Array.isArray(data.monthly_trend) ? data.monthly_trend : [];

    const statusKey = dscr.status_key || "no_debt_due";
    const statusPalette = {
        safe: { color: "var(--success)", bg: "var(--success-bg)", border: "var(--success-border)" },
        tight: { color: "var(--warning)", bg: "var(--warning-bg)", border: "var(--warning-border)" },
        risky: { color: "var(--danger)", bg: "var(--danger-bg)", border: "var(--danger-border)" },
        no_debt_due: { color: "var(--text-secondary)", bg: "var(--bg-subtle)", border: "var(--border-subtle)" },
    }[statusKey] || { color: "var(--text-secondary)", bg: "var(--bg-subtle)", border: "var(--border-subtle)" };

    const freeProfit = Number(wf.free_remaining_profit_basis || 0);
    const totalLiquid = Number(lb.total_liquid ?? lb.total ?? 0);

    const ladderSteps = [
        { label: isBn ? "মোট লাভ (Gross Profit)" : "Gross Profit", val: wf.gross_profit, sign: "" },
        { label: isBn ? "পরিচালনা খরচ (ভাড়া, বেতন, চার্জ)" : "Operating Expenses (ex Interest)", val: wf.operating_expenses_ex_interest, sign: "−" },
        { label: isBn ? "অপারেটিং লাভ (সুদের আগে)" : "Operating Profit (before Interest)", val: wf.operating_profit, sign: "=", highlight: true },
        { label: isBn ? "লোনের সুদ" : "Loan Interest Cost", val: wf.loan_interest_cost, sign: "−" },
        { label: isBn ? "নিট লাভ (সুদের পর)" : "Net Profit (after Interest)", val: wf.net_profit, sign: "=", highlight: true },
        { label: isBn ? "লোনের আসল কিস্তি" : "Loan Principal Burden", val: wf.effective_principal_burden, sign: "−" },
        { label: isBn ? "মালিকের উত্তোলন (খরচ নয়)" : "Owner Drawings (Non-OPEX)", val: wf.owner_drawings_outflow, sign: "−" },
        { label: isBn ? "ডিপোর নিট অবশিষ্ট" : "Depot Free Remaining", val: freeProfit, sign: "=", final: true },
    ];

    return (
        <div className="space-y-3">
            {/* HEADER & CONTROLS */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 flex-wrap">
                <div className="flex items-center gap-2">
                    <ShieldCheck size={18} style={{ color: statusPalette.color }} />
                    <div>
                        <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] leading-tight">
                            {isBn ? "ব্যবসার টিকে থাকা ও DSCR বিশ্লেষণ" : "Business Survival & DSCR"}
                        </h3>
                        <p className="text-[11px] text-[var(--text-muted)]">
                            {data.period?.start_date} → {data.period?.end_date}
                        </p>
                    </div>
                </div>

                {showControls && (
                    <div className="flex flex-wrap items-center gap-1.5">
                        {[
                            { k: "this_month", en: "This Month", bn: "চলতি মাস" },
                            { k: "last_month", en: "Last Month", bn: "গত মাস" },
                            { k: "custom", en: "Custom", bn: "কাস্টম" },
                        ].map((m) => (
                            <button
                                key={m.k}
                                type="button"
                                onClick={() => setPeriodMode(m.k)}
                                className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                                    periodMode === m.k ? "neu-btn-primary text-white" : "neu-btn text-[var(--text-secondary)]"
                                }`}
                            >
                                {isBn ? m.bn : m.en}
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={openPdf}
                            className="h-8 px-3 rounded-lg neu-btn text-xs font-semibold inline-flex items-center gap-1 text-[var(--primary)] cursor-pointer"
                        >
                            <Printer size={13} /> {isBn ? "Survival PDF" : "Print PDF"}
                        </button>
                    </div>
                )}

                {compact && onOpenFull && (
                    <button
                        type="button"
                        onClick={onOpenFull}
                        className="h-8 px-3 rounded-lg neu-btn text-xs font-semibold inline-flex items-center gap-1 text-[var(--primary)] cursor-pointer"
                    >
                        {isBn ? "পূর্ণ বিশ্লেষণ দেখুন" : "Open Full Loan Survival"} <ArrowRight size={13} />
                    </button>
                )}
            </div>

            {showControls && periodMode === "custom" && (
                <div className="neu-well-inline p-2.5 rounded-xl flex flex-wrap items-center gap-2 text-xs">
                    <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="h-8 px-2.5 rounded-lg border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)]"
                    />
                    <span>→</span>
                    <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="h-8 px-2.5 rounded-lg border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)]"
                    />
                    <button
                        type="button"
                        onClick={fetchSurvival}
                        className="h-8 px-3 rounded-lg neu-btn-primary text-white font-semibold cursor-pointer"
                    >
                        {isBn ? "হিসাব দেখুন" : "Apply"}
                    </button>
                    {rangeError && <span style={{ color: "var(--danger)" }}>{rangeError}</span>}
                </div>
            )}

            {/* 1-LINE VERDICT BANNER */}
            <div
                className="rounded-xl px-3.5 py-2.5 border flex items-start sm:items-center justify-between gap-2 flex-wrap"
                style={{ backgroundColor: statusPalette.bg, borderColor: statusPalette.border }}
            >
                <div className="flex items-start gap-2 text-xs sm:text-sm text-[var(--text-primary)]">
                    {statusKey === "risky" ? (
                        <AlertTriangle size={16} style={{ color: statusPalette.color }} className="shrink-0 mt-0.5" />
                    ) : (
                        <ShieldCheck size={16} style={{ color: statusPalette.color }} className="shrink-0 mt-0.5" />
                    )}
                    <span>{isBn ? dscr.verdict_bn : dscr.verdict_en}</span>
                </div>
                <span
                    className="px-2.5 py-0.5 rounded-full text-xs font-bold shrink-0"
                    style={{ color: statusPalette.color, backgroundColor: "var(--neu-surface)" }}
                >
                    {isBn ? dscr.status_bn : dscr.status_en}
                    {dscr.dscr_profit !== null && dscr.dscr_profit !== undefined ? ` · ${dscr.dscr_profit}x` : ""}
                </span>
            </div>

            {/* 4 KPI CARDS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <div className="neu-card p-3.5 rounded-2xl">
                    <div className="text-xs text-[var(--text-muted)] flex items-center">
                        {isBn ? "নিট লাভ (সুদের পর)" : "Net Profit (after Interest)"}
                        <Tip text={isBn ? "সব খরচ ও লোনের সুদ বাদ দেওয়ার পর প্রকৃত লাভ।" : "Profit after OPEX, payroll accruals, bank charges, and loan interest."} />
                    </div>
                    <div className="text-xl font-bold mt-1 tabular-nums text-[var(--text-primary)]">{formatTk(wf.net_profit, 0)}</div>
                </div>

                <div className="neu-card p-3.5 rounded-2xl">
                    <div className="text-xs text-[var(--text-muted)] flex items-center">
                        {isBn ? "নিট অবশিষ্ট (আসল ও উত্তোলনের পর)" : "Free Remaining"}
                        <Tip text={isBn ? "নিট লাভ থেকে লোনের আসল কিস্তি ও মালিকের উত্তোলন বাদ দিলে যা থাকে।" : "Net Profit minus Loan Principal Burden and Owner Drawings."} />
                    </div>
                    <div className="text-xl font-bold mt-1 tabular-nums" style={{ color: freeProfit < 0 ? "var(--danger)" : "var(--success)" }}>
                        {freeProfit > 0 ? "+" : ""}{formatTk(freeProfit, 0)}
                    </div>
                </div>

                <div className="neu-card p-3.5 rounded-2xl">
                    <div className="text-xs text-[var(--text-muted)] flex items-center">
                        {isBn ? "DSCR (লাভ ভিত্তিক)" : "DSCR — Profit Basis"}
                        <Tip text={isBn ? "অপারেটিং লাভ ÷ লোনের মোট কিস্তি। >= ১.২৫x নিরাপদ, ১.০০–১.২৪x টানাটানি, < ১.০০x ঝুঁকিপূর্ণ।" : "Operating Profit / Effective Debt Service. >=1.25x Safe, 1.00–1.24x Tight, <1.00x Risky."} />
                    </div>
                    <div className="text-xl font-bold mt-1 tabular-nums" style={{ color: statusPalette.color }}>
                        {dscr.dscr_profit !== null && dscr.dscr_profit !== undefined ? `${dscr.dscr_profit}x` : "N/A"}
                    </div>
                </div>

                <div className="neu-card p-3.5 rounded-2xl">
                    <div className="text-xs text-[var(--text-muted)] flex items-center">
                        {isBn ? "DSCR (ক্যাশ ভিত্তিক) ও ক্যাশ কুশন" : "DSCR — Cash Basis"}
                        <Tip text={isBn ? "প্রকৃত ক্যাশ ফ্লো দিয়ে কিস্তি পরিশোধের সক্ষমতা ও বর্তমান নগদ/ব্যাংক ব্যালেন্স।" : "Operating Cash Flow / Debt Service alongside current Cash + Bank + MFS balance."} />
                    </div>
                    <div className="text-xl font-bold mt-1 tabular-nums text-[var(--text-primary)]">
                        {dscr.dscr_cash !== null && dscr.dscr_cash !== undefined ? `${dscr.dscr_cash}x` : "N/A"}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5 flex items-center gap-1 tabular-nums">
                        <Wallet size={11} /> {isBn ? "নগদ কুশন:" : "Liquid:"} {formatTk(totalLiquid, 0)}
                    </div>
                </div>
            </div>

            {/* WATERFALL LADDER + SCHEDULED VS PAID */}
            <div className={`grid grid-cols-1 ${compact ? "" : "lg:grid-cols-12"} gap-3`}>
                <div className={`${compact ? "" : "lg:col-span-7"} neu-card p-3.5 rounded-2xl space-y-1.5`}>
                    <div className="text-xs font-bold text-[var(--text-primary)] mb-2">
                        {isBn ? "লাভ ও অবশিষ্ট হিসাব (Waterfall)" : "Profit & Survival Waterfall"}
                    </div>
                    {ladderSteps.map((st, idx) => (
                        <div
                            key={idx}
                            className={`flex items-center justify-between text-xs tabular-nums px-2.5 py-1.5 rounded-lg ${
                                st.final
                                    ? "bg-[var(--bg-subtle)] font-bold border border-[var(--neu-bevel)]"
                                    : st.highlight
                                        ? "bg-[var(--bg-subtle)]/60 font-semibold"
                                        : ""
                            }`}
                        >
                            <span className="text-[var(--text-secondary)]">
                                {st.sign && <span className="inline-block w-4 font-bold">{st.sign}</span>}
                                {st.label}
                            </span>
                            <span
                                style={{
                                    color: st.final
                                        ? freeProfit < 0 ? "var(--danger)" : "var(--success)"
                                        : st.sign === "−" ? "var(--danger)" : "var(--text-primary)",
                                }}
                            >
                                {formatTk(st.val, 0)}
                            </span>
                        </div>
                    ))}
                    <div className="text-[11px] text-[var(--text-muted)] pt-1.5 flex items-center justify-between px-2">
                        <span>{isBn ? "মালিকের মূলধন জমা (লাভে ধরা হয়নি)" : "Owner Capital Inflow (Not Profit)"}</span>
                        <span className="tabular-nums font-semibold">{formatTk(wf.owner_capital_inflow, 0)}</span>
                    </div>
                </div>

                {!compact && (
                    <div className="lg:col-span-5 neu-card p-3.5 rounded-2xl space-y-3">
                        <div>
                            <div className="text-xs font-bold text-[var(--text-primary)] mb-2">
                                {isBn ? "নির্ধারিত কিস্তি বনাম প্রকৃত পরিশোধ" : "Scheduled Obligation vs Actual Paid"}
                            </div>
                            <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                                <div className="neu-well-inline p-2.5 rounded-xl">
                                    <div className="text-[var(--text-muted)] text-[10px]">{isBn ? "নির্ধারিত মোট কিস্তি" : "Scheduled Due"}</div>
                                    <div className="font-bold text-sm mt-0.5 text-[var(--text-primary)]">{formatTk(ds.total_scheduled_debt_service, 0)}</div>
                                </div>
                                <div className="neu-well-inline p-2.5 rounded-xl">
                                    <div className="text-[var(--text-muted)] text-[10px]">{isBn ? "প্রকৃত পরিশোধিত" : "Actual Paid"}</div>
                                    <div className="font-bold text-sm mt-0.5" style={{ color: "var(--success)" }}>{formatTk(ds.total_paid_debt_service, 0)}</div>
                                </div>
                            </div>
                            <p className="text-[10px] text-[var(--text-muted)] mt-2">
                                {isBn
                                    ? `ভিত্তি: ${ds.debt_basis === "scheduled_plus_unscheduled_paid" ? "নির্ধারিত কিস্তি + অনির্ধারিত পরিশোধ (কিস্তি মিস করলে নিরাপদ দেখাবে না)" : "শুধু প্রকৃত পরিশোধ"}`
                                    : `Basis: ${ds.debt_basis === "scheduled_plus_unscheduled_paid" ? "Scheduled + Unscheduled Paid (skipped EMIs still count)" : "Actual Paid Only"}`}
                            </p>
                        </div>

                        <div className="pt-2 border-t border-[var(--border-subtle)] text-xs space-y-1 tabular-nums">
                            <div className="flex justify-between">
                                <span className="text-[var(--text-muted)]">{isBn ? "নগদ (Cash)" : "Hand Cash"}</span>
                                <span className="font-semibold">{formatTk(lb.cash, 0)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-[var(--text-muted)]">{isBn ? "ব্যাংক (Bank)" : "Bank"}</span>
                                <span className="font-semibold">{formatTk(lb.bank, 0)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-[var(--text-muted)]">{isBn ? "মোবাইল ব্যাংক (MFS)" : "Mobile Bank"}</span>
                                <span className="font-semibold">{formatTk(lb.mobile_bank, 0)}</span>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* TREND CHART */}
            {!compact && trend.length > 0 && (
                <div className="neu-card p-3.5 rounded-2xl">
                    <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                        <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                            <TrendingUp size={15} className="text-[var(--primary)]" />
                            {isBn ? "মাসিক লাভ ও টিকে থাকার প্রবণতা" : "Monthly Profit & Survival Trend"}
                        </h4>
                        <div className="inline-flex gap-1">
                            {[
                                { k: "free_remaining", en: "Free Remaining", bn: "অবশিষ্ট" },
                                { k: "operating_cash_flow", en: "Cash Flow", bn: "ক্যাশ ফ্লো" },
                            ].map((cm) => (
                                <button
                                    key={cm.k}
                                    type="button"
                                    onClick={() => setChartMetric(cm.k)}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer ${
                                        chartMetric === cm.k ? "bg-[var(--primary)] text-white" : "neu-well-inline text-[var(--text-muted)]"
                                    }`}
                                >
                                    {isBn ? cm.bn : cm.en}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="h-56">
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart data={trend}>
                                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                                <YAxis tick={{ fontSize: 11, fill: "var(--text-secondary)" }} />
                                <Tooltip formatter={(val) => formatTk(val, 0)} />
                                <Legend />
                                <Bar dataKey="net_profit" name={isBn ? "নিট লাভ" : "Net Profit"} fill="var(--primary)" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="principal_burden" name={isBn ? "আসল কিস্তি" : "Principal Due"} fill="var(--warning)" radius={[4, 4, 0, 0]} />
                                <Line
                                    type="monotone"
                                    dataKey={chartMetric}
                                    name={chartMetric === "free_remaining" ? (isBn ? "নিট অবশিষ্ট" : "Free Remaining") : (isBn ? "ক্যাশ ফ্লো" : "Cash Flow")}
                                    stroke="var(--success)"
                                    strokeWidth={2}
                                />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            {/* PER-LOAN OBLIGATION TABLE */}
            {!compact && loans.length > 0 && (
                <div className="neu-card rounded-2xl overflow-hidden">
                    <div className="px-3.5 py-2.5 border-b border-[var(--border-subtle)] text-xs font-bold text-[var(--text-primary)]">
                        {isBn ? "লোনভিত্তিক চলতি সময়ের দায়" : "Per-Loan Obligation Breakdown"}
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                                <tr>
                                    <th className="px-3 py-2 text-left">{isBn ? "কোড" : "Code"}</th>
                                    <th className="px-3 py-2 text-left">{isBn ? "ঋণদাতা" : "Lender"}</th>
                                    <th className="px-3 py-2 text-center">{isBn ? "মোড" : "Mode"}</th>
                                    <th className="px-3 py-2 text-right">{isBn ? "সুদ" : "Interest"}</th>
                                    <th className="px-3 py-2 text-right">{isBn ? "আসল" : "Principal"}</th>
                                    <th className="px-3 py-2 text-right">{isBn ? "পরিশোধ" : "Paid"}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loans.map((l) => (
                                    <tr key={l.loan_id} className="border-t border-[var(--border-subtle)] tabular-nums">
                                        <td className="px-3 py-2 font-semibold text-[var(--primary)]">{l.loan_code_display}</td>
                                        <td className="px-3 py-2">{l.lender_name}</td>
                                        <td className="px-3 py-2 text-center">
                                            <span className="neu-chip px-2 py-0.5 rounded-full text-[10px]">
                                                {l.accrual_mode === "principal_only" ? (isBn ? "নতুন" : "New Mode") : (isBn ? "পুরোনো" : "Old Mode")}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2 text-right">{formatTk(l.period_interest_due, 0)}</td>
                                        <td className="px-3 py-2 text-right">{formatTk(l.period_principal_due, 0)}</td>
                                        <td className="px-3 py-2 text-right font-semibold" style={{ color: "var(--success)" }}>{formatTk(l.period_paid, 0)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LoanSurvivalSection;
