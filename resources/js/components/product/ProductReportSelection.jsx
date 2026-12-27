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
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const ProductReportSelection = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const isBn = lang === "bn";

    const roleId = parseInt(localStorage.getItem("role_id"));
    const authDepotId = localStorage.getItem("depot_id");

    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [allProducts, setAllProducts] = useState([]);

    const [selectedDepotOption, setSelectedDepotOption] = useState(null);
    const [selectedDepot, setSelectedDepot] = useState(
        roleId === 2 ? authDepotId : "",
    );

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
        menu: (base) => ({
            ...base,
            zIndex: 9999,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        menuPortal: (base) => ({
            ...base,
            zIndex: 9999,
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
        const fetchDepots = async () => {
            if (roleId === 1) {
                try {
                    const res = await axios.get("/api/depot-list", getAuthConfig());
                    setDepots(res.data.map(d => ({ value: d.id, label: d.name })));
                } catch (error) {
                    console.error("Depot fetch error:", error);
                }
            }
        };
        fetchDepots();
    }, [roleId]);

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
        if (!selectedDepot) return SweetAlert.error("Please select a Depot first!");
        if (!selectedProductId) return SweetAlert.error("Please select a product!");
        if (!productReportType) return SweetAlert.error("Please select a report type!");

        const token = localStorage.getItem("token");
        const params = new URLSearchParams({
            depot: selectedDepot,
            start_date: productStartDate,
            end_date: productEndDate,
            token: token,
            product_id: selectedProductId,
        });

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
            return SweetAlert.error("Invalid report type");
        }

        window.open(url, "_blank");
    };

    const handleSupplierWiseReport = async () => {
        if (!selectedDepot) return SweetAlert.error("Please select a Depot first!");
        if (!supplierReportType) return SweetAlert.error("Please select a report type!");

        if (supplierReportType === "performance" && !selectedSupplierId) {
            return SweetAlert.error("Supplier is required for Performance Report!");
        }

        const token = localStorage.getItem("token");
        const baseParams = {
            depot: selectedDepot,
            token: token,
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

        window.open(url, "_blank");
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

    const supplierReportOptions = useMemo(
        () => [
            { value: "stock-summary", label: isBn ? "বর্তমান স্টক সারসংক্ষেপ" : "Current Stock Summary", permission: "products.report_stock" },
            { value: "low-stock", label: isBn ? "কম স্টক (Low Stock)" : "Low Stock", permission: "products.report_stock" },
            { value: "non-moving", label: isBn ? "অব্যবহৃত / নন-মুভিং আইটেম" : "Non Moving Items", permission: "products.report_stock" },
            { value: "stock-price-list", label: isBn ? "মূল্যসহ স্টক তালিকা" : "Stock With Price", permission: "products.report_stock" },
            { value: "out-of-stock", label: isBn ? "স্টক শেষ (Out Of Stock)" : "Out Of Stock", permission: "products.report_stock" },
            { value: "performance", label: isBn ? "সাপ্লায়ার পারফরম্যান্স রিপোর্ট" : "Supplier Performance Report", permission: "products.report_performance" },
        ].filter((opt) => hasPermission(opt.permission)),
        [isBn, hasPermission]
    );

    return (
        <div className="w-full p-2.5 sm:p-3 space-y-3">
            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2.5">
                    <div
                        className="w-8 h-8 rounded border flex items-center justify-center shrink-0"
                        style={{
                            backgroundColor: "var(--accent-soft)",
                            borderColor: "var(--border)",
                            color: "var(--primary)",
                        }}
                    >
                        <TrendingUp size={16} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                            {t("product_report_panel", "Product Report Control Panel")}
                        </h1>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("product_report_panel_sub", "Generate single product-wise or supplier-wise stock, movement, and performance reports.")}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {roleId === 1 && (
                        <div className="w-full sm:w-56">
                            <Select
                                options={depots}
                                value={selectedDepotOption}
                                onChange={(option) => {
                                    setSelectedDepotOption(option);
                                    setSelectedDepot(option ? option.value : "");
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
                        className="h-9 px-3 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                    >
                        <ArrowLeft size={14} /> {t("back", isBn ? "ফিরে যান" : "Back")}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
                {/* SINGLE PRODUCT WISE REPORTS */}
                <div className="tvx-card !rounded-md !shadow-none overflow-hidden">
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
                                className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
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
                                        className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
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
                                        className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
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
                            className="h-9 px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 shadow-none cursor-pointer"
                        >
                            {t("view_product_report", "View Product Report")} <ArrowRight size={14} />
                        </button>
                    </div>
                </div>

                {/* SUPPLIER WISE REPORTS */}
                <div className="tvx-card !rounded-md !shadow-none overflow-hidden">
                    <div className="px-3.5 py-2 bg-[var(--bg-subtle)] border-b border-[var(--border)] flex items-center gap-1.5">
                        <UserCircle size={13} className="text-[var(--primary)]" />
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                            {t("supplier_wise_reports", "Supplier Wise Reports")}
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
                                className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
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
                                        className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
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
                                        className="w-full h-[36px] px-2.5 rounded border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm focus:outline-none focus:border-[var(--primary)]"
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
                            className="h-9 px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 shadow-none cursor-pointer"
                        >
                            {t("view_supplier_report", "View Supplier Report")} <ArrowRight size={14} />
                        </button>
                    </div>
                </div>
            </div>

            <div className="text-xs text-center text-[var(--text-muted)] pt-1">
                {isBn
                    ? "বিঃদ্রঃ: শুধুমাত্র মুভমেন্ট, বোনাস, ড্যামেজ এবং পারফরম্যান্স রিপোর্টের জন্য তারিখের সীমা প্রয়োজন।"
                    : "Note: Date range is only required for Movement, Bonus, Damage, and Performance reports."}
            </div>
        </div>
    );
};

export default ProductReportSelection;