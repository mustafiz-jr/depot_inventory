/**
 * Exact calendar month/day expiry calculator matching backend DepotPackageCatalog::calculateExpiry().
 */
export function calculateExactExpiry(baseDateStr, amount, monthlyPrice) {
    const safeMonthly = Math.max(Number(monthlyPrice) || 0, 0.01);
    const safeAmount = Math.max(Number(amount) || 0, 0);
    if (!baseDateStr || safeAmount <= 0) {
        return { monthsCovered: 0, daysCovered: 0, expiryDate: baseDateStr || "" };
    }

    const parts = String(baseDateStr).split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
        return { monthsCovered: 0, daysCovered: 0, expiryDate: baseDateStr || "" };
    }

    const rawMonths = safeAmount / safeMonthly;
    const monthsCovered = Math.round(rawMonths * 100) / 100;
    const wholeMonths = Math.floor(rawMonths);
    const fraction = rawMonths - wholeMonths;

    const baseDate = new Date(parts[0], parts[1] - 1, parts[2]);
    let year = baseDate.getFullYear();
    let month = baseDate.getMonth() + wholeMonths;
    year += Math.floor(month / 12);
    month = ((month % 12) + 12) % 12;

    const maxDayInMonth = new Date(year, month + 1, 0).getDate();
    const day = Math.min(baseDate.getDate(), maxDayInMonth);
    const cursor = new Date(year, month, day);

    const daysInCursorMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const extraDays = Math.round(fraction * daysInCursorMonth);
    if (extraDays > 0) {
        cursor.setDate(cursor.getDate() + extraDays);
    }

    const msPerDay = 24 * 60 * 60 * 1000;
    const daysCovered = Math.max(0, Math.round((cursor.getTime() - baseDate.getTime()) / msPerDay));

    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, "0");
    const d = String(cursor.getDate()).padStart(2, "0");

    return {
        monthsCovered,
        daysCovered,
        expiryDate: `${y}-${m}-${d}`,
    };
}

export function diffDaysBetween(fromDateStr, toDateStr) {
    if (!fromDateStr || !toDateStr) return 0;
    const a = String(fromDateStr).split("-").map(Number);
    const b = String(toDateStr).split("-").map(Number);
    if (a.length !== 3 || b.length !== 3) return 0;
    const da = new Date(a[0], a[1] - 1, a[2]);
    const db = new Date(b[0], b[1] - 1, b[2]);
    return Math.max(0, Math.round((db.getTime() - da.getTime()) / (24 * 60 * 60 * 1000)));
}

export function formatRemainingText({ years = 0, months = 0, days = 0 }, isBn = false) {
    const chunks = [];
    if (years > 0) chunks.push(isBn ? `${years} বছর` : `${years} ${years === 1 ? "Year" : "Years"}`);
    if (months > 0) chunks.push(isBn ? `${months} মাস` : `${months} ${months === 1 ? "Month" : "Months"}`);
    if (days > 0 || chunks.length === 0) {
        chunks.push(isBn ? `${days} দিন` : `${days} ${days === 1 ? "Day" : "Days"}`);
    }
    return chunks.join(", ");
}

export const PAYMENT_METHOD_OPTIONS = [
    { value: "cash", label: "Cash", bn: "নগদ" },
    { value: "bkash", label: "bKash", bn: "বিকাশ" },
    { value: "nagad", label: "Nagad", bn: "নগদ (MFS)" },
    { value: "rocket", label: "Rocket", bn: "রকেট" },
    { value: "bank", label: "Bank Transfer", bn: "ব্যাংক ট্রান্সফার" },
    { value: "other", label: "Other", bn: "অন্যান্য" },
];
