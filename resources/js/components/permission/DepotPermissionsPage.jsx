import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { Building2, Save, CheckSquare, Square, Search } from "lucide-react";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import { PERMISSION_MODULES, ALL_PERMISSION_NAMES } from "./PermissionData";
import { useLanguage } from "../../context/LanguageContext";

const PACKAGES = [
    {
        key: "basic",
        name: "Basic",
        price: 8000,
        subtitle: "Dashboard, Stock, Product, Sale, Purchase + Customer/Supplier CRUD",
        modules: ["dashboard", "products", "sales", "purchase"],
        extraPermissions: [
            "customers.view",
            "customers.create",
            "customers.edit",
            "customers.delete",
            "suppliers.view",
            "suppliers.create",
            "suppliers.edit",
            "suppliers.delete",
        ],
    },
    {
        key: "medium",
        name: "Medium",
        price: 12000,
        subtitle: "Basic + Customer/Supplier Ledger, Collection, Payment & Daily Flow",
        modules: [
            "dashboard",
            "products",
            "sales",
            "purchase",
            "customers",
            "suppliers",
            "daily_transaction",
        ],
        extraPermissions: [
            "reports.ledger_print",
            "reports.due_report",
        ],
    },
    {
        key: "full",
        name: "Full ERP",
        price: 16000,
        subtitle: "All Modules Included",
        modules: PERMISSION_MODULES.map((m) => m.key),
        extraPermissions: [],
    },
];

