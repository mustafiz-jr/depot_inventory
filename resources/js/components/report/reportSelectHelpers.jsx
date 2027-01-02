import React from "react";

export const getReportSelectStyles = () => ({
    control: (base, state) => ({
        ...base,
        backgroundColor: "var(--neu-surface, var(--bg-card))",
        borderColor: state.isFocused
            ? "color-mix(in srgb, var(--primary) 60%, transparent)"
            : "var(--neu-bevel, var(--border))",
        borderRadius: "12px",
        fontSize: "0.85rem",
        minHeight: "42px",
        boxShadow: state.isFocused
            ? "var(--neu-inset-sm), 0 0 0 3px color-mix(in srgb, var(--primary) 16%, transparent)"
            : "var(--neu-inset-sm)",
        transition: "all 150ms ease",
        cursor: "text",
        "&:hover": {
            borderColor: "color-mix(in srgb, var(--primary) 48%, transparent)",
        },
    }),
    valueContainer: (base) => ({
        ...base,
        padding: "2px 11px",
        gap: "2px",
    }),
    singleValue: (base) => ({
        ...base,
        color: "var(--text-primary)",
        fontWeight: 600,
    }),
    input: (base) => ({
        ...base,
        color: "var(--text-primary)",
        margin: 0,
        padding: 0,
    }),
    placeholder: (base) => ({
        ...base,
        color: "var(--text-muted)",
        fontWeight: 400,
    }),
    dropdownIndicator: (base, state) => ({
        ...base,
        color: state.isFocused ? "var(--primary)" : "var(--text-muted)",
        padding: "0 8px",
        "&:hover": { color: "var(--primary)" },
    }),
    clearIndicator: (base) => ({
        ...base,
        color: "var(--text-muted)",
        padding: "0 4px",
        cursor: "pointer",
        "&:hover": { color: "var(--danger, #b91c1c)" },
    }),
    indicatorSeparator: () => ({ display: "none" }),
    menuPortal: (base) => ({
        ...base,
        zIndex: 9999,
    }),
    menu: (base) => ({
        ...base,
        zIndex: 9999,
        backgroundColor: "var(--neu-surface, var(--bg-card))",
        border: "1px solid var(--neu-bevel, var(--border))",
        borderRadius: "14px",
        padding: "5px",
        marginTop: "6px",
        boxShadow: "var(--neu-shadow-lg)",
        overflow: "hidden",
    }),
    menuList: (base) => ({
        ...base,
        maxHeight: "260px",
        padding: "2px",
    }),
    option: (base, state) => ({
        ...base,
        borderRadius: "10px",
        margin: "2px 0",
        padding: "8px 11px",
        backgroundColor: state.isSelected
            ? "var(--primary)"
            : state.isFocused
                ? "color-mix(in srgb, var(--primary) 12%, var(--neu-surface, var(--bg-card)))"
                : "transparent",
        color: state.isSelected
            ? "#ffffff"
            : state.isFocused
                ? "var(--text-primary)"
                : "var(--text-primary)",
        cursor: "pointer",
        transition: "background-color 120ms ease",
    }),
    noOptionsMessage: (base) => ({
        ...base,
        fontSize: "0.8rem",
        color: "var(--text-muted)",
        padding: "10px 12px",
    }),
});

export const formatRichOption = (option, { context } = {}) => {
    if (!option?.title) {
        return <span className="truncate">{option?.label || ""}</span>;
    }

    if (context === "value") {
        return (
            <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold text-[var(--text-primary)] truncate">
                    {option.title}
                </span>
                {option.badge && (
                    <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--bg-subtle)] text-[var(--text-muted)] shrink-0 tabular-nums">
                        {option.badge}
                    </span>
                )}
            </div>
        );
    }

    return (
        <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0">
                <div className="font-semibold text-[13px] leading-snug truncate">
                    {option.title}
                </div>
                {option.meta && (
                    <div className="text-[11px] opacity-75 leading-snug truncate mt-0.5">
                        {option.meta}
                    </div>
                )}
            </div>
            {option.badge && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/10 dark:bg-white/10 shrink-0 tabular-nums">
                    {option.badge}
                </span>
            )}
        </div>
    );
};
