import React from "react";
import { describeBalance } from "../utils/balanceSign";

const BalanceBadge = ({
    entity,
    value,
    isBn = false,
    showAmount = false,
    currency = "৳",
    compact = false,
    className = "",
}) => {
    const meta = describeBalance(entity, value, isBn);

    return (
        <span
            className={`inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap ${
                compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
            } ${meta.badgeClass} ${className}`}
        >
            {showAmount && (
                <span className="tabular-nums">
                    {meta.displayBalance === 0
                        ? `${currency}0.00`
                        : `${meta.displayBalance > 0 ? "+" : "-"}${currency}${meta.absAmount.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                          })}`}
                </span>
            )}
            <span>{meta.label}</span>
        </span>
    );
};

export default BalanceBadge;
