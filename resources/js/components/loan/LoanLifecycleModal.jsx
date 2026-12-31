import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2, CheckCircle2 } from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import { CHARGE_TYPE_OPTIONS, PAYMENT_CHANNELS_BY_METHOD, formatTk, getLoanCodeDisplay } from "./loanUiHelpers";

const LoanLifecycleModal = ({ loan, action, onClose, onSuccess, isBn }) => {
    const todayStr = new Date().toISOString().split("T")[0];
    const currentYM = todayStr.slice(0, 7);

    const [submitting, setSubmitting] = useState(false);
    const [form, setForm] = useState({});

    useEffect(() => {
        if (!loan || !action) return;
        const remP = Number(loan.remaining_principal ?? loan.principal_amount ?? 0);
        setForm({
            date: todayStr,
            year_month: currentYM,
            amount: "",
            charge_type: "Bank Charge",
            note: "",
            top_up_amount: "",
            charge_amount: "0",
            new_duration_value: loan.loan_duration_value || "",
            new_duration_unit: loan.loan_duration_unit || "months",
            new_rate: loan.annual_interest_rate ?? "",
            new_rate_period: loan.rate_period || "annual",
            effective_from_month: currentYM,
            new_principal_amount: String(remP),
            annual_interest_rate: loan.annual_interest_rate ?? "",
            rate_period: loan.rate_period || "annual",
            interest_type: loan.interest_type || "reducing",
            loan_duration_value: loan.loan_duration_value || "12",
            loan_duration_unit: loan.loan_duration_unit || "months",
            due_day: loan.due_day ? String(loan.due_day) : "15",
            accrual_trigger: loan.accrual_trigger || "manual_review",
            extra_cash_disbursed: "0",
            settlement_rebate: "0",
            settlement_fee: "0",
            accrue_current_month: true,
            payment_method: "bank",
            payment_channel: "bank_deposit",
            bank_name: "",
            transaction_ref: "",
            reason: "",
        });
    }, [loan, action, todayStr, currentYM]);

    if (!loan || !action) return null;

    const titles = {
        accrue: { en: "Confirm Monthly Interest", bn: "মাসিক সুদ কনফার্ম / যোগ" },
        charge: { en: "Add Bank Charge / Fee", bn: "ব্যাংক চার্জ / ভ্যাট যোগ" },
        topup: { en: "Top-Up (Take Extra Money)", bn: "টপ-আপ (অতিরিক্ত ঋণ নেয়া)" },
        rate: { en: "Change Interest Rate", bn: "সুদের হার পরিবর্তন" },
        renew: { en: "Renew (Close Old & Start New)", bn: "রিনিউ (পুরোনো বন্ধ ও নতুন লোন)" },
        settle: { en: "Early Settlement", bn: "আগাম নিষ্পত্তি (Early Settle)" },
    };

    const handleChange = (k, v) => {
        setForm((prev) => {
            const next = { ...prev, [k]: v };
            if (k === "payment_method") {
                next.payment_channel = PAYMENT_CHANNELS_BY_METHOD[v]?.[0]?.value || "";
            }
            return next;
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            if (action === "accrue") {
                await axios.post(`/api/loan-accrue/${loan.id}`, {
                    year_month: form.year_month,
                    date: form.date,
                    note: form.note || null,
                });
                SweetAlert.toast(isBn ? "মাসিক সুদ যুক্ত হয়েছে!" : "Monthly interest accrued!", "success");
            } else if (action === "charge") {
                await axios.post(`/api/loan-charge/${loan.id}`, {
                    amount: Number(form.amount),
                    date: form.date,
                    charge_type: form.charge_type,
                    note: form.note || null,
                });
                SweetAlert.toast(isBn ? "ব্যাংক চার্জ যুক্ত হয়েছে!" : "Bank charge added!", "success");
            } else if (action === "topup") {
                await axios.post(`/api/loan-top-up/${loan.id}`, {
                    top_up_amount: Number(form.top_up_amount),
                    effective_date: form.date,
                    charge_amount: Number(form.charge_amount) || 0,
                    new_duration_value: form.new_duration_value ? Number(form.new_duration_value) : null,
                    new_duration_unit: form.new_duration_unit,
                    payment_method: form.payment_method,
                    payment_channel: form.payment_channel,
                    bank_name: form.bank_name || null,
                    transaction_ref: form.transaction_ref || null,
                    reason: form.reason || null,
                });
                SweetAlert.toast(isBn ? "লোন টপ-আপ সম্পন্ন হয়েছে!" : "Loan topped up!", "success");
            } else if (action === "rate") {
                await axios.post(`/api/loan-rate-change/${loan.id}`, {
                    new_rate: Number(form.new_rate),
                    new_rate_period: form.new_rate_period,
                    effective_from_month: form.effective_from_month,
                    reason: form.reason || null,
                });
                SweetAlert.toast(isBn ? "সুদের হার আপডেট হয়েছে!" : "Interest rate updated!", "success");
            } else if (action === "renew") {
                await axios.post(`/api/loan-renew/${loan.id}`, {
                    new_principal_amount: Number(form.new_principal_amount),
                    annual_interest_rate: Number(form.annual_interest_rate),
                    rate_period: form.rate_period,
                    interest_type: form.interest_type,
                    loan_duration_value: Number(form.loan_duration_value) || null,
                    loan_duration_unit: form.loan_duration_unit,
                    effective_date: form.date,
                    due_day: form.due_day ? Number(form.due_day) : null,
                    accrual_trigger: form.accrual_trigger,
                    extra_cash_disbursed: Number(form.extra_cash_disbursed) || 0,
                    charge_amount: Number(form.charge_amount) || 0,
                    payment_method: form.payment_method,
                    payment_channel: form.payment_channel,
                    bank_name: form.bank_name || null,
                    transaction_ref: form.transaction_ref || null,
                    renewal_note: form.reason || null,
                });
                SweetAlert.toast(isBn ? "লোন রিনিউ সম্পন্ন হয়েছে!" : "Loan renewed successfully!", "success");
            } else if (action === "settle") {
                await axios.post(`/api/loan-settle/${loan.id}`, {
                    effective_date: form.date,
                    settlement_rebate: Number(form.settlement_rebate) || 0,
                    settlement_fee: Number(form.settlement_fee) || 0,
                    accrue_current_month: Boolean(form.accrue_current_month),
                    payment_method: form.payment_method,
                    payment_channel: form.payment_channel,
                    bank_name: form.bank_name || null,
                    transaction_ref: form.transaction_ref || null,
                    reason: form.reason || null,
                });
                SweetAlert.toast(isBn ? "লোন নিষ্পত্তি হয়েছে!" : "Loan early-settled!", "success");
            }
            onSuccess?.();
            onClose();
        } catch (err) {
            SweetAlert.error(
                isBn ? "ব্যর্থ" : "Failed",
                err.response?.data?.message || (isBn ? "কাজটি সম্পন্ন হয়নি।" : "Operation failed.")
            );
        } finally {
            setSubmitting(false);
        }
    };

    const inputClass =
        "w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]";
    const labelClass = "text-xs font-semibold text-[var(--text-secondary)] block mb-1";
    const titleObj = titles[action] || { en: "Loan Action", bn: "লোন অ্যাকশন" };

    return (
        <div className="fixed inset-0 z-[1060] flex items-center justify-center p-3 bg-black/45 backdrop-blur-[3px]" onClick={onClose}>
            <div
                className="w-full max-w-lg neu-card rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <h3 className="text-base font-bold text-[var(--text-primary)] truncate">
                            {isBn ? titleObj.bn : titleObj.en}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] truncate tabular-nums">
                            {loan.lender_name} · {getLoanCodeDisplay(loan)} · {isBn ? "বাকি আসল" : "Rem. P"}: {formatTk(loan.remaining_principal ?? loan.principal_amount)}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} className="neu-btn w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer">
                        <X size={16} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-4 space-y-3 overflow-y-auto">
                    {action === "accrue" && (
                        <>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className={labelClass}>{isBn ? "মাস (YYYY-MM)" : "Accrual Month"}</label>
                                    <input type="month" value={form.year_month || ""} onChange={(e) => handleChange("year_month", e.target.value)} required className={inputClass} />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "এন্ট্রি তারিখ" : "Entry Date"}</label>
                                    <input type="date" value={form.date || ""} onChange={(e) => handleChange("date", e.target.value)} required className={inputClass} />
                                </div>
                            </div>
                            <div>
                                <label className={labelClass}>{isBn ? "নোট (ঐচ্ছিক)" : "Note (Optional)"}</label>
                                <input type="text" value={form.note || ""} onChange={(e) => handleChange("note", e.target.value)} className={inputClass} />
                            </div>
                        </>
                    )}

                    {action === "charge" && (
                        <>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className={labelClass}>{isBn ? "চার্জের ধরন" : "Charge Type"}</label>
                                    <select value={form.charge_type || "Bank Charge"} onChange={(e) => handleChange("charge_type", e.target.value)} className={inputClass}>
                                        {CHARGE_TYPE_OPTIONS.map((c) => (
                                            <option key={c.value} value={c.value}>{isBn ? c.bn : c.en}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "পরিমাণ (৳)" : "Amount (৳)"}</label>
                                    <input type="number" step="0.01" min="0.01" value={form.amount || ""} onChange={(e) => handleChange("amount", e.target.value)} required className={`${inputClass} tabular-nums`} />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className={labelClass}>{isBn ? "তারিখ" : "Date"}</label>
                                    <input type="date" value={form.date || ""} onChange={(e) => handleChange("date", e.target.value)} required className={inputClass} />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "নোট" : "Note"}</label>
                                    <input type="text" value={form.note || ""} onChange={(e) => handleChange("note", e.target.value)} className={inputClass} />
                                </div>
                            </div>
                        </>
                    )}

                    {action === "topup" && (
                        <>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className={labelClass}>{isBn ? "অতিরিক্ত আসল (৳)" : "Extra Loan Amount (৳)"}</label>
                                    <input type="number" step="0.01" min="0.01" value={form.top_up_amount || ""} onChange={(e) => handleChange("top_up_amount", e.target.value)} required className={`${inputClass} tabular-nums`} />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "কার্যকর তারিখ" : "Effective Date"}</label>
                                    <input type="date" value={form.date || ""} onChange={(e) => handleChange("date", e.target.value)} required className={inputClass} />
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2.5">
                                <div>
                                    <label className={labelClass}>{isBn ? "চার্জ (ঐচ্ছিক)" : "Fee (Opt.)"}</label>
                                    <input type="number" step="0.01" min="0" value={form.charge_amount || "0"} onChange={(e) => handleChange("charge_amount", e.target.value)} className={`${inputClass} tabular-nums`} />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "মাধ্যম" : "Method"}</label>
                                    <select value={form.payment_method || "bank"} onChange={(e) => handleChange("payment_method", e.target.value)} className={inputClass}>
                                        <option value="cash">{isBn ? "নগদ" : "Cash"}</option>
                                        <option value="bank">{isBn ? "ব্যাংক" : "Bank"}</option>
                                        <option value="mobile_bank">{isBn ? "মোবাইল" : "Mobile"}</option>
                                    </select>
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "চ্যানেল" : "Channel"}</label>
                                    <select value={form.payment_channel || ""} onChange={(e) => handleChange("payment_channel", e.target.value)} className={inputClass}>
                                        {(PAYMENT_CHANNELS_BY_METHOD[form.payment_method || "bank"] || []).map((c) => (
                                            <option key={c.value} value={c.value}>{isBn ? c.bn : c.en}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className={labelClass}>{isBn ? "কারণ / নোট" : "Reason / Note"}</label>
                                <input type="text" value={form.reason || ""} onChange={(e) => handleChange("reason", e.target.value)} className={inputClass} />
                            </div>
                        </>
                    )}

                    {action === "rate" && (
                        <>
                            <div className="grid grid-cols-3 gap-2.5">
                                <div>
                                    <label className={labelClass}>{isBn ? "নতুন হার (%)" : "New Rate (%)"}</label>
                                    <input type="number" step="0.001" min="0" value={form.new_rate || ""} onChange={(e) => handleChange("new_rate", e.target.value)} required className={`${inputClass} tabular-nums`} />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "হিসাবের ধরন" : "Period"}</label>
                                    <select value={form.new_rate_period || "annual"} onChange={(e) => handleChange("new_rate_period", e.target.value)} className={inputClass}>
                                        <option value="annual">{isBn ? "বার্ষিক" : "Annual"}</option>
                                        <option value="monthly">{isBn ? "মাসিক" : "Monthly"}</option>
                                    </select>
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "কার্যকর মাস" : "From Month"}</label>
                                    <input type="month" value={form.effective_from_month || ""} onChange={(e) => handleChange("effective_from_month", e.target.value)} required className={inputClass} />
                                </div>
                            </div>
                            <div>
                                <label className={labelClass}>{isBn ? "কারণ / নোট" : "Reason"}</label>
                                <input type="text" value={form.reason || ""} onChange={(e) => handleChange("reason", e.target.value)} className={inputClass} />
                            </div>
                        </>
                    )}

                    {action === "renew" && (
                        <>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className={labelClass}>{isBn ? "নতুন আসল (৳)" : "New Principal (৳)"}</label>
                                    <input type="number" step="0.01" min="0.01" value={form.new_principal_amount || ""} onChange={(e) => handleChange("new_principal_amount", e.target.value)} required className={`${inputClass} tabular-nums`} />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "অতিরিক্ত নগদ গ্রহণ (৳)" : "Extra Cash Received (৳)"}</label>
                                    <input type="number" step="0.01" min="0" value={form.extra_cash_disbursed || "0"} onChange={(e) => handleChange("extra_cash_disbursed", e.target.value)} className={`${inputClass} tabular-nums`} />
                                </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2.5">
                                <div>
                                    <label className={labelClass}>{isBn ? "সুদের হার (%)" : "Rate (%)"}</label>
                                    <input type="number" step="0.001" min="0" value={form.annual_interest_rate || ""} onChange={(e) => handleChange("annual_interest_rate", e.target.value)} required className={`${inputClass} tabular-nums`} />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "মেয়াদ" : "Duration"}</label>
                                    <input type="number" min="1" value={form.loan_duration_value || ""} onChange={(e) => handleChange("loan_duration_value", e.target.value)} className={`${inputClass} tabular-nums`} />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "একক" : "Unit"}</label>
                                    <select value={form.loan_duration_unit || "months"} onChange={(e) => handleChange("loan_duration_unit", e.target.value)} className={inputClass}>
                                        <option value="months">{isBn ? "মাস" : "Months"}</option>
                                        <option value="years">{isBn ? "বছর" : "Years"}</option>
                                        <option value="days">{isBn ? "দিন" : "Days"}</option>
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className={labelClass}>{isBn ? "কার্যকর তারিখ" : "Effective Date"}</label>
                                    <input type="date" value={form.date || ""} onChange={(e) => handleChange("date", e.target.value)} required className={inputClass} />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "সুদ যোগের নিয়ম" : "Interest Trigger"}</label>
                                    <select value={form.accrual_trigger || "manual_review"} onChange={(e) => handleChange("accrual_trigger", e.target.value)} className={inputClass}>
                                        <option value="auto_on_due_day">{isBn ? "অটো যোগ" : "Auto on due day"}</option>
                                        <option value="manual_review">{isBn ? "ম্যানুয়াল কনফার্ম" : "Manual review"}</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className={labelClass}>{isBn ? "রিনিউ নোট" : "Renewal Note"}</label>
                                <input type="text" value={form.reason || ""} onChange={(e) => handleChange("reason", e.target.value)} className={inputClass} />
                            </div>
                        </>
                    )}

                    {action === "settle" && (
                        <>
                            <div className="neu-well-inline rounded-xl p-2.5 text-xs tabular-nums flex items-center justify-between">
                                <span className="text-[var(--text-secondary)]">{isBn ? "আনুমানিক নিট পরিশোধ:" : "Est. Net Payoff:"}</span>
                                <span className="font-bold text-sm" style={{ color: "var(--primary)" }}>
                                    {formatTk(
                                        Math.max(
                                            0,
                                            Number(loan.remaining_principal ?? loan.principal_amount ?? 0) +
                                                Number(loan.unpaid_interest ?? 0) +
                                                Number(loan.unpaid_charges ?? 0) -
                                                (Number(form.settlement_rebate) || 0) +
                                                (Number(form.settlement_fee) || 0)
                                        )
                                    )}
                                </span>
                            </div>
                            <div className="grid grid-cols-3 gap-2.5">
                                <div>
                                    <label className={labelClass}>{isBn ? "তারিখ" : "Date"}</label>
                                    <input type="date" value={form.date || ""} onChange={(e) => handleChange("date", e.target.value)} required className={inputClass} />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "সুদ ছাড় (৳)" : "Rebate (৳)"}</label>
                                    <input type="number" step="0.01" min="0" value={form.settlement_rebate || "0"} onChange={(e) => handleChange("settlement_rebate", e.target.value)} className={`${inputClass} tabular-nums`} />
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "ক্লোজিং ফি (৳)" : "Fee (৳)"}</label>
                                    <input type="number" step="0.01" min="0" value={form.settlement_fee || "0"} onChange={(e) => handleChange("settlement_fee", e.target.value)} className={`${inputClass} tabular-nums`} />
                                </div>
                            </div>
                            {loan.accrual_mode === "principal_only" && (
                                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={Boolean(form.accrue_current_month)}
                                        onChange={(e) => handleChange("accrue_current_month", e.target.checked)}
                                        className="w-4 h-4 accent-[var(--primary)]"
                                    />
                                    <span>
                                        {isBn ? "চলতি মাসের সুদ আগে যুক্ত করে তারপর নিষ্পত্তি করুন" : "Accrue current month's interest before settling"}
                                    </span>
                                </label>
                            )}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className={labelClass}>{isBn ? "মাধ্যম" : "Method"}</label>
                                    <select value={form.payment_method || "bank"} onChange={(e) => handleChange("payment_method", e.target.value)} className={inputClass}>
                                        <option value="cash">{isBn ? "নগদ" : "Cash"}</option>
                                        <option value="bank">{isBn ? "ব্যাংক" : "Bank"}</option>
                                        <option value="mobile_bank">{isBn ? "মোবাইল" : "Mobile"}</option>
                                    </select>
                                </div>
                                <div>
                                    <label className={labelClass}>{isBn ? "চ্যানেল" : "Channel"}</label>
                                    <select value={form.payment_channel || ""} onChange={(e) => handleChange("payment_channel", e.target.value)} className={inputClass}>
                                        {(PAYMENT_CHANNELS_BY_METHOD[form.payment_method || "bank"] || []).map((c) => (
                                            <option key={c.value} value={c.value}>{isBn ? c.bn : c.en}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className={labelClass}>{isBn ? "মন্তব্য" : "Reason"}</label>
                                <input type="text" value={form.reason || ""} onChange={(e) => handleChange("reason", e.target.value)} className={inputClass} />
                            </div>
                        </>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                        <button type="button" onClick={onClose} className="h-9 px-4 rounded-xl neu-btn text-xs font-semibold cursor-pointer">
                            {isBn ? "বাতিল" : "Cancel"}
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="h-9 px-5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                            {submitting ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                            {isBn ? "নিশ্চিত করুন" : "Confirm"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default LoanLifecycleModal;
