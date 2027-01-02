import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import {
    TrendingUp,
    UserCircle,
    ArrowRight,
    Package,
    ArrowLeft,
} from "lucide-react";
import Select from "react-select";
import Input from "../form/Input";
import SweetAlert from "../form/SweetAlert";
import { openPdfInNewTab } from "../../utils/openPdf";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const ProductReportSelection = ({ section = "all", externalDepot = undefined }) => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const isBn = lang === "bn";
    const isEmbedded = section !== "all";

    const roleId = parseInt(localStorage.getItem("role_id"), 10);
    const authDepotId = localStorage.getItem("depot_id") || "";

    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [allProducts, setAllProducts] = useState([]);

    const [selectedDepotOption, setSelectedDepotOption] = useState(null);
    const [internalDepot, setInternalDepot] = useState(
        roleId !== 1 ? authDepotId : "",
    );
    const selectedDepot = roleId !== 1
        ? authDepotId
        : (externalDepot !== undefined ? (externalDepot || "") : internalDepot);

    const [selectedProductOption, setSelectedProductOption] = useState(null);
    const [selectedProductId, setSelectedProductId] = useState("");
    const [productReportType, setProductReportType] = useState("");
    const [productStartDate, setProductStartDate] = useState("");
    const [productEndDate, setProductEndDate] = useState("");

    const [selectedSupplierOption, setSelectedSupplierOption] = useState(null);
    const [selectedSupplierId, setSelectedSupplierId] = useState("");
    const [supplierReportType, setSupplierReportType] = useState("");
    const [supplierStartDate, setSupplierStartDate] = useState("");
    const [supplierEndDate, setSupplierEndDate] = useState("");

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

    const filteredProductOptions = useMemo(() => {
        let filtered = [...allProducts];
        if (selectedDepot) {
            filtered = filtered.filter(p => p.depot_id == selectedDepot);
        }
        return filtered.map(p => ({
            value: p.id,
            label: `${p.name} (${p.code})`,
        }));
    }, [allProducts, selectedDepot]);

    const supplierOptions = useMemo(() => {
        return suppliers.map(s => ({
            value: s.id,
            label: s.company_name || s.name,
        }));
    }, [suppliers]);

    const isProductDateRequired = () => {
        const dateRequiredReports = ["product-movement", "bonus-tracking", "damage-return", "performance"];
        return dateRequiredReports.includes(productReportType);
    };

    const isSupplierDateRequired = () => {
        const dateRequiredReports = ["performance"];
        return dateRequiredReports.includes(supplierReportType);
    };

    const getAuthConfig = () => {
        const token = localStorage.getItem("token");
        return { headers: { Authorization: `Bearer ${token}` } };
    };

    useEffect(() => {
        if (externalDepot !== undefined) return;
        const fetchDepots = async () => {
            if (roleId === 1) {
                try {
                    const res = await axios.get("/api/depot-list", getAuthConfig());
                    setDepots((res.data || []).map(d => ({ value: d.id, label: d.name })));
                } catch (error) {
                    console.error("Depot fetch error:", error);
                }
            }
        };
        fetchDepots();
    }, [roleId, externalDepot]);

    useEffect(() => {
        const fetchSuppliers = async () => {
            if (!selectedDepot) {
                setSuppliers([]);
                return;
            }
            setIsLoading(true);
            try {
                const res = await axios.get(`/api/supplier-list?depot_id=${selectedDepot}`, getAuthConfig());
                setSuppliers(res.data);
            } catch (error) {
                console.error("Supplier fetch error:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchSuppliers();
    }, [selectedDepot]);

    useEffect(() => {
        const fetchProducts = async () => {
            try {
                const res = await axios.get("/api/product-list", getAuthConfig());
                setAllProducts(res.data);
            } catch (error) {
                console.error("Product fetch error:", error);
            }
        };
        fetchProducts();
    }, []);

    useEffect(() => {
        setSelectedProductOption(null);
        setSelectedProductId("");
        setProductReportType("");
        setProductStartDate("");
        setProductEndDate("");
        setSelectedSupplierOption(null);
        setSelectedSupplierId("");
        setSupplierReportType("");
        setSupplierStartDate("");
        setSupplierEndDate("");
    }, [selectedDepot]);

    const handleProductWiseReport = async () => {
        if (!selectedDepot) return SweetAlert.error(isBn ? "প্রথমে একটি ডিপো নির্বাচন করুন!" : "Please select a Depot first!");
        if (!selectedProductId) return SweetAlert.error(isBn ? "একটি প্রোডাক্ট নির্বাচন করুন!" : "Please select a product!");
        if (!productReportType) return SweetAlert.error(isBn ? "একটি রিপোর্টের ধরন নির্বাচন করুন!" : "Please select a report type!");

        if (productReportType === "performance" && (!productStartDate || !productEndDate)) {
            return SweetAlert.warning(
                isBn ? "তারিখ প্রয়োজন" : "Dates Required",
                isBn
                    ? "প্রোডাক্ট পারফরম্যান্স রিপোর্টের জন্য শুরুর ও শেষের তারিখ নির্বাচন করুন।"
                    : "Please select both Start Date and End Date for the Product Performance Report."
            );
        }
        if (productStartDate && productEndDate && productStartDate > productEndDate) {
            return SweetAlert.warning(
                isBn ? "ভুল তারিখ সীমা" : "Invalid Date Range",
                isBn ? "শুরুর তারিখ শেষের তারিখের পরে হতে পারবে না।" : "Start Date cannot be after End Date."
            );
        }

        const paramObj = {
            depot: selectedDepot,
            product_id: selectedProductId,
            lang: isBn ? "bn" : "en",
        };
        if (productStartDate) paramObj.start_date = productStartDate;
        if (productEndDate) paramObj.end_date = productEndDate;

        const params = new URLSearchParams(paramObj);

        let url = "";
        const reportKey = productReportType;

        if (reportKey === "product-movement") {
            url = `/api/reports/product-movement?${params.toString()}`;
        } else if (reportKey === "bonus-tracking") {
            url = `/api/reports/bonus-tracking?${params.toString()}`;
        } else if (reportKey === "damage-return") {
            url = `/api/reports/damage-tracking?${params.toString()}`;
        } else if (reportKey === "performance") {
            params.append("performance_type", "product_wise");
            url = `/api/reports/product-performance?${params.toString()}`;
        } else {
            return SweetAlert.error(isBn ? "অবৈধ রিপোর্ট ধরন" : "Invalid report type");
        }

        await openPdfInNewTab(url, { isBn, title: reportKey });
    };

    const handleSupplierWiseReport = async () => {
        if (!selectedDepot) return SweetAlert.error(isBn ? "প্রথমে একটি ডিপো নির্বাচন করুন!" : "Please select a Depot first!");
        if (!supplierReportType) return SweetAlert.error(isBn ? "একটি রিপোর্টের ধরন নির্বাচন করুন!" : "Please select a report type!");

        if (supplierReportType === "performance" && !selectedSupplierId) {
            return SweetAlert.error(isBn ? "পারফরম্যান্স রিপোর্টের জন্য সাপ্লায়ার নির্বাচন করুন!" : "Supplier is required for Performance Report!");
        }
        if (supplierReportType === "performance" && (!supplierStartDate || !supplierEndDate)) {
            return SweetAlert.warning(
                isBn ? "তারিখ প্রয়োজন" : "Dates Required",
                isBn
                    ? "সাপ্লায়ার পারফরম্যান্স রিপোর্টের জন্য শুরুর ও শেষের তারিখ নির্বাচন করুন।"
                    : "Please select both Start Date and End Date for the Supplier Performance Report."
            );
        }
        if (supplierStartDate && supplierEndDate && supplierStartDate > supplierEndDate) {
            return SweetAlert.warning(
                isBn ? "ভুল তারিখ সীমা" : "Invalid Date Range",
                isBn ? "শুরুর তারিখ শেষের তারিখের পরে হতে পারবে না।" : "Start Date cannot be after End Date."
            );
        }

        const baseParams = {
            depot: selectedDepot,
            lang: isBn ? "bn" : "en",
        };

        if (selectedSupplierId) baseParams.supplier = selectedSupplierId;
        if (supplierStartDate) baseParams.start_date = supplierStartDate;
        if (supplierEndDate) baseParams.end_date = supplierEndDate;

        const params = new URLSearchParams(baseParams);
        let url = "";

        switch (supplierReportType) {
            case "stock-summary":
            case "low-stock":
            case "non-moving":
            case "stock-price-list":
            case "out-of-stock":
                url = `/api/reports/product-stock?type=${supplierReportType}&${params.toString()}`;
                break;
            case "performance":
                params.append("performance_type", "supplier_wise");
                params.append("supplier_id", selectedSupplierId);
                url = `/api/reports/product-performance?${params.toString()}`;
                break;
            default:
                return SweetAlert.error("Invalid report type");
        }

        await openPdfInNewTab(url, { isBn, title: supplierReportType });
    };

    const productReportOptions = useMemo(
        () => [
            { value: "product-movement", label: isBn ? "প্রোডাক্ট মুভমেন্ট রিপোর্ট (সেল/ক্রয়/রিটার্ন)" : "Product Movement Report (Sale/Purchase/Return)", permission: "products.report_movement" },
            { value: "bonus-tracking", label: isBn ? "বোনাস ট্র্যাকিং রিপোর্ট (সেল/ক্রয়)" : "Bonus Tracking Report (Sale/Purchase)", permission: "products.report_bonus" },
            { value: "damage-return", label: isBn ? "ড্যামেজ/রিটার্ন ট্র্যাকিং রিপোর্ট" : "Damage/Return Tracking Report", permission: "products.report_damage" },
            { value: "performance", label: isBn ? "প্রোডাক্ট পারফরম্যান্স রিপোর্ট" : "Product Performance Report", permission: "products.report_performance" },
        ].filter((opt) => hasPermission(opt.permission)),
        [isBn, hasPermission]
    );

    const supplierReportOptions = useMemo(() => {
        const all = [
            { value: "stock-summary", label: isBn ? "বর্তমান স্টক সারসংক্ষেপ" : "Current Stock Summary", permission: "products.report_stock", kind: "stock" },
            { value: "low-stock", label: isBn ? "কম স্টক (Low Stock)" : "Low Stock", permission: "products.report_stock", kind: "stock" },
            { value: "non-moving", label: isBn ? "অব্যবহৃত / নন-মুভিং আইটেম" : "Non Moving Items", permission: "products.report_stock", kind: "stock" },
            { value: "stock-price-list", label: isBn ? "মূল্যসহ স্টক তালিকা" : "Stock With Price", permission: "products.report_stock", kind: "stock" },
            { value: "out-of-stock", label: isBn ? "স্টক শেষ (Out Of Stock)" : "Out Of Stock", permission: "products.report_stock", kind: "stock" },
            { value: "performance", label: isBn ? "সাপ্লায়ার পারফরম্যান্স রিপোর্ট" : "Supplier Performance Report", permission: "products.report_performance", kind: "supplier_perf" },
        ];
        return all
            .filter((opt) => hasPermission(opt.permission))
            .filter((opt) => {
                if (section === "product_all") return opt.kind === "stock";
                if (section === "supplier_perf") return opt.kind === "supplier_perf";
                return true;
            });
    }, [isBn, hasPermission, section]);

    const showLeftCard = (section === "all" || section === "product_all") && productReportOptions.length > 0;
    const showRightCard = supplierReportOptions.length > 0;

    if (isEmbedded && !showLeftCard && !showRightCard) {
        return null;
    }

    return (
        <div className={isEmbedded ? "w-full space-y-3" : "w-full p-2.5 sm:p-3 space-y-3"}>
            {/* HEADER */}
            {!isEmbedded && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-[var(--neu-bevel)]">
                <div className="flex items-center gap-2.5">
                    <div
                        className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    >
                        <TrendingUp size={18} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                            {t("product_report_panel", "Product Report Control Panel")}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("product_report_panel_sub", "Generate single product-wise or supplier-wise stock, movement, and performance reports.")}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {roleId === 1 && externalDepot === undefined && (
                        <div className="w-full sm:w-56">
                            <Select
                                options={depots}
                                value={selectedDepotOption}
                                onChange={(option) => {
                                    setSelectedDepotOption(option);
                                    setInternalDepot(option ? option.value : "");
                                }}
                                isLoading={isLoading}
                                placeholder={isBn ? "ডিপো অনুযায়ী ফিল্টার..." : "Filter by depot..."}
                                isClearable
                                classNamePrefix="react-select"
                                styles={customSelectStyles}
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                            />
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="h-9 px-3 rounded-xl neu-btn text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                    >
                        <ArrowLeft size={14} /> {t("back", isBn ? "ফিরে যান" : "Back")}
                    </button>
                </div>
            </div>
            )}

            <div className={`grid grid-cols-1 ${showLeftCard && showRightCard ? "lg:grid-cols-2" : ""} gap-3.5 items-start`}>
                {/* SINGLE PRODUCT WISE REPORTS */}
                {showLeftCard && (
                <div className="tvx-card overflow-hidden">
                    <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center gap-1.5">
                        <Package size={13} className="text-[var(--primary)]" />
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                            {t("single_product_reports", "Single Product Wise Reports")}
                        </span>
                    </div>

                    <div className="p-3 sm:p-3.5 space-y-3">
                        <div>
                            <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                {isBn ? "প্রোডাক্ট নির্ধারণ করুন" : "Select Product"}
                            </label>
                            <Select
                                options={filteredProductOptions}
                                value={selectedProductOption}
                                onChange={(option) => {
                                    setSelectedProductOption(option);
                                    setSelectedProductId(option ? option.value : "");
                                }}
                                placeholder={
                                    selectedDepot
                                        ? (isBn ? "প্রোডাক্ট সার্চ করুন..." : "Search product...")
                                        : (isBn ? "প্রথমে ডিপো নির্ধারণ করুন..." : "Select depot first...")
                                }
                                isClearable
                                isDisabled={!selectedDepot || filteredProductOptions.length === 0}
                                classNamePrefix="react-select"
                                styles={customSelectStyles}
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                            />
                        </div>

                        <div>
                            <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                {isBn ? "রিপোর্টের ধরন নির্ধারণ করুন" : "Select Report Type"}
                            </label>
                            <select
                                className="w-full h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                value={productReportType}
                                onChange={(e) => setProductReportType(e.target.value)}
                            >
                                <option value="">{isBn ? "--- রিপোর্ট নির্ধারণ করুন ---" : "--- Choose Report ---"}</option>
                                {productReportOptions.map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </select>
                        </div>

                        {isProductDateRequired() && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                        {t("start_date", "Start Date")}
                                    </label>
                                    <input
                                        type="date"
                                        value={productStartDate}
                                        onChange={(e) => setProductStartDate(e.target.value)}
                                        required
                                        className="w-full h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                    />
                                </div>
                                <div>
                                    <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                        {t("end_date", "End Date")}
                                    </label>
                                    <input
                                        type="date"
                                        value={productEndDate}
                                        onChange={(e) => setProductEndDate(e.target.value)}
                                        required
                                        className="w-full h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex justify-end">
                        <button
                            type="button"
                            onClick={handleProductWiseReport}
                            disabled={!selectedProductId || !productReportType || !selectedDepot}
                            className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                            {t("view_product_report", "View Product Report")} <ArrowRight size={14} />
                        </button>
                    </div>
                </div>
                )}

                {/* SUPPLIER / STOCK REPORTS */}
                {showRightCard && (
                <div className="tvx-card overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--neu-bevel)] flex items-center gap-1.5">
                        <UserCircle size={14} className="text-[var(--primary)]" />
                        <span className="text-xs font-bold text-[var(--text-secondary)]">
                            {section === "product_all"
                                ? (isBn ? "স্টক রিপোর্টসমূহ" : "Stock Reports")
                                : section === "supplier_perf"
                                    ? (isBn ? "সাপ্লায়ার পারফরম্যান্স রিপোর্ট" : "Supplier Performance Report")
                                    : t("supplier_wise_reports", "Supplier Wise Reports")}
                        </span>
                    </div>

                    <div className="p-3 sm:p-3.5 space-y-3">
                        <div>
                            <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                {isBn ? "সাপ্লায়ার নির্ধারণ করুন" : "Select Supplier"}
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
                                        ? (isBn ? "সাপ্লায়ার নির্ধারণ করুন..." : "Select supplier...")
                                        : (isBn ? "প্রথমে ডিপো নির্ধারণ করুন..." : "Select depot first...")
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
                            <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                {isBn ? "রিপোর্টের ধরন নির্ধারণ করুন" : "Select Report Type"}
                            </label>
                            <select
                                className="w-full h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                value={supplierReportType}
                                onChange={(e) => setSupplierReportType(e.target.value)}
                            >
                                <option value="">{isBn ? "--- রিপোর্ট নির্ধারণ করুন ---" : "--- Choose Report ---"}</option>
                                {supplierReportOptions.map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </select>
                        </div>

                        {isSupplierDateRequired() && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                        {t("start_date", "Start Date")}
                                    </label>
                                    <input
                                        type="date"
                                        value={supplierStartDate}
                                        onChange={(e) => setSupplierStartDate(e.target.value)}
                                        required
                                        className="w-full h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                    />
                                </div>
                                <div>
                                    <label className="text-[13px] font-medium text-[var(--text-secondary)] block mb-1">
                                        {t("end_date", "End Date")}
                                    </label>
                                    <input
                                        type="date"
                                        value={supplierEndDate}
                                        onChange={(e) => setSupplierEndDate(e.target.value)}
                                        required
                                        className="w-full h-[36px] px-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border)] flex justify-end">
                        <button
                            type="button"
                            onClick={handleSupplierWiseReport}
                            disabled={!supplierReportType || !selectedDepot}
                            className="h-9 px-4 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                            {t("view_supplier_report", "View Supplier Report")} <ArrowRight size={14} />
                        </button>
                    </div>
                </div>
                )}
            </div>

            {!isEmbedded && (
            <div className="text-xs text-center text-[var(--text-muted)] pt-1">
                {isBn
                    ? "বিঃদ্রঃ: শুধুমাত্র মুভমেন্ট, বোনাস, ড্যামেজ এবং পারফরম্যান্স রিপোর্টের জন্য তারিখের সীমা প্রয়োজন।"
                    : "Note: Date range is only required for Movement, Bonus, Damage, and Performance reports."}
            </div>
            )}
        </div>
    );
};

export default ProductReportSelection;