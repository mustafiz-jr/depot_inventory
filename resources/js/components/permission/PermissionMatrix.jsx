import React, { useState, useMemo } from "react";
import { CheckSquare, Square, Search } from "lucide-react";
import { PERMISSION_MODULES } from "./PermissionData";
import { useLanguage } from "../../context/LanguageContext";

/**
 * Shared 2-column granular permission matrix used identically in both
 * RolePermissionsPage and DepotPermissionsPage so both screens stay in sync.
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
        <div className="space-y-2.5">
            {(title || subtitle) && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        {title && (
                            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                                {title}
                            </h3>
                        )}
                        {subtitle && (
                            <p className="text-[11px] text-[var(--text-muted)]">
                                {subtitle}
                            </p>
                        )}
                    </div>
                    <div className="flex items-center gap-2 px-2.5 h-[36px] rounded border border-[var(--border)] bg-[var(--bg-subtle)] focus-within:bg-[var(--bg-card)] focus-within:border-[var(--primary)] text-sm w-full sm:w-64 transition">
                        <Search size={14} className="text-[var(--text-muted)] shrink-0" />
                        <input
                            type="text"
                            placeholder={isBn ? "পারমিশন সার্চ করুন..." : "Search permission..."}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none text-xs"
                        />
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                {/* Right Module List */}
                <div className="lg:col-span-4 xl:col-span-3 lg:order-2 tvx-card !rounded-md !shadow-none overflow-hidden">
                    <div className="px-3 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] text-xs font-semibold text-[var(--text-secondary)]">
                        {isBn ? "মডিউলসমূহ" : "Modules"} ({PERMISSION_MODULES.length})
                    </div>
                    <div className="divide-y divide-[var(--border-subtle)] max-h-[540px] overflow-y-auto">
                        {PERMISSION_MODULES.map((mod) => {
                            const count = mod.permissions.filter((p) => activeSet.has(p.name)).length;
                            const isActive = !searchTerm && mod.key === activeModuleKey;
                            return (
                                <button
                                    key={mod.key}
                                    type="button"
                                    onClick={() => {
                                        setSearchTerm("");
                                        setActiveModuleKey(mod.key);
                                    }}
                                    className="w-full flex items-center justify-between px-3 py-2.5 text-left text-xs transition"
                                    style={{
                                        backgroundColor: isActive ? "var(--primary-soft)" : "transparent",
                                        color: isActive ? "var(--primary)" : "var(--text-primary)",
                                        borderLeft: isActive
                                            ? "3px solid var(--primary)"
                                            : "3px solid transparent",
                                    }}
                                >
                                    <span className="font-medium truncate pr-2">
                                        {isBn ? (mod.titleBn || mod.title) : mod.title}
                                    </span>
                                    <span className="text-[11px] tabular-nums text-[var(--text-secondary)] shrink-0">
                                        {count}/{mod.permissions.length}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Left Permission Toggles */}
                <div className="lg:col-span-8 xl:col-span-9 lg:order-1 tvx-card !rounded-md !shadow-none overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                        <span className="text-xs font-semibold tracking-wider text-[var(--text-primary)]">
                            {searchTerm
                                ? `${isBn ? "সার্চ ফলাফল" : "Search Results"} (${visiblePermissions.length})`
                                : `${isBn ? (activeModule.titleBn || activeModule.title) : activeModule.title} (${modCheckedCount}/${activeModule.permissions.length})`}
                        </span>
                        <div className="flex items-center gap-2">
                            {!title && !subtitle && (
                                <div className="flex items-center gap-1.5 px-2 h-7 rounded border border-[var(--border)] bg-[var(--bg-card)] text-xs w-44">
                                    <Search size={12} className="text-[var(--text-muted)] shrink-0" />
                                    <input
                                        type="text"
                                        placeholder={isBn ? "সার্চ..." : "Search..."}
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="w-full bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none text-[11px]"
                                    />
                                </div>
                            )}
                            {!searchTerm && !readOnly && (
                                <button
                                    type="button"
                                    onClick={() => toggleModuleAll(activeModule, !allModChecked)}
                                    className="text-xs text-[var(--primary)] font-semibold inline-flex items-center gap-1 hover:underline whitespace-nowrap"
                                >
                                    {allModChecked ? (
                                        <>
                                            <Square size={12} /> {isBn ? "মডিউল খালি করুন" : "Clear Module"}
                                        </>
                                    ) : (
                                        <>
                                            <CheckSquare size={12} /> {isBn ? "সব চালু করুন" : "Enable All"}
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                    </div>
                    <div className="divide-y divide-[var(--border-subtle)]">
                        {visiblePermissions.length === 0 ? (
                            <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                                {isBn ? "কোনো মিল পাওয়া যায়নি।" : "No matching permissions found."}
                            </div>
                        ) : (
                            visiblePermissions.map((perm) => {
                                const checked = activeSet.has(perm.name);
                                return (
                                    <label
                                        key={perm.name}
                                        className={`flex items-center justify-between px-3.5 py-2 ${
                                            readOnly
                                                ? "opacity-75 cursor-not-allowed"
                                                : "cursor-pointer hover:bg-[var(--bg-hover)]"
                                        }`}
                                    >
                                        <div className="pr-3 min-w-0">
                                            <div className="text-[13px] font-medium text-[var(--text-primary)] break-words">
                                                {isBn ? (perm.labelBn || perm.label) : perm.label}
                                            </div>
                                            <div className="text-[11px] font-mono text-[var(--text-muted)] break-all">
                                                {perm.name}
                                            </div>
                                        </div>
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            disabled={readOnly}
                                            onChange={() => togglePermission(perm.name)}
                                            className="w-4 h-4 accent-[var(--primary)] shrink-0"
                                        />
                                    </label>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PermissionMatrix;
