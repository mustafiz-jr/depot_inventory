import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import { useLanguage } from "../../context/LanguageContext";
import {
    Calendar,
    FileText,
    ArrowLeft,
    Building2,
    Landmark,
    Save,
    CheckCircle2,
} from "lucide-react";

const PAYMENT_METHODS = ["Cash", "Bank Transfer", "Cheque", "Others"];

const LoanPayment = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const userRole = localStorage.getItem("user_role");
    const userDepotId = localStorage.getItem("depot_id");

    const [loans, setLoans] = useState([]);
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("");
    const [loanBalance, setLoanBalance] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        loan_id: "",
        depot_id: "",
        amount: 0,
        principal_paid: "",
        interest_paid: "",
        paid_at: new Date().toISOString().split("T")[0],
        payment_method: "Cash",
        note: "",
    });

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

    const getAuthConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const config = getAuthConfig();
                const [loanRes, depotRes] = await Promise.all([
                    axios.get("/api/loan-list", config),
                    userRole === "super-admin"
                        ? axios.get("/api/depot-list", config)
                        : Promise.resolve({ data: [] }),
                ]);

                setLoans(loanRes.data || []);
                if (userRole === "super-admin") setDepots(depotRes.data || []);

                if (isEditMode) {
                    const editRes = await axios.get(`/api/loan-payment-details/${id}`, config);
                    const data = editRes.data;
                    setFormData({
                        loan_id: data.loan_id,
                        depot_id: data.depot_id,
                        amount: data.amount || 0,
                        principal_paid: data.principal_paid != null ? data.principal_paid.toString() : "",
                        interest_paid: data.interest_paid != null ? data.interest_paid.toString() : "",
                        paid_at: data.paid_at || new Date().toISOString().split("T")[0],
                        payment_method: data.payment_method || "Cash",
                        note: data.note || "",
                    });
                    setLoanBalance(parseFloat(data.loan?.current_balance_due || 0));
                    setSelectedDepot(data.depot_id);
                }
            } catch (error) {
                console.error("Fetch Error:", error);
                SweetAlert.error("Error", "Failed to load data");
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, isEditMode, userRole]);

    useEffect(() => {
        const principal = parseFloat(formData.principal_paid) || 0;
        const interest = parseFloat(formData.interest_paid) || 0;
        setFormData((prev) => ({ ...prev, amount: principal + interest }));
    }, [formData.principal_paid, formData.interest_paid]);

    const handleDecimalChange = (value) => {
        let cleaned = value.replace(/[^0-9.]/g, "");
        const firstDotIndex = cleaned.indexOf(".");
        if (firstDotIndex !== -1) {
            cleaned =
                cleaned.slice(0, firstDotIndex + 1) +
                cleaned.slice(firstDotIndex + 1).replace(/\./g, "");
        }
        if (cleaned.includes(".")) {
            const parts = cleaned.split(".");
            if (parts[1] && parts[1].length > 2) cleaned = `${parts[0]}.${parts[1].slice(0, 2)}`;
        }
        return cleaned;
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === "principal_paid" || name === "interest_paid") {
            setFormData((prev) => ({ ...prev, [name]: handleDecimalChange(value) }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }
    };

    const handleLoanChange = (selected) => {
        if (selected) {
            setFormData((prev) => ({
                ...prev,
                loan_id: selected.value,
                depot_id: selected.depot_id,
            }));
            setLoanBalance(parseFloat(selected.balance || 0));
        } else {
            setFormData((prev) => ({ ...prev, loan_id: "", depot_id: "" }));
            setLoanBalance(0);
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

    const money = (v) =>
        `৳${Math.abs(v || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })}`;

    const depotOptions = depots.map((d) => ({ value: d.id, label: d.name }));

    const filteredLoanOptions = loans
        .filter((l) => !selectedDepot || l.depot_id === parseInt(selectedDepot, 10))
        .map((l) => ({
            value: l.id,
            label: `${l.lender_name} (${l.lender_type})`,
            balance: l.current_balance_due,
            depot_id: l.depot_id,
        }));

    const selectedLoanObj =
        filteredLoanOptions.find((l) => l.value === parseInt(formData.loan_id, 10)) || null;

    const totalPayment = parseFloat(formData.amount) || 0;
    const projectedBalance = Math.max(0, loanBalance - totalPayment);

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.loan_id) return SweetAlert.error("Warning", "Please select a loan");

        const principal = parseFloat(formData.principal_paid) || 0;
        const interest = parseFloat(formData.interest_paid) || 0;
        const total = principal + interest;

        if (total <= 0) {
            return SweetAlert.error("Invalid Amount", "Total payment must be greater than 0");
        }

        const finalDepotId = userRole === "super-admin" ? selectedDepot : userDepotId;
        if (!finalDepotId) {
            return SweetAlert.error("Error", "Depot ID could not be identified");
        }

        const confirm = await SweetAlert.confirm(
            isEditMode ? "Update Payment" : "Confirm Payment",
            `Total amount: ৳${total.toLocaleString()}. Proceed?`,
            "Yes, Confirm"
        );
        if (!confirm.isConfirmed) return;

        setIsSubmitting(true);
        try {
            const url = isEditMode ? `/api/loan-payment-update/${id}` : "/api/loan-payment-store";
            const { data } = await axios.post(
                url,
                {
                    ...formData,
                    depot_id: finalDepotId,
                    principal_paid: principal,
                    interest_paid: interest,
                    amount: total,
                },
                getAuthConfig()
            );

            if (data.status === "success") {
                SweetAlert.toast(data.message, "success");
                if (isEditMode) {
                    navigate(-1);
                } else {
                    setLoanBalance((prev) => Math.max(0, prev - total));
                    setFormData((prev) => ({
                        ...prev,
                        principal_paid: "",
                        interest_paid: "",
                        amount: 0,
                        note: "",
                    }));
                }
            }
        } catch (error) {
            SweetAlert.error("Failed", error.response?.data?.message || "Server Error");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="p-3 sm:p-4 lg:p-5 w-full space-y-2.5">
            {/* Voucher Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                <div className="flex items-center gap-2.5">
                    <span className="w-10 h-10 rounded bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
                        <Landmark size={19} />
                    </span>
                    <div>
                        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
                            {isEditMode ? t("edit_loan_payment_voucher", "Edit Loan Payment Voucher") : t("loan_payment_voucher", "Loan Payment Voucher")}
                        </h1>
                        <p className="text-xs text-[var(--text-secondary)]">
                            {t("loan_voucher_sub", "Record principal & interest installments against a bank or investor loan.")}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => navigate("/loan-list")}
                    className="h-9 px-3.5 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 w-fit shrink-0"
                >
                    <ArrowLeft size={14} /> {isBn ? "লোন তালিকা" : "Loan List"}
                </button>
            </div>

            <form onSubmit={handleSubmit} className="tvx-card overflow-hidden !rounded-md !shadow-none">
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                    <span className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)]">
                        {isBn ? "১. লোন অ্যাকাউন্টের বিবরণ" : "1. Loan Account Details"}
                    </span>
                </div>

                {/* SECTION 1 */}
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
                                        setSelectedDepot(selected?.value || "");
                                        setFormData((prev) => ({ ...prev, loan_id: "" }));
                                        setLoanBalance(0);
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
                                <Landmark size={13} className="text-[var(--primary)]" /> {isBn ? "লোন অ্যাকাউন্ট" : "Loan Account"} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <Select
                                options={filteredLoanOptions}
                                value={selectedLoanObj}
                                onChange={handleLoanChange}
                                isLoading={isLoading}
                                isClearable
                                placeholder={isBn ? "লোন নির্ধারণ করুন..." : "Select loan..."}
                                classNamePrefix="react-select"
                                styles={customSelectStyles}
                            />
                        </div>

                        <div className="lg:col-span-2">
                            <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                                <Calendar size={13} className="text-[var(--primary)]" /> {isBn ? "পরিশোধের তারিখ" : "Payment Date"}
                            </label>
                            <input
                                type="date"
                                name="paid_at"
                                value={formData.paid_at}
                                onChange={handleChange}
                                required
                                className="w-full h-[36px] px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none"
                            />
                        </div>

                        <div className={userRole === "super-admin" ? "lg:col-span-2" : "lg:col-span-4"}>
                            <div
                                className="h-[36px] px-3 rounded border flex items-center justify-between gap-2"
                                style={{
                                    backgroundColor: loanBalance > 0 ? "var(--danger-bg)" : "var(--bg-subtle)",
                                    borderColor: loanBalance > 0 ? "var(--danger-border)" : "var(--border)",
                                }}
                            >
                                <span className="text-[11px] font-medium text-[var(--text-secondary)] whitespace-nowrap">
                                    {isBn ? "বাকি ব্যালেন্স" : "Due Balance"}
                                </span>
                                <span
                                    className="text-sm font-bold tabular-nums truncate"
                                    style={{ color: loanBalance > 0 ? "var(--danger)" : "var(--text-muted)" }}
                                >
                                    {money(loanBalance)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* SECTION 2 */}
                <div className="p-3 sm:p-3.5 border-b border-[var(--border)]">
                    <div className="text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] mb-3">
                        {isBn ? "২. কিস্তি ও পেমেন্ট মাধ্যম" : "2. Installment & Payment Method"}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-start">
                        <div className="lg:col-span-3">
                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                {isBn ? "আসল পরিশোধ" : "Principal Paid"} <span style={{ color: "var(--danger)" }}>*</span>
                            </label>
                            <input
                                name="principal_paid"
                                type="text"
                                inputMode="decimal"
                                placeholder="0.00"
                                value={formatCurrency(formData.principal_paid)}
                                onChange={handleChange}
                                required
                                className="w-full h-11 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-base font-bold tabular-nums text-[var(--text-primary)] focus:outline-none"
                            />
                        </div>

                        <div className="lg:col-span-3">
                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                {isBn ? "সুদ পরিশোধ" : "Interest Paid"}
                            </label>
                            <input
                                name="interest_paid"
                                type="text"
                                inputMode="decimal"
                                placeholder="0.00"
                                value={formatCurrency(formData.interest_paid)}
                                onChange={handleChange}
                                className="w-full h-11 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] text-base font-semibold tabular-nums text-[var(--text-primary)] focus:outline-none"
                            />
                        </div>

                        <div className="lg:col-span-3">
                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                {isBn ? "পেমেন্ট মাধ্যম" : "Payment Method"}
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                                {PAYMENT_METHODS.map((m) => {
                                    const active = formData.payment_method === m;
                                    const methodLabel = isBn
                                        ? m === "Cash"
                                            ? "নগদ"
                                            : m === "Bank Transfer"
                                                ? "ব্যাংক ট্রান্সফার"
                                                : m === "Cheque"
                                                    ? "চেক"
                                                    : "অন্যান্য"
                                        : m;
                                    return (
                                        <button
                                            key={m}
                                            type="button"
                                            onClick={() => setFormData((prev) => ({ ...prev, payment_method: m }))}
                                            className="px-2.5 py-1.5 rounded-sm text-xs font-semibold border transition"
                                            style={{
                                                backgroundColor: active ? "var(--primary)" : "var(--bg-card)",
                                                color: active ? "#ffffff" : "var(--text-secondary)",
                                                borderColor: active ? "var(--primary)" : "var(--border)",
                                            }}
                                        >
                                            {methodLabel}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="lg:col-span-3">
                            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">
                                {isBn ? "লাইভ ব্যালেন্স হিসাব" : "Live Balance Projection"}
                            </label>
                            <div className="p-3 rounded border border-[var(--border)] bg-[var(--bg-subtle)] space-y-1 text-xs tabular-nums">
                                <div className="flex justify-between">
                                    <span className="text-[var(--text-secondary)]">{isBn ? "মোট পরিশোধ" : "Total Payment"}</span>
                                    <span className="font-bold text-[var(--primary)]">{money(totalPayment)}</span>
                                </div>
                                <div className="flex justify-between pt-1 border-t border-[var(--border)]">
                                    <span className="text-[var(--text-secondary)]">{isBn ? "অবশিষ্ট" : "Remaining"}</span>
                                    <span className="font-bold" style={{ color: projectedBalance > 0 ? "var(--danger)" : "var(--success)" }}>
                                        {money(projectedBalance)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* SECTION 3 */}
                <div className="p-3 sm:p-3.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                        <FileText size={13} className="text-[var(--primary)]" /> {t("note_remarks", "Narration / Remarks")}
                    </label>
                    <textarea
                        rows="2"
                        name="note"
                        value={formData.note}
                        onChange={handleChange}
                        placeholder={isBn ? "পেমেন্টের বিবরণ বা মন্তব্য লিখুন..." : "Enter payment details or reference notes..."}
                        className="w-full rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] px-3 py-2 text-sm resize-none focus:outline-none"
                    />
                </div>

                {/* FOOTER */}
                <div className="px-3 sm:px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-[var(--primary)]" />
                        {isBn
                            ? "সরাসরি লোন লেজারে পোস্ট হবে (ডেইলি ট্রানজ্যাকশনে অটো-এন্ট্রি হবে না)।"
                            : "Posts directly to Loan Ledger (no Daily Transaction auto-entry)."}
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
                            {isSubmitting ? t("processing", "Posting...") : isEditMode ? t("update_payment", "Update Payment") : t("post_payment", "Post Payment")}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default LoanPayment;
