export const getStatusMeta = (status, kind, isBn) => {
    const isCustomer = kind === 'customer';
    switch (status) {
        case 'clear':
            return {
                key: 'clear',
                label: isBn ? 'কোনো বাকি নেই' : 'All Clear',
                short: isBn ? 'ক্লিয়ার' : 'Clear',
                dot: '#16a34a',
                bg: 'var(--success-bg, rgba(22,163,74,0.12))',
                border: 'var(--success-border, rgba(22,163,74,0.32))',
                color: 'var(--success, #15803d)',
            };
        case 'fast':
            return {
                key: 'fast',
                label: isBn
                    ? (isCustomer ? 'নিয়মিত / ভালো' : 'সময়মতো পরিশোধ')
                    : (isCustomer ? 'Fast / Good' : 'On Time'),
                short: isBn ? 'ভালো' : 'Fast',
                dot: '#16a34a',
                bg: 'var(--success-bg, rgba(22,163,74,0.12))',
                border: 'var(--success-border, rgba(22,163,74,0.32))',
                color: 'var(--success, #15803d)',
            };
        case 'normal':
            return {
                key: 'normal',
                label: isBn
                    ? (isCustomer ? 'নজর দিন' : 'মাঝারি গতি')
                    : 'Watch / Normal',
                short: isBn ? 'নজর দিন' : 'Normal',
                dot: '#d97706',
                bg: 'var(--warning-bg, rgba(217,119,6,0.12))',
                border: 'var(--warning-border, rgba(217,119,6,0.32))',
                color: 'var(--warning, #b45309)',
            };
        case 'slow':
            return {
                key: 'slow',
                label: isBn
                    ? (isCustomer ? 'দেরি হচ্ছে' : 'বকেয়া জমে গেছে')
                    : (isCustomer ? 'Slow / Overdue' : 'Overdue / Slow'),
                short: isBn ? 'দেরি হচ্ছে' : 'Slow',
                dot: '#dc2626',
                bg: 'var(--danger-bg, rgba(220,38,38,0.12))',
                border: 'var(--danger-border, rgba(220,38,38,0.32))',
                color: 'var(--danger, #b91c1c)',
            };
        default:
            return {
                key: 'inactive',
                label: isBn ? 'লেনদেন বন্ধ' : 'Inactive',
                short: isBn ? 'বন্ধ' : 'Inactive',
                dot: '#64748b',
                bg: 'var(--bg-subtle)',
                border: 'var(--border)',
                color: 'var(--text-muted)',
            };
    }
};

export const fmtMoney = (val, isBn) =>
    Number(val || 0).toLocaleString(isBn ? 'bn-BD' : 'en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

export const fmtCompact = (val, isBn) =>
    Number(val || 0).toLocaleString(isBn ? 'bn-BD' : 'en-US', {
        maximumFractionDigits: 0,
    });

export const fmtNum = (val, isBn) =>
    Number(val || 0).toLocaleString(isBn ? 'bn-BD' : 'en-US', {
        maximumFractionDigits: 1,
    });

export const currencySymbol = (isBn) => (isBn ? '৳' : 'TK ');

export const METHOD_LABELS = {
    cash: { en: 'Cash', bn: 'ক্যাশ' },
    invoice_cash: { en: 'Paid on Invoice', bn: 'ইনভয়েসে নগদ' },
    bank: { en: 'Bank', bn: 'ব্যাংক' },
    cheque: { en: 'Cheque', bn: 'চেক' },
    card: { en: 'Card', bn: 'কার্ড' },
    other: { en: 'Other', bn: 'অন্যান্য' },
    discount: { en: 'Discount', bn: 'ডিসকাউন্ট' },
    gift: { en: 'Gift', bn: 'গিফট' },
};

export const getMethodLabel = (method, isBn) => {
    const key = String(method || 'other').toLowerCase();
    const item = METHOD_LABELS[key];
    if (!item) return key.toUpperCase();
    return isBn ? item.bn : item.en;
};

export const StatusBadge = ({ status, kind, isBn, compact = false }) => {
    const meta = getStatusMeta(status, kind, isBn);
    return (
        <span
            className={`inline-flex items-center gap-1 rounded-full border font-semibold whitespace-nowrap ${
                compact ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-0.5 text-[11px]'
            }`}
            style={{
                backgroundColor: meta.bg,
                borderColor: meta.border,
                color: meta.color,
                boxShadow: 'var(--neu-shadow-xs)',
            }}
        >
            <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: meta.dot }}
            />
            {compact ? meta.short : meta.label}
        </span>
    );
};
