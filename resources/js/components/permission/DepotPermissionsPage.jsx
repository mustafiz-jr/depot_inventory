import React, { useState, useEffect, useMemo } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import { Building2, Save, ArrowLeft } from "lucide-react";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import { ALL_PERMISSION_NAMES } from "./PermissionData";
import PermissionMatrix from "./PermissionMatrix";
import { useLanguage } from "../../context/LanguageContext";

const FLOW_ITEMS = [
    {
        key: "customers",
        name: "Customer Flow",
        bn: "কাস্টমার ফ্লো",
        desc: "CRUD, Collection, Adjustment & Ledger",
        descBn: "CRUD, কালেকশন, সমন্বয় ও লেজার",
        permissions: ALL_PERMISSION_NAMES.filter((p) =>
            p.startsWith("customers.") ||
            p.startsWith("customer_collection.") ||
            p.startsWith("customer_adjustment.") ||
            p.startsWith("customer_ledger.")
        ),
    },
    {
        key: "suppliers",
        name: "Supplier Flow",
        bn: "সাপ্লায়ার ফ্লো",
        desc: "CRUD, Payment, Adjustment & Ledger",
        descBn: "CRUD, পেমেন্ট, সমন্বয় ও লেজার",
        permissions: ALL_PERMISSION_NAMES.filter((p) =>
            p.startsWith("suppliers.") ||
            p.startsWith("supplier_payment.") ||
            p.startsWith("supplier_adjustment.") ||
            p.startsWith("supplier_ledger.")
        ),
    },
    {
        key: "products",
        name: "Product & Stock Flow",
        bn: "প্রোডাক্ট ও স্টক ফ্লো",
        desc: "CRUD, Stock, Price, Movement, Bonus & Damage",
        descBn: "CRUD, স্টক, প্রাইস, মুভমেন্ট, বোনাস ও ড্যামেজ",
        permissions: ALL_PERMISSION_NAMES.filter((p) => p.startsWith("products.")),
    },
    {
        key: "sales",
        name: "Sales Flow",
        bn: "সেলস ফ্লো",
        desc: "New Sale, Sale List & Invoice PDF",
        descBn: "নতুন সেল, সেল তালিকা ও ইনভয়েস PDF",
        permissions: ALL_PERMISSION_NAMES.filter((p) => p.startsWith("sales.")),
    },
    {
        key: "sales_return",
        name: "Sales Return Flow",
        bn: "সেলস রিটার্ন ফ্লো",
        desc: "Create Return, List & Return Invoice PDF",
        descBn: "সেলস রিটার্ন তৈরি, তালিকা ও PDF",
        permissions: ALL_PERMISSION_NAMES.filter((p) => p.startsWith("sales_return.")),
    },
    {
        key: "purchase",
        name: "Purchase Flow",
        bn: "পারচেজ ফ্লো",
        desc: "New Purchase, Purchase List & Invoice PDF",
        descBn: "নতুন পারচেজ, তালিকা ও ইনভয়েস PDF",
        permissions: ALL_PERMISSION_NAMES.filter((p) => p.startsWith("purchase.")),
    },
    {
        key: "purchase_return",
        name: "Purchase Return Flow",
        bn: "পারচেজ রিটার্ন ফ্লো",
        desc: "Create Return, List & Return Invoice PDF",
        descBn: "পারচেজ রিটার্ন তৈরি, তালিকা ও PDF",
        permissions: ALL_PERMISSION_NAMES.filter((p) => p.startsWith("purchase_return.")),
    },
    {
        key: "sales_purchase_reports",
        name: "Sales & Purchase Reports Flow",
        bn: "সেলস ও পারচেজ রিপোর্ট ফ্লো",
        desc: "Customer-Product, Supplier-Customer, Date & Invoice Wise Sales",
        descBn: "কাস্টমার-প্রোডাক্ট, সাপ্লায়ার-কাস্টমার, তারিখ ও ইনভয়েস ভিত্তিক বিক্রয়",
        permissions: [
            "reports.customer_product",
            "reports.supplier_customer",
            "reports.date_wise_sales",
            "reports.invoice_wise_sales",
        ],
    },
    {
        key: "employees",
        name: "Employee, Attendance & Payroll Flow",
        bn: "কর্মচারী, হাজিরা ও বেতন ফ্লো",
        desc: "Employee CRUD, Attendance, Salary & Ledger",
        descBn: "কর্মচারী CRUD, হাজিরা, বেতন ও লেজার",
        permissions: ALL_PERMISSION_NAMES.filter((p) =>
            p.startsWith("employees.") ||
            p.startsWith("attendance.") ||
            p.startsWith("salary.") ||
            p.startsWith("employee_ledger.")
        ),
    },
    {
        key: "loans",
        name: "Loan Management Flow",
        bn: "লোন ম্যানেজমেন্ট ফ্লো",
        desc: "Loan CRUD, Payment, Interest & Ledger",
        descBn: "লোন CRUD, পেমেন্ট, সুদ ও লেজার",
        permissions: ALL_PERMISSION_NAMES.filter((p) =>
            p.startsWith("loans.") || p.startsWith("loan_ledger.")
        ),
    },
    {
        key: "daily_transaction",
        name: "Daily Transaction (Cash & Bank) Flow",
        bn: "দৈনিক লেনদেন (ক্যাশ ও ব্যাংক) ফ্লো",
        desc: "Income/Expense CRUD & Daily PDF Report",
        descBn: "আয়/ব্যয় CRUD ও দৈনিক PDF রিপোর্ট",
        permissions: ALL_PERMISSION_NAMES.filter((p) =>
            p.startsWith("daily_transaction.")
        ),
    },
    {
        key: "dashboard",
        name: "Dashboard & Notifications Flow",
        bn: "ড্যাশবোর্ড ও নোটিফিকেশন ফ্লো",
        desc: "KPIs, Charts & Notifications",
        descBn: "KPI, চার্ট ও নোটিফিকেশন",
        permissions: ALL_PERMISSION_NAMES.filter((p) =>
            p.startsWith("dashboard.") || p.startsWith("notifications.")
        ),
    },
    {
        key: "reports",
        name: "Reports & Profit Analysis Flow",
        bn: "রিপোর্ট ও লাভ-ক্ষতি বিশ্লেষণ ফ্লো",
        desc: "Due Summary, Monthly/Customer Profit & Master Pricing",
        descBn: "বাকি সামারি, মাসিক/কাস্টমার লাভ ও মাস্টার প্রাইসিং",
        permissions: [
            "reports.ledger_print",
            "reports.due_customer_supplier",
            "reports.due_loan_employee",
            "reports.monthly_profit",
            "reports.customer_profit",
            "reports.pricing",
            "reports.profit_margin",
        ],
    },
    {
        key: "settings_data",
        name: "Settings & Excel Data Flow",
        bn: "সেটিংস ও এক্সেল ডেটা ফ্লো",
        desc: "Settings, Depot Profile, Excel Export/Import",
        descBn: "সেটিংস, ডিপো প্রোফাইল, এক্সেল এক্সপোর্ট/ইমপোর্ট",
        permissions: ALL_PERMISSION_NAMES.filter((p) =>
            p.startsWith("settings.") || p.startsWith("data.")
        ),
    },
];

