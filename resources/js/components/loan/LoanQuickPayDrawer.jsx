import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { X, Loader2, Wallet, ChevronDown, ChevronUp, PlusCircle, CheckCircle2 } from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import BalanceBadge from "../BalanceBadge";
import {
    PAYMENT_CHANNELS_BY_METHOD,
    CHARGE_TYPE_OPTIONS,
    computeClientWaterfall,
    formatTk,
    getLoanCodeDisplay,
    getNextDueSchedule,
    isLegacyLoan,
} from "./loanUiHelpers";

const LoanQuickPayDrawer = ({ loan, isOpen, onClose, onSuccess, isBn, canSettle }) => {
    const todayStr = new Date().toISOString().split("T")[0];
    const legacy = isLegacyLoan(loan);
    const nextDue = useMemo(() => getNextDueSchedule(loan), [loan]);

    const remPrincipal = Number(loan?.remaining_principal ?? loan?.principal_amount ?? 0);
    const unpaidInterest = Number(loan?.unpaid_interest ?? 0);
    const unpaidCharges = Number(loan?.unpaid_charges ?? 0);
    const displayBal = typeof loan?.display_balance === "number"
        ? loan.display_balance
        : -(Number(loan?.current_balance_due) || 0);

    const [mode, setMode] = useState("emi_due");
    const [paidAt, setPaidAt] = useState(todayStr);
    const [amount, setAmount] = useState("");
    const [paymentMethod, setPaymentMethod] = useState("cash");
    const [paymentChannel, setPaymentChannel] = useState("hand_cash");
    const [bankName, setBankName] = useState("");
    const [transactionRef, setTransactionRef] = useState("");
    const [note, setNote] = useState("");

    const [addChargeInline, setAddChargeInline] = useState(false);
    const [newChargeAmount, setNewChargeAmount] = useState("");
    const [newChargeType, setNewChargeType] = useState("Bank Charge");

    const [showManualSplit, setShowManualSplit] = useState(false);
    const [manualPrincipal, setManualPrincipal] = useState("");
    const [manualInterest, setManualInterest] = useState("");
    const [manualCharge, setManualCharge] = useState("");

    const [rebate, setRebate] = useState("0");
    const [fee, setFee] = useState("0");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!isOpen || !loan) return;
        setMode("emi_due");
        setPaidAt(todayStr);
        const suggested = nextDue
            ? Math.max(0, Number(nextDue.expected_total) - Number(nextDue.paid_total || 0))
            : Math.max(0, Number(loan.current_balance_due || 0));
        setAmount(suggested > 0 ? String(Number(suggested.toFixed(2))) : "");
        setPaymentMethod("cash");
        setPaymentChannel("hand_cash");
        setBankName("");
        setTransactionRef("");
        setNote("");
        setAddChargeInline(false);
        setNewChargeAmount("");
        setShowManualSplit(false);
        setManualPrincipal("");
        setManualInterest("");
        setManualCharge("");
        setRebate("0");
        setFee("0");
    }, [isOpen, loan, nextDue, todayStr]);

    const effectiveCharges = unpaidCharges + (addChargeInline ? Math.max(0, Number(newChargeAmount) || 0) : 0);

    const previewSplit = useMemo(() => {
        if (showManualSplit) {
            return {
                chargePaid: Math.max(0, Number(manualCharge) || 0),
                interestPaid: Math.max(0, Number(manualInterest) || 0),
                principalPaid: Math.max(0, Number(manualPrincipal) || 0),
                overflow: 0,
            };
        }
        return computeClientWaterfall(amount, effectiveCharges, unpaidInterest, remPrincipal, mode);
    }, [showManualSplit, manualCharge, manualInterest, manualPrincipal, amount, effectiveCharges, unpaidInterest, remPrincipal, mode]);

    const earlySettleNet = useMemo(() => {
        const base = remPrincipal + unpaidInterest + unpaidCharges;
        return Math.max(0, base - (Math.max(0, Number(rebate) || 0)) + (Math.max(0, Number(fee) || 0)));
    }, [remPrincipal, unpaidInterest, unpaidCharges, rebate, fee]);

    if (!isOpen || !loan) return null;

    const handleModeClick = (nextMode) => {
        setMode(nextMode);
        if (nextMode === "interest_only" && unpaidInterest + effectiveCharges > 0) {
            setAmount(String(Number((unpaidInterest + effectiveCharges).toFixed(2))));
        } else if (nextMode === "principal_only" && remPrincipal > 0) {
            setAmount(String(Number(remPrincipal.toFixed(2))));
        } else if (nextMode === "emi_due" && nextDue) {
            const rem = Math.max(0, Number(nextDue.expected_total) - Number(nextDue.paid_total || 0));
            setAmount(String(Number(rem.toFixed(2))));
        }
    };

    const handleMethodChange = (method) => {
        setPaymentMethod(method);
        setPaymentChannel(PAYMENT_CHANNELS_BY_METHOD[method]?.[0]?.value || "");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            if (mode === "early_settle") {
                await axios.post(`/api/loan-settle/${loan.id}`, {
                    effective_date: paidAt,
                    settlement_rebate: Math.max(0, Number(rebate) || 0),
                    settlement_fee: Math.max(0, Number(fee) || 0),
                    payment_method: paymentMethod,
                    payment_channel: paymentChannel,
                    bank_name: bankName || null,
                    transaction_ref: transactionRef || null,
                    reason: note || null,
                });
                SweetAlert.toast(isBn ? "লোন সম্পূর্ণ সেটেল হয়েছে!" : "Loan early-settled successfully!", "success");
            } else {
                const pPaid = showManualSplit ? Math.max(0, Number(manualPrincipal) || 0) : previewSplit.principalPaid;
                const iPaid = showManualSplit ? Math.max(0, Number(manualInterest) || 0) : previewSplit.interestPaid;
                const cPaid = showManualSplit ? Math.max(0, Number(manualCharge) || 0) : previewSplit.chargePaid;

                const finalTotal = Number((pPaid + iPaid + cPaid).toFixed(2));
                if (finalTotal <= 0) {
                    SweetAlert.error(
                        isBn ? "ভুল পরিমাণ" : "Invalid Amount",
                        isBn ? "পরিশোধের পরিমাণ শূন্যের বেশি হতে হবে।" : "Payment amount must be greater than zero."
                    );
                    setSubmitting(false);
                    return;
                }

                await axios.post("/api/loan-payment-store", {
                    loan_id: loan.id,
                    depot_id: loan.depot_id,
                    paid_at: paidAt,
                    amount: finalTotal,
                    principal_paid: pPaid,
                    interest_paid: iPaid,
                    charge_paid: cPaid,
                    payment_method: paymentMethod,
                    payment_channel: paymentChannel,
                    bank_name: bankName || null,
                    transaction_ref: transactionRef || null,
                    note: note || null,
                    payment_mode: mode,
                    ...(addChargeInline && Number(newChargeAmount) > 0
                        ? { new_charge_amount: Number(newChargeAmount), new_charge_type: newChargeType }
                        : {}),
                });
                SweetAlert.toast(isBn ? "পেমেন্ট সফলভাবে সেভ হয়েছে!" : "Payment recorded successfully!", "success");
            }

            onSuccess?.();
            onClose();
        } catch (err) {
            SweetAlert.error(
                isBn ? "পেমেন্ট ব্যর্থ" : "Payment Failed",
                err.response?.data?.message || (isBn ? "পেমেন্ট সেভ করা যায়নি।" : "Could not record payment.")
            );
        } finally {
            setSubmitting(false);
        }
    };

    const modes = [
        { key: "emi_due", en: "EMI / Due", bn: "কিস্তি / বকেয়া" },
        { key: "interest_only", en: "Interest Only", bn: "শুধু সুদ" },
        { key: "principal_only", en: "Principal Only", bn: "শুধু আসল" },
        { key: "custom", en: "Custom", bn: "কাস্টম" },
        ...(!legacy && canSettle ? [{ key: "early_settle", en: "Early Settle", bn: "আগাম নিষ্পত্তি" }] : []),
    ];

    const inputClass =
        "w-full h-10 px-3 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)] transition";

    return (
        <div className="fixed inset-0 z-[1050] flex justify-end bg-black/40 backdrop-blur-[3px]" onClick={onClose}>
            <div
                className="w-full max-w-lg h-full neu-card rounded-none sm:rounded-l-2xl overflow-y-auto flex flex-col border-l border-[var(--neu-bevel)]"
                onClick={(e) => e.stopPropagation()}
            >
                {/* HEADER */}
                <div className="px-4 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 sticky top-0 bg-[var(--neu-surface)] z-10">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="neu-icon-well w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ color: "var(--primary)" }}>
                            <Wallet size={17} />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-base font-bold text-[var(--text-primary)] truncate">
                                {isBn ? "দ্রুত লোন পেমেন্ট" : "Quick Loan Payment"}
                            </h2>
                            <div className="text-xs text-[var(--text-muted)] truncate tabular-nums">
                                {loan.lender_name} · {getLoanCodeDisplay(loan)}
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="neu-btn w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                    >
                        <X size={16} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-4 space-y-3.5 flex-1">
                    {/* UNIFIED BALANCE STRIP */}
                    <div className="neu-well-inline rounded-xl p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs text-[var(--text-secondary)] font-semibold">
                                {isBn ? "বর্তমান ব্যালেন্স" : "Current Balance"}
                            </span>
                            <BalanceBadge entity="loan" value={displayBal} isBn={isBn} showAmount compact />
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-xs tabular-nums pt-1 border-t border-[var(--border-subtle)]">
                            <div>
                                <div className="text-[var(--text-muted)]">{isBn ? "বাকি আসল" : "Rem. Principal"}</div>
                                <div className="font-bold text-[var(--text-primary)]">{formatTk(remPrincipal)}</div>
                            </div>
                            <div>
                                <div className="text-[var(--text-muted)]">{isBn ? "বাকি সুদ" : "Unpaid Int."}</div>
                                <div className="font-bold" style={{ color: "var(--warning)" }}>{formatTk(unpaidInterest)}</div>
                            </div>
                            <div>
                                <div className="text-[var(--text-muted)]">{isBn ? "চার্জ" : "Charges"}</div>
                                <div className="font-bold" style={{ color: "var(--danger)" }}>{formatTk(unpaidCharges)}</div>
                            </div>
                        </div>
                    </div>

                    {/* 5 MODE CHIPS */}
                    <div>
                        <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1.5">
                            {isBn ? "পেমেন্টের ধরন" : "Payment Mode"}
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                            {modes.map((m) => (
                                <button
                                    key={m.key}
                                    type="button"
                                    onClick={() => handleModeClick(m.key)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
                                        mode === m.key
                                            ? "neu-btn-primary text-white"
                                            : "neu-btn text-[var(--text-secondary)]"
                                    }`}
                                >
                                    {isBn ? m.bn : m.en}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* DATE & AMOUNT */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                {isBn ? "পেমেন্টের তারিখ" : "Payment Date"}
                            </label>
                            <input
                                type="date"
                                value={paidAt}
                                onChange={(e) => setPaidAt(e.target.value)}
                                required
                                className={inputClass}
                            />
                        </div>
                        {mode !== "early_settle" ? (
                            <div>
                                <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                    {isBn ? "মোট পরিমাণ (৳)" : "Total Amount (৳)"}
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    disabled={showManualSplit}
                                    required={!showManualSplit}
                                    placeholder="0.00"
                                    className={`${inputClass} tabular-nums font-semibold`}
                                />
                            </div>
                        ) : (
                            <div>
                                <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                    {isBn ? "নিট পরিশোধ (৳)" : "Net Settlement (৳)"}
                                </label>
                                <div className={`${inputClass} flex items-center font-bold tabular-nums`} style={{ color: "var(--primary)" }}>
                                    {formatTk(earlySettleNet)}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* EARLY SETTLE INPUTS */}
                    {mode === "early_settle" && (
                        <div className="grid grid-cols-2 gap-3 neu-well-inline p-3 rounded-xl">
                            <div>
                                <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                    {isBn ? "সুদ ছাড় / রিবেট (৳)" : "Interest Rebate (৳)"}
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={rebate}
                                    onChange={(e) => setRebate(e.target.value)}
                                    className={`${inputClass} tabular-nums`}
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                    {isBn ? "ক্লোজিং ফি (৳)" : "Settlement Fee (৳)"}
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={fee}
                                    onChange={(e) => setFee(e.target.value)}
                                    className={`${inputClass} tabular-nums`}
                                />
                            </div>
                        </div>
                    )}

                    {/* INLINE BANK CHARGE TOGGLE */}
                    {!legacy && mode !== "early_settle" && (
                        <div className="space-y-2">
                            <button
                                type="button"
                                onClick={() => setAddChargeInline((v) => !v)}
                                className="text-xs font-semibold inline-flex items-center gap-1.5 text-[var(--primary)] cursor-pointer"
                            >
                                <PlusCircle size={13} />
                                {addChargeInline
                                    ? (isBn ? "নতুন ব্যাংক চার্জ বাদ দিন" : "Remove Inline Bank Charge")
                                    : (isBn ? "+ এই পেমেন্টের সাথে নতুন ব্যাংক চার্জ/ভ্যাট যোগ করুন" : "+ Add New Bank Charge / VAT with Payment")}
                            </button>
                            {addChargeInline && (
                                <div className="grid grid-cols-2 gap-2.5 neu-well-inline p-2.5 rounded-xl">
                                    <select
                                        value={newChargeType}
                                        onChange={(e) => setNewChargeType(e.target.value)}
                                        className={inputClass}
                                    >
                                        {CHARGE_TYPE_OPTIONS.map((c) => (
                                            <option key={c.value} value={c.value}>
                                                {isBn ? c.bn : c.en}
                                            </option>
                                        ))}
                                    </select>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={newChargeAmount}
                                        onChange={(e) => setNewChargeAmount(e.target.value)}
                                        placeholder={isBn ? "চার্জ (৳)" : "Charge (৳)"}
                                        className={`${inputClass} tabular-nums`}
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {/* LIVE WATERFALL PREVIEW */}
                    {mode !== "early_settle" && (
                        <div className="neu-well-inline rounded-xl p-3 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                    {isBn ? "বণ্টন প্রিভিউ (চার্জ → সুদ → আসল)" : "Auto Split Preview (Charges → Interest → Principal)"}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!showManualSplit) {
                                            setManualCharge(String(previewSplit.chargePaid));
                                            setManualInterest(String(previewSplit.interestPaid));
                                            setManualPrincipal(String(previewSplit.principalPaid));
                                        }
                                        setShowManualSplit((v) => !v);
                                    }}
                                    className="text-[11px] font-semibold text-[var(--primary)] inline-flex items-center gap-0.5 cursor-pointer"
                                >
                                    {isBn ? "ম্যানুয়াল" : "Manual"}
                                    {showManualSplit ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                </button>
                            </div>

                            {showManualSplit ? (
                                <div className="grid grid-cols-3 gap-2 pt-1">
                                    <div>
                                        <label className="text-[11px] text-[var(--text-muted)] block mb-0.5">{isBn ? "চার্জ" : "Charge"}</label>
                                        <input type="number" step="0.01" min="0" value={manualCharge} onChange={(e) => setManualCharge(e.target.value)} className={`${inputClass} h-9 text-xs tabular-nums`} />
                                    </div>
                                    <div>
                                        <label className="text-[11px] text-[var(--text-muted)] block mb-0.5">{isBn ? "সুদ" : "Interest"}</label>
                                        <input type="number" step="0.01" min="0" value={manualInterest} onChange={(e) => setManualInterest(e.target.value)} className={`${inputClass} h-9 text-xs tabular-nums`} />
                                    </div>
                                    <div>
                                        <label className="text-[11px] text-[var(--text-muted)] block mb-0.5">{isBn ? "আসল" : "Principal"}</label>
                                        <input type="number" step="0.01" min="0" value={manualPrincipal} onChange={(e) => setManualPrincipal(e.target.value)} className={`${inputClass} h-9 text-xs tabular-nums`} />
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                                    <div className="rounded-lg bg-[var(--bg-subtle)] p-2 text-center">
                                        <div className="text-[10px] text-[var(--text-muted)]">{isBn ? "চার্জ" : "Charges"}</div>
                                        <div className="font-bold" style={{ color: "var(--danger)" }}>{formatTk(previewSplit.chargePaid)}</div>
                                    </div>
                                    <div className="rounded-lg bg-[var(--bg-subtle)] p-2 text-center">
                                        <div className="text-[10px] text-[var(--text-muted)]">{isBn ? "সুদ" : "Interest"}</div>
                                        <div className="font-bold" style={{ color: "var(--warning)" }}>{formatTk(previewSplit.interestPaid)}</div>
                                    </div>
                                    <div className="rounded-lg bg-[var(--bg-subtle)] p-2 text-center">
                                        <div className="text-[10px] text-[var(--text-muted)]">{isBn ? "আসল" : "Principal"}</div>
                                        <div className="font-bold" style={{ color: "var(--success)" }}>{formatTk(previewSplit.principalPaid)}</div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* METHOD & CHANNEL */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                {isBn ? "মাধ্যম" : "Payment Method"}
                            </label>
                            <select value={paymentMethod} onChange={(e) => handleMethodChange(e.target.value)} className={inputClass}>
                                <option value="cash">{isBn ? "নগদ ক্যাশ" : "Hand Cash"}</option>
                                <option value="bank">{isBn ? "ব্যাংক" : "Bank"}</option>
                                <option value="mobile_bank">{isBn ? "মোবাইল ব্যাংকিং" : "Mobile Bank"}</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                                {isBn ? "চ্যানেল" : "Channel"}
                            </label>
                            <select value={paymentChannel} onChange={(e) => setPaymentChannel(e.target.value)} className={inputClass}>
                                {(PAYMENT_CHANNELS_BY_METHOD[paymentMethod] || []).map((c) => (
                                    <option key={c.value} value={c.value}>{isBn ? c.bn : c.en}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {paymentMethod !== "cash" && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                                type="text"
                                value={bankName}
                                onChange={(e) => setBankName(e.target.value)}
                                placeholder={isBn ? "ব্যাংক / নম্বর (ঐচ্ছিক)" : "Bank / Wallet (optional)"}
                                className={inputClass}
                            />
                            <input
                                type="text"
                                value={transactionRef}
                                onChange={(e) => setTransactionRef(e.target.value)}
                                placeholder={isBn ? "রেফারেন্স / ট্রানজেকশন আইডি" : "Ref / Trx ID (optional)"}
                                className={inputClass}
                            />
                        </div>
                    )}

                    <div>
                        <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                            {isBn ? "নোট (ঐচ্ছিক)" : "Note (Optional)"}
                        </label>
                        <textarea
                            rows="2"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder={isBn ? "পেমেন্ট সংক্রান্ত মন্তব্য..." : "Payment remarks..."}
                            className="w-full px-3 py-2 rounded-xl neu-well-inline border border-[var(--neu-bevel)] bg-transparent text-sm text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--primary)]"
                        />
                    </div>

                    {/* FOOTER */}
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
                            {mode === "early_settle"
                                ? (isBn ? "লোন নিষ্পত্তি করুন" : "Settle Loan")
                                : (isBn ? "পেমেন্ট নিশ্চিত করুন" : "Confirm Payment")}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default LoanQuickPayDrawer;
