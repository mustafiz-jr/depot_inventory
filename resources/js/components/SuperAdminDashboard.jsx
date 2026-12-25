import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";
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
} from "lucide-react";
import SweetAlert from "./form/SweetAlert";
import { useLanguage } from "../context/LanguageContext";

const PACKAGE_LABELS = {
    basic: "Basic",
    medium: "Medium",
    full: "Full ERP",
    custom: "Custom",
};

const formatMoney = (val) =>
    Number(val || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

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
        basic: 0,
        medium: 0,
        full: 0,
        custom: 0,
    });
    const [clients, setClients] = useState([]);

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

    const handleRenew = async (client) => {
        const today = new Date().toISOString().split("T")[0];
        const { value: formValues } = await Swal.fire({
            title: `Renew — ${client.name}`,
            html: `
                <div style="text-align:left;font-size:13px;">
                    <p style="margin-bottom:8px;color:#555;">
                        Package: <strong>${PACKAGE_LABELS[client.package_key] || client.package_key}</strong>
                        (৳${Number(client.yearly_price).toLocaleString()}/yr • ৳${Number(client.monthly_price).toLocaleString()}/mo)
                    </p>
                    <label style="display:block;font-weight:600;margin-bottom:4px;">Payment Amount (BDT)</label>
                    <input id="renew-amount" type="number" min="1" step="0.01" class="swal2-input" style="margin:0 0 10px 0;width:100%;" value="${client.yearly_price}" />
                    <label style="display:block;font-weight:600;margin-bottom:4px;">Payment Date</label>
                    <input id="renew-date" type="date" class="swal2-input" style="margin:0 0 10px 0;width:100%;" value="${today}" />
                    <label style="display:block;font-weight:600;margin-bottom:4px;">Note (Optional)</label>
                    <input id="renew-note" type="text" class="swal2-input" style="margin:0;width:100%;" placeholder="Cash / bKash / Bank ref..." />
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: "Confirm Payment & Renew",
            preConfirm: () => {
                const amount = parseFloat(document.getElementById("renew-amount")?.value || "0");
                const payment_date = document.getElementById("renew-date")?.value;
                const note = document.getElementById("renew-note")?.value || "";
                if (!amount || amount <= 0) {
                    Swal.showValidationMessage("Enter a valid positive amount.");
                    return false;
                }
                if (!payment_date) {
                    Swal.showValidationMessage("Select a payment date.");
                    return false;
                }
                return { amount, payment_date, note };
            },
        });

        if (!formValues) return;

        try {
            const res = await axios.post(
                `/api/super-admin/depots/${client.id}/renew`,
                formValues
            );
            SweetAlert.toast(res.data?.message || "Depot renewed successfully.", "success");
            fetchDashboard();
        } catch (error) {
            SweetAlert.error(
                "Failed",
                error.response?.data?.message || "Renewal failed."
            );
        }
    };

    const statusBadge = (status) => {
        if (status === "expired") return <span className="inactive-badge">{isBn ? "মেয়াদোত্তীর্ণ" : "Expired"}</span>;
        if (status === "expiring_soon") return <span className="warning-badge">{isBn ? "শীঘ্রই শেষ" : "Expiring Soon"}</span>;
        if (status === "locked") return <span className="inactive-badge">{isBn ? "লকড" : "Locked"}</span>;
        return <span className="active-badge">{isBn ? "চালু" : "Active"}</span>;
    };

    return (
        <div className="p-3 sm:p-4 lg:p-5 space-y-4">
            {/* Top Strip */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
                <div>
                    <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)] flex items-center gap-2">
                        <Building2 size={18} className="text-[var(--primary)]" />
                        {t("super_admin_control_center", "Super Admin Control Center")}
                    </h1>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {isBn
                            ? "প্রিপেইড ডিপো ক্লায়েন্ট, প্যাকেজ সাবস্ক্রিপশন, নবায়ন এবং অ্যাক্সেস কন্ট্রোল।"
                            : "Prepaid depot clients, package subscriptions, renewals & access control."}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2 px-2.5 h-9 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] text-xs w-full sm:w-56">
                        <Search size={14} className="text-[var(--text-muted)]" />
                        <input
                            type="text"
                            placeholder={isBn ? "ডিপো, মালিক, ফোন সার্চ..." : "Search depot, owner, phone..."}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={fetchDashboard}
                        disabled={loading}
                        className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] text-xs font-medium inline-flex items-center gap-1.5"
                    >
                        <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                        {isBn ? "রিফ্রেশ" : "Refresh"}
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate("/depot-create")}
                        className="h-9 px-3 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                        <Plus size={14} /> {isBn ? "নতুন ডিপো" : "New Depot"}
                    </button>
                </div>
            </div>

            {/* KPI Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
                <div className="tvx-card p-3.5 sm:p-4 h-full flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-[var(--text-secondary)]">{t("total_depots", "Total Depots")}</span>
                        <span className="w-8 h-8 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
                            <Building2 size={16} />
                        </span>
                    </div>
                    <div className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-2">
                        {summary.total_depots}
                    </div>
                </div>

                <div className="tvx-card p-3.5 sm:p-4 h-full flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-[var(--text-secondary)]">{t("active_clients", "Active Clients")}</span>
                        <span className="w-8 h-8 rounded-lg bg-[var(--success-bg)] text-[var(--success)] flex items-center justify-center">
                            <CheckCircle2 size={16} />
                        </span>
                    </div>
                    <div className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-2">
                        {summary.active_depots}
                    </div>
                </div>

                <div className="tvx-card p-3.5 sm:p-4 h-full flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-[var(--text-secondary)]">{t("expiring_15d", "Expiring (≤15d)")}</span>
                        <span className="w-8 h-8 rounded-lg bg-[var(--warning-bg)] text-[var(--warning)] flex items-center justify-center">
                            <AlertTriangle size={16} />
                        </span>
                    </div>
                    <div className="text-xl sm:text-2xl font-bold text-[var(--warning)] tabular-nums mt-2">
                        {summary.expiring_soon}
                    </div>
                </div>

                <div className="tvx-card p-3.5 sm:p-4 h-full flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-[var(--text-secondary)]">{t("expired_locked", "Expired / Locked")}</span>
                        <span className="w-8 h-8 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] flex items-center justify-center">
                            <XCircle size={16} />
                        </span>
                    </div>
                    <div className="text-xl sm:text-2xl font-bold text-[var(--danger)] tabular-nums mt-2">
                        {summary.expired_depots}
                    </div>
                </div>

                <div
                    className="tvx-card p-3.5 sm:p-4 h-full flex flex-col justify-between col-span-2 sm:col-span-1"
                    style={{ borderColor: "var(--primary)", backgroundColor: "var(--primary-soft)" }}
                >
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--primary)]">{isBn ? "মাসিক আয়" : "Monthly Revenue"}</span>
                        <DollarSign size={16} className="text-[var(--primary)]" />
                    </div>
                    <div className="mt-2">
                        <div className="text-xl sm:text-2xl font-bold text-[var(--primary)] tabular-nums truncate">
                            ৳{formatMoney(summary.monthly_revenue)}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] tabular-nums mt-0.5">
                            {isBn ? "সংগ্রহ" : "Collected"}: ৳{formatMoney(summary.total_collected)}
                        </div>
                    </div>
                </div>
            </div>

            {/* Package Filter Chips (horizontally scrollable on mobile) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {[
                    { key: "all", label: `${isBn ? "সব" : "All"} (${summary.total_depots})` },
                    { key: "basic", label: `${isBn ? "বেসিক" : "Basic"} ৳8k (${packageCounts.basic || 0})` },
                    { key: "medium", label: `${isBn ? "মিডিয়াম" : "Medium"} ৳12k (${packageCounts.medium || 0})` },
                    { key: "full", label: `${isBn ? "ফুল ERP" : "Full ERP"} ৳16k (${packageCounts.full || 0})` },
                    { key: "custom", label: `${isBn ? "কাস্টম" : "Custom"} (${packageCounts.custom || 0})` },
                ].map((chip) => (
                    <button
                        key={chip.key}
                        type="button"
                        onClick={() => setPackageFilter(chip.key)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition"
                        style={{
                            backgroundColor:
                                packageFilter === chip.key ? "var(--primary)" : "var(--bg-card)",
                            color: packageFilter === chip.key ? "#ffffff" : "var(--text-secondary)",
                            borderColor:
                                packageFilter === chip.key ? "var(--primary)" : "var(--border)",
                        }}
                    >
                        {chip.label}
                    </button>
                ))}
            </div>

            {/* Client Subscription Table */}
            <div className="tvx-card overflow-x-auto">
                <table className="w-full text-[13px] border-collapse">
                    <thead>
                        <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border)] text-[11px] tracking-wider text-[var(--text-secondary)]">
                            <th className="text-left px-3.5 py-2.5 font-semibold">{isBn ? "ডিপো / ক্লায়েন্ট" : "Depot / Client"}</th>
                            <th className="text-center px-3.5 py-2.5 font-semibold">{isBn ? "প্যাকেজ" : "Package"}</th>
                            <th className="text-right px-3.5 py-2.5 font-semibold">{isBn ? "বার্ষিক / মাসিক" : "Yearly / Monthly"}</th>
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
                                            ৳{Number(client.yearly_price).toLocaleString()}/yr
                                        </div>
                                        <div className="text-[11px] text-[var(--text-secondary)]">
                                            ৳{formatMoney(client.monthly_price)}/mo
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
                                                        ? `${client.days_left} ${isBn ? "দিন বাকি" : "days left"}`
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
                                        <div className="flex items-center justify-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => handleRenew(client)}
                                                className="h-8 px-2.5 rounded-md bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-medium"
                                            >
                                                {isBn ? "নবায়ন" : "Renew"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => navigate("/permissions/depots")}
                                                className="h-8 px-2.5 rounded-md border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-medium inline-flex items-center gap-1"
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
        </div>
    );
};

export default SuperAdminDashboard;