const PACKAGES = [
    {
        key: "half_inventory",
        name: "Half Inventory",
        price: 1000,
        subtitle: "Dashboard, Supplier, Customer, Product & Stock, Sales/Purchase (+Returns), Product Reports, Sales & Purchase Reports",
        subtitleBn: "ড্যাশবোর্ড, সাপ্লায়ার, কাস্টমার, প্রোডাক্ট ও স্টক, ক্রয়-বিক্রয় (+রিটার্ন), প্রোডাক্ট রিপোর্ট ও সেলস-পারচেজ রিপোর্ট",
        flowKeys: [
            "dashboard",
            "customers",
            "suppliers",
            "products",
            "sales",
            "sales_return",
            "purchase",
            "purchase_return",
            "sales_purchase_reports",
        ],
    },
    {
        key: "full",
        name: "Full ERP",
        price: 1250,
        subtitle: "All 14 Flows Included",
        subtitleBn: "সকল ১৪টি ফ্লো অন্তর্ভুক্ত",
        flowKeys: FLOW_ITEMS.map((f) => f.key),
    },
];

const detectPackageKey = (perms) => {
    const permSet = new Set(perms);
    for (const pkg of PACKAGES) {
        const pkgPerms = Array.from(
            new Set(
                FLOW_ITEMS.filter((f) => pkg.flowKeys.includes(f.key)).flatMap(
                    (f) => f.permissions
                )
            )
        );
        if (
            pkgPerms.length === permSet.size &&
            pkgPerms.every((p) => permSet.has(p))
        ) {
            return pkg.key;
        }
    }
    return "custom";
};

