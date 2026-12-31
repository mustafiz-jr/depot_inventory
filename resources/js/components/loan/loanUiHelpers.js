// Shared helpers for Torvexpos Phase 2 Loan UI (Soft UI + EN/Bangla)

export const PAYMENT_CHANNELS_BY_METHOD = {
    cash: [
        { value: "hand_cash", en: "Hand Cash", bn: "নগদ ক্যাশ" },
    ],
    bank: [
        { value: "bank_deposit", en: "Bank Deposit", bn: "ব্যাংক জমা" },
        { value: "cheque", en: "Cheque", bn: "চেক" },
        { value: "npsb", en: "NPSB", bn: "এনপিএসবি" },
        { value: "beftn", en: "BEFTN", bn: "বিইএফটিএন" },
        { value: "rtgs", en: "RTGS", bn: "আরটিজিএস" },
        { value: "online_transfer", en: "Online Transfer", bn: "অনলাইন ট্রান্সফার" },
        { value: "card", en: "Card", bn: "কার্ড" },
    ],
    mobile_bank: [
        { value: "bkash", en: "bKash", bn: "বিকাশ" },
        { value: "nagad", en: "Nagad", bn: "নগদ" },
        { value: "rocket", en: "Rocket", bn: "রকেট" },
        { value: "upay", en: "Upay", bn: "উপায়" },
    ],
};

export const CHARGE_TYPE_OPTIONS = [
    { value: "Bank Charge", en: "Bank Charge", bn: "ব্যাংক চার্জ" },
    { value: "Excise Duty", en: "Excise Duty", bn: "আবগারি শুল্ক" },
    { value: "VAT", en: "VAT", bn: "ভ্যাট" },
    { value: "Processing Fee", en: "Processing Fee", bn: "প্রসেসিং ফি" },
    { value: "Late Fee", en: "Late Fee", bn: "বিলম্ব জরিমানা" },
    { value: "Other", en: "Other", bn: "অন্যান্য" },
];

export const formatTk = (value, decimals = 2) => {
    const num = Number(value) || 0;
    return `৳${num.toLocaleString(undefined, {
        minimumFractionDigits: 0,
        maximumFractionDigits: decimals,
    })}`;
};

export const getLoanSelectStyles = () => ({
    control: (base, state) => ({
        ...base,
        backgroundColor: "var(--neu-surface, var(--bg-card))",
        borderColor: state.isFocused ? "var(--primary)" : "var(--neu-bevel, var(--border))",
        borderRadius: "12px",
        fontSize: "0.875rem",
        minHeight: "40px",
        boxShadow: state.isFocused
            ? "0 0 0 2px color-mix(in srgb, var(--primary) 22%, transparent), var(--neu-inset-sm)"
            : "var(--neu-inset-sm)",
        transition: "all 150ms ease",
        "&:hover": { borderColor: "var(--primary)" },
    }),
    singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
    placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
    input: (base) => ({ ...base, color: "var(--text-primary)" }),
    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
    menu: (base) => ({
        ...base,
        zIndex: 9999,
        backgroundColor: "var(--neu-surface, var(--bg-card))",
        border: "1px solid var(--neu-bevel, var(--border))",
        borderRadius: "14px",
        boxShadow: "var(--neu-shadow-lg)",
        overflow: "hidden",
        padding: "4px",
    }),
    option: (base, state) => ({
        ...base,
        fontSize: "0.875rem",
        borderRadius: "9px",
        backgroundColor: state.isSelected
            ? "var(--primary)"
            : state.isFocused
                ? "var(--bg-hover)"
                : "transparent",
        color: state.isSelected ? "#ffffff" : "var(--text-primary)",
        cursor: "pointer",
    }),
});

export const getNextDueSchedule = (loan) => {
    const schedules = Array.isArray(loan?.schedules) ? loan.schedules : [];
    const active = schedules
        .filter((s) => ["pending", "partial", "overdue"].includes(s.status))
        .sort((a, b) => String(a.due_date || "").localeCompare(String(b.due_date || "")));
    return active[0] || null;
};

export const getDaysUntil = (dateStr) => {
    if (!dateStr) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateStr.split("T")[0] + "T00:00:00");
    if (Number.isNaN(target.getTime())) return null;
    return Math.round((target - today) / 86400000);
};

export const getLoanCodeDisplay = (loan) =>
    loan?.loan_code_display || loan?.loan_code || `LN-#${loan?.id ?? ""}`;

export const isLegacyLoan = (loan) =>
    loan?.accrual_mode === "legacy_total" || !loan?.accrual_mode;

export const getChannelLabel = (channel, isBn) => {
    if (!channel) return "";
    for (const list of Object.values(PAYMENT_CHANNELS_BY_METHOD)) {
        const match = list.find((c) => c.value === channel);
        if (match) return isBn ? match.bn : match.en;
    }
    return channel.replace(/_/g, " ");
};

export const computeClientWaterfall = (amount, unpaidCharges, unpaidInterest, remainingPrincipal, mode) => {
    const amt = Math.max(0, Number(amount) || 0);
    const uC = Math.max(0, Number(unpaidCharges) || 0);
    const uI = Math.max(0, Number(unpaidInterest) || 0);
    const rP = Math.max(0, Number(remainingPrincipal) || 0);

    if (mode === "interest_only") {
        const chargePaid = Math.min(amt, uC);
        const interestPaid = Math.min(Math.max(0, amt - chargePaid), uI);
        return { chargePaid, interestPaid, principalPaid: 0, overflow: Math.max(0, amt - chargePaid - interestPaid) };
    }
    if (mode === "principal_only") {
        const principalPaid = Math.min(amt, rP);
        return { chargePaid: 0, interestPaid: 0, principalPaid, overflow: Math.max(0, amt - principalPaid) };
    }
    // emi_due / custom waterfall: Charges -> Interest -> Principal
    const chargePaid = Math.min(amt, uC);
    const afterC = Math.max(0, amt - chargePaid);
    const interestPaid = Math.min(afterC, uI);
    const afterI = Math.max(0, afterC - interestPaid);
    const principalPaid = Math.min(afterI, rP);
    return {
        chargePaid: Number(chargePaid.toFixed(2)),
        interestPaid: Number(interestPaid.toFixed(2)),
        principalPaid: Number(principalPaid.toFixed(2)),
        overflow: Number(Math.max(0, afterI - principalPaid).toFixed(2)),
    };
};

export const SCHEDULE_STATUS_MAP = {
    pending: { en: "Pending", bn: "অপেক্ষমান", color: "var(--text-secondary)", bg: "var(--bg-subtle)" },
    partial: { en: "Partial", bn: "আংশিক", color: "var(--warning)", bg: "var(--warning-bg)" },
    paid: { en: "Paid", bn: "পরিশোধিত", color: "var(--success)", bg: "var(--success-bg)" },
    overdue: { en: "Overdue", bn: "মেয়াদোত্তীর্ণ", color: "var(--danger)", bg: "var(--danger-bg)" },
    waived: { en: "Waived", bn: "মওকুফ", color: "var(--info)", bg: "var(--info-bg)" },
    superseded: { en: "Replaced", bn: "প্রতিস্থাপিত", color: "var(--text-muted)", bg: "var(--bg-subtle)" },
};