const DepotPermissionsPage = () => {
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState(null);
    const [activeModuleKey, setActiveModuleKey] = useState(PERMISSION_MODULES[0].key);
    const [searchTerm, setSearchTerm] = useState("");
    const [activePermissions, setActivePermissions] = useState(ALL_PERMISSION_NAMES);
    const [activePackageKey, setActivePackageKey] = useState("full");
    const [yearlyPrice, setYearlyPrice] = useState(16000);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "8px",
            fontSize: "0.875rem",
            minHeight: "40px",
            boxShadow: "none",
        }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)" }),
        menu: (base) => ({
            ...base,
            zIndex: 50,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.85rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "var(--bg-card)",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    useEffect(() => {
        axios
            .get("/api/depot-list")
            .then((res) => {
                const list = (res.data || []).map((d) => ({
                    value: String(d.id),
                    label: d.name,
                }));
                setDepots(list);
                if (list.length > 0) setSelectedDepot(list[0]);
            })
            .catch(() => SweetAlert.error("Error", "Failed to load depots."));
    }, []);

    useEffect(() => {
        if (!selectedDepot) return;
        setLoading(true);
        axios
            .get(`/api/depot-permissions/${selectedDepot.value}`)
            .then((res) => {
                setActivePermissions(res.data?.permissions || ALL_PERMISSION_NAMES);
                const sub = res.data?.subscription;
                setActivePackageKey(sub?.package_key || "full");
                setYearlyPrice(Number(sub?.yearly_price ?? 16000));
            })
            .catch(() => SweetAlert.error("Error", "Failed to load depot permissions."))
            .finally(() => setLoading(false));
    }, [selectedDepot]);

    const activeSet = useMemo(() => new Set(activePermissions), [activePermissions]);
    const activePackage =
        PACKAGES.find((p) => p.key === activePackageKey) || {
            name: "Custom",
            price: yearlyPrice,
        };

    const activeModule =
        PERMISSION_MODULES.find((m) => m.key === activeModuleKey) || PERMISSION_MODULES[0];

    const visiblePermissions = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        if (!q) return activeModule.permissions;
        return PERMISSION_MODULES.flatMap((m) =>
            m.permissions.filter(
                (p) =>
                    p.label.toLowerCase().includes(q) ||
                    p.name.toLowerCase().includes(q)
            )
        );
    }, [activeModule, searchTerm]);

    const applyPackage = (pkg) => {
        const modulePerms = PERMISSION_MODULES
            .filter((m) => pkg.modules.includes(m.key))
            .flatMap((m) => m.permissions.map((p) => p.name));
        const perms = Array.from(new Set([...modulePerms, ...(pkg.extraPermissions || [])]));
        setActivePermissions(perms);
        setActivePackageKey(pkg.key);
        setYearlyPrice(pkg.price);
    };

    const togglePermission = (permName) => {
        setActivePermissions((prev) => {
            const set = new Set(prev);
            if (set.has(permName)) set.delete(permName);
            else set.add(permName);
            return Array.from(set);
        });
    };

    const toggleModuleAll = (module, enable) => {
        setActivePermissions((prev) => {
            const set = new Set(prev);
            module.permissions.forEach((p) => {
                if (enable) set.add(p.name);
                else set.delete(p.name);
            });
            return Array.from(set);
        });
    };

    const handleSave = async () => {
        if (!selectedDepot) return;
        setSaving(true);
        try {
            const res = await axios.post(
                `/api/depot-permissions/${selectedDepot.value}`,
                {
                    permissions: activePermissions,
                    package_key: activePackageKey,
                    yearly_price: yearlyPrice,
                }
            );
            SweetAlert.toast(
                res.data?.message || "Depot permissions saved successfully.",
                "success"
            );
        } catch (error) {
            SweetAlert.error(
                "Error",
                error.response?.data?.message || "Failed to save depot permissions."
            );
        } finally {
            setSaving(false);
        }
    };

    const modCheckedCount = activeModule.permissions.filter((p) => activeSet.has(p.name)).length;
    const allModChecked = modCheckedCount === activeModule.permissions.length;

    return (
        <div className="p-3 sm:p-4 lg:p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
                <div>
                    <h2 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)] flex items-center gap-2">
                        <Building2 size={18} className="text-[var(--primary)]" />
                        {t("depot_permissions_title", "Depot Permissions")}
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {isBn
                            ? "কোনো ডেটা না মুছেই প্রতিটি ডিপোর মডিউল চালু বা বন্ধ করুন।"
                            : "Enable or disable modules for each depot without deleting any data."}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={handleSave}
                    disabled={!selectedDepot || saving || loading}
                    className="h-9 px-4 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-2 w-fit disabled:opacity-50"
                >
                    <Save size={14} />
                    {saving
                        ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...")
                        : t("save_depot_permissions", "Save Depot Permissions")}
                </button>
            </div>

            {/* Depot Selector + Summary */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="w-full sm:w-72">
                    <Select
                        options={depots}
                        value={selectedDepot}
                        onChange={setSelectedDepot}
                        placeholder={isBn ? "ডিপো নির্ধারণ করুন..." : "Select Depot..."}
                        styles={customSelectStyles}
                    />
                </div>
                <div className="sm:ml-auto flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 px-2.5 h-9 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] text-xs w-full sm:w-52">
                        <Search size={14} className="text-[var(--text-muted)]" />
                        <input
                            type="text"
                            placeholder={isBn ? "পারমিশন সার্চ করুন..." : "Search permission..."}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                        />
                    </div>
                    <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                        <strong>{activeSet.size}</strong>/{ALL_PERMISSION_NAMES.length}
                    </span>
                    <span
                        className="px-2.5 py-1 text-xs font-bold rounded-lg border tabular-nums"
                        style={{
                            backgroundColor: "var(--primary-soft)",
                            borderColor: "var(--primary)",
                            color: "var(--primary)",
                        }}
                    >
                        {activePackage.name} — ৳{Number(yearlyPrice).toLocaleString()}/{isBn ? "বছর" : "yr"}
                    </span>
                </div>
            </div>

            {/* Package Presets */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {PACKAGES.map((pkg) => {
                    const isActive = activePackageKey === pkg.key;
                    const pkgSubBn =
                        pkg.key === "basic"
                            ? "ড্যাশবোর্ড, স্টক, প্রোডাক্ট, সেল, পারচেজ + কাস্টমার/সাপ্লায়ার CRUD"
                            : pkg.key === "medium"
                                ? "বেসিক + কাস্টমার/সাপ্লায়ার লেজার, কালেকশন, পেমেন্ট ও দৈনিক লেনদেন"
                                : "সব মডিউল অন্তর্ভুক্ত";
                    return (
                        <button
                            key={pkg.key}
                            type="button"
                            onClick={() => applyPackage(pkg)}
                            className="text-left p-3 rounded-lg border transition"
                            style={{
                                backgroundColor: isActive ? "var(--primary-soft)" : "var(--bg-card)",
                                borderColor: isActive ? "var(--primary)" : "var(--border)",
                            }}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-bold text-[var(--text-primary)]">{pkg.name}</span>
                                <span className="text-xs font-bold text-[var(--primary)] tabular-nums">
                                    ৳{pkg.price.toLocaleString()}/{isBn ? "বছর" : "yr"}
                                </span>
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                                {isBn ? pkgSubBn : pkg.subtitle}
                            </div>
                        </button>
                    );
                })}
            </div>

            {loading ? (
                <div className="tvx-card p-8 text-center text-sm text-[var(--text-muted)]">
                    {isBn ? "ডিপো পারমিশন লোড হচ্ছে..." : "Loading depot permissions..."}
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    {/* Left Module List */}
                    <div className="lg:col-span-4 xl:col-span-3 lg:order-2 tvx-card overflow-hidden">
                        <div className="px-3 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] text-[11px] font-semibold tracking-wider text-[var(--text-secondary)]">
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
                                        <span className="font-medium truncate pr-2">{mod.title}</span>
                                        <span className="text-[11px] tabular-nums text-[var(--text-secondary)] shrink-0">
                                            {count}/{mod.permissions.length}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Right Permission Toggles */}
                    <div className="lg:col-span-8 xl:col-span-9 lg:order-1 tvx-card overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                            <span className="text-xs font-semibold tracking-wider text-[var(--text-primary)]">
                                {searchTerm
                                    ? `${isBn ? "সার্চ ফলাফল" : "Search Results"} (${visiblePermissions.length})`
                                    : `${activeModule.title} (${modCheckedCount}/${activeModule.permissions.length})`}
                            </span>
                            {!searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => toggleModuleAll(activeModule, !allModChecked)}
                                    className="text-xs text-[var(--primary)] font-semibold inline-flex items-center gap-1 hover:underline"
                                >
                                    {allModChecked ? (
                                        <>
                                            <Square size={12} /> {isBn ? "সব বন্ধ করুন" : "Disable All"}
                                        </>
                                    ) : (
                                        <>
                                            <CheckSquare size={12} /> {isBn ? "সব চালু করুন" : "Enable All"}
                                        </>
                                    )}
                                </button>
                            )}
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
                                            className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-[var(--bg-hover)]"
                                        >
                                            <div className="pr-3">
                                                <div className="text-[13px] font-medium text-[var(--text-primary)]">
                                                    {perm.label}
                                                </div>
                                                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                                                    {perm.name}
                                                </div>
                                            </div>
                                            <input
                                                type="checkbox"
                                                checked={checked}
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
            )}
        </div>
    );
};

export default DepotPermissionsPage;
