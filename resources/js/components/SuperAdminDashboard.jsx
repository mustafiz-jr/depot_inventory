import React, { useState, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
    Building2,
    CheckCircle2,
    AlertTriangle,
    XCircle,
    DollarSign,
    ShieldCheck,
    RefreshCw,
    Search,
    Plus,
    FileText,
    History,
    X,
    Calendar,
    Save,
} from "lucide-react";
import SweetAlert from "./form/SweetAlert";
import { useLanguage } from "../context/LanguageContext";
import {
    calculateExactExpiry,
    diffDaysBetween,
    formatRemainingText,
    PAYMENT_METHOD_OPTIONS,
} from "../utils/subscriptionDate";

const PACKAGE_LABELS = {
    half_inventory: "Half Inventory",
    full: "Full ERP",
    custom: "Custom",
};

const PACKAGE_DEFAULTS = {
    half_inventory: 1000,
    full: 1250,
};

const formatMoney = (val) =>
    Number(val || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

const todayStr = () => new Date().toISOString().split("T")[0];

const SuperAdminDashboard = () => {
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [packageFilter, setPackageFilter] = useState("all");
    const [summary, setSummary] = useState({
        total_depots: 0,
        active_depots: 0,
        expiring_soon: 0,
        expired_depots: 0,
        monthly_revenue: 0,
        total_collected: 0,
    });
    const [packageCounts, setPackageCounts] = useState({
        half_inventory: 0,
        full: 0,
        custom: 0,
    });
    const [clients, setClients] = useState([]);

    // Contract Renew Modal State
    const [renewClient, setRenewClient] = useState(null);
    const [renewSubmitting, setRenewSubmitting] = useState(false);
    const [renewManualExpiry, setRenewManualExpiry] = useState(false);
    const [renewForm, setRenewForm] = useState({
        package_key: "full",
        monthly_price: 1250,
        amount: 1250,
        payment_date: todayStr(),
        payment_method: "cash",
        expiry_date: "",
        note: "",
    });

    // Payment History & Edit Dates Modal State
    const [historyClient, setHistoryClient] = useState(null);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyPayments, setHistoryPayments] = useState([]);
    const [editDates, setEditDates] = useState({ start_date: "", expiry_date: "" });
    const [savingDates, setSavingDates] = useState(false);

    const fetchDashboard = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get("/api/super-admin/dashboard");
            setSummary(res.data?.summary || {});
            setPackageCounts(res.data?.package_counts || {});
            setClients(res.data?.clients || []);
        } catch (error) {
            SweetAlert.error(
                "Error",
                error.response?.data?.message || "Failed to load Super Admin dashboard."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDashboard();
    }, [fetchDashboard]);

    const filteredClients = useMemo(() => {
        return clients.filter((c) => {
            const matchesPkg = packageFilter === "all" || c.package_key === packageFilter;
            const q = searchTerm.trim().toLowerCase();
            const matchesSearch =
                !q ||
                String(c.name || "").toLowerCase().includes(q) ||
                String(c.owner_name || "").toLowerCase().includes(q) ||
                String(c.phone || "").toLowerCase().includes(q);
            return matchesPkg && matchesSearch;
        });
    }, [clients, packageFilter, searchTerm]);

    // Determine renew base date (prepaid rule: extend from active expiry, else payment_date)
    const renewBaseDate = useMemo(() => {
        if (!renewClient) return renewForm.payment_date;
        const prev = renewClient.expiry_date;
        if (prev && prev > renewForm.payment_date) return prev;
        return renewForm.payment_date;
    }, [renewClient, renewForm.payment_date]);

    const renewMonthlyRate =
        renewForm.package_key === "custom"
            ? Math.max(0, Number(renewForm.monthly_price) || 0)
            : PACKAGE_DEFAULTS[renewForm.package_key] || 1250;

    const renewCalc = useMemo(
        () => calculateExactExpiry(renewBaseDate, renewForm.amount, renewMonthlyRate),
        [renewBaseDate, renewForm.amount, renewMonthlyRate]
    );

    useEffect(() => {
        if (!renewClient || renewManualExpiry) return;
        setRenewForm((prev) => {
            if (prev.expiry_date === renewCalc.expiryDate) return prev;
            return { ...prev, expiry_date: renewCalc.expiryDate };
        });
    }, [renewClient, renewManualExpiry, renewCalc.expiryDate]);

    const openRenewModal = (client) => {
        const pkgKey = client.package_key || "full";
        const mPrice = Number(client.monthly_price) || PACKAGE_DEFAULTS[pkgKey] || 1250;
        const payDate = todayStr();
        const base = client.expiry_date && client.expiry_date > payDate ? client.expiry_date : payDate;
        const calc = calculateExactExpiry(base, mPrice, mPrice);

        setRenewManualExpiry(false);
        setRenewClient(client);
        setRenewForm({
            package_key: pkgKey,
            monthly_price: mPrice,
            amount: mPrice,
            payment_date: payDate,
            payment_method: "cash",
            expiry_date: calc.expiryDate,
            note: "",
        });
    };

    const handleRenewSubmit = async (e) => {
        e.preventDefault();
        if (!renewClient) return;
        if (!Number(renewForm.amount) || Number(renewForm.amount) <= 0) {
            return SweetAlert.error(
                isBn ? "ভুল পরিমাণ" : "Invalid Amount",
                isBn ? "সঠিক পেমেন্ট পরিমাণ লিখুন।" : "Please enter a valid positive payment amount."
            );
        }
        if (!renewForm.expiry_date) {
            return SweetAlert.error(
                isBn ? "তারিখ আবশ্যক" : "Date Required",
                isBn ? "নতুন মেয়াদ শেষের তারিখ নির্বাচন করুন।" : "Please select a new expiry date."
            );
        }

        setRenewSubmitting(true);
        try {
            const res = await axios.post(`/api/super-admin/depots/${renewClient.id}/renew`, {
                package_key: renewForm.package_key,
                monthly_price: renewMonthlyRate,
                amount: Number(renewForm.amount),
                payment_date: renewForm.payment_date,
                payment_method: renewForm.payment_method,
                expiry_date: renewForm.expiry_date,
                note: renewForm.note || undefined,
            });

            const memoUrl = res.data?.memo_url;
            setRenewClient(null);
            await fetchDashboard();

            if (memoUrl) {
                const openMemo = await SweetAlert.confirm(
                    isBn ? "কনট্রাক্ট নবায়ন সম্পন্ন!" : "Contract Renewed!",
                    isBn
                        ? "রিনিউ মেমো PDF এখনই ওপেন/প্রিন্ট করবেন?"
                        : "Would you like to open the Renewal Memo PDF now?"
                );
                if (openMemo.isConfirmed) {
                    window.open(`${memoUrl}?lang=${lang}`, "_blank");
                }
            } else {
                SweetAlert.toast(res.data?.message || "Depot renewed successfully.", "success");
            }
        } catch (error) {
            SweetAlert.error(
                isBn ? "ব্যর্থ হয়েছে" : "Failed",
                error.response?.data?.message || "Renewal failed."
            );
        } finally {
            setRenewSubmitting(false);
        }
    };

    const openHistoryModal = async (client) => {
        setHistoryClient(client);
        setHistoryLoading(true);
        setHistoryPayments([]);
        setEditDates({
            start_date: client.start_date || "",
            expiry_date: client.expiry_date || "",
        });
        try {
            const res = await axios.get(`/api/super-admin/depots/${client.id}/payments`);
            setHistoryPayments(res.data?.payments || []);
            if (res.data?.subscription) {
                setEditDates({
                    start_date: res.data.subscription.start_date || "",
                    expiry_date: res.data.subscription.expiry_date || "",
                });
            }
        } catch (error) {
            SweetAlert.error("Error", error.response?.data?.message || "Failed to load payment history.");
        } finally {
            setHistoryLoading(false);
        }
    };

    const handleSaveDates = async (e) => {
        e.preventDefault();
        if (!historyClient || !editDates.expiry_date) return;
        setSavingDates(true);
        try {
            await axios.put(`/api/super-admin/depots/${historyClient.id}/subscription-dates`, editDates);
            SweetAlert.toast(
                isBn ? "মেয়াদের তারিখ আপডেট হয়েছে।" : "Contract dates updated successfully.",
                "success"
            );
            await fetchDashboard();
            setHistoryClient((prev) => (prev ? { ...prev, ...editDates } : null));
        } catch (error) {
            SweetAlert.error("Error", error.response?.data?.message || "Failed to update dates.");
        } finally {
            setSavingDates(false);
        }
    };

    const statusBadge = (status) => {
        if (status === "expired") return <span className="inactive-badge">{isBn ? "মেয়াদোত্তীর্ণ" : "Expired"}</span>;
        if (status === "expiring_soon") return <span className="warning-badge">{isBn ? "শীঘ্রই শেষ" : "Expiring Soon"}</span>;
        if (status === "locked") return <span className="inactive-badge">{isBn ? "লকড" : "Locked"}</span>;
        return <span className="active-badge">{isBn ? "চালু" : "Active"}</span>;
    };

    const inputClass =
        "w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)] transition";

    return (
        <div className="p-3 sm:p-4 lg:p-5 space-y-4">
            {/* Top Strip */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[var(--neu-bevel)]">
                <div className="flex items-center gap-3">
                    <span className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Building2 size={19} />
                    </span>
                    <div>
                        <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)] leading-tight">
                            {t("super_admin_control_center", "Super Admin Control Center")}
                        </h1>
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                            {isBn
                                ? "প্রিপেইড ডিপো ক্লায়েন্ট, প্যাকেজ সাবস্ক্রিপশন, কনট্রাক্ট নবায়ন এবং অ্যাক্সেস কন্ট্রোল।"
                                : "Prepaid depot clients, package subscriptions, contract renewals & access control."}
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="neu-well-inline flex items-center gap-2 px-3 h-9 rounded-xl text-xs w-full sm:w-56">
                        <Search size={14} className="text-[var(--text-muted)] shrink-0" />
                        <input
                            type="text"
                            placeholder={isBn ? "ডিপো, মালিক, ফোন সার্চ..." : "Search depot, owner, phone..."}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full !bg-transparent !border-0 !shadow-none !p-0 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={fetchDashboard}
                        disabled={loading}
                        className="neu-btn h-9 px-3.5 rounded-xl text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                        <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                        {isBn ? "রিফ্রেশ" : "Refresh"}
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate("/depot-create")}
                        className="neu-btn-primary h-9 px-3.5 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                        <Plus size={14} /> {isBn ? "নতুন ডিপো" : "New Depot"}
                    </button>
                </div>
            </div>

            {/* KPI Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5">
                <div className="neu-card neu-card--subtle dr-kpi-lift dr-stagger-1 p-3.5 sm:p-4 h-full flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">{t("total_depots", "Total Depots")}</span>
                        <span className="neu-icon-well neu-icon-well--primary w-8 h-8 rounded-xl flex items-center justify-center shrink-0">
                            <Building2 size={15} />
                        </span>
                    </div>
                    <div className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-2.5">
                        {summary.total_depots}
                    </div>
                </div>

                <div className="neu-card neu-card--subtle dr-kpi-lift dr-stagger-1 p-3.5 sm:p-4 h-full flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">{t("active_clients", "Active Clients")}</span>
                        <span className="neu-icon-well w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: "var(--success-bg)", color: "var(--success)" }}>
                            <CheckCircle2 size={15} />
                        </span>
                    </div>
                    <div className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-2.5">
                        {summary.active_depots}
                    </div>
                </div>

                <div className="neu-card neu-card--subtle dr-kpi-lift dr-stagger-1 p-3.5 sm:p-4 h-full flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">{t("expiring_15d", "Expiring (≤15d)")}</span>
                        <span className="neu-icon-well w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: "var(--warning-bg)", color: "var(--warning)" }}>
                            <AlertTriangle size={15} />
                        </span>
                    </div>
                    <div className="text-xl sm:text-2xl font-bold text-[var(--warning)] tabular-nums mt-2.5">
                        {summary.expiring_soon}
                    </div>
                </div>

                <div className="neu-card neu-card--subtle dr-kpi-lift dr-stagger-1 p-3.5 sm:p-4 h-full flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">{t("expired_locked", "Expired / Locked")}</span>
                        <span className="neu-icon-well w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: "var(--danger-bg)", color: "var(--danger)" }}>
                            <XCircle size={15} />
                        </span>
                    </div>
                    <div className="text-xl sm:text-2xl font-bold text-[var(--danger)] tabular-nums mt-2.5">
                        {summary.expired_depots}
                    </div>
                </div>

                <div className="neu-card neu-card--hero dr-summary-glow dr-stagger-5 p-3.5 sm:p-4 h-full flex flex-col justify-between col-span-2 sm:col-span-1">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--primary)]">{isBn ? "মাসিক আয়" : "Monthly Revenue"}</span>
                        <span className="neu-icon-well neu-icon-well--primary w-8 h-8 rounded-xl flex items-center justify-center shrink-0">
                            <DollarSign size={15} />
                        </span>
                    </div>
                    <div className="mt-2.5">
                        <div className="text-xl sm:text-2xl font-bold text-[var(--primary)] tabular-nums truncate">
                            ৳{formatMoney(summary.monthly_revenue)}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] tabular-nums mt-0.5">
                            {isBn ? "সংগ্রহ" : "Collected"}: ৳{formatMoney(summary.total_collected)}
                        </div>
                    </div>
                </div>
            </div>

            {/* Package Filter Chips */}
            <div className="neu-tab-track flex flex-wrap sm:inline-flex items-center gap-1.5 overflow-x-auto max-w-full">
                {[
                    { key: "all", label: `${isBn ? "সব" : "All"} (${summary.total_depots})` },
                    { key: "half_inventory", label: `${isBn ? "হাফ ইনভেন্টরি" : "Half Inventory"} ৳1,000/${isBn ? "মাস" : "mo"} (${packageCounts.half_inventory || 0})` },
                    { key: "full", label: `${isBn ? "ফুল ERP" : "Full ERP"} ৳1,250/${isBn ? "মাস" : "mo"} (${packageCounts.full || 0})` },
                    { key: "custom", label: `${isBn ? "কাস্টম" : "Custom"} (${packageCounts.custom || 0})` },
                ].map((chip) => (
                    <button
                        key={chip.key}
                        type="button"
                        onClick={() => setPackageFilter(chip.key)}
                        className={`neu-tab-btn px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                            packageFilter === chip.key ? "neu-tab-btn--active" : ""
                        }`}
                    >
                        {chip.label}
                    </button>
                ))}
            </div>

            {/* Client Subscription Table */}
            <div className="neu-card dr-card-mist overflow-x-auto">
                <table className="w-full text-[13px] border-collapse">
                    <thead>
                        <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border)] text-[11px] tracking-wider text-[var(--text-secondary)]">
                            <th className="text-left px-3.5 py-2.5 font-semibold">{isBn ? "ডিপো / ক্লায়েন্ট" : "Depot / Client"}</th>
                            <th className="text-center px-3.5 py-2.5 font-semibold">{isBn ? "প্যাকেজ" : "Package"}</th>
                            <th className="text-right px-3.5 py-2.5 font-semibold">{isBn ? "মাসিক / বার্ষিক" : "Monthly / Yearly"}</th>
                            <th className="text-center px-3.5 py-2.5 font-semibold">{isBn ? "শুরু" : "Started"}</th>
                            <th className="text-center px-3.5 py-2.5 font-semibold">{isBn ? "মেয়াদ শেষ" : "Expiry Date"}</th>
                            <th className="text-right px-3.5 py-2.5 font-semibold">{isBn ? "মোট পরিশোধ" : "Total Paid"}</th>
                            <th className="text-center px-3.5 py-2.5 font-semibold">{isBn ? "অবস্থা" : "Status"}</th>
                            <th className="text-center px-3.5 py-2.5 font-semibold">{isBn ? "অ্যাকশন" : "Actions"}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={8} className="text-center p-8 text-[var(--text-muted)]">
                                    {isBn ? "ডিপো তালিকা লোড হচ্ছে..." : "Loading depots..."}
                                </td>
                            </tr>
                        ) : filteredClients.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="text-center p-8 text-[var(--text-muted)]">
                                    {isBn ? "ফিল্টারের সাথে কোনো ডিপো মেলেনি।" : "No depots match your filter."}
                                </td>
                            </tr>
                        ) : (
                            filteredClients.map((client) => (
                                <tr
                                    key={client.id}
                                    className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] transition"
                                >
                                    <td className="px-3.5 py-2.5">
                                        <div className="font-semibold text-[var(--text-primary)]">{client.name}</div>
                                        <div className="text-[11px] text-[var(--text-secondary)]">
                                            {client.owner_name || "—"} {client.phone ? `• ${client.phone}` : ""}
                                        </div>
                                    </td>
                                    <td className="px-3.5 py-2.5 text-center">
                                        <span className="info-badge">
                                            {PACKAGE_LABELS[client.package_key] || client.package_key}
                                        </span>
                                    </td>
                                    <td className="px-3.5 py-2.5 text-right tabular-nums">
                                        <div className="font-semibold text-[var(--text-primary)]">
                                            ৳{formatMoney(client.monthly_price)}/{isBn ? "মাস" : "mo"}
                                        </div>
                                        <div className="text-[11px] text-[var(--text-secondary)]">
                                            ৳{Number(client.yearly_price).toLocaleString()}/{isBn ? "বছর" : "yr"}
                                        </div>
                                    </td>
                                    <td className="px-3.5 py-2.5 text-center tabular-nums text-[var(--text-secondary)]">
                                        {client.start_date}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-center tabular-nums">
                                        {client.expiry_date ? (
                                            <>
                                                <div className="font-medium text-[var(--text-primary)]">{client.expiry_date}</div>
                                                <div className="text-[11px] text-[var(--text-secondary)]">
                                                    {client.days_left >= 0
                                                        ? formatRemainingText(
                                                              {
                                                                  years: client.remaining_years,
                                                                  months: client.remaining_months,
                                                                  days: client.remaining_days,
                                                              },
                                                              isBn
                                                          )
                                                        : `${Math.abs(client.days_left)} ${isBn ? "দিন অতিক্রান্ত" : "days overdue"}`}
                                                </div>
                                            </>
                                        ) : (
                                            <span className="text-[var(--text-muted)]">{isBn ? "নির্ধারিত নয়" : "Not set"}</span>
                                        )}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-[var(--text-primary)]">
                                        ৳{formatMoney(client.total_paid)}
                                    </td>
                                    <td className="px-3.5 py-2.5 text-center">{statusBadge(client.billing_status)}</td>
                                    <td className="px-3.5 py-2.5 text-center">
                                        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 min-w-[160px]">
                                            <button
                                                type="button"
                                                onClick={() => openRenewModal(client)}
                                                className="neu-btn-primary h-8 px-3 rounded-xl text-white text-xs font-semibold cursor-pointer"
                                            >
                                                {isBn ? "নবায়ন" : "Renew"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => openHistoryModal(client)}
                                                className="neu-btn h-8 px-2.5 rounded-xl text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1"
                                                title={isBn ? "পেমেন্ট হিস্ট্রি ও মেয়াদ এডিট" : "Payment history & edit dates"}
                                            >
                                                <History size={13} /> {isBn ? "মেমো" : "Memo"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => navigate(`/permissions/depots?depot=${client.id}`)}
                                                className="neu-btn h-8 px-2.5 rounded-xl text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1"
                                            >
                                                <ShieldCheck size={13} /> {isBn ? "অ্যাক্সেস" : "Access"}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* CONTRACT RENEW MODAL */}
            {renewClient && createPortal(
                <div
                    className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 backdrop-blur-[3px] p-3 sm:p-4 overflow-y-auto"
                    onClick={() => setRenewClient(null)}
                >
                    <div
                        className="neu-modal-surface w-full max-w-[min(34rem,calc(100vw-24px))] rounded-2xl overflow-hidden max-h-[90vh] flex flex-col my-auto border border-[var(--neu-bevel)]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-4 py-3.5 bg-[var(--bg-subtle)]/60 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
                            <div className="min-w-0">
                                <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                                    {isBn ? "কনট্রাক্ট নবায়ন ফর্ম" : "Contract Renewal Form"}
                                </h3>
                                <p className="text-xs text-[var(--text-muted)] truncate mt-0.5 tabular-nums">
                                    {renewClient.name} • {isBn ? "বর্তমান মেয়াদ:" : "Current Expiry:"}{" "}
                                    <strong className="text-[var(--text-primary)]">{renewClient.expiry_date || (isBn ? "নির্ধারিত নয়" : "Not set")}</strong>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setRenewClient(null)}
                                className="neu-btn w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] shrink-0 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleRenewSubmit} className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
                            {/* Package Selector */}
                            <div>
                                <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                                    {isBn ? "প্যাকেজ নির্বাচন করুন" : "Select Package"}
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    {[
                                        { key: "half_inventory", label: "Half Inventory", rate: "৳1,000/mo" },
                                        { key: "full", label: "Full ERP", rate: "৳1,250/mo" },
                                        { key: "custom", label: isBn ? "কাস্টম" : "Custom", rate: `৳${renewMonthlyRate}/mo` },
                                    ].map((pkg) => {
                                        const active = renewForm.package_key === pkg.key;
                                        return (
                                            <button
                                                key={pkg.key}
                                                type="button"
                                                onClick={() => {
                                                    const nextRate =
                                                        pkg.key === "custom"
                                                            ? renewForm.monthly_price || 1250
                                                            : PACKAGE_DEFAULTS[pkg.key];
                                                    setRenewManualExpiry(false);
                                                    setRenewForm((prev) => ({
                                                        ...prev,
                                                        package_key: pkg.key,
                                                        monthly_price: nextRate,
                                                        amount: nextRate,
                                                    }));
                                                }}
                                                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                                                    active
                                                        ? "border-[var(--primary)] bg-[var(--primary)]/10 shadow-inner"
                                                        : "border-[var(--neu-bevel)] neu-btn"
                                                }`}
                                            >
                                                <div className="text-xs font-bold text-[var(--text-primary)]">{pkg.label}</div>
                                                <div className="text-[11px] font-semibold mt-0.5 tabular-nums" style={{ color: "var(--primary)" }}>
                                                    {pkg.rate}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {renewForm.package_key === "custom" && (
                                    <div>
                                        <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                            {isBn ? "মাসিক রেট (৳)" : "Monthly Rate (৳)"}
                                        </label>
                                        <input
                                            type="number"
                                            min="1"
                                            step="0.01"
                                            value={renewForm.monthly_price}
                                            onChange={(e) => {
                                                setRenewManualExpiry(false);
                                                setRenewForm((prev) => ({ ...prev, monthly_price: e.target.value }));
                                            }}
                                            className="w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] tabular-nums"
                                        />
                                    </div>
                                )}

                                <div>
                                    <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                        {isBn ? "পেমেন্ট পরিমাণ (৳)" : "Payment Amount (৳)"} <span style={{ color: "var(--danger)" }}>*</span>
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        required
                                        value={renewForm.amount}
                                        onChange={(e) => {
                                            const val = e.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
                                            setRenewManualExpiry(false);
                                            setRenewForm((prev) => ({ ...prev, amount: val }));
                                        }}
                                        placeholder="0.00"
                                        className="w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] tabular-nums font-semibold"
                                    />
                                </div>

                                <div>
                                    <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                        {isBn ? "পেমেন্ট তারিখ" : "Payment Date"} <span style={{ color: "var(--danger)" }}>*</span>
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={renewForm.payment_date}
                                        onChange={(e) => {
                                            setRenewManualExpiry(false);
                                            setRenewForm((prev) => ({ ...prev, payment_date: e.target.value }));
                                        }}
                                        className="w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] tabular-nums"
                                    />
                                </div>

                                <div>
                                    <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                        {isBn ? "পেমেন্ট পদ্ধতি" : "Payment Method"}
                                    </label>
                                    <select
                                        value={renewForm.payment_method}
                                        onChange={(e) =>
                                            setRenewForm((prev) => ({ ...prev, payment_method: e.target.value }))
                                        }
                                        className="w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                                    >
                                        {PAYMENT_METHOD_OPTIONS.map((m) => (
                                            <option key={m.value} value={m.value}>
                                                {isBn ? m.bn : m.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <label className="text-xs font-semibold text-[var(--text-secondary)]">
                                            {isBn ? "নতুন মেয়াদ শেষ" : "New Expiry Date"} <span style={{ color: "var(--danger)" }}>*</span>
                                        </label>
                                        {renewManualExpiry && (
                                            <button
                                                type="button"
                                                onClick={() => setRenewManualExpiry(false)}
                                                className="text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                                            >
                                                {isBn ? "অটো" : "Auto"}
                                            </button>
                                        )}
                                    </div>
                                    <input
                                        type="date"
                                        required
                                        value={renewForm.expiry_date}
                                        onChange={(e) => {
                                            setRenewManualExpiry(true);
                                            setRenewForm((prev) => ({ ...prev, expiry_date: e.target.value }));
                                        }}
                                        className="w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] tabular-nums"
                                    />
                                </div>
                            </div>

                            {/* Live Summary */}
                            <div className="neu-well-inline px-3.5 py-2.5 rounded-xl border border-[var(--neu-bevel)] flex items-center justify-between gap-2 text-xs tabular-nums flex-wrap">
                                <span className="text-[var(--text-secondary)] font-medium">
                                    {isBn ? `হিসাবের বেস: ${renewBaseDate}` : `Base date: ${renewBaseDate}`}
                                </span>
                                <span className="font-bold text-[var(--primary)]">
                                    +{renewCalc.monthsCovered} {isBn ? "মাস" : "mo"} ({diffDaysBetween(renewBaseDate, renewForm.expiry_date)} {isBn ? "দিন" : "days"})
                                </span>
                            </div>

                            <div>
                                <input
                                    type="text"
                                    value={renewForm.note}
                                    onChange={(e) => setRenewForm((prev) => ({ ...prev, note: e.target.value }))}
                                    placeholder={isBn ? "নোট (ঐচ্ছিক, যেমন: বিকাশ ট্রানজ্যাকশন আইডি)..." : "Note (optional, e.g. bKash / Bank ref)..."}
                                    className="w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)]"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
                                <button
                                    type="button"
                                    onClick={() => setRenewClient(null)}
                                    className="h-9 px-4 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                                >
                                    {isBn ? "বাতিল" : "Cancel"}
                                </button>
                                <button
                                    type="submit"
                                    disabled={renewSubmitting}
                                    className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                    {renewSubmitting
                                        ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Processing...")
                                        : (isBn ? "নবায়ন ও মেমো তৈরি করুন" : "Confirm Renewal & Memo")}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* PAYMENT HISTORY & EDIT DATES MODAL */}
            {historyClient && createPortal(
                <div
                    className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 backdrop-blur-[3px] p-3 sm:p-4 overflow-y-auto"
                    onClick={() => setHistoryClient(null)}
                >
                    <div
                        className="neu-modal-surface w-full max-w-[min(46rem,calc(100vw-24px))] rounded-2xl overflow-hidden max-h-[90vh] flex flex-col my-auto border border-[var(--neu-bevel)]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-4 py-3.5 bg-[var(--bg-subtle)]/60 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
                            <div className="min-w-0">
                                <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] flex items-center gap-1.5 truncate">
                                    <History size={16} className="text-[var(--primary)] shrink-0" />
                                    {isBn ? "পেমেন্ট মেমো ও মেয়াদ ব্যবস্থাপনা" : "Payment Memos & Contract Dates"}
                                </h3>
                                <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">{historyClient.name}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setHistoryClient(null)}
                                className="neu-btn w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] shrink-0 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
                            {/* Manual Date Edit */}
                            <form
                                onSubmit={handleSaveDates}
                                className="neu-well-inline p-3.5 rounded-xl border border-[var(--neu-bevel)] flex flex-col sm:flex-row sm:items-end gap-3"
                            >
                                <div className="flex-1">
                                    <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1 mb-1">
                                        <Calendar size={12} className="text-[var(--primary)]" />
                                        {isBn ? "শুরুর তারিখ" : "Start Date"}
                                    </label>
                                    <input
                                        type="date"
                                        value={editDates.start_date}
                                        onChange={(e) => setEditDates((prev) => ({ ...prev, start_date: e.target.value }))}
                                        className="w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] tabular-nums"
                                    />
                                </div>
                                <div className="flex-1">
                                    <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1 mb-1">
                                        <Calendar size={12} className="text-[var(--primary)]" />
                                        {isBn ? "মেয়াদ শেষের তারিখ" : "Expiry Date"} <span style={{ color: "var(--danger)" }}>*</span>
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={editDates.expiry_date}
                                        onChange={(e) => setEditDates((prev) => ({ ...prev, expiry_date: e.target.value }))}
                                        className="w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] tabular-nums"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={savingDates}
                                    className="h-10 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50 cursor-pointer"
                                >
                                    <Save size={13} />
                                    {savingDates ? (isBn ? "আপডেট হচ্ছে..." : "Saving...") : (isBn ? "তারিখ আপডেট" : "Update Dates")}
                                </button>
                            </form>

                            {/* Payment History Table */}
                            <div className="neu-well-inline border border-[var(--neu-bevel)] rounded-xl overflow-x-auto">
                                <table className="w-full text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-[var(--bg-subtle)]/70 border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                                            <th className="text-left px-3 py-2.5 font-semibold">{isBn ? "ইনভয়েস নং" : "Invoice"}</th>
                                            <th className="text-center px-3 py-2.5 font-semibold">{isBn ? "ধরন" : "Type"}</th>
                                            <th className="text-center px-3 py-2.5 font-semibold">{isBn ? "তারিখ" : "Date"}</th>
                                            <th className="text-right px-3 py-2.5 font-semibold">{isBn ? "টাকা" : "Amount"}</th>
                                            <th className="text-center px-3 py-2.5 font-semibold">{isBn ? "নতুন মেয়াদ" : "New Expiry"}</th>
                                            <th className="text-center px-3 py-2.5 font-semibold">PDF</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {historyLoading ? (
                                            <tr>
                                                <td colSpan={6} className="text-center p-6 text-[var(--text-muted)]">
                                                    {isBn ? "লোড হচ্ছে..." : "Loading..."}
                                                </td>
                                            </tr>
                                        ) : historyPayments.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="text-center p-6 text-[var(--text-muted)]">
                                                    {isBn ? "এখনো কোনো পেমেন্ট রেকর্ড নেই।" : "No payment records found yet."}
                                                </td>
                                            </tr>
                                        ) : (
                                            historyPayments.map((p) => (
                                                <tr key={p.id} className="border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-hover)]/50 transition">
                                                    <td className="px-3 py-2.5 font-mono font-semibold text-[var(--primary)]">
                                                        {p.invoice_no || `SUB-${p.id}`}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-center capitalize text-[var(--text-secondary)]">
                                                        <span className="neu-chip px-2 py-0.5 rounded-full text-[10px] font-semibold">
                                                            {p.type === "initial" ? (isBn ? "প্রাথমিক" : "Initial") : (isBn ? "নবায়ন" : "Renew")}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2.5 text-center tabular-nums text-[var(--text-secondary)]">
                                                        {p.payment_date}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-right font-bold tabular-nums text-[var(--text-primary)]">
                                                        ৳{formatMoney(p.amount)}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-center tabular-nums text-[var(--text-primary)]">
                                                        {p.new_expiry_date}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => window.open(`${p.memo_url}?lang=${lang}`, "_blank")}
                                                            className="h-7 px-2.5 rounded-lg neu-btn text-[var(--text-primary)] hover:text-[var(--primary)] inline-flex items-center gap-1 transition cursor-pointer font-semibold"
                                                        >
                                                            <FileText size={12} /> PDF
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default SuperAdminDashboard;