const DepotPermissionsPage = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { depotId: routeDepotId } = useParams();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState(null);
    const [activePermissions, setActivePermissions] = useState(ALL_PERMISSION_NAMES);
    const [activePackageKey, setActivePackageKey] = useState("full");
    const [monthlyPrice, setMonthlyPrice] = useState(1250);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.875rem",
            minHeight: "36px",
            height: "36px",
            boxShadow: state.isFocused ? "0 0 0 2px var(--focus-ring)" : "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        valueContainer: (base) => ({ ...base, padding: "0 10px" }),
        indicatorsContainer: (base) => ({ ...base, height: "34px" }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)" }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        indicatorSeparator: (base) => ({ ...base, backgroundColor: "var(--border)" }),
        dropdownIndicator: (base) => ({
            ...base,
            color: "var(--text-muted)",
            "&:hover": { color: "var(--primary)" },
        }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: "4px",
        }),
        menuPortal: (base) => ({
            ...base,
            zIndex: 9999,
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
        const queryDepotId = routeDepotId || new URLSearchParams(location.search).get("depot");

        if (routeDepotId) {
            setSelectedDepot({ value: String(routeDepotId), label: "" });
            return;
        }

        axios
            .get("/api/depot-list")
            .then((res) => {
                const list = (res.data || []).map((d) => ({
                    value: String(d.id),
                    label: d.name,
                }));
                setDepots(list);
                if (list.length > 0) {
                    const matched = queryDepotId
                        ? list.find((item) => item.value === String(queryDepotId))
                        : null;
                    setSelectedDepot(matched || list[0]);
                }
            })
            .catch(() => SweetAlert.error("Error", "Failed to load depots."));
    }, [routeDepotId, location.search]);

    useEffect(() => {
        if (!selectedDepot?.value) return;
        setLoading(true);
        axios
            .get(`/api/depot-permissions/${selectedDepot.value}`)
            .then((res) => {
                const perms = res.data?.permissions || ALL_PERMISSION_NAMES;
                const sub = res.data?.subscription;
                const depotName = res.data?.depot?.name;
                if (depotName && selectedDepot.label !== depotName) {
                    setSelectedDepot((prev) =>
                        prev && prev.value === selectedDepot.value
                            ? { ...prev, label: depotName }
                            : prev
                    );
                }
                const detectedKey = detectPackageKey(perms);
                setActivePermissions(perms);
                setActivePackageKey(sub?.package_key || detectedKey);
                const resolvedMonthly =
                    sub?.monthly_price !== undefined
                        ? Number(sub.monthly_price)
                        : Number(sub?.yearly_price ?? 15000) / 12;
                setMonthlyPrice(Number.isFinite(resolvedMonthly) ? resolvedMonthly : 1250);
            })
            .catch(() => SweetAlert.error("Error", "Failed to load depot permissions."))
            .finally(() => setLoading(false));
    }, [selectedDepot?.value]);

    const activeSet = useMemo(() => new Set(activePermissions), [activePermissions]);

    const isFlowEnabled = (flow) =>
        flow.permissions.length > 0 && flow.permissions.some((p) => activeSet.has(p));

    const enabledFlowCount = FLOW_ITEMS.filter((f) => isFlowEnabled(f)).length;

    const activePackage =
        PACKAGES.find((p) => p.key === activePackageKey) || {
            name: isBn ? "কাস্টম" : "Custom",
            price: monthlyPrice,
        };

    const applyPackage = (pkg) => {
        const perms = FLOW_ITEMS.filter((f) => pkg.flowKeys.includes(f.key)).flatMap(
            (f) => f.permissions
        );
        setActivePermissions(Array.from(new Set(perms)));
        setActivePackageKey(pkg.key);
        setMonthlyPrice(pkg.price);
    };

    const toggleFlow = (flow) => {
        const currentlyOn = isFlowEnabled(flow);
        const set = new Set(activePermissions);
        flow.permissions.forEach((p) => {
            if (currentlyOn) set.delete(p);
            else set.add(p);
        });
        setActivePermissions(Array.from(set));
    };

    const getPackagePresetPerms = (pkgKey) => {
        const pkg = PACKAGES.find((p) => p.key === pkgKey);
        if (!pkg) return null;
        return new Set(
            FLOW_ITEMS.filter((f) => pkg.flowKeys.includes(f.key)).flatMap(
                (f) => f.permissions
            )
        );
    };

    const presetDiffCount = useMemo(() => {
        const preset = getPackagePresetPerms(activePackageKey);
        if (!preset) return 0;
        let diff = 0;
        ALL_PERMISSION_NAMES.forEach((p) => {
            if (preset.has(p) !== activeSet.has(p)) diff++;
        });
        return diff;
    }, [activePackageKey, activeSet]);

    const handleSave = async () => {
        if (!selectedDepot) return;
        const adminPassword = await SweetAlert.passwordPrompt(
            isBn ? "সুপার অ্যাডমিন পাসওয়ার্ড দিন" : "Super Admin Password",
            isBn
                ? "ডিপোর প্যাকেজ ও পারমিশন পরিবর্তনের জন্য আপনার বর্তমান পাসওয়ার্ড দিন।"
                : "Enter your Super Admin password to save depot permissions."
        );
        if (!adminPassword) return;

        setSaving(true);
        try {
            const safeMonthly = Math.max(0, Number(monthlyPrice) || 0);
            const res = await axios.post(
                `/api/depot-permissions/${selectedDepot.value}`,
                {
                    permissions: activePermissions,
                    package_key: activePackageKey,
                    monthly_price: safeMonthly,
                    yearly_price: Math.round(safeMonthly * 12 * 100) / 100,
                    admin_password: adminPassword,
                }
            );
            SweetAlert.toast(
                res.data?.message || (isBn ? "ডিপো পারমিশন সংরক্ষিত হয়েছে।" : "Depot permissions saved successfully."),
                "success"
            );
            navigate("/depot-management");
        } catch (error) {
            SweetAlert.error(
                isBn ? "ত্রুটি" : "Error",
                error.response?.data?.message || (isBn ? "সংরক্ষণ করতে ব্যর্থ হয়েছে।" : "Failed to save depot permissions.")
            );
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="p-3 sm:p-4 lg:p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
                <div>
                    <h2 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)] flex items-center gap-2">
                        <Building2 size={18} className="text-[var(--primary)]" />
                        {t("depot_permissions_title", "Depot Permissions")}
                        {selectedDepot?.label && (
                            <span className="text-sm font-medium text-[var(--primary)]">— {selectedDepot.label}</span>
                        )}
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {isBn
                            ? "প্রতিটি ডিপোর জন্য প্যাকেজ নির্বাচন করুন অথবা ১৪টি ফ্লো আলাদাভাবে চালু/বন্ধ করুন।"
                            : "Select a package or toggle any of the 14 flows on/off for this depot."}
                    </p>
                </div>
                <div className="flex items-center gap-2 w-fit">
                    <button
                        type="button"
                        onClick={() => navigate("/depot-management")}
                        className="h-9 px-3.5 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                        <ArrowLeft size={14} />
                        {isBn ? "ডিপো তালিকা" : "Depot List"}
                    </button>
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
            </div>

            {/* Depot Selector + Summary */}
            <div className="tvx-card !rounded-md !shadow-none p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                {!routeDepotId ? (
                    <div className="w-full sm:w-80">
                        <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
                            <Building2 size={13} className="text-[var(--primary)]" />
                            {isBn ? "ডিপো নির্ধারণ করুন" : "Select Depot"}
                        </label>
                        <Select
                            options={depots}
                            value={selectedDepot}
                            onChange={setSelectedDepot}
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            placeholder={isBn ? "ডিপো নির্ধারণ করুন..." : "Select Depot..."}
                            styles={customSelectStyles}
                        />
                    </div>
                ) : (
                    <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                        <Building2 size={15} className="text-[var(--primary)]" />
                        <span>{selectedDepot?.label || (isBn ? "লোড হচ্ছে..." : "Loading...")}</span>
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <span className="h-9 px-3 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)] inline-flex items-center gap-1 tabular-nums">
                        {isBn ? "চালু ফ্লো:" : "Active Flows:"}{" "}
                        <strong className="text-[var(--text-primary)]">{enabledFlowCount}</strong>/{FLOW_ITEMS.length}
                    </span>
                    {activePackageKey === "custom" && (
                        <div className="flex items-center gap-1.5 h-9 px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-xs">
                            <span className="text-[var(--text-secondary)]">৳/{isBn ? "মাস" : "mo"}</span>
                            <input
                                type="number"
                                min="0"
                                step="50"
                                value={monthlyPrice}
                                onChange={(e) => setMonthlyPrice(e.target.value)}
                                className="w-20 bg-transparent text-[var(--text-primary)] font-semibold tabular-nums focus:outline-none"
                                aria-label="Custom monthly price"
                            />
                        </div>
                    )}
                    <span
                        className="h-9 px-3 text-xs font-semibold rounded border inline-flex items-center tabular-nums"
                        style={{
                            backgroundColor: "var(--primary-soft)",
                            borderColor: "var(--primary)",
                            color: "var(--primary)",
                        }}
                    >
                        {activePackage.name} — ৳{Number(monthlyPrice).toLocaleString()}/{isBn ? "মাস" : "mo"} (৳{Math.round(Number(monthlyPrice) * 12).toLocaleString()}/{isBn ? "বছর" : "yr"})
                    </span>
                </div>
            </div>

            {/* Package Presets */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {PACKAGES.map((pkg) => {
                    const isActive = activePackageKey === pkg.key;
                    return (
                        <button
                            key={pkg.key}
                            type="button"
                            onClick={() => applyPackage(pkg)}
                            className="text-left p-3.5 rounded-lg border transition"
                            style={{
                                backgroundColor: isActive ? "var(--primary-soft)" : "var(--bg-card)",
                                borderColor: isActive ? "var(--primary)" : "var(--border)",
                            }}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-bold text-[var(--text-primary)]">{pkg.name}</span>
                                <span className="text-xs font-bold text-[var(--primary)] tabular-nums">
                                    ৳{pkg.price.toLocaleString()}/{isBn ? "মাস" : "mo"}
                                </span>
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                                {isBn ? pkg.subtitleBn : pkg.subtitle}
                            </div>
                        </button>
                    );
                })}
            </div>

            {/* 13 Flow Toggles */}
            {loading ? (
                <div className="tvx-card p-8 text-center text-sm text-[var(--text-muted)]">
                    {isBn ? "ডিপো পারমিশন লোড হচ্ছে..." : "Loading depot permissions..."}
                </div>
            ) : (
                <div className="tvx-card overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                            {isBn ? "সিস্টেম ফ্লোসমূহ (১৪টি)" : "System Flows (14)"}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                            {isBn
                                ? `মোট চালু পারমিশন: ${activeSet.size}/${ALL_PERMISSION_NAMES.length}`
                                : `Enabled permissions: ${activeSet.size}/${ALL_PERMISSION_NAMES.length}`}
                            {presetDiffCount > 0 && (
                                <span className="ml-2 px-1.5 py-0.5 rounded border border-[var(--primary)] text-[var(--primary)] font-semibold">
                                    {isBn ? `${presetDiffCount}টি কাস্টম লক` : `${presetDiffCount} custom`}
                                </span>
                            )}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 p-3">
                        {FLOW_ITEMS.map((flow, index) => {
                            const on = isFlowEnabled(flow);
                            const enabledInFlow = flow.permissions.filter((p) => activeSet.has(p)).length;
                            return (
                                <div
                                    key={flow.key}
                                    className="flex items-center justify-between gap-3 p-3 rounded-lg border transition"
                                    style={{
                                        backgroundColor: on ? "var(--primary-soft)" : "var(--bg-card)",
                                        borderColor: on ? "var(--primary)" : "var(--border)",
                                    }}
                                >
                                    <div className="min-w-0">
                                        <div className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate flex items-center gap-1.5">
                                            <span className="truncate">{index + 1}. {isBn ? flow.bn : flow.name}</span>
                                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-secondary)] tabular-nums shrink-0">
                                                {enabledInFlow}/{flow.permissions.length}
                                            </span>
                                        </div>
                                        <div className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                                            {isBn ? flow.descBn : flow.desc}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={on}
                                        onClick={() => toggleFlow(flow)}
                                        className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors"
                                        style={{
                                            backgroundColor: on ? "var(--primary)" : "var(--bg-subtle)",
                                            borderColor: on ? "var(--primary)" : "var(--border)",
                                        }}
                                        title={on ? (isBn ? "চালু আছে" : "ON") : (isBn ? "বন্ধ আছে" : "OFF")}
                                    >
                                        <span
                                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                                on ? "translate-x-5" : "translate-x-1"
                                            }`}
                                        />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Granular Depot Permissions Matrix (same matrix as Role Permissions) */}
            {!loading && (
                <div className="tvx-card !rounded-md !shadow-none p-3 sm:p-3.5">
                    <PermissionMatrix
                        activePermissions={activePermissions}
                        onChange={setActivePermissions}
                        title={
                            isBn
                                ? `ডিপো ভিত্তিক বিস্তারিত পারমিশন (${activeSet.size}/${ALL_PERMISSION_NAMES.length})`
                                : `Detailed Depot Permissions (${activeSet.size}/${ALL_PERMISSION_NAMES.length})`
                        }
                        subtitle={
                            isBn
                                ? "রোল পারমিশনের মতোই এই ডিপোর জন্য প্রতিটি আলাদা ফিচার চালু/বন্ধ করুন। কার্যকর অ্যাক্সেস = রোল পারমিশন ∩ ডিপো পারমিশন।"
                                : "Toggle individual features for this depot using the same controls as Role Permissions. Effective access = Role ∩ Depot."
                        }
                    />
                </div>
            )}
        </div>
    );
};

export default DepotPermissionsPage;
