import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import Select from "react-select";
import { ArrowRight, DollarSign, TrendingUp } from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const PricingReport = () => {
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const canViewPricing = hasPermission("reports.pricing");
    const canViewProfitMargin = hasPermission("reports.profit_margin");
    const isBn = lang === "bn";
    const roleId = parseInt(localStorage.getItem("role_id"));
    const authDepotId = localStorage.getItem("depot_id");

    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedDepotOption, setSelectedDepotOption] = useState(null);
    const [selectedDepot, setSelectedDepot] = useState(
        roleId !== 1 ? authDepotId : ""
    );
    const [selectedSupplierOption, setSelectedSupplierOption] = useState(null);
    const [selectedSupplierId, setSelectedSupplierId] = useState("");
    const [reportType, setReportType] = useState("");

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.8125rem",
            minHeight: "36px",
            height: "36px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        valueContainer: (base) => ({ ...base, height: "34px", padding: "0 8px" }),
        indicatorsContainer: (base) => ({ ...base, height: "34px" }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)", margin: 0, padding: 0 }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menuPortal: (base) => ({ ...base, zIndex: 9999 }),
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.8125rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "var(--bg-card)",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    const getAuthConfig = () => {
        const token = localStorage.getItem("token");
        return { headers: { Authorization: `Bearer ${token}` } };
    };

    useEffect(() => {
        const fetchDepots = async () => {
            if (roleId === 1 && depots.length === 0) {
                try {
                    const config = getAuthConfig();
                    const depotRes = await axios.get("/api/depot-list", config);
                    setDepots(
                        depotRes.data.map((d) => ({ value: d.id, label: d.name }))
                    );
                } catch (error) {
                    console.error("Failed to load depots:", error);
                }
            }
        };
        fetchDepots();
    }, [roleId]);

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
                const config = getAuthConfig();
                const supplierRes = await axios.get(
                    `/api/supplier-list?depot_id=${selectedDepot}`,
                    config
                );
                setSuppliers(supplierRes.data);
            } catch (error) {
                console.error("Failed to load suppliers:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchSuppliers();
    }, [selectedDepot]);

    const supplierOptions = useMemo(() => {
        return suppliers.map((s) => ({
            value: s.id,
            label: s.company_name || s.name,
        }));
    }, [suppliers]);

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

        const token = localStorage.getItem("token");
        const params = new URLSearchParams({
            depot: selectedDepot,
            token: token,
            type: reportType,
            lang: isBn ? "bn" : "en",
        });
        if (selectedSupplierId) {
            params.append("supplier", selectedSupplierId);
        }
        const url = `/api/reports/product-stock?${params.toString()}`;
        window.open(url, "_blank");
    };

    return (
        <div className="p-1 space-y-3">
            <div className="flex items-center gap-2">
                <DollarSign className="text-[var(--primary)]" size={16} />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {t("pricing_profit_margin_reports", "Pricing & Profit Margin Reports")}
                </h2>
            </div>

            <div className="space-y-3">
                {roleId === 1 && (
                    <div>
                        <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1">
                            {t("select_depot", "Select Depot")}
                        </label>
                        <Select
                            options={depots}
                            value={selectedDepotOption}
                            onChange={(option) => {
                                setSelectedDepotOption(option);
                                setSelectedDepot(option ? option.value : "");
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
                        className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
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

                <button
                    onClick={handleViewReport}
                    disabled={!selectedDepot || !reportType}
                    className="w-full h-9 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-none"
                >
                    {t("view_report", "View Report")} <ArrowRight size={15} />
                </button>

                <div className="text-xs text-[var(--text-muted)]">
                    {isBn
                        ? "বিঃদ্রঃ: এই রিপোর্টগুলো নির্ধারিত সাপ্লায়ারের পণ্যের মূল্য ও লাভের মার্জিন দেখায়।"
                        : "Note: These reports show product prices and profit margins based on the selected supplier."}
                </div>
            </div>
        </div>
    );
};

export default PricingReport;