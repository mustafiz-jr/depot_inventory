import React, { useState, useMemo } from "react";
import { CheckSquare, Square, Search, Check, Layers } from "lucide-react";
import { PERMISSION_MODULES } from "./PermissionData";
import { useLanguage } from "../../context/LanguageContext";

/**
 * Compact Soft UI Permission Matrix:
 * Top unified header + recessed Module Pill-Dock + 3-column micro permission tiles.
 */
const PermissionMatrix = ({
    activePermissions = [],
    onChange,
    readOnly = false,
    title = null,
    subtitle = null,
}) => {
    const { lang } = useLanguage();
    const isBn = lang === "bn";

    const [activeModuleKey, setActiveModuleKey] = useState(PERMISSION_MODULES[0].key);
    const [searchTerm, setSearchTerm] = useState("");

    const activeSet = useMemo(() => new Set(activePermissions), [activePermissions]);

    const activeModule =
        PERMISSION_MODULES.find((m) => m.key === activeModuleKey) || PERMISSION_MODULES[0];

    const visiblePermissions = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        if (!q) return activeModule.permissions;
        return PERMISSION_MODULES.flatMap((m) =>
            m.permissions.filter(
                (p) =>
                    p.label.toLowerCase().includes(q) ||
                    (p.labelBn && p.labelBn.toLowerCase().includes(q)) ||
                    p.name.toLowerCase().includes(q)
            )
        );
    }, [activeModule, searchTerm]);

    const togglePermission = (permName) => {
        if (readOnly || !onChange) return;
        const set = new Set(activePermissions);
        if (set.has(permName)) set.delete(permName);
        else set.add(permName);
        onChange(Array.from(set));
    };

    const toggleModuleAll = (module, enable) => {
        if (readOnly || !onChange) return;
        const set = new Set(activePermissions);
        module.permissions.forEach((p) => {
            if (enable) set.add(p.name);
            else set.delete(p.name);
        });
        onChange(Array.from(set));
    };

    const modCheckedCount = activeModule.permissions.filter((p) => activeSet.has(p.name)).length;
    const allModChecked = modCheckedCount === activeModule.permissions.length;

    return (
        <div className="neu-card rounded-2xl overflow-hidden">
            {/* TOP UNIFIED BAR */}
            <div
                className="px-3.5 py-2.5 border-b border-[var(--neu-bevel)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                style={{ background: "var(--neu-surface-deep)" }}
            >
                <div className="min-w-0">
                    <div className="flex items-center gap-2">
                        <span className="neu-well-inline w-6 h-6 rounded-lg inline-flex items-center justify-center text-[var(--primary)] shrink-0">
                            <Layers size={12} />
                        </span>
                        <h3 className="text-xs sm:text-[13px] font-bold text-[var(--text-primary)] truncate">
                            {title || (isBn ? "মডিউল পারমিশন" : "Module Permissions")}
                        </h3>
                        <span className="neu-chip px-2 py-0.5 rounded-full text-[10px] font-bold text-[var(--primary)] tabular-nums shrink-0">
                            {searchTerm
                                ? `${visiblePermissions.length} ${isBn ? "মিল" : "found"}`
                                : `${modCheckedCount}/${activeModule.permissions.length}`}
                        </span>
                    </div>
                    {subtitle && (
                        <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5 truncate">
                            {subtitle}
                        </p>
                    )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    <div className="neu-well-inline flex items-center gap-1.5 px-2.5 h-8 rounded-xl border border-[var(--neu-bevel)] w-full sm:w-52">
                        <Search size={12} className="text-[var(--text-muted)] shrink-0" />
                        <input
                            type="text"
                            placeholder={isBn ? "পারমিশন খুঁজুন..." : "Search permission..."}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full !bg-transparent !border-0 !shadow-none !p-0 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none text-[11px]"
                        />
                    </div>
                    {!searchTerm && !readOnly && (
                        <button
                            type="button"
                            onClick={() => toggleModuleAll(activeModule, !allModChecked)}
                            className="neu-btn h-8 px-2.5 rounded-xl text-[11px] text-[var(--primary)] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer shrink-0"
                        >
                            {allModChecked ? (
                                <>
                                    <Square size={11} /> {isBn ? "খালি" : "Clear"}
                                </>
                            ) : (
                                <>
                                    <CheckSquare size={11} /> {isBn ? "সব চালু" : "All"}
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>

            <div className="p-2.5 sm:p-3 space-y-2.5">
                {/* UNIQUE COMPACT SOFT UI MODULE PILL-DOCK */}
                <div className="neu-well-inline rounded-2xl p-1.5 border border-[var(--neu-bevel)]">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {PERMISSION_MODULES.map((mod) => {
                            const count = mod.permissions.filter((p) => activeSet.has(p.name)).length;
                            const total = mod.permissions.length;
                            const isActive = !searchTerm && mod.key === activeModuleKey;
                            const isFull = count === total && total > 0;

                            return (
                                <button
                                    key={mod.key}
                                    type="button"
                                    onClick={() => {
                                        setSearchTerm("");
                                        setActiveModuleKey(mod.key);
                                    }}
                                    className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all duration-150 cursor-pointer ${
                                        isActive ? "neu-btn-primary text-white" : "neu-btn text-[var(--text-secondary)]"
                                    }`}
                                >
                                    <span
                                        className="w-1.5 h-1.5 rounded-full shrink-0"
                                        style={{
                                            backgroundColor: isActive
                                                ? "#ffffff"
                                                : isFull
                                                    ? "var(--success)"
                                                    : count > 0
                                                        ? "var(--primary)"
                                                        : "var(--text-muted)",
                                            opacity: isActive || count > 0 ? 1 : 0.4,
                                        }}
                                    />
                                    <span className="truncate max-w-[140px]">
                                        {isBn ? (mod.titleBn || mod.title) : mod.title}
                                    </span>
                                    <span
                                        className={`px-1.5 py-0.5 rounded-full text-[9.5px] tabular-nums leading-none ${
                                            isActive
                                                ? "bg-white/20 text-white"
                                                : "bg-[var(--neu-surface-deep)] text-[var(--text-muted)]"
                                        }`}
                                    >
                                        {count}/{total}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* ULTRA-COMPACT 3-COLUMN SOFT UI PERMISSION TILES */}
                {visiblePermissions.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                        {isBn ? "কোনো মিল পাওয়া যায়নি।" : "No matching permissions found."}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                        {visiblePermissions.map((perm) => {
                            const checked = activeSet.has(perm.name);
                            return (
                                <label
                                    key={perm.name}
                                    title={perm.name}
                                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border transition-all duration-150 ${
                                        readOnly
                                            ? "opacity-75 cursor-not-allowed"
                                            : "cursor-pointer hover:-translate-y-[0.5px]"
                                    }`}
                                    style={{
                                        background: checked
                                            ? "color-mix(in srgb, var(--primary) 10%, var(--neu-surface))"
                                            : "var(--neu-surface)",
                                        borderColor: checked
                                            ? "color-mix(in srgb, var(--primary) 30%, var(--neu-bevel))"
                                            : "var(--neu-bevel)",
                                        boxShadow: checked
                                            ? "var(--neu-inset-sm)"
                                            : "var(--neu-shadow-xs)",
                                    }}
                                >
                                    <div className="min-w-0 flex-1">
                                        <div className="text-[11.5px] font-semibold text-[var(--text-primary)] leading-tight truncate">
                                            {isBn ? (perm.labelBn || perm.label) : perm.label}
                                        </div>
                                        <div className="text-[9.5px] font-mono text-[var(--text-muted)] truncate leading-tight mt-0.5">
                                            {perm.name}
                                        </div>
                                    </div>
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        disabled={readOnly}
                                        onChange={() => togglePermission(perm.name)}
                                        className="sr-only"
                                    />
                                    <span
                                        aria-hidden="true"
                                        className="w-4 h-4 rounded-md inline-flex items-center justify-center shrink-0 transition-all duration-150"
                                        style={{
                                            background: checked
                                                ? "linear-gradient(145deg, color-mix(in srgb, var(--primary) 90%, #ffffff), var(--primary-dark))"
                                                : "var(--neu-surface-deep)",
                                            boxShadow: checked
                                                ? "1.5px 1.5px 4px color-mix(in srgb, var(--primary) 38%, transparent)"
                                                : "var(--neu-inset-sm)",
                                            color: "#ffffff",
                                        }}
                                    >
                                        {checked && <Check size={10} strokeWidth={3} />}
                                    </span>
                                </label>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default PermissionMatrix;
