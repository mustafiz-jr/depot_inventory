/**
 * Canonical Depot-Perspective Sign Helper (Single Source of Truth)
 * Mirrors app/Support/BalanceSignFormatter.php exactly:
 *   (+) = Money coming TO depot (Receivable / Advance given / Overpaid)
 *   (-) = Money going OUT from depot (Payable owed by depot)
 *   (0) = Settled / Clear
 *
 * Formulas:
 *   customer : debit - credit
 *   supplier : debit - credit
 *   employee : debit - credit
 *   loan     : credit - debit
 */

export function computeDisplayBalance(entity, totalDebit = 0, totalCredit = 0) {
    const e = String(entity || "").toLowerCase().trim();
    const d = Number(totalDebit || 0);
    const c = Number(totalCredit || 0);
    const raw = e === "loan" ? c - d : d - c;
    const rounded = Math.round(raw * 100) / 100;
    return Math.abs(rounded) < 0.005 ? 0 : rounded;
}

export function normalizeFromRaw(entity, rawBalance = 0, rawConvention = "debit-credit") {
    const e = String(entity || "").toLowerCase().trim();
    const conv = String(rawConvention || "").toLowerCase().replace(/\s+/g, "");
    const expected = e === "loan" ? "credit-debit" : "debit-credit";
    const val = conv === expected ? Number(rawBalance || 0) : -Number(rawBalance || 0);
    const rounded = Math.round(val * 100) / 100;
    return Math.abs(rounded) < 0.005 ? 0 : rounded;
}

export function describeBalance(entity, displayBalance = 0, isBn = false) {
    const e = String(entity || "").toLowerCase().trim();
    let val = Math.round(Number(displayBalance || 0) * 100) / 100;
    if (Math.abs(val) < 0.005) val = 0;

    const abs = Math.abs(val);
    const formattedAbs = abs.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

    if (val === 0) {
        return {
            displayBalance: 0,
            absAmount: 0,
            formattedSigned: "0.00",
            direction: "settled",
            badgeKey: "settled",
            label: isBn ? "পরিশোধিত" : "Clear",
            labelEn: "Clear",
            labelBn: "পরিশোধিত",
            tone: "neutral",
            badgeClass: "bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-400/30",
            textClass: "text-slate-600 dark:text-slate-300",
        };
    }

    const isPositive = val > 0;
    const formattedSigned = `${isPositive ? "+" : "-"}${formattedAbs}`;

    let labelEn = isPositive ? "Receivable" : "Payable";
    let labelBn = isPositive ? "পাবো" : "দিতে হবে";
    let badgeKey = isPositive ? "receivable" : "payable";

    if (e === "customer") {
        labelEn = isPositive ? "Receivable (Due)" : "Advance (Owed)";
        labelBn = isPositive ? "পাবো (বাকি)" : "অগ্রিম (দিতে হবে)";
        badgeKey = isPositive ? "receivable" : "advance_owed";
    } else if (e === "supplier") {
        labelEn = isPositive ? "Advance (Given)" : "Payable (Due)";
        labelBn = isPositive ? "অগ্রিম (পাবো)" : "দিতে হবে (বাকি)";
        badgeKey = isPositive ? "advance_given" : "payable";
    } else if (e === "employee") {
        labelEn = isPositive ? "Advance (Given)" : "Payable (Salary)";
        labelBn = isPositive ? "অগ্রিম (পাবো)" : "দিতে হবে (বেতন)";
        badgeKey = isPositive ? "advance_given" : "payable";
    } else if (e === "loan") {
        labelEn = isPositive ? "Overpaid (Return)" : "Payable (Loan)";
        labelBn = isPositive ? "অতিরিক্ত (পাবো)" : "ঋণ দিতে হবে";
        badgeKey = isPositive ? "overpaid" : "payable";
    }

    return {
        displayBalance: val,
        absAmount: abs,
        formattedSigned,
        direction: isPositive ? "inflow_due" : "outflow_due",
        badgeKey,
        label: isBn ? labelBn : labelEn,
        labelEn,
        labelBn,
        tone: isPositive ? "positive" : "negative",
        badgeClass: isPositive
            ? "bg-teal-500/12 text-teal-700 dark:text-teal-300 border border-teal-500/30"
            : "bg-red-800/10 text-red-800 dark:text-red-400 border border-red-700/30",
        textClass: isPositive
            ? "text-teal-700 dark:text-teal-300"
            : "text-red-800 dark:text-red-400",
    };
}
