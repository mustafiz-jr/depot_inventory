import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import Select from "react-select";
import { ArrowRight, DollarSign, Lock } from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import { openPdfInNewTab } from "../../utils/openPdf";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const PricingReport = ({ externalDepot = undefined, requirePassword = true }) => {
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const canViewPricing = hasPermission("reports.pricing");
    const canViewProfitMargin = hasPermission("reports.profit_margin");
    const isBn = lang === "bn";
    const roleId = parseInt(localStorage.getItem("role_id"), 10);
    const authDepotId = localStorage.getItem("depot_id") || "";

    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [verifying, setVerifying] = useState(false);
    const [selectedDepotOption, setSelectedDepotOption] = useState(null);
    const [internalDepot, setInternalDepot] = useState(roleId !== 1 ? authDepotId : "");
    const selectedDepot = roleId !== 1
        ? authDepotId
        : (externalDepot !== undefined ? (externalDepot || "") : internalDepot);
    const [selectedSupplierOption, setSelectedSupplierOption] = useState(null);
    const [selectedSupplierId, setSelectedSupplierId] = useState("");
    const [reportType, setReportType] = useState("");

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            borderColor: state.isFocused ? "color-mix(in srgb, var(--primary) 55%, transparent)" : "var(--neu-bevel, var(--border))",
            borderRadius: "12px",
            fontSize: "0.85rem",
            minHeight: "40px",
            height: "40px",
            boxShadow: state.isFocused ? "var(--neu-inset-sm), 0 0 0 3px color-mix(in srgb, var(--primary) 18%, transparent)" : "var(--neu-inset-sm)",
            "&:hover": { borderColor: "color-mix(in srgb, var(--primary) 45%, transparent)" },
        }),
        valueContainer: (base) => ({ ...base, height: "38px", padding: "0 10px" }),
        indicatorsContainer: (base) => ({ ...base, height: "38px" }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)", margin: 0, padding: 0 }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            border: "1px solid var(--neu-bevel, var(--border))",
            borderRadius: "14px",
            padding: "4px",
            boxShadow: "var(--neu-shadow-lg)",
            overflow: "hidden",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.85rem",
            borderRadius: "9px",
            margin: "2px 0",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "color-mix(in srgb, var(--primary) 12%, var(--neu-surface, var(--bg-card)))"
                    : "transparent",
            color: state.isSelected ? "#ffffff" : state.isFocused ? "var(--primary)" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    const getAuthConfig = () => {
        const token = localStorage.getItem("token");
        return { headers: { Authorization: `Bearer ${token}` } };
    };

    useEffect(() => {
        if (externalDepot !== undefined) return;
        const fetchDepots = async () => {
            if (roleId === 1 && depots.length === 0) {
                try {
                    const depotRes = await axios.get("/api/depot-list", getAuthConfig());
                    setDepots((depotRes.data || []).map((d) => ({ value: d.id, label: d.name })));
                } catch (error) {
                    console.error("Failed to load depots:", error);
                }
            }
        };
        fetchDepots();
    }, [roleId, externalDepot]);

    useEffect(() => {
        const fetchSuppliers = async () => {
            if (!selectedDepot) {
                setSuppliers([]);
                setSelectedSupplierOption(null);
                setSelectedSupplierId("");
                return;
            }
            setIsLoading(true);
            try {
                const supplierRes = await axios.get(
                    `/api/supplier-list?depot_id=${selectedDepot}`,
                    getAuthConfig()
                );
                setSuppliers(Array.isArray(supplierRes.data) ? supplierRes.data : []);
            } catch (error) {
                console.error("Failed to load suppliers:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchSuppliers();
    }, [selectedDepot]);

    const supplierOptions = useMemo(
        () => suppliers.map((s) => ({ value: s.id, label: s.company_name || s.name })),
        [suppliers]
    );

    const reportOptions = useMemo(() => {
        const opts = [];
        if (canViewPricing) {
            opts.push(
                { value: "buy-price", label: isBn ? "ক্রয় মূল্যের তালিকা" : "Purchase Price List" },
                { value: "sale-price", label: isBn ? "বিক্রয় মূল্যের তালিকা" : "Selling Price List" },
                { value: "master-price-list", label: isBn ? "মাস্টার মূল্যের তালিকা" : "Master Price List" }
            );
        }
        if (canViewProfitMargin) {
            opts.push({ value: "profit-margin", label: isBn ? "লাভের মার্জিন" : "Profit Margin" });
        }
        return opts;
    }, [canViewPricing, canViewProfitMargin, isBn]);

    useEffect(() => {
        if (reportType && !reportOptions.some((o) => o.value === reportType)) {
            setReportType("");
        }
    }, [reportOptions, reportType]);

    const verifyPassword = async () => {
        const password = await SweetAlert.passwordPrompt(
            isBn ? "পাসওয়ার্ড যাচাই" : "Protected Report",
            isBn
                ? "মূল্য ও লাভের মার্জিন দেখতে আপনার অ্যাকাউন্ট পাসওয়ার্ড দিন।"
                : "Enter your account password to view pricing & profit margin reports."
        );
        if (password === undefined) return false;
        setVerifying(true);
        try {
            const res = await axios.post("/api/checkPass", { password });
            if (res.data?.success) return true;
            SweetAlert.toast(res.data?.message || (isBn ? "পাসওয়ার্ড মেলেনি!" : "Password mismatched!"), "error");
            return false;
        } catch (error) {
            SweetAlert.toast(error.response?.data?.message || (isBn ? "পাসওয়ার্ড যাচাই ব্যর্থ হয়েছে।" : "Password verification failed."), "error");
            return false;
        } finally {
            setVerifying(false);
        }
    };

    const handleViewReport = async () => {
        if (!selectedDepot) {
            SweetAlert.warning(
                isBn ? "ডিপো নির্বাচন করুন" : "Select Depot",
                isBn ? "প্রথমে একটি ডিপো নির্বাচন করুন।" : "Please select a depot first."
            );
            return;
        }
        if (!reportType) {
            SweetAlert.warning(
                isBn ? "রিপোর্টের ধরন নির্বাচন করুন" : "Select Report Type",
                isBn ? "একটি রিপোর্টের ধরন নির্বাচন করুন।" : "Please select a report type."
            );
            return;
        }

        if (requirePassword) {
            const ok = await verifyPassword();
            if (!ok) return;
        }

        const params = new URLSearchParams({
            depot: selectedDepot,
            type: reportType,
            lang: isBn ? "bn" : "en",
        });
        if (selectedSupplierId) {
            params.append("supplier", selectedSupplierId);
        }
        await openPdfInNewTab(`/api/reports/product-stock?${params.toString()}`, {
            isBn,
            title: reportType,
        });
    };

    return (
        <div className="tvx-card overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--neu-bevel)] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <DollarSign className="text-[var(--primary)] shrink-0" size={15} />
                    <h2 className="text-xs font-bold text-[var(--text-secondary)] truncate">
                        {t("pricing_profit_margin_reports", "Pricing & Profit Margin Reports")}
                    </h2>
                </div>
                {requirePassword && (
                    <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0"
                        style={{
                            backgroundColor: "var(--warning-bg)",
                            color: "var(--warning)",
                            boxShadow: "var(--neu-shadow-xs)",
                        }}
                    >
                        <Lock size={11} /> {isBn ? "সুরক্ষিত" : "Protected"}
                    </span>
                )}
            </div>

            <div className="p-3 sm:p-3.5 space-y-3">
                {roleId === 1 && externalDepot === undefined && (
                    <div>
                        <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                            {t("select_depot", "Select Depot")}
                        </label>
                        <Select
                            options={depots}
                            value={selectedDepotOption}
                            onChange={(option) => {
                                setSelectedDepotOption(option);
                                setInternalDepot(option ? option.value : "");
                                setSelectedSupplierOption(null);
                                setSelectedSupplierId("");
                                setReportType("");
                            }}
                            isLoading={isLoading}
                            placeholder={isBn ? "ডিপো নির্ধারণ করুন..." : "Select a Depot..."}
                            isClearable
                            classNamePrefix="react-select"
                            styles={customSelectStyles}
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                        />
                    </div>
                )}

                <div>
                    <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                        {t("select_supplier", "Select Supplier")}{" "}
                        <span className="text-[11px] font-normal text-[var(--text-muted)]">
                            ({isBn ? "ঐচ্ছিক — খালি রাখলে সব সাপ্লায়ার" : "Optional — leave blank for all"})
                        </span>
                    </label>
                    <Select
                        options={supplierOptions}
                        value={selectedSupplierOption}
                        onChange={(option) => {
                            setSelectedSupplierOption(option);
                            setSelectedSupplierId(option ? option.value : "");
                        }}
                        placeholder={
                            selectedDepot
                                ? (isBn ? "সকল সাপ্লায়ার (অথবা একজন বাছুন)..." : "All Suppliers (or choose one)...")
                                : (isBn ? "প্রথমে ডিপো নির্ধারণ করুন..." : "Select Depot First")
                        }
                        isClearable
                        isDisabled={!selectedDepot || supplierOptions.length === 0}
                        classNamePrefix="react-select"
                        styles={customSelectStyles}
                        menuPortalTarget={document.body}
                        menuPosition="fixed"
                    />
                </div>

                <div>
                    <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                        {t("report_type", "Report Type")}
                    </label>
                    <select
                        className="w-full h-10 px-3 rounded-xl text-[var(--text-primary)] text-sm focus:outline-none"
                        value={reportType}
                        onChange={(e) => setReportType(e.target.value)}
                    >
                        <option value="">{isBn ? "--- রিপোর্ট নির্ধারণ করুন ---" : "--- Choose Report ---"}</option>
                        {reportOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </div>

                <p className="text-[11px] text-[var(--text-muted)]">
                    {isBn
                        ? "বিঃদ্রঃ: এই রিপোর্টগুলো নির্ধারিত সাপ্লায়ারের পণ্যের মূল্য ও লাভের মার্জিন দেখায়।"
                        : "Note: Shows product purchase/sale prices and profit margins by supplier."}
                </p>
            </div>

            <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)] border-t border-[var(--neu-bevel)] flex justify-end">
                <button
                    type="button"
                    onClick={handleViewReport}
                    disabled={!selectedDepot || !reportType || verifying}
                    className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                    {requirePassword && <Lock size={13} />}
                    {verifying ? (isBn ? "যাচাই হচ্ছে..." : "Verifying...") : t("view_report", "View Report")}
                    {!verifying && <ArrowRight size={14} />}
                </button>
            </div>
        </div>
    );
};

export default PricingReport;
