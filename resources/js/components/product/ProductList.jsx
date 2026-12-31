import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Plus, Building2, Package, Search, X, Users,
    Hash, DollarSign, TrendingUp,
    Layers, ShoppingBag, Warehouse,
    QrCode, List, BarChart3
} from "lucide-react";
import axios from "axios";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import Table from "../table/Table";
import ListImportExport from "../ListImportExport";
import ProductReportSelection from "./ProductReportSelection";
import PricingReport from "../Settings/PricingReport";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const ProductList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const { hasPermission, hasAnyPermission } = usePermissions();
    const canViewBuyPrice = hasPermission("products.view_buy_price");
    const canViewSalePrice = hasPermission("products.view_sale_price");
    const canViewAnyPrice = canViewBuyPrice || canViewSalePrice;
    const canProductReports = hasAnyPermission([
        "products.report_stock",
        "products.report_movement",
        "products.report_bonus",
        "products.report_damage",
        "products.report_performance",
    ]);
    const canPricingReports = hasAnyPermission(["reports.pricing", "reports.profit_margin"]);
    const canAnyProductReport = canProductReports || canPricingReports;
    const [activeTab, setActiveTab] = useState("list");
    const isBn = lang === "bn";
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [selectedSupplier, setSelectedSupplier] = useState("all");

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const roleId = parseInt(localStorage.getItem("role_id"));
    const isSuperAdmin = roleId === 1 || userRole === "super-admin";

    const [depotOptions, setDepotOptions] = useState([{ value: "all", label: "All Depots" }]);
    const [supplierOptions, setSupplierOptions] = useState([{ value: "all", label: "All Suppliers" }]);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            borderColor: state.isFocused ? "var(--primary)" : "var(--neu-bevel, var(--border))",
            borderRadius: "12px",
            fontSize: "0.875rem",
            minHeight: "40px",
            boxShadow: state.isFocused
                ? "0 0 0 2px color-mix(in srgb, var(--primary) 22%, transparent), var(--neu-inset-sm)"
                : "var(--neu-inset-sm)",
            transition: "all 150ms ease",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        singleValue: (base) => ({
            ...base,
            color: "var(--text-primary)",
        }),
        placeholder: (base) => ({
            ...base,
            color: "var(--text-muted)",
        }),
        input: (base) => ({
            ...base,
            color: "var(--text-primary)",
        }),
        menu: (base) => ({
            ...base,
            zIndex: 60,
            backgroundColor: "var(--neu-surface, var(--bg-card))",
            border: "1px solid var(--neu-bevel, var(--border))",
            borderRadius: "14px",
            boxShadow: "var(--neu-shadow-lg)",
            overflow: "hidden",
            padding: "4px",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
            borderRadius: "9px",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "var(--bg-hover)"
                    : "transparent",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    useEffect(() => {
        fetchProducts();
        fetchFilterOptions();
    }, []);

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const res = await axios.get("/api/product-list", { params: { context: "list" } });
            setProducts(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error("Error fetching products:", err);
            setProducts([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchFilterOptions = async () => {
        try {
            const depotRes = await axios.get("/api/depot-list");
            const depots = depotRes.data || [];
            const depotOpts = [
                { value: "all", label: "All Depots" },
                ...depots.map(d => ({ value: String(d.id), label: d.name }))
            ];
            setDepotOptions(depotOpts);

            const supplierRes = await axios.get("/api/supplier-list");
            const suppliers = supplierRes.data || [];
            const supplierOpts = [
                { value: "all", label: "All Suppliers" },
                ...suppliers.map(s => ({ value: String(s.id), label: s.company_name }))
            ];
            setSupplierOptions(supplierOpts);
        } catch (err) {
            console.error("Error fetching filter options:", err);
        }
    };

    const handleDelete = async (id) => {
        const result = await SweetAlert.confirm(
            "Are you sure?",
            "You won't be able to revert this item!",
        );

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/product-delete/${id}`);
                setProducts(products.filter((p) => p.id !== id));
                SweetAlert.toast("Product has been deleted.", "success");
            } catch (err) {
                SweetAlert.error("Error!", err.response?.data?.message || "Failed to delete product.");
            }
        }
    };

    const resetFilters = () => {
        setSearchQuery("");
        setSelectedDepot("all");
        setSelectedSupplier("all");
        setCurrentPage(1);
    };

    const filteredProducts = products.filter((p) => {
        const query = searchQuery.toLowerCase();
        const matchesSearch =
            (p.name?.toLowerCase() || "").includes(query) ||
            (p.code?.toLowerCase() || "").includes(query) ||
            (p.supplier?.company_name?.toLowerCase() || "").includes(query);

        const matchesDepot =
            selectedDepot === "all" ||
            String(p.depot_id) === String(selectedDepot);
        const matchesSupplier =
            selectedSupplier === "all" ||
            String(p.supplier_id) === String(selectedSupplier);

        return matchesSearch && matchesDepot && matchesSupplier;
    });

    const totalItems = filteredProducts.length;
    const isAll = itemsPerPage === "all";
    const effectiveItemsPerPage = isAll ? Math.max(totalItems, 1) : parseInt(itemsPerPage);
    const totalPages = Math.ceil(totalItems / effectiveItemsPerPage);

    useEffect(() => {
        if (currentPage > totalPages && totalPages > 0) {
            setCurrentPage(totalPages);
        }
        if (currentPage < 1) setCurrentPage(1);
    }, [currentPage, totalPages]);

    const currentItems = filteredProducts.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, selectedDepot, selectedSupplier]);

    const columns = [
        {
            header: (<div className="flex items-center gap-1.5"><Hash size={14} className="text-primary" /><span>{isBn ? "ক্রমিক" : "SL"}</span></div>),
            width: "5%",
            align: "text-center",
            render: (_, index) => (
                <span className="text-muted-foreground">
                    {(currentPage - 1) * effectiveItemsPerPage + index + 1}
                </span>
            ),
        },
        {
            header: (<div className="flex items-center gap-1.5"><QrCode size={14} className="text-primary" /><span>{isBn ? "কোড" : "Code"}</span></div>),
            width: "10%",
            render: (p) => (
                <span className="neu-well-inline px-2 py-0.5 rounded-lg text-xs font-mono font-semibold text-[var(--text-secondary)]">
                    {p.code}
                </span>
            ),
        },
        {
            header: (<div className="flex items-center gap-1.5"><Package size={14} className="text-primary" /><span>{isBn ? "প্রোডাক্ট ও সাপ্লায়ার" : "Product & Supplier"}</span></div>),
            width: isSuperAdmin ? "30%" : "",
            render: (p) => (
                <div className="flex items-center gap-3 min-w-0">
                    <div className="neu-well-inline w-8 h-8 rounded-lg text-[var(--primary)] flex items-center justify-center shrink-0">
                        <ShoppingBag size={15} />
                    </div>
                    <div className="min-w-0">
                        <div className="text-sm lg:text-[15px] font-semibold tracking-tight text-[var(--text-primary)] truncate">
                            {p.name}
                        </div>
                        <div className="text-xs lg:text-[13px] flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                            <span className="flex items-center gap-1 text-[var(--text-muted)]">
                                <Layers size={11} /> ({p.pcs_per_carton}/{isBn ? "কার্টন" : "Ctn"})
                            </span>
                            <span className="flex items-center gap-1 text-[var(--primary)] font-medium truncate">
                                <Users size={11} /> {p.supplier?.company_name}
                            </span>
                        </div>
                    </div>
                </div>
            ),
        },
        ...(isSuperAdmin ? [{
            header: (<div className="flex items-center gap-1.5"><Building2 size={14} className="text-primary" /><span>{isBn ? "ডিপো" : "Depot"}</span></div>),
            width: "",
            render: (p) => (
                <div className="flex items-center gap-1.5">
                    <Warehouse size={13} className="text-[var(--primary)]/80 shrink-0" />
                    <span className="neu-well-inline text-[11px] font-semibold px-2.5 py-0.5 rounded-full" style={{ color: "var(--primary)" }}>
                        {p.depot?.name || "N/A"}
                    </span>
                </div>
            ),
        }] : []),
        ...(canViewAnyPrice ? [{
            header: (<div className="flex items-center justify-end gap-1.5"><DollarSign size={14} className="text-primary" /><span>{isBn ? "মূল্য (টাকা)" : "Pricing (BDT)"}</span></div>),
            width: "",
            align: "text-right",
            render: (p) => (
                <div className="flex flex-col items-end gap-0.5 tabular-nums">
                    {canViewSalePrice && (
                        <div className="text-xs lg:text-sm text-[var(--primary-dark)] font-bold">
                            {isBn ? "বিক্রয়" : "Sale"}: {p.sale_price_big_unit} / {p.sale_price_small_unit}
                        </div>
                    )}
                    {canViewBuyPrice && (
                        <div className="text-xs lg:text-[13px] text-[var(--text-muted)]">
                            {isBn ? "ক্রয়" : "Buy"}: {p.buy_price_big_unit} / {p.buy_price_small_unit}
                        </div>
                    )}
                </div>
            ),
        }] : []),
        {
            header: (<div className="flex items-center justify-center gap-1.5"><TrendingUp size={14} className="text-primary" /><span>{isBn ? "স্টকের অবস্থা" : "Stock Status"}</span></div>),
            width: "",
            align: "center",
            render: (p) => {
                const totalPcs = Number(p.stock_in_pcs || 0);
                const pcsPerCtn = Number(p.pcs_per_carton || 1);
                const cartons = Math.floor(totalPcs / pcsPerCtn);
                const loose = Math.round((totalPcs - cartons * pcsPerCtn) * 100) / 100;

                return (
                    <div className="space-y-0.5 tabular-nums">
                        <div className="flex items-center justify-center gap-1 text-xs lg:text-sm text-[var(--primary-dark)] font-bold">
                            <Package size={12} />
                            {cartons} <span className="text-[11px] font-medium text-[var(--text-muted)]">{p.big_unit_name}</span>
                        </div>
                        <div className="flex items-center justify-center gap-1 text-xs lg:text-[13px] border-t border-[var(--border-subtle)] pt-0.5">
                            <span className="font-semibold text-[var(--text-primary)]">{totalPcs}</span>
                            <span className="text-[11px] text-[var(--text-muted)]">{p.small_unit_name}</span>
                            {loose > 0 && (
                                <span className="text-[11px] text-[var(--text-muted)] ml-1">
                                    ({isBn ? "খুচরা" : "Loose"}: {loose} {p.small_unit_name})
                                </span>
                            )}
                        </div>
                    </div>
                );
            },
        }
    ];

    return (
        <div className="neu-product-list w-full p-3 sm:p-4 space-y-3.5">
            <style>{`
                @media (min-width: 1024px) {
                    .neu-product-list h1 { font-size: 1.5rem; }
                    .neu-product-list p { font-size: 0.9rem; }
                    .neu-product-list input,
                    .neu-product-list .react-select__control { font-size: 0.9rem; }
                    .neu-product-list button { font-size: 0.875rem; }
                }
            `}</style>
            {/* PAGE HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div
                        className="neu-well-inline w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{ color: "var(--primary)" }}
                    >
                        <Package size={19} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t("product_inventory", "Product Inventory")}
                            </h1>
                            <span className="neu-well-inline px-2.5 py-0.5 rounded-full text-[var(--text-secondary)] text-xs lg:text-[13px] font-semibold tabular-nums">
                                {totalItems}
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                            {t("product_inventory_sub", "Monitor and manage your product catalog and stock levels.")}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <ListImportExport listType="products" onImportSuccess={fetchProducts} />
                    <button
                        type="button"
                        onClick={() => navigate("/products/create")}
                        className="h-9 lg:h-10 px-4 rounded-xl neu-btn-primary text-white text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                    >
                        <Plus size={15} /> {t("add_product", "Add Product")}
                    </button>
                </div>
            </div>

            {/* VIEW SWITCHER: LIST | REPORTS */}
            {canAnyProductReport && (
                <div className="neu-tab-track inline-flex flex-wrap items-center gap-1 p-1 rounded-xl max-w-full">
                    <button
                        type="button"
                        onClick={() => setActiveTab("list")}
                        className={`neu-tab-btn px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            activeTab === "list" ? "neu-tab-btn--active" : ""
                        }`}
                    >
                        <List size={15} /> {isBn ? "তালিকা" : "List"}
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab("reports")}
                        className={`neu-tab-btn px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            activeTab === "reports" ? "neu-tab-btn--active" : ""
                        }`}
                    >
                        <BarChart3 size={15} /> {isBn ? "রিপোর্ট" : "Reports"}
                    </button>
                </div>
            )}

            {activeTab === "reports" && canAnyProductReport ? (
                <div className="space-y-3.5">
                    {isSuperAdmin && (
                        <div className="neu-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                {isBn ? "রিপোর্টের জন্য ডিপো নির্বাচন করুন" : "Select Depot for Reports"}
                            </span>
                            <div className="w-full sm:w-56">
                                <Select
                                    options={depotOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" } : opt)}
                                    value={depotOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" } : opt).find(opt => opt.value === selectedDepot) || null}
                                    onChange={(opt) => setSelectedDepot(opt ? opt.value : "all")}
                                    styles={customSelectStyles}
                                    placeholder={isBn ? "ডিপো ফিল্টার..." : "Filter depot..."}
                                    isSearchable
                                    isClearable
                                    classNamePrefix="react-select"
                                    menuPortalTarget={document.body}
                                    menuPosition="fixed"
                                />
                            </div>
                        </div>
                    )}

                    {canProductReports && (
                        <ProductReportSelection
                            section="product_all"
                            externalDepot={selectedDepot === "all" ? "" : selectedDepot}
                        />
                    )}

                    {canPricingReports && (
                        <div className="max-w-2xl">
                            <PricingReport
                                externalDepot={selectedDepot === "all" ? "" : selectedDepot}
                                requirePassword
                            />
                        </div>
                    )}
                </div>
            ) : (
                <>
                    {/* FILTER TOOLBAR */}
                    <div className="neu-card p-2.5 sm:p-3">
                        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
                            <div className="neu-well-inline flex items-center gap-2 px-3 h-10 rounded-xl w-full lg:flex-1 min-w-0 border border-[var(--neu-bevel)] transition">
                                <Search className="text-[var(--text-muted)] shrink-0" size={16} />
                                <input
                                    type="text"
                                    placeholder={isBn ? "নাম, কোড বা সাপ্লায়ার দিয়ে খুঁজুন..." : "Search by name, code or supplier..."}
                                    className="w-full h-full !bg-transparent !border-0 !shadow-none !p-0 outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>

                            {isSuperAdmin && (
                                <div className="w-full lg:w-48 shrink-0">
                                    <Select
                                        options={depotOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" } : opt)}
                                        value={depotOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" } : opt).find(opt => opt.value === selectedDepot) || null}
                                        onChange={(opt) => setSelectedDepot(opt ? opt.value : "all")}
                                        styles={customSelectStyles}
                                        placeholder={isBn ? "ডিপো ফিল্টার..." : "Filter depot..."}
                                        isSearchable
                                        isClearable
                                        classNamePrefix="react-select"
                                        menuPortalTarget={document.body}
                                        menuPosition="fixed"
                                    />
                                </div>
                            )}

                            <div className="w-full lg:w-52 shrink-0">
                                <Select
                                    options={supplierOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল সাপ্লায়ার" : "All Suppliers" } : opt)}
                                    value={supplierOptions.map(opt => opt.value === "all" ? { ...opt, label: isBn ? "সকল সাপ্লায়ার" : "All Suppliers" } : opt).find(opt => opt.value === selectedSupplier) || null}
                                    onChange={(opt) => setSelectedSupplier(opt ? opt.value : "all")}
                                    styles={customSelectStyles}
                                    placeholder={isBn ? "সাপ্লায়ার ফিল্টার..." : "Filter supplier..."}
                                    isSearchable
                                    isClearable
                                    classNamePrefix="react-select"
                                    menuPortalTarget={document.body}
                                    menuPosition="fixed"
                                />
                            </div>

                            <button
                                type="button"
                                onClick={resetFilters}
                                className="neu-btn h-10 w-10 rounded-xl text-[var(--text-secondary)] hover:text-[var(--danger)] inline-flex items-center justify-center transition shrink-0 cursor-pointer"
                                title={isBn ? "ফিল্টার রিসেট করুন" : "Reset Filters"}
                            >
                                <X size={16} />
                            </button>
                        </div>
                    </div>

                    <Table
                        columns={columns}
                        data={currentItems}
                        rowAnimation="dr-list-slide"
                        loading={loading}
                        totalItems={totalItems}
                        itemsPerPage={effectiveItemsPerPage}
                        itemsPerPageValue={itemsPerPage}
                        onItemsPerPageChange={setItemsPerPage}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                        onEdit={hasPermission("products.edit") ? (p) => navigate(`/products/edit/${p.id}`) : null}
                        onDelete={hasPermission("products.delete") ? handleDelete : null}
                    />
                </>
            )}
        </div>
    );
};

export default ProductList;