import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Plus, Building2, Package, Search, X, Users,
    Hash, DollarSign, TrendingUp,
    Layers, ShoppingBag, Warehouse,
    QrCode
} from "lucide-react";
import axios from "axios";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import Table from "../table/Table";
import ListImportExport from "../ListImportExport";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const ProductList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const canViewBuyPrice = hasPermission("products.view_buy_price");
    const canViewSalePrice = hasPermission("products.view_sale_price");
    const canViewAnyPrice = canViewBuyPrice || canViewSalePrice;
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
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.875rem",
            minHeight: "36px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        menu: (base) => ({ ...base, zIndex: 50 }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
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
            render: (p) => <span className="text-xs font-mono">{p.code}</span>,
        },
        {
            header: (<div className="flex items-center gap-1.5"><Package size={14} className="text-primary" /><span>{isBn ? "প্রোডাক্ট ও সাপ্লায়ার" : "Product & Supplier"}</span></div>),
            width: isSuperAdmin ? "30%" : "",
            render: (p) => (
                <div>
                    <div className="flex items-center gap-1.5 text-sm font-semibold">
                        <ShoppingBag size={12} className="text-primary/70" />
                        {p.name}
                    </div>
                    <div className="text-xs flex items-center gap-2 mt-1">
                        <span className="flex items-center gap-1 opacity-70">
                            <Layers size={10} /> ({p.pcs_per_carton}/{isBn ? "কার্টন" : "Ctn"})
                        </span>
                        <span className="flex items-center gap-1 text-[var(--primary)] font-medium">
                            <Users size={10} /> {p.supplier?.company_name}
                        </span>
                    </div>
                </div>
            ),
        },
        ...(isSuperAdmin ? [{
            header: (<div className="flex items-center gap-1.5"><Building2 size={14} className="text-primary" /><span>{isBn ? "ডিপো" : "Depot"}</span></div>),
            width: "",
            render: (p) => (
                <div className="flex items-center gap-1.5">
                    <Warehouse size={12} className="text-muted-foreground" />
                    <span className="text-sm">{p.depot?.name || "N/A"}</span>
                </div>
            ),
        }] : []),
        ...(canViewAnyPrice ? [{
            header: (<div className="flex items-center justify-end gap-1.5"><DollarSign size={14} className="text-primary" /><span>{isBn ? "মূল্য (টাকা)" : "Pricing (BDT)"}</span></div>),
            width: "",
            align: "text-right",
            render: (p) => (
                <div className="flex flex-col items-end">
                    {canViewSalePrice && (
                        <div className="flex items-center gap-1 text-sm text-[var(--primary-dark)] font-bold">
                            <DollarSign size={12} /> {isBn ? "বিক্রয়" : "Sale"}: {p.sale_price_big_unit} / {p.sale_price_small_unit}
                        </div>
                    )}
                    {canViewBuyPrice && (
                        <div className="flex items-center gap-1 text-xs opacity-80">
                            <DollarSign size={10} /> {isBn ? "ক্রয়" : "Buy"}: {p.buy_price_big_unit} / {p.buy_price_small_unit}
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
                    <div className="space-y-1">
                        <div className="flex items-center justify-center gap-1 text-sm text-[var(--primary-dark)] font-bold">
                            <Package size={12} />
                            {cartons} <span className="text-[10px] font-normal">{p.big_unit_name}</span>
                        </div>
                        <div className="flex items-center justify-center gap-1 text-sm border-t border-[var(--border)] pt-1">
                            <Layers size={10} />
                            <span className="font-medium">{totalPcs}</span>
                            <span className="text-[10px] opacity-70">{p.small_unit_name}</span>
                            {loose > 0 && (
                                <span className="text-[10px] text-gray-400 ml-1">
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
        <div className="w-full p-2.5 sm:p-3 space-y-2.5">
            {/* PAGE HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                    <div
                        className="w-8 h-8 rounded border flex items-center justify-center shrink-0"
                        style={{
                            backgroundColor: "var(--accent-soft)",
                            borderColor: "var(--border)",
                            color: "var(--primary)",
                        }}
                    >
                        <Package size={16} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t("product_inventory", "Product Inventory")}
                            </h1>
                            <span className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[11px] font-medium tabular-nums">
                                {totalItems}
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("product_inventory_sub", "Monitor and manage your product catalog and stock levels.")}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <ListImportExport listType="products" onImportSuccess={fetchProducts} />
                    <button
                        type="button"
                        onClick={() => navigate("/products/create")}
                        className="h-8 px-3.5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-none"
                    >
                        <Plus size={14} /> {t("add_product", "Add Product")}
                    </button>
                </div>
            </div>

            {/* FILTER TOOLBAR */}
            <div className="py-2 border-y border-[var(--border-subtle)]">
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
                    <div className="flex items-center gap-2 px-2.5 h-[36px] border border-[var(--border)] rounded bg-[var(--bg-subtle)] focus-within:bg-[var(--bg-card)] focus-within:border-[var(--primary)] flex-1 transition">
                        <Search className="text-[var(--text-muted)] shrink-0" size={15} />
                        <input
                            type="text"
                            placeholder={t("search_products", "Search by name, code or supplier...")}
                            className="w-full outline-none text-sm bg-transparent text-[var(--text-primary)]"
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
                        />
                    </div>

                    <button
                        type="button"
                        onClick={resetFilters}
                        className="h-[36px] w-[36px] rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--danger-bg)] text-[var(--text-secondary)] hover:text-[var(--danger)] inline-flex items-center justify-center transition shrink-0"
                        title={isBn ? "ফিল্টার রিসেট করুন" : "Reset Filters"}
                    >
                        <X size={16} />
                    </button>
                </div>
            </div>

            <Table
                columns={columns}
                data={currentItems}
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
        </div>
    );
};

export default ProductList;