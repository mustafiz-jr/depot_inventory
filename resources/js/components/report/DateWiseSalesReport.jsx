import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import Select from "react-select";
import { Calendar, FileText, Eye, Package } from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const DateWiseSalesReport = ({ selectedDepot }) => {
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const storageDepotId = localStorage.getItem("depot_id") || "";
    const isSuperAdmin = userRole === "super-admin" || localStorage.getItem("role_id") === "1";

    const reportOptions = useMemo(
        () => [
            { value: "product_wise", label: lang === "bn" ? "প্রোডাক্ট ভিত্তিক" : "Product Wise", permission: "reports.date_wise_sales" },
            { value: "invoice_wise", label: lang === "bn" ? "ইনভয়েস ভিত্তিক" : "Invoice Wise", permission: "reports.invoice_wise_sales" },
        ].filter((opt) => hasPermission(opt.permission)),
        [lang, hasPermission]
    );

    const [reportType, setReportType] = useState("product_wise");
    const [products, setProducts] = useState([]);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loadingProducts, setLoadingProducts] = useState(false);
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    useEffect(() => {
        if (reportOptions.length > 0 && !reportOptions.some((opt) => opt.value === reportType)) {
            setReportType(reportOptions[0].value);
        }
    }, [reportOptions, reportType]);

    useEffect(() => {
        if (reportType !== "product_wise") return;

        const effectiveDepotId = isSuperAdmin ? selectedDepot : storageDepotId;
        setSelectedProduct(null);
        setLoadingProducts(true);

        const params = effectiveDepotId ? { depot_id: effectiveDepotId } : {};
        axios
            .get("/api/product-list", { params })
            .then((res) => {
                const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
                const filtered = effectiveDepotId
                    ? list.filter((p) => String(p.depot_id) === String(effectiveDepotId))
                    : list;
                setProducts(
                    filtered.map((p) => ({
                        value: p.id,
                        label: p.code ? `${p.name} (${p.code})` : p.name,
                    }))
                );
            })
            .catch((err) => {
                console.error("Failed to fetch products for report:", err);
                setProducts([]);
            })
            .finally(() => setLoadingProducts(false));
    }, [reportType, selectedDepot, isSuperAdmin, storageDepotId]);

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
        menuPortal: (base) => ({
            ...base,
            zIndex: 9999,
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

    const generateReport = (e) => {
        e.preventDefault();
        if (!reportType) {
            SweetAlert.error("Incomplete", "Please select a report type.");
            return;
        }
        if (!startDate || !endDate) {
            SweetAlert.error("Incomplete", "Please select start date and end date.");
            return;
        }
        if (endDate < startDate) {
            SweetAlert.error("Invalid Date", "End date must be on or after start date.");
            return;
        }

        const depotParam = selectedDepot ? `&depot_id=${selectedDepot}` : "";
        const productParam =
            reportType === "product_wise" && selectedProduct?.value
                ? `&product_id=${selectedProduct.value}`
                : "";
        const endpoint =
            reportType === "invoice_wise"
                ? "/api/date-invoice-wise-sales-report"
                : "/api/date-wise-product-sales-report";

        const url = `${endpoint}?start_date=${startDate}&end_date=${endDate}${depotParam}${productParam}`;
        window.open(url, "_blank");
    };

    return (
        <form onSubmit={generateReport} className="tvx-card overflow-hidden">
            <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center gap-1.5">
                <FileText size={13} className="text-[var(--primary)]" />
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    {t("date_wise_sales_report", "Date Wise Sales Report")}
                </span>
            </div>

            <div className="p-3 sm:p-3.5 space-y-3">
                <div>
                    <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1.5">
                        {t("report_type", "Report Type")}
                    </label>
                    <div className="neu-tab-track grid grid-cols-1 min-[340px]:grid-cols-2 gap-1 p-1 rounded-xl">
                        {reportOptions.map((opt) => {
                            const active = reportType === opt.value;
                            return (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => setReportType(opt.value)}
                                    className={`neu-tab-btn min-h-[38px] sm:min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center transition cursor-pointer ${
                                        active ? "neu-tab-btn--active" : ""
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {reportType === "product_wise" && (
                    <div>
                        <label className="text-[13px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1">
                            <Package size={13} className="text-[var(--primary)]" />
                            {lang === "bn"
                                ? "প্রোডাক্ট নির্ধারণ করুন (ঐচ্ছিক — সবগুলোর জন্য ফাঁকা রাখুন)"
                                : "Select Product (Optional — leave blank for all)"}
                        </label>
                        <Select
                            options={products}
                            value={selectedProduct}
                            onChange={setSelectedProduct}
                            isLoading={loadingProducts}
                            isClearable
                            isSearchable
                            placeholder={
                                lang === "bn"
                                    ? "সকল প্রোডাক্ট (অথবা নির্দিষ্ট প্রোডাক্ট নির্ধারণ করুন)..."
                                    : "All products (or search specific product)..."
                            }
                            classNamePrefix="react-select"
                            styles={customSelectStyles}
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                        />
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="text-[13px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1">
                            <Calendar size={13} className="text-[var(--primary)]" />
                            {t("start_date", "Start Date")}
                        </label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            required
                            className="w-full h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
                        />
                    </div>
                    <div>
                        <label className="text-[13px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1">
                            <Calendar size={13} className="text-[var(--primary)]" />
                            {t("end_date", "End Date")}
                        </label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            required
                            className="w-full h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
                        />
                    </div>
                </div>
            </div>

            <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex justify-end">
                <button
                    type="submit"
                    className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                    <Eye size={14} /> {t("view_report", "View Report")}
                </button>
            </div>
        </form>
    );
};

export default DateWiseSalesReport;
