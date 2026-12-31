import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    Loader2,
    Save,
    Landmark,
    Building2,
    User,
    Phone,
    Calendar,
    FileText,
    CheckCircle2,
    Calculator,
    AlertTriangle,
    Eye,
    Lock,
    Wallet,
    Info,
} from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import { useLanguage } from "../../context/LanguageContext";
import { PAYMENT_CHANNELS_BY_METHOD, formatTk, getLoanSelectStyles } from "./loanUiHelpers";

const LoanForm = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const storageDepotId = localStorage.getItem("depot_id");
    const isSuperAdmin = useMemo(
        () => userRole === "super-admin" || localStorage.getItem("role_id") === "1",
        [userRole]
    );

    const todayStr = new Date().toISOString().split("T")[0];
    const [submitting, setSubmitting] = useState(false);
    const [loading, setLoading] = useState(false);
    const [depots, setDepots] = useState([]);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [schedulePreview, setSchedulePreview] = useState(null);
    const [existingMeta, setExistingMeta] = useState({
        accrual_mode: "principal_only",
        hasActivity: false,
        loan_code: null,
    });
    const [isOpenEnded, setIsOpenEnded] = useState(false);
    const [disburseToAccount, setDisburseToAccount] = useState(false);

    const [formData, setFormData] = useState({
        lender_name: "",
        lender_phone: "",
        principal_amount: "",
        annual_interest_rate: "",
        rate_period: "annual",
        lender_type: "bank",
        interest_type: "reducing",
        loan_duration_value: "",
        loan_duration_unit: "months",
        due_day: String(new Date().getDate()),
        accrual_trigger: "auto_on_due_day",
        start_date: todayStr,
        end_date: "",
        status: "active",
        note: "",
        depot_id: isSuperAdmin ? "" : storageDepotId,
        payment_method: "bank",
        payment_channel: "bank_deposit",
        bank_name: "",
        transaction_ref: "",
    });

    const customSelectStyles = useMemo(() => getLoanSelectStyles(), []);
    const isLegacyEdit = isEditMode && existingMeta.accrual_mode === "legacy_total";
    const isCoreLocked = isEditMode && existingMeta.accrual_mode === "principal_only" && existingMeta.hasActivity;

    // Live estimate (supports rate_period & private investor non-compounding monthly)
    const quickEstimate = useMemo(() => {
        const P = parseFloat(formData.principal_amount) || 0;
        const rate = parseFloat(formData.annual_interest_rate) || 0;
        const dur = parseFloat(formData.loan_duration_value) || 0;
        if (P <= 0) return { interest: 0, total: 0, monthly: 0 };

        const monthlyRate = formData.rate_period === "monthly" ? rate / 100 : (rate / 100) / 12;

        if (formData.lender_type === "private_investor") {
            const monthlyInterest = P * monthlyRate;
            if (isOpenEnded || dur <= 0) {
                return { interest: monthlyInterest, total: P, monthly: monthlyInterest, isMonthlyOnly: true };
            }
            const months = formData.loan_duration_unit === "years"
                ? dur * 12
                : formData.loan_duration_unit === "days"
                    ? dur / 30
                    : dur;
            const totalInt = monthlyInterest * months;
            return { interest: totalInt, total: P + totalInt, monthly: monthlyInterest, isMonthlyOnly: false };
        }

        const months = formData.loan_duration_unit === "years"
            ? dur * 12
            : formData.loan_duration_unit === "days"
                ? Math.max(dur / 30, 1)
                : dur;

        if (months <= 0 || rate <= 0) {
            return { interest: 0, total: P, monthly: months > 0 ? P / months : 0 };
        }

        if (formData.interest_type === "flat") {
            const totalInt = P * monthlyRate * months;
            return { interest: totalInt, total: P + totalInt, monthly: (P + totalInt) / months };
        }

        const emi = (P * monthlyRate * Math.pow(1 + monthlyRate, months)) / (Math.pow(1 + monthlyRate, months) - 1);
        const total = emi * months;
        return { interest: total - P, total, monthly: emi };
    }, [
        formData.principal_amount,
        formData.annual_interest_rate,
        formData.rate_period,
        formData.loan_duration_value,
        formData.loan_duration_unit,
        formData.interest_type,
        formData.lender_type,
        isOpenEnded,
    ]);

    useEffect(() => {
        if (isSuperAdmin) {
            axios
                .get("/api/depot-list")
                .then((res) => {
                    const data = res.data.data || res.data || [];
                    setDepots(data.map((d) => ({ value: String(d.id), label: d.name })));
                })
                .catch((err) => console.error("Depot fetching failed:", err));
        }
    }, [isSuperAdmin]);

    useEffect(() => {
        if (id) {
            setLoading(true);
            axios
                .get(`/api/loan-show/${id}`)
                .then((res) => {
                    const data = res.data.data || res.data;
                    const payments = Array.isArray(data.payments) ? data.payments : [];
                    const ledgers = Array.isArray(data.ledgers) ? data.ledgers : [];
                    const hasNonOpeningLedger = ledgers.some(
                        (l) => l.entry_type && l.entry_type !== "loan_opening"
                    );
                    const hasActivity = payments.length > 0 || hasNonOpeningLedger;

                    setExistingMeta({
                        accrual_mode: data.accrual_mode || "legacy_total",
                        hasActivity,
                        loan_code: data.loan_code_display || data.loan_code || `LN-#${data.id}`,
                    });
                    setIsOpenEnded(
                        data.lender_type === "private_investor" &&
                        (!data.loan_duration_value || Number(data.loan_duration_value) === 0)
                    );
                    setFormData((prev) => ({
                        ...prev,
                        lender_name: data.lender_name || "",
                        lender_phone: data.lender_phone || "",
                        principal_amount: data.principal_amount ?? "",
                        annual_interest_rate: data.annual_interest_rate ?? "",
                        rate_period: data.rate_period || "annual",
                        lender_type: data.lender_type || "bank",
                        interest_type: data.interest_type || "reducing",
                        loan_duration_value: data.loan_duration_value ?? "",
                        loan_duration_unit: data.loan_duration_unit || "months",
                        due_day: data.due_day ? String(data.due_day) : "",
                        accrual_trigger: data.accrual_trigger || "manual_review",
                        start_date: data.start_date?.split("T")[0] || "",
                        end_date: data.end_date?.split("T")[0] || "",
                        status: data.status || "active",
                        note: data.note || "",
                        depot_id: data.depot_id ? String(data.depot_id) : prev.depot_id,
                    }));
                })
                .catch(() => {
                    SweetAlert.error("Error", isBn ? "লোনের তথ্য আনা যায়নি!" : "Could not fetch loan details!");
                    navigate("/loan-list");
                })
                .finally(() => setLoading(false));
        }
    }, [id, navigate, isBn]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => {
            const next = { ...prev, [name]: value };
            if (name === "lender_type" && !isEditMode) {
                if (value === "private_investor") {
                    next.accrual_trigger = "manual_review";
                    next.rate_period = "monthly";
                } else {
                    next.accrual_trigger = "auto_on_due_day";
                    next.rate_period = "annual";
                    next.interest_type = "reducing";
                    setIsOpenEnded(false);
                }
            }
            if (name === "start_date" && value && !isEditMode) {
                const d = parseInt(value.split("-")[2], 10);
                if (d >= 1 && d <= 31) next.due_day = String(d);
            }
            if (name === "payment_method") {
                const firstChannel = PAYMENT_CHANNELS_BY_METHOD[value]?.[0]?.value || "";
                next.payment_channel = firstChannel;
            }
            return next;
        });
    };

    const handlePreviewSchedule = async () => {
        const principal = parseFloat(formData.principal_amount);
        if (isNaN(principal) || principal <= 0) {
            SweetAlert.error(
                isBn ? "আসল আবশ্যক" : "Principal Required",
                isBn ? "প্রিভিউ দেখতে আসল টাকার পরিমাণ দিন।" : "Enter a valid principal amount to preview the schedule."
            );
            return;
        }
        setPreviewLoading(true);
        try {
            const res = await axios.post("/api/loan-schedule-preview", {
                lender_type: formData.lender_type,
                interest_type: formData.interest_type,
                principal_amount: principal,
                annual_interest_rate: parseFloat(formData.annual_interest_rate) || 0,
                rate_period: formData.rate_period,
                loan_duration_value: isOpenEnded ? null : (parseFloat(formData.loan_duration_value) || null),
                loan_duration_unit: formData.loan_duration_unit,
                start_date: formData.start_date,
                due_day: formData.due_day ? parseInt(formData.due_day, 10) : null,
            });
            setSchedulePreview(res.data?.preview || null);
        } catch (err) {
            SweetAlert.error(
                isBn ? "প্রিভিউ ব্যর্থ" : "Preview Failed",
                err.response?.data?.message || (isBn ? "কিস্তি তালিকা তৈরি করা যায়নি।" : "Could not calculate schedule preview.")
            );
        } finally {
            setPreviewLoading(false);
        }
    };

    const validateForm = () => {
        const principal = parseFloat(formData.principal_amount);
        if (isNaN(principal) || principal <= 0) {
            SweetAlert.error(
                isBn ? "ভুল পরিমাণ" : "Invalid Amount",
                isBn ? "আসল অবশ্যই শূন্যের বেশি হতে হবে।" : "Principal must be greater than zero."
            );
            return false;
        }
        const rate = parseFloat(formData.annual_interest_rate);
        if (isNaN(rate) || rate < 0) {
            SweetAlert.error(
                isBn ? "ভুল সুদের হার" : "Invalid Rate",
                isBn ? "সুদের হার ঋণাত্মক হতে পারবে না।" : "Interest rate cannot be negative."
            );
            return false;
        }
        if (formData.end_date && formData.start_date && new Date(formData.end_date) < new Date(formData.start_date)) {
            SweetAlert.error(
                isBn ? "ভুল তারিখ" : "Invalid Date Range",
                isBn ? "শেষের তারিখ শুরুর তারিখের সমান বা পরে হতে হবে।" : "End date must be on or after start date."
            );
            return false;
        }
        return true;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSuperAdmin && !formData.depot_id) {
            return SweetAlert.error(isBn ? "ডিপো আবশ্যক" : "Required", isBn ? "প্রথমে একটি ডিপো নির্বাচন করুন।" : "Please select a depot first.");
        }
        if (!validateForm()) return;

        const result = await SweetAlert.confirm(
            id ? (isBn ? "লোনের তথ্য আপডেট করবেন?" : "Update Record?") : (isBn ? "নতুন লোন সেভ করবেন?" : "Save New Loan?"),
            isBn ? "আপনি কি নিশ্চিতভাবে এগোতে চান?" : "Are you sure you want to proceed?"
        );
        if (!result.isConfirmed) return;

        setSubmitting(true);
        try {
            const url = id ? `/api/loan-update/${id}` : "/api/loan-store";
            const method = id ? "put" : "post";
            const payload = {
                depot_id: formData.depot_id,
                lender_name: formData.lender_name,
                lender_phone: formData.lender_phone || null,
                lender_type: formData.lender_type,
                principal_amount: parseFloat(formData.principal_amount) || 0,
                annual_interest_rate: parseFloat(formData.annual_interest_rate) || 0,
                rate_period: formData.rate_period,
                interest_type: formData.lender_type === "private_investor" ? "flat" : formData.interest_type,
                loan_duration_value: isOpenEnded ? null : (parseFloat(formData.loan_duration_value) || null),
                loan_duration_unit: formData.loan_duration_unit,
                due_day: formData.due_day ? parseInt(formData.due_day, 10) : null,
                accrual_trigger: formData.accrual_trigger,
                start_date: formData.start_date,
                end_date: formData.end_date || null,
                status: formData.status,
                note: formData.note || null,
            };

            if (!isEditMode && disburseToAccount) {
                payload.disburse_to_account = true;
                payload.payment_method = formData.payment_method;
                payload.payment_channel = formData.payment_channel;
                payload.bank_name = formData.bank_name || null;
                payload.transaction_ref = formData.transaction_ref || null;
            }

            await axios[method](url, payload);
            SweetAlert.toast(
                id ? (isBn ? "লোন আপডেট হয়েছে!" : "Loan updated!") : (isBn ? "নতুন লোন নিবন্ধিত হয়েছে!" : "Loan created!"),
                "success"
            );
            navigate("/loan-list");
        } catch (error) {
            let errorMsg = error.response?.data?.message || (isBn ? "কাজটি সম্পন্ন হয়নি।" : "Operation failed.");
            if (error.response?.data?.errors) {
                const firstError = Object.values(error.response.data.errors)[0]?.[0];
                if (firstError) errorMsg = firstError;
            }
            SweetAlert.error(isBn ? "ব্যর্থ" : "Failed", errorMsg);
        } finally {
            setSubmitting(false);
        }
    };

    const inputClass =
        "w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)] text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)] disabled:opacity-60 disabled:cursor-not-allowed transition";
    const labelClass =
        "text-[13px] font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5";
    const previewRows = Array.isArray(schedulePreview?.rows) ? schedulePreview.rows : [];

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64 gap-2 text-sm text-[var(--text-muted)]">
                <Loader2 className="animate-spin w-5 h-5 text-[var(--primary)]" />
                {isBn ? "লোনের তথ্য লোড হচ্ছে..." : "Loading loan details..."}
            </div>
        );
    }

    return (
        <div className="neu-loan-form w-full p-2.5 sm:p-3.5 space-y-3">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex items-center gap-3">
                    <div className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                        <Landmark size={18} />
                    </div>
                    <div>
                        <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode
                                ? t("edit_loan_liability", isBn ? "লোনের তথ্য আপডেট" : "Edit Loan Liability")
                                : t("register_new_loan", isBn ? "নতুন লোন নিবন্ধন" : "Register New Loan")}
                        </h1>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                            {isBn
                                ? "মাসিক ট্র্যাকিং লোন — আসল আলাদা থাকে, সুদ নির্ধারিত নিয়মে মাস শেষে বা কিস্তিতে যুক্ত হয়।"
                                : "Monthly Tracked Loan — principal stays separate while interest accrues cleanly on schedule."}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate("/loan-list")}
                    className="h-9 px-3.5 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer"
                >
                    <ArrowLeft size={14} /> {isBn ? "লোন তালিকা" : "Loan List"}
                </button>
            </div>

            {/* EDIT MODE SAFETY BANNERS */}
            {isLegacyEdit && (
                <div
                    className="neu-card p-3 rounded-xl flex items-start gap-2.5 border"
                    style={{ backgroundColor: "var(--warning-bg)", borderColor: "var(--warning-border)" }}
                >
                    <Info size={16} style={{ color: "var(--warning)" }} className="shrink-0 mt-0.5" />
                    <div className="text-xs sm:text-sm text-[var(--text-primary)]">
                        <span className="font-semibold">
                            {isBn ? "পুরোনো হিসাবের লোন (Old Format Loan):" : "Old Format Loan:"}
                        </span>{" "}
                        {isBn
                            ? "পুরোনো হিসাবের নির্ভুলতা বজায় রাখা হয়েছে। নতুন মাসিক ট্র্যাকিং সিস্টেমে নিতে লোন তালিকা থেকে ‘রিনিউ’ (Close Old & Start New) ব্যবহার করুন।"
                            : "Core math is preserved for existing live balance safety. Use Renew from Loan List to move this loan to the new Monthly Tracked system."}
                    </div>
                </div>
            )}

            {isCoreLocked && (
                <div
                    className="neu-card p-3 rounded-xl flex items-start gap-2.5 border"
                    style={{ backgroundColor: "var(--info-bg)", borderColor: "var(--info-border)" }}
                >
                    <Lock size={16} style={{ color: "var(--info)" }} className="shrink-0 mt-0.5" />
                    <div className="text-xs sm:text-sm text-[var(--text-primary)]">
                        <span className="font-semibold">
                            {isBn ? "মূল আর্থিক তথ্য লক করা আছে:" : "Core financial terms are locked:"}
                        </span>{" "}
                        {isBn
                            ? "এই লোনে ইতিমধ্যেই কিস্তি বা সুদ যুক্ত হয়েছে। আসল/সুদ/মেয়াদ বদলাতে লোন তালিকার ⋮ মেনু থেকে টপ-আপ, রেট পরিবর্তন বা রিনিউ ব্যবহার করুন।"
                            : "This loan already has payments or accruals. Use Top-Up, Rate Change, or Renew from the Loan List menu to modify core terms."}
                    </div>
                </div>
            )}

            <form onSubmit={handleSubmit} className="neu-card rounded-2xl overflow-hidden">
                {/* SECTION 1: LENDER INFO */}
                <div className="px-4 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <span className="text-xs font-bold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <User size={13} className="text-[var(--primary)]" />
                        {isBn ? "১. ঋণদাতার তথ্য" : "1. Lender Information"}
                    </span>
                    <span className="neu-chip rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
                        {isEditMode ? existingMeta.loan_code : (isBn ? "মাসিক ট্র্যাকিং লোন" : "Monthly Tracked")}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 border-b border-[var(--border-subtle)] space-y-3">
                    {isSuperAdmin && (
                        <div>
                            <label className={labelClass}>
                                <Building2 size={13} className="text-[var(--primary)]" />
                                {isBn ? "নির্ধারিত ডিপো" : "Select Depot"} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <Select
                                options={depots}
                                value={depots.find((d) => String(d.value) === String(formData.depot_id)) || null}
                                onChange={(opt) => setFormData((p) => ({ ...p, depot_id: opt?.value || "" }))}
                                styles={customSelectStyles}
                                placeholder={isBn ? "ডিপো নির্ধারণ করুন..." : "Choose Depot..."}
                                isSearchable
                                isClearable
                                isDisabled={isCoreLocked}
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                            />
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                            <label className={labelClass}>
                                <User size={13} className="text-[var(--primary)]" />
                                {t("lender_name", isBn ? "ঋণদাতার নাম" : "Lender Name")} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                name="lender_name"
                                value={formData.lender_name}
                                onChange={handleChange}
                                required
                                placeholder={isBn ? "ব্যাংক বা ইনভেস্টরের নাম" : "Bank or investor name"}
                                className={inputClass}
                            />
                        </div>
                        <div>
                            <label className={labelClass}>
                                <Phone size={13} className="text-[var(--primary)]" />
                                {t("lender_phone", isBn ? "ফোন নম্বর" : "Lender Phone")}
                            </label>
                            <input
                                type="text"
                                name="lender_phone"
                                value={formData.lender_phone}
                                onChange={handleChange}
                                placeholder="01XXXXXXXXX"
                                className={inputClass}
                            />
                        </div>
                        <div>
                            <label className={labelClass}>{t("lender_type", isBn ? "ঋণদাতার ধরন" : "Lender Type")}</label>
                            <select
                                name="lender_type"
                                className={inputClass}
                                value={formData.lender_type}
                                onChange={handleChange}
                                disabled={isCoreLocked}
                            >
                                <option value="bank">{isBn ? "ব্যাংক লোন" : "Bank Loan"}</option>
                                <option value="private_investor">{isBn ? "প্রাইভেট ইনভেস্টর" : "Private Investor"}</option>
                            </select>
                        </div>
                    </div>

                    {formData.lender_type === "private_investor" && (
                        <div className="neu-well-inline px-3 py-2 rounded-xl text-xs text-[var(--text-secondary)] flex items-center gap-2">
                            <Info size={13} className="text-[var(--primary)] shrink-0" />
                            <span>
                                {isBn
                                    ? "প্রাইভেট ইনভেস্টর লোন: প্রতি মাসে শুধু অবশিষ্ট আসলের ওপর পূর্ণ-মাসের সরল সুদ হিসাব হবে (সুদের ওপর সুদ হবে না)।"
                                    : "Private Investor mode: full-month interest on remaining principal only (non-compounding)."}
                            </span>
                        </div>
                    )}
                </div>

                {/* SECTION 2: TERMS & SCHEDULE */}
                <div className="px-4 py-2.5 bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Calculator size={13} className="text-[var(--primary)]" />
                        {isBn ? "২. লোনের শর্ত ও কিস্তির নিয়ম" : "2. Loan Terms & Schedule"}
                    </span>
                    <span className="neu-chip rounded-full px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)] tabular-nums">
                        {quickEstimate.isMonthlyOnly
                            ? `${isBn ? "মাসিক সুদ" : "Est. Monthly Interest"}: ${formatTk(quickEstimate.monthly)}`
                            : `${isBn ? "আনুমানিক কিস্তি" : "Est. Monthly"}: ${formatTk(quickEstimate.monthly)}`}
                    </span>
                </div>

                <div className="p-3.5 sm:p-4 border-b border-[var(--border-subtle)] space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                            <label className={labelClass}>
                                {t("principal_bdt", isBn ? "আসল টাকা (BDT)" : "Principal (BDT)")} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                min="0"
                                name="principal_amount"
                                value={formData.principal_amount}
                                onChange={handleChange}
                                disabled={isCoreLocked}
                                required
                                placeholder="0.00"
                                className={`${inputClass} tabular-nums font-medium`}
                            />
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="text-[13px] font-semibold text-[var(--text-secondary)]">
                                    {isBn ? "সুদের হার (%)" : "Interest Rate (%)"} <span style={{ color: "var(--danger)" }}>*</span>
                                </label>
                                <div className="inline-flex rounded-lg p-0.5 neu-well-inline gap-0.5">
                                    {["annual", "monthly"].map((p) => (
                                        <button
                                            key={p}
                                            type="button"
                                            disabled={isCoreLocked}
                                            onClick={() => setFormData((prev) => ({ ...prev, rate_period: p }))}
                                            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer transition ${
                                                formData.rate_period === p
                                                    ? "bg-[var(--primary)] text-white"
                                                    : "text-[var(--text-muted)]"
                                            }`}
                                        >
                                            {p === "annual" ? (isBn ? "বার্ষিক" : "Yearly") : (isBn ? "মাসিক" : "Monthly")}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <input
                                type="number"
                                step="0.001"
                                min="0"
                                name="annual_interest_rate"
                                value={formData.annual_interest_rate}
                                onChange={handleChange}
                                disabled={isCoreLocked}
                                required
                                placeholder="0"
                                className={`${inputClass} tabular-nums font-medium`}
                            />
                        </div>

                        {formData.lender_type === "bank" ? (
                            <div>
                                <label className={labelClass}>{isBn ? "সুদের ধরন" : "Interest Type"}</label>
                                <select
                                    name="interest_type"
                                    className={inputClass}
                                    value={formData.interest_type}
                                    onChange={handleChange}
                                    disabled={isCoreLocked}
                                >
                                    <option value="reducing">{isBn ? "রিডিউসিং (EMI)" : "Reducing Balance (EMI)"}</option>
                                    <option value="flat">{isBn ? "ফ্ল্যাট রেট" : "Flat Rate"}</option>
                                </select>
                            </div>
                        ) : (
                            <div>
                                <label className={labelClass}>{isBn ? "মেয়াদের ধরন" : "Duration Mode"}</label>
                                <button
                                    type="button"
                                    disabled={isCoreLocked}
                                    onClick={() => setIsOpenEnded((v) => !v)}
                                    className={`w-full h-10 px-3 rounded-xl text-xs font-semibold border cursor-pointer transition ${
                                        isOpenEnded
                                            ? "border-[var(--primary)] text-[var(--primary)] bg-[var(--primary)]/10"
                                            : "border-[var(--neu-bevel)] text-[var(--text-secondary)] neu-well-inline"
                                    }`}
                                >
                                    {isOpenEnded
                                        ? (isBn ? "✓ চলমান / নির্দিষ্ট মেয়াদ নেই" : "✓ Open-Ended (No End Date)")
                                        : (isBn ? "নির্দিষ্ট মেয়াদ (ক্লিক করে বদলান)" : "Fixed Duration (Click to toggle)")}
                                </button>
                            </div>
                        )}

                        <div>
                            <label className={labelClass}>{isBn ? "মাসিক সুদ যোগের নিয়ম" : "Interest Trigger"}</label>
                            <select
                                name="accrual_trigger"
                                className={inputClass}
                                value={formData.accrual_trigger}
                                onChange={handleChange}
                            >
                                <option value="auto_on_due_day">
                                    {isBn ? "নির্ধারিত তারিখে অটো যোগ" : "Auto-add on due date"}
                                </option>
                                <option value="manual_review">
                                    {isBn ? "আমার কনফার্মেশনে যোগ" : "Ask me first (Manual)"}
                                </option>
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
                        <div>
                            <label className={labelClass}>{isBn ? "মেয়াদ" : "Duration"}</label>
                            <input
                                type="number"
                                min="0"
                                name="loan_duration_value"
                                value={isOpenEnded ? "" : formData.loan_duration_value}
                                onChange={handleChange}
                                disabled={isCoreLocked || isOpenEnded}
                                placeholder={isOpenEnded ? (isBn ? "চলমান" : "Open") : "e.g. 12"}
                                className={`${inputClass} tabular-nums`}
                            />
                        </div>
                        <div>
                            <label className={labelClass}>{isBn ? "একক" : "Unit"}</label>
                            <select
                                name="loan_duration_unit"
                                className={inputClass}
                                value={formData.loan_duration_unit}
                                onChange={handleChange}
                                disabled={isCoreLocked || isOpenEnded}
                            >
                                <option value="months">{isBn ? "মাস" : "Months"}</option>
                                <option value="years">{isBn ? "বছর" : "Years"}</option>
                                <option value="days">{isBn ? "দিন" : "Days"}</option>
                            </select>
                        </div>
                        <div>
                            <label className={labelClass}>
                                <Calendar size={13} className="text-[var(--primary)]" />
                                {isBn ? "শুরুর তারিখ" : "Start Date"} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="date"
                                name="start_date"
                                value={formData.start_date}
                                onChange={handleChange}
                                disabled={isCoreLocked}
                                required
                                className={inputClass}
                            />
                        </div>
                        <div>
                            <label className={labelClass}>
                                {isBn ? "মাসিক দেয়ার দিন (1-31)" : "Due Day (1–31)"}
                            </label>
                            <input
                                type="number"
                                min="1"
                                max="31"
                                name="due_day"
                                value={formData.due_day}
                                onChange={handleChange}
                                placeholder="15"
                                className={`${inputClass} tabular-nums`}
                            />
                        </div>
                        <div>
                            <label className={labelClass}>{isBn ? "অবস্থা" : "Status"}</label>
                            <select
                                name="status"
                                className={inputClass}
                                value={formData.status}
                                onChange={handleChange}
                            >
                                <option value="active">{isBn ? "চালু" : "Active"}</option>
                                <option value="inactive">{isBn ? "বন্ধ" : "Inactive"}</option>
                                <option value="completed">{isBn ? "সম্পন্ন" : "Completed"}</option>
                            </select>
                        </div>
                    </div>

                    {/* LIVE SCHEDULE PREVIEW TRIGGER */}
                    {!isLegacyEdit && (
                        <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={handlePreviewSchedule}
                                disabled={previewLoading}
                                className="h-9 px-3.5 rounded-xl neu-btn text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--primary)] cursor-pointer disabled:opacity-50"
                            >
                                {previewLoading ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />}
                                {isBn ? "কিস্তির তালিকা প্রিভিউ দেখুন" : "Preview Installment Schedule"}
                            </button>
                            <span className="text-[11px] text-[var(--text-muted)]">
                                {isBn
                                    ? "সেভ করার আগেই আনুমানিক কিস্তি ও মোট সুদ দেখে নিন।"
                                    : "Check estimated installments & total interest before saving."}
                            </span>
                        </div>
                    )}

                    {/* SCHEDULE PREVIEW PANEL */}
                    {schedulePreview && previewRows.length > 0 && (
                        <div className="neu-well-inline rounded-xl p-3 space-y-2.5 border border-[var(--neu-bevel)]">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                <div>
                                    <div className="text-[var(--text-muted)]">{isBn ? "মোট কিস্তি" : "Installments"}</div>
                                    <div className="font-bold text-[var(--text-primary)] tabular-nums">
                                        {previewRows.length}{schedulePreview.is_open_ended ? " (rolling)" : ""}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-[var(--text-muted)]">{isBn ? "মোট আসল" : "Total Principal"}</div>
                                    <div className="font-bold text-[var(--text-primary)] tabular-nums">
                                        {formatTk(schedulePreview.total_principal)}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-[var(--text-muted)]">{isBn ? "মোট সুদ" : "Total Interest"}</div>
                                    <div className="font-bold tabular-nums" style={{ color: "var(--warning)" }}>
                                        {formatTk(schedulePreview.total_interest)}
                                    </div>
                                </div>
                                <div>
                                    <div className="text-[var(--text-muted)]">{isBn ? "মোট পরিশোধ" : "Total Payable"}</div>
                                    <div className="font-bold tabular-nums" style={{ color: "var(--primary)" }}>
                                        {formatTk(schedulePreview.total_payable)}
                                    </div>
                                </div>
                            </div>

                            <div className="overflow-x-auto max-h-56 rounded-lg border border-[var(--border-subtle)]">
                                <table className="w-full text-xs">
                                    <thead className="sticky top-0 bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                                        <tr>
                                            <th className="px-2.5 py-1.5 text-left">#</th>
                                            <th className="px-2.5 py-1.5 text-left">{isBn ? "তারিখ" : "Due Date"}</th>
                                            <th className="px-2.5 py-1.5 text-right">{isBn ? "আসল" : "Principal"}</th>
                                            <th className="px-2.5 py-1.5 text-right">{isBn ? "সুদ" : "Interest"}</th>
                                            <th className="px-2.5 py-1.5 text-right">{isBn ? "মোট কিস্তি" : "Total"}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {previewRows.slice(0, 12).map((row) => (
                                            <tr key={row.installment_no} className="border-t border-[var(--border-subtle)] tabular-nums">
                                                <td className="px-2.5 py-1.5">{row.installment_no}</td>
                                                <td className="px-2.5 py-1.5">{row.due_date}</td>
                                                <td className="px-2.5 py-1.5 text-right">{formatTk(row.expected_principal)}</td>
                                                <td className="px-2.5 py-1.5 text-right">{formatTk(row.expected_interest)}</td>
                                                <td className="px-2.5 py-1.5 text-right font-semibold">{formatTk(row.expected_total)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            {previewRows.length > 12 && (
                                <p className="text-[11px] text-[var(--text-muted)]">
                                    {isBn
                                        ? `প্রথম ১২টি কিস্তি দেখানো হচ্ছে (মোট ${previewRows.length}টি)।`
                                        : `Showing first 12 of ${previewRows.length} installments.`}
                                </p>
                            )}
                        </div>
                    )}
                </div>

                {/* SECTION 3: OPTIONAL CASH DEPOSIT TO ACCOUNT (CREATE ONLY) */}
                {!isEditMode && (
                    <div className="p-3.5 sm:p-4 border-b border-[var(--border-subtle)] space-y-2.5">
                        <label className="flex items-start gap-2.5 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={disburseToAccount}
                                onChange={(e) => setDisburseToAccount(e.target.checked)}
                                className="mt-1 w-4 h-4 accent-[var(--primary)] cursor-pointer"
                            />
                            <div className="text-xs sm:text-sm">
                                <div className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                                    <Wallet size={14} className="text-[var(--primary)]" />
                                    {isBn
                                        ? "আজ লোনের টাকা আমার অ্যাকাউন্টে জমা হয়েছে (Cash/Bank-এ যোগ করুন)"
                                        : "Deposit this loan into my Cash/Bank account today"}
                                </div>
                                <p className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5 flex items-center gap-1">
                                    <AlertTriangle size={12} style={{ color: "var(--warning)" }} className="shrink-0" />
                                    {isBn
                                        ? "আগের চলমান লোন এন্ট্রি করলে এটি বন্ধ (OFF) রাখুন, না হলে ক্যাশ ব্যালেন্স বাড়তি দেখাবে। শুধু আজ নতুন টাকা ঢুকলে চালু (ON) করুন।"
                                        : "Leave OFF if you are entering an already-running old loan so your cash balance isn't inflated. Turn ON only if new loan money entered your account today."}
                                </p>
                            </div>
                        </label>

                        {disburseToAccount && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                                <div>
                                    <label className={labelClass}>{isBn ? "অ্যাকাউন্ট মাধ্যম" : "Account Bucket"}</label>
                                    <select name="payment_method" value={formData.payment_method} onChange={handleChange} className={inputClass}>
                                        <option value="cash">{isBn ? "নগদ ক্যাশ" : "Hand Cash"}</option>
                                        <option value="bank">{isBn ? "ব্যাংক" : "Bank"}</option>
                                        <option value="mobile_bank">{isBn ? "মোবাইল ব্যাংকিং" : "Mobile Bank"}</option>
                                    </select>
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "চ্যানেল" : "Payment Channel"}</label>
                                    <select name="payment_channel" value={formData.payment_channel} onChange={handleChange} className={inputClass}>
                                        {(PAYMENT_CHANNELS_BY_METHOD[formData.payment_method] || []).map((c) => (
                                            <option key={c.value} value={c.value}>
                                                {isBn ? c.bn : c.en}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "ব্যাংক/অ্যাকাউন্ট নাম" : "Bank / Account Name"}</label>
                                    <input
                                        type="text"
                                        name="bank_name"
                                        value={formData.bank_name}
                                        onChange={handleChange}
                                        placeholder={isBn ? "ঐচ্ছিক" : "Optional"}
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "রেফারেন্স নম্বর" : "Transaction Ref"}</label>
                                    <input
                                        type="text"
                                        name="transaction_ref"
                                        value={formData.transaction_ref}
                                        onChange={handleChange}
                                        placeholder={isBn ? "ঐচ্ছিক" : "Optional"}
                                        className={inputClass}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* SECTION 4: SUMMARY & NOTES */}
                <div className="p-3.5 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                    <div className="lg:col-span-4 neu-well-inline p-3 rounded-xl space-y-1.5 text-xs sm:text-[13px] tabular-nums">
                        <div className="flex justify-between">
                            <span className="text-[var(--text-secondary)]">{isBn ? "আসল" : "Principal"}</span>
                            <span className="font-semibold text-[var(--text-primary)]">{formatTk(formData.principal_amount)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-[var(--text-secondary)]">
                                {quickEstimate.isMonthlyOnly ? (isBn ? "মাসিক আনুমানিক সুদ" : "Est. Monthly Interest") : (isBn ? "আনুমানিক মোট সুদ" : "Est. Total Interest")}
                            </span>
                            <span className="font-medium text-[var(--text-primary)]">{formatTk(quickEstimate.interest)}</span>
                        </div>
                        {!quickEstimate.isMonthlyOnly && (
                            <div className="flex justify-between pt-1.5 border-t border-[var(--border-subtle)] font-bold">
                                <span className="text-[var(--text-primary)]">{isBn ? "মোট প্রদেয়" : "Total Payable"}</span>
                                <span className="text-[var(--primary)]">{formatTk(quickEstimate.total)}</span>
                            </div>
                        )}
                    </div>
                    <div className="lg:col-span-8">
                        <label className={labelClass}>
                            <FileText size={13} className="text-[var(--primary)]" />
                            {t("internal_loan_notes", isBn ? "অভ্যন্তরীণ নোট" : "Internal Notes for Loan")}
                        </label>
                        <textarea
                            name="note"
                            rows="2"
                            className="w-full px-3 py-2.5 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)] text-sm placeholder:text-[var(--text-muted)] resize-none focus:outline-none focus:border-[var(--primary)] transition"
                            value={formData.note}
                            onChange={handleChange}
                            placeholder={isBn ? "লোন সংক্রান্ত নোট লিখুন..." : "Private notes..."}
                        />
                    </div>
                </div>

                {/* FOOTER */}
                <div className="px-4 py-3 bg-[var(--bg-subtle)]/50 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn
                            ? "নতুন লোনে আসল ও সুদ আলাদাভাবে হিসাব হয় (কোনো ডাবল-কাউন্টিং হয় না)।"
                            : "New loans keep principal & interest separate (zero double-counting)."}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate("/loan-list")}
                            className="h-9 px-4 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                        >
                            {t("cancel", isBn ? "বাতিল" : "Cancel")}
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="h-9 px-5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                            {submitting ? <Loader2 className="animate-spin w-3.5 h-3.5" /> : <Save size={14} />}
                            {submitting
                                ? (isBn ? "প্রসেসিং..." : "Processing...")
                                : isEditMode
                                    ? (isBn ? "লোন আপডেট" : "Update Loan")
                                    : (isBn ? "লোন নিবন্ধন" : "Register Loan")}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default LoanForm;
