import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import {
    Calendar,
    FileText,
    User,
    ArrowLeft,
    Building2,
    Wallet,
    ArrowDownLeft,
    SlidersHorizontal,
    Save,
    ArrowRight,
    CheckCircle2,
} from "lucide-react";
import Select from "react-select";
import { toWords } from "number-to-words";
import SweetAlert from "../form/SweetAlert";
import { useLanguage } from "../../context/LanguageContext";

const PAYMENT_METHODS = [
    { value: "cash", label: "Cash", bn: "নগদ" },
    { value: "bank", label: "Bank", bn: "ব্যাংক" },
    { value: "cheque", label: "Cheque", bn: "চেক" },
    { value: "card", label: "Card", bn: "কার্ড" },
    { value: "discount", label: "Discount", bn: "ছাড়" },
    { value: "gift", label: "Gift", bn: "উপহার" },
    { value: "other", label: "Other", bn: "অন্যান্য" },
];

const CustomerCollection = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";

    const userRole = localStorage.getItem("user_role");
    const userDepotId = localStorage.getItem("depot_id");

    const [customers, setCustomers] = useState([]);
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [presentBalance, setPresentBalance] = useState(null);
    const [isBalanceLoading, setIsBalanceLoading] = useState(false);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.875rem",
            minHeight: "36px",
            boxShadow: state.isFocused ? "0 0 0 2px var(--focus-ring)" : "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)" }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menu: (base) => ({
            ...base,
            zIndex: 50,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.85rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "var(--bg-card)",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    const [formData, setFormData] = useState({
        depot_id: "",
        customer_id: "",
        transaction_type: "payment",
        payment_date: new Date().toISOString().split("T")[0],
        payment_method: "cash",
        amount: "",
        note: "",
    });

    const getAuthConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const config = getAuthConfig();
                const [custRes, depotRes] = await Promise.all([
                    axios.get("/api/customer-list", config),
                    userRole === "super-admin"
                        ? axios.get("/api/depot-list", config)
                        : Promise.resolve({ data: [] }),
                ]);

                setCustomers(custRes.data || []);
                if (userRole === "super-admin") setDepots(depotRes.data || []);

                if (isEditMode) {
                    const editRes = await axios.get(
                        `/api/customer-collection-details/${id}`,
                        config
                    );
                    const data = editRes.data;

                    setFormData({
                        depot_id: data.depot_id,
                        customer_id: data.customer_id,
                        transaction_type: data.transaction_type || "payment",
                        payment_date: data.payment_date,
                        payment_method: data.payment_method || "cash",
                        amount:
                            data.amount !== undefined && data.amount !== null
                                ? data.amount.toString()
                                : "",
                        note: data.note || "",
                    });
                    setSelectedDepot(data.depot_id);
                    fetchPresentBalance(data.customer_id);
                }
            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, userRole, isEditMode]);

    const fetchPresentBalance = async (customerId) => {
        setIsBalanceLoading(true);
        try {
            const response = await axios.get("/api/customer-balance", {
                params: { customer_id: customerId },
                ...getAuthConfig(),
            });
            setPresentBalance(Number(response.data?.balance ?? 0));
        } catch (_) {
            setPresentBalance(0);
        } finally {
            setIsBalanceLoading(false);
        }
    };

    const depotOptions = depots.map((d) => ({ value: d.id, label: d.name }));

    const filteredCustomerOptions = customers
        .filter((c) => !selectedDepot || c.depot_id === parseInt(selectedDepot, 10))
        .map((c) => ({
            value: c.id,
            label: `${c.organization_name} (${c.owner_name}) | ${c.address}`,
            depot_id: c.depot_id,
            orgName: c.organization_name,
        }));

    const selectedCustomerObj =
        filteredCustomerOptions.find((c) => c.value === formData.customer_id) || null;

    const handleCustomerChange = (selectedOption) => {
        if (selectedOption) {
            setFormData((prev) => ({
                ...prev,
                customer_id: selectedOption.value,
                depot_id: selectedOption.depot_id,
            }));
            fetchPresentBalance(selectedOption.value);
        } else {
            setFormData((prev) => ({ ...prev, customer_id: "", depot_id: "" }));
            setPresentBalance(null);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === "amount") {
            let cleaned = value.replace(/[^0-9.]/g, "");
            const firstDotIndex = cleaned.indexOf(".");
            if (firstDotIndex !== -1) {
                cleaned =
                    cleaned.slice(0, firstDotIndex + 1) +
                    cleaned.slice(firstDotIndex + 1).replace(/\./g, "");
            }
            if (cleaned.includes(".")) {
                const parts = cleaned.split(".");
                if (parts[1] && parts[1].length > 2) {
                    cleaned = `${parts[0]}.${parts[1].slice(0, 2)}`;
                }
            }
            setFormData((prev) => ({ ...prev, [name]: cleaned }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }
    };

    const formatCurrency = (num) => {
        if (num === "" || num === null || num === undefined) return "";
        const cleanNum = num.toString().replace(/,/g, "");
        if (isNaN(cleanNum) || cleanNum === "") return "";
        const parts = cleanNum.split(".");
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        return parts.join(".");
    };

    const numberToWords = (num) => {
        if (!num || isNaN(num) || parseFloat(num) === 0) return "";
        try {
            const floatNum = parseFloat(num);
            const integerPart = Math.floor(floatNum);
            const decimalPart = Math.round((floatNum - integerPart) * 100);
            let words = toWords(integerPart).replace(/-/g, " ");
            words = words.charAt(0).toUpperCase() + words.slice(1);
            if (decimalPart > 0) words += ` point ${toWords(decimalPart)}`;
            return `${words} Taka Only`;
        } catch (_) {
            return "";
        }
    };

    const handleToggleType = (type) => {
        setFormData((prev) => ({
            ...prev,
            transaction_type: type,
            payment_method: type === "payment" ? "cash" : "other",
            amount: isEditMode ? prev.amount : "",
        }));
    };

    const enteredAmount = parseFloat(formData.amount) || 0;
    const isPayment = formData.transaction_type === "payment";
    const projectedBalance =
        presentBalance === null
            ? null
            : isPayment
                ? presentBalance + enteredAmount
                : presentBalance - enteredAmount;

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.customer_id) {
            return SweetAlert.error("Select Customer", "Please select a customer first.");
        }
        if (!enteredAmount || enteredAmount <= 0) {
            return SweetAlert.error("Invalid Amount", "Please enter a valid positive amount.");
        }

        const result = await SweetAlert.confirm(
            isEditMode ? "Update Entry?" : "Confirm Posting?",
            `Confirming a ${isPayment ? "Collection" : "Adjustment"} of ৳${formatCurrency(enteredAmount)}`
        );
        if (!result.isConfirmed) return;

        setIsSubmitting(true);

        const finalDepotId = userRole === "super-admin" ? formData.depot_id : userDepotId;
        const payload = {
            ...formData,
            depot_id: finalDepotId,
            amount: enteredAmount,
        };

        const endpoint = isEditMode
            ? isPayment
                ? `/api/customer-collection-update/${id}`
                : `/api/customer-adjustment-update/${id}`
            : isPayment
                ? "/api/customer-ledger-collection"
                : "/api/customer-ledger-adjustment";

        try {
            const response = await axios.post(endpoint, payload, getAuthConfig());
            if (response.status === 201 || response.data.status === "success") {
                SweetAlert.toast(response.data.message || "Saved successfully.", "success");
                if (isEditMode) {
                    navigate(-1);
                } else {
                    const custId = formData.customer_id;
                    setFormData((prev) => ({ ...prev, amount: "", note: "" }));
                    fetchPresentBalance(custId);
                }
            }
        } catch (error) {
            SweetAlert.error(
                "Failed",
                error.response?.data?.message || "Error occurred."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const money = (v) =>
        `৳${Math.abs(v || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;

    return (
        <div className="p-3 sm:p-4 lg:p-5 w-full space-y-2.5">
            {/* Voucher Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                <div className="flex items-center gap-2.5">
                    <span className="w-10 h-10 rounded bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                        <Wallet size={19} />
                    </span>
                    <div>
                        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
                            {isEditMode ? t("edit_customer_voucher", "Edit Customer Voucher") : t("customer_collection_voucher", "Customer Collection Voucher")}
                        </h1>
                        <p className="text-xs text-[var(--text-secondary)]">
                            {t("customer_voucher_sub", "Record received payment or ledger adjustment against a customer account.")}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate("/customer-list")}
                    className="h-9 px-3.5 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0"
                >
                    <ArrowLeft size={14} /> {isBn ? "কাস্টমার তালিকা" : "Customer List"}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="tvx-card overflow-hidden !rounded-md !shadow-none">
                {/* VOUCHER TYPE BAR */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)]">
                        {isBn ? "১. কাস্টমার অ্যাকাউন্টের বিবরণ" : "1. Party Account Details"}
                    </span>
                    <div className="inline-flex p-0.5 rounded border border-[var(--border)] bg-[var(--bg-card)]">
                        <button
                            type="button"
                            disabled={isEditMode}
                            onClick={() => handleToggleType("payment")}
                            className="px-3.5 py-1.5 rounded-sm text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-60"
                            style={{
                                backgroundColor: isPayment ? "#15803D" : "transparent",
                                color: isPayment ? "#ffffff" : "var(--text-secondary)",
                            }}
                        >
                            <ArrowDownLeft size={14} /> {t("collection_tab", "Collection")}
                        </button>
                        <button
                            type="button"
                            disabled={isEditMode}
                            onClick={() => handleToggleType("adjustment")}
                            className="px-3.5 py-1.5 rounded-sm text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-60"
                            style={{
                                backgroundColor: !isPayment ? "#B91C1C" : "transparent",
                                color: !isPayment ? "#ffffff" : "var(--text-secondary)",
                            }}
                        >
                            <SlidersHorizontal size={14} /> {t("adjustment_tab", "Adjustment")}
                        </button>
                    </div>
                </div>

                {/* SECTION 1: PARTY & BALANCE */}
                <div className="p-3 sm:p-3.5 border-b border-[var(--border)]">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-end">
                        {userRole === "super-admin" && (
                            <div className="lg:col-span-3">
                                <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                    <Building2 size={13} className="text-[var(--primary)]" /> {isBn ? "ডিপো" : "Depot"}
                                </label>
                                <Select
                                    options={depotOptions}
                                    value={depotOptions.find((opt) => opt.value === parseInt(selectedDepot, 10)) || null}
                                    onChange={(selected) => {
                                        setSelectedDepot(selected ? selected.value : "");
                                        setFormData((prev) => ({ ...prev, customer_id: "", depot_id: "" }));
                                        setPresentBalance(null);
                                    }}
                                    isClearable
                                    placeholder={isBn ? "ডিপো নির্ধারণ করুন..." : "Select depot..."}
                                    classNamePrefix="react-select"
                                    styles={customSelectStyles}
                                />
                            </div>
                        )}

                        <div className={userRole === "super-admin" ? "lg:col-span-5" : "lg:col-span-6"}>
                            <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                <User size={13} className="text-[var(--primary)]" /> {t("customer_account", "Customer Account")} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <Select
                                options={filteredCustomerOptions}
                                value={selectedCustomerObj}
                                onChange={handleCustomerChange}
                                isLoading={isLoading}
                                placeholder={isBn ? "প্রতিষ্ঠান বা মালিকের নাম লিখুন..." : "Search organization or owner name..."}
                                isClearable
                                classNamePrefix="react-select"
                                styles={customSelectStyles}
                            />
                        </div>

                        <div className="lg:col-span-2">
                            <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                <Calendar size={13} className="text-[var(--primary)]" /> {t("voucher_date", "Voucher Date")}
                            </label>
                            <input
                                type="date"
                                name="payment_date"
                                value={formData.payment_date}
                                onChange={handleChange}
                                required
                                className="w-full h-[36px] px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none"
                            />
                        </div>

                        <div className={userRole === "super-admin" ? "lg:col-span-2" : "lg:col-span-4"}>
                            <div
                                className="h-[36px] px-3 rounded border flex items-center justify-between gap-2"
                                style={{
                                    backgroundColor:
                                        presentBalance === null
                                            ? "var(--bg-subtle)"
                                            : presentBalance < 0
                                                ? "var(--danger-bg)"
                                                : "var(--success-bg)",
                                    borderColor:
                                        presentBalance === null
                                            ? "var(--border)"
                                            : presentBalance < 0
                                                ? "var(--danger-border)"
                                                : "var(--success-border)",
                                }}
                            >
                                <span className="text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap">
                                    {isBalanceLoading
                                        ? (isBn ? "যাচাই হচ্ছে..." : "Checking...")
                                        : presentBalance === null
                                            ? (isBn ? "ব্যালেন্স" : "Balance")
                                            : presentBalance < 0
                                                ? (isBn ? "বাকি" : "Due")
                                                : (isBn ? "অগ্রিম" : "Advance")}
                                </span>
                                <span
                                    className="text-sm font-bold tabular-nums truncate"
                                    style={{
                                        color:
                                            presentBalance === null
                                                ? "var(--text-muted)"
                                                : presentBalance < 0
                                                    ? "var(--danger)"
                                                    : "var(--success)",
                                    }}
                                >
                                    {presentBalance === null ? "৳0.00" : money(presentBalance)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* SECTION 2: PAYMENT & CALCULATION */}
                <div className="p-3 sm:p-3.5 border-b border-[var(--border)]">
                    <div className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] mb-3">
                        {isBn
                            ? `২. ${isPayment ? "পেমেন্টের বিবরণ" : "সমন্বয়ের বিবরণ"}`
                            : `2. ${isPayment ? "Payment Details" : "Adjustment Details"}`}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-start">
                        <div className="lg:col-span-4">
                            <div className="flex items-center justify-between mb-1.5">
                                <label htmlFor="voucher-amount" className="text-xs font-medium text-[var(--text-secondary)]">
                                    {t("amount_bdt", "Amount (BDT)")} <span style={{ color: "var(--danger)" }}>*</span>
                                </label>
                                {presentBalance !== null && presentBalance < 0 && isPayment && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                amount: Math.abs(presentBalance).toFixed(2),
                                            }))
                                        }
                                        className="text-[11px] font-semibold text-[var(--primary)] hover:underline"
                                    >
                                        {isBn ? "সম্পূর্ণ বাকি বসান" : "Fill Full Due"}
                                    </button>
                                )}
                            </div>
                            <div className="relative flex items-center">
                                <span className="absolute left-3.5 text-lg font-bold text-[var(--text-muted)]">৳</span>
                                <input
                                    id="voucher-amount"
                                    name="amount"
                                    type="text"
                                    inputMode="decimal"
                                    placeholder="0.00"
                                    value={formatCurrency(formData.amount)}
                                    onChange={handleChange}
                                    required
                                    className="w-full h-10 pl-9 pr-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-xl font-bold tabular-nums text-[var(--text-primary)] focus:outline-none"
                                />
                            </div>
                            {enteredAmount > 0 && (
                                <p className="text-[11px] font-medium text-[var(--primary)] mt-1">
                                    {numberToWords(formData.amount)}
                                </p>
                            )}
                        </div>

                        <div className="lg:col-span-4">
                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                {t("payment_method", "Payment Method")}
                            </label>
                            {isPayment ? (
                                <div className="flex flex-wrap gap-1.5">
                                    {PAYMENT_METHODS.map((m) => {
                                        const active = formData.payment_method === m.value;
                                        return (
                                            <button
                                                key={m.value}
                                                type="button"
                                                onClick={() =>
                                                    setFormData((prev) => ({ ...prev, payment_method: m.value }))
                                                }
                                                className="px-2.5 py-1.5 rounded-sm text-xs font-semibold border transition"
                                                style={{
                                                    backgroundColor: active ? "var(--primary)" : "var(--bg-card)",
                                                    color: active ? "#ffffff" : "var(--text-secondary)",
                                                    borderColor: active ? "var(--primary)" : "var(--border)",
                                                }}
                                            >
                                                {isBn ? m.bn : m.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="h-10 px-3 rounded border border-[var(--border)] bg-[var(--bg-subtle)] flex items-center text-xs text-[var(--text-secondary)]">
                                    {isBn ? "ম্যানুয়াল সংশোধন (অন্যান্য)" : "Manual Correction (Other)"}
                                </div>
                            )}
                        </div>

                        <div className="lg:col-span-4">
                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                {t("live_balance_projection", "Live Balance Projection")}
                            </label>
                            <div className="p-3 rounded border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1.5 text-xs tabular-nums">
                                <div className="flex justify-between">
                                    <span className="text-[var(--text-secondary)]">{isBn ? "বর্তমান" : "Current"}</span>
                                    <span className="font-medium text-[var(--text-primary)]">
                                        {presentBalance === null ? "৳0.00" : `${money(presentBalance)} ${presentBalance < 0 ? (isBn ? "বাকি" : "Due") : (isBn ? "অগ্রিম" : "Adv")}`}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-[var(--text-secondary)]">
                                        {isPayment ? (isBn ? "কালেকশন বাদ" : "Less Collection") : (isBn ? "বাকি সমন্বয়" : "Plus Due Adj.")}
                                    </span>
                                    <span className="font-semibold" style={{ color: isPayment ? "var(--success)" : "var(--danger)" }}>
                                        {isPayment ? "+" : "-"}{money(enteredAmount)}
                                    </span>
                                </div>
                                <div className="flex justify-between pt-1.5 border-t border-[var(--border)] font-bold">
                                    <span className="text-[var(--text-primary)]">{isBn ? "সর্বশেষ" : "Closing"}</span>
                                    <span style={{ color: projectedBalance !== null && projectedBalance < 0 ? "var(--danger)" : "var(--success)" }}>
                                        {projectedBalance === null ? "৳0.00" : `${money(projectedBalance)} ${projectedBalance < 0 ? (isBn ? "বাকি" : "Due") : (isBn ? "অগ্রিম" : "Adv")}`}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* SECTION 3: NARRATION */}
                <div className="p-3 sm:p-3.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                        <FileText size={13} className="text-[var(--primary)]" /> {t("note_remarks", "Narration / Remarks")}
                    </label>
                    <textarea
                        rows="2"
                        name="note"
                        value={formData.note}
                        onChange={handleChange}
                        placeholder={isBn ? "ঐচ্ছিক রসিদ নম্বর, চেকের তথ্য বা পেমেন্ট নোট..." : "Optional receipt number, cheque details, or payment note..."}
                        className="w-full rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] px-3 py-2 text-sm resize-none focus:outline-none"
                    />
                </div>

                {/* FOOTER */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn
                            ? "সরাসরি কাস্টমার লেজারে পোস্ট হবে (ডেইলি ট্রানজ্যাকশনে অটো-এন্ট্রি হবে না)।"
                            : "Posts directly to Customer Ledger (no Daily Transaction auto-entry)."}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="h-10 px-4 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold"
                        >
                            {t("cancel", "Cancel")}
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="h-10 px-5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            <Save size={15} />
                            {isSubmitting
                                ? t("processing", "Posting...")
                                : isEditMode
                                    ? t("update_voucher", "Update Voucher")
                                    : isPayment
                                        ? t("post_collection", "Post Collection")
                                        : t("post_adjustment", "Post Adjustment")}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default CustomerCollection;
