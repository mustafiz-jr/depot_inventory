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
} from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import { useLanguage } from "../../context/LanguageContext";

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

    const [submitting, setSubmitting] = useState(false);
    const [loading, setLoading] = useState(false);
    const [depots, setDepots] = useState([]);
    const [calculatedTotal, setCalculatedTotal] = useState(0);
    const [calculatedInterest, setCalculatedInterest] = useState(0);

    const [formData, setFormData] = useState({
        lender_name: "",
        lender_phone: "",
        principal_amount: "",
        annual_interest_rate: "",
        lender_type: "bank",
        interest_type: "flat",
        loan_duration_value: "",
        loan_duration_unit: "months",
        start_date: new Date().toISOString().split("T")[0],
        end_date: "",
        status: "active",
        note: "",
        depot_id: isSuperAdmin ? "" : storageDepotId,
    });

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.875rem",
            minHeight: "36px",
            boxShadow: "none",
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

    const calculateLoanDetails = (principal, rate, years, type) => {
        if (principal <= 0 || rate < 0 || years <= 0) {
            return { totalInterest: 0, totalPayable: principal };
        }

        const annualRate = rate / 100;

        if (type === "flat") {
            const totalInterest = principal * annualRate * years;
            return {
                totalInterest: totalInterest,
                totalPayable: principal + totalInterest,
            };
        } else {
            const monthlyRate = annualRate / 12;
            const months = years * 12;

            if (monthlyRate === 0) {
                return { totalInterest: 0, totalPayable: principal };
            }

            const emi =
                (principal * monthlyRate * Math.pow(1 + monthlyRate, months)) /
                (Math.pow(1 + monthlyRate, months) - 1);
            const totalPayable = emi * months;
            const totalInterest = totalPayable - principal;
            return {
                totalInterest: totalInterest,
                totalPayable: totalPayable,
            };
        }
    };

    useEffect(() => {
        const principal = parseFloat(formData.principal_amount) || 0;
        const rate = parseFloat(formData.annual_interest_rate) || 0;
        const duration = parseFloat(formData.loan_duration_value) || 0;
        const type = formData.interest_type;

        if (principal > 0 && rate > 0 && duration > 0) {
            const unitMap = { years: 1, months: 1 / 12, days: 1 / 365 };
            const years = duration * (unitMap[formData.loan_duration_unit] || 0);
            const { totalInterest, totalPayable } = calculateLoanDetails(
                principal,
                rate,
                years,
                type
            );
            setCalculatedInterest(totalInterest);
            setCalculatedTotal(totalPayable);
        } else {
            setCalculatedInterest(0);
            setCalculatedTotal(principal);
        }
    }, [
        formData.principal_amount,
        formData.annual_interest_rate,
        formData.loan_duration_value,
        formData.loan_duration_unit,
        formData.interest_type,
    ]);

    useEffect(() => {
        if (isSuperAdmin) {
            axios
                .get("/api/depot-list")
                .then((res) => {
                    const data = res.data.data || res.data || [];
                    const options = data.map((d) => ({
                        value: String(d.id),
                        label: d.name,
                    }));
                    setDepots(options);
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
                    setFormData((prev) => ({
                        ...prev,
                        ...data,
                        start_date: data.start_date?.split("T")[0] || "",
                        end_date: data.end_date?.split("T")[0] || "",
                    }));
                })
                .catch(() => {
                    SweetAlert.error("Error", "Could not fetch loan details!");
                    navigate("/loan-list");
                })
                .finally(() => setLoading(false));
        }
    }, [id, navigate]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleDepotChange = (opt) => {
        setFormData((prev) => ({
            ...prev,
            depot_id: opt?.value || "",
        }));
    };

    const validateForm = () => {
        const principal = parseFloat(formData.principal_amount);
        if (isNaN(principal) || principal <= 0) {
            SweetAlert.error("Invalid Amount", "Principal must be greater than zero.");
            return false;
        }

        const rate = parseFloat(formData.annual_interest_rate);
        if (isNaN(rate) || rate < 0) {
            SweetAlert.error("Invalid Rate", "Interest rate cannot be negative.");
            return false;
        }

        if (formData.end_date && formData.start_date) {
            const start = new Date(formData.start_date);
            const end = new Date(formData.end_date);
            if (end < start) {
                SweetAlert.error(
                    "Invalid Date Range",
                    "End date must be on or after start date."
                );
                return false;
            }
        }

        return true;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (isSuperAdmin && !formData.depot_id) {
            return SweetAlert.error("Required", "Please select a depot first.");
        }

        if (!validateForm()) return;

        const result = await SweetAlert.confirm(
            id ? "Update Record?" : "Save New Loan?",
            "Are you sure you want to proceed?"
        );

        if (result.isConfirmed) {
            setSubmitting(true);
            try {
                const url = id ? `/api/loan-update/${id}` : "/api/loan-store";
                const method = id ? "put" : "post";

                const payload = {
                    ...formData,
                    principal_amount: parseFloat(formData.principal_amount) || 0,
                    annual_interest_rate: parseFloat(formData.annual_interest_rate) || 0,
                    loan_duration_value: parseFloat(formData.loan_duration_value) || null,
                };

                await axios[method](url, payload);

                SweetAlert.toast(id ? "Loan updated!" : "Loan created!", "success");
                navigate("/loan-list");
            } catch (error) {
                let errorMsg = error.response?.data?.message || "Operation failed.";
                if (error.response?.data?.errors) {
                    const firstError = Object.values(error.response.data.errors)[0]?.[0];
                    if (firstError) errorMsg = firstError;
                }
                SweetAlert.error("Failed", errorMsg);
            } finally {
                setSubmitting(false);
            }
        }
    };

    const inputClass =
        "w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)] transition shadow-none";
    const labelClass =
        "text-[13px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1";

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64 gap-2 text-sm text-[var(--text-muted)]">
                <Loader2 className="animate-spin w-5 h-5 text-[var(--primary)]" />
                {isBn ? "লোনের তথ্য লোড হচ্ছে..." : "Loading loan details..."}
            </div>
        );
    }

    return (
        <div className="w-full p-2.5 sm:p-3 space-y-2.5">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2.5">
                    <div
                        className="w-8 h-8 rounded border flex items-center justify-center shrink-0"
                        style={{
                            backgroundColor: "var(--accent-soft)",
                            borderColor: "var(--border)",
                            color: "var(--primary)",
                        }}
                    >
                        <Landmark size={16} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                            {isEditMode ? t("edit_loan_liability", "Edit Loan Liability") : t("register_new_loan", "Register New Loan")}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("loan_form_sub", "Configure lender details, principal, interest rate, duration, and payable estimate.")}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate("/loan-list")}
                    className="h-8 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 shadow-none"
                >
                    <ArrowLeft size={14} /> {isBn ? "লোন তালিকা" : "Loan List"}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="tvx-card overflow-hidden !rounded-md !shadow-none">
                {/* SECTION 1: LENDER INFORMATION */}
                <div className="px-3 sm:px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <User size={13} className="text-[var(--primary)]" />
                        {t("lender_information", "1. Lender Information")}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                        {isEditMode ? (isBn ? `লোন আইডি #${id}` : `Loan ID #${id}`) : (isBn ? "নতুন দায় / লোন" : "New Liability")}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 border-b border-[var(--border)] space-y-2.5">
                    {isSuperAdmin && (
                        <div>
                            <label className={labelClass}>
                                <Building2 size={13} className="text-[var(--primary)]" />
                                {isBn ? "নির্ধারিত ডিপো" : "Select Depot"} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <Select
                                options={depots}
                                value={
                                    depots.find(
                                        (d) => String(d.value) === String(formData.depot_id)
                                    ) || null
                                }
                                onChange={handleDepotChange}
                                styles={customSelectStyles}
                                placeholder={isBn ? "ডিপো নির্ধারণ করুন..." : "Choose Depot..."}
                                isSearchable
                                isClearable
                                classNamePrefix="react-select"
                            />
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                            <label className={labelClass}>
                                <User size={13} className="text-[var(--primary)]" />
                                {t("lender_name", "Lender Name")} <span style={{ color: "var(--danger)" }}>*</span>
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
                                {t("lender_phone", "Lender Phone")}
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
                            <label className={labelClass}>{t("lender_type", "Lender Type")}</label>
                            <select
                                name="lender_type"
                                className={inputClass}
                                value={formData.lender_type}
                                onChange={handleChange}
                            >
                                <option value="bank">{isBn ? "ব্যাংক" : "Bank"}</option>
                                <option value="private_investor">{isBn ? "প্রাইভেট ইনভেস্টর" : "Private Investor"}</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* SECTION 2: LOAN TERMS & INTEREST */}
                <div className="px-3 sm:px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Calculator size={13} className="text-[var(--primary)]" />
                        {t("loan_terms_schedule", "2. Loan Terms & Schedule")}
                    </span>
                    <span className="text-xs font-medium px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] tabular-nums">
                        {isBn ? "আনুমানিক প্রদেয়" : "Est. Payable"}: ৳{calculatedTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </span>
                </div>

                <div className="p-3 sm:p-3.5 border-b border-[var(--border)] space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                            <label className={labelClass}>
                                {t("principal_bdt", "Principal (BDT)")} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                inputMode="decimal"
                                name="principal_amount"
                                value={formData.principal_amount}
                                onChange={handleChange}
                                required
                                placeholder="0.00"
                                className={`${inputClass} tabular-nums font-medium`}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                {t("interest_rate", "Interest Rate (%)")} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="text"
                                inputMode="decimal"
                                name="annual_interest_rate"
                                value={formData.annual_interest_rate}
                                onChange={handleChange}
                                required
                                placeholder="0"
                                className={`${inputClass} tabular-nums font-medium`}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>{t("interest_type", "Interest Type")}</label>
                            <select
                                name="interest_type"
                                className={inputClass}
                                value={formData.interest_type}
                                onChange={handleChange}
                            >
                                <option value="flat">{isBn ? "ফ্ল্যাট রেট" : "Flat Rate"}</option>
                                <option value="reducing">{isBn ? "রিডিউসিং ব্যালেন্স (EMI)" : "Reducing Balance (EMI)"}</option>
                            </select>
                        </div>

                        <div>
                            <label className={labelClass}>{t("status_label", "Status")}</label>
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                        <div>
                            <label className={labelClass}>{t("duration_label", "Duration")}</label>
                            <input
                                type="text"
                                inputMode="numeric"
                                name="loan_duration_value"
                                value={formData.loan_duration_value}
                                onChange={handleChange}
                                placeholder={isBn ? "যেমন: 12" : "e.g. 12"}
                                className={`${inputClass} tabular-nums`}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>{t("duration_unit", "Duration Unit")}</label>
                            <select
                                name="loan_duration_unit"
                                className={inputClass}
                                value={formData.loan_duration_unit}
                                onChange={handleChange}
                                required
                            >
                                <option value="years">{isBn ? "বছর" : "Years"}</option>
                                <option value="months">{isBn ? "মাস" : "Months"}</option>
                                <option value="days">{isBn ? "দিন" : "Days"}</option>
                            </select>
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Calendar size={13} className="text-[var(--primary)]" />
                                {t("start_date", "Start Date")} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                type="date"
                                name="start_date"
                                value={formData.start_date}
                                onChange={handleChange}
                                required
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className={labelClass}>
                                <Calendar size={13} className="text-[var(--primary)]" />
                                {isBn ? "শেষের তারিখ (ঐচ্ছিক)" : "End Date (Optional)"}
                            </label>
                            <input
                                type="date"
                                name="end_date"
                                value={formData.end_date}
                                onChange={handleChange}
                                min={formData.start_date}
                                className={inputClass}
                            />
                        </div>
                    </div>
                </div>

                {/* SECTION 3: SUMMARY & NOTES */}
                <div className="p-3 sm:p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                    <div className="lg:col-span-4 p-2.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1 text-[13px] tabular-nums">
                        <div className="flex justify-between">
                            <span className="text-[var(--text-secondary)]">{isBn ? "আনুমানিক সুদ" : "Est. Interest"}</span>
                            <span className="font-medium text-[var(--text-primary)]">
                                ৳{calculatedInterest.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                            </span>
                        </div>
                        <div className="flex justify-between pt-1 border-t border-[var(--border)] font-bold">
                            <span className="text-[var(--text-primary)]">{isBn ? "মোট প্রদেয়" : "Total Payable"}</span>
                            <span className="text-[var(--primary)]">
                                ৳{calculatedTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                            </span>
                        </div>
                    </div>

                    <div className="lg:col-span-8">
                        <label className={labelClass}>
                            <FileText size={13} className="text-[var(--primary)]" />
                            {t("internal_loan_notes", "Internal Notes for Loan")}
                        </label>
                        <textarea
                            name="note"
                            rows="2"
                            className="w-full px-2.5 py-1.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm resize-none focus:outline-none focus:border-[var(--primary)] shadow-none"
                            value={formData.note}
                            onChange={handleChange}
                            placeholder={isBn ? "অভ্যন্তরীণ নোট লিখুন..." : "Private notes..."}
                        />
                    </div>
                </div>

                {/* FOOTER */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn
                            ? "আসল ও সুদের হার অনুযায়ী সুদ ও মোট প্রদেয় স্বয়ংক্রিয়ভাবে হিসাব হবে।"
                            : "Interest and total payable auto-calculate from principal and rate."}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => navigate("/loan-list")}
                            className="h-8 px-3.5 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold shadow-none"
                        >
                            {t("cancel", "Cancel")}
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="h-8 px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-none"
                        >
                            {submitting ? (
                                <Loader2 className="animate-spin w-3.5 h-3.5" />
                            ) : (
                                <Save size={14} />
                            )}
                            {submitting ? t("processing", "Processing...") : isEditMode ? t("update_loan", "Update Loan") : t("register_loan", "Register Loan")}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default LoanForm;
