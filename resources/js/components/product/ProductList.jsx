import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Plus, Building2, Package, Search, X, Users,
    Hash, Barcode, DollarSign, TrendingUp,
    Layers, ShoppingBag, Warehouse,
    QrCode
} from "lucide-react";
import axios from "axios";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import Table from "../table/Table";
import ListImportExport from "../ListImportExport";

const ProductList = () => {
    const navigate = useNavigate();
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);

    const [searchQuery, setSearchQuery] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [selectedSupplier, setSelectedSupplier] = useState("all");

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin =
        userRole === "super-admin" || localStorage.getItem("role_id") === "1";

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "white",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "6px",
            fontSize: "0.875rem",
            minHeight: "38px",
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
                    ? "#f1f5f9"
                    : "white",
            color: state.isSelected ? "white" : "black",
            cursor: "pointer",
        }),
    };

    useEffect(() => {
        fetchProducts();
    }, []);

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const res = await axios.get("/api/product-list");
            setProducts(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error("Error fetching products:", err);
            setProducts([]);
        } finally {
            setLoading(false);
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
                // Replaced success alert with toast
                SweetAlert.toast("Product has been deleted.", "success");
            } catch (err) {
                SweetAlert.error("Error!", "Failed to delete product.");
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

    const isAll = itemsPerPage === "all";
    const effectiveItemsPerPage = isAll
        ? filteredProducts.length || 1
        : parseInt(itemsPerPage);

    const currentItems = filteredProducts.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage,
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, selectedDepot, selectedSupplier]);

    const depotOptions = [
        { value: "all", label: "All Depots" },
        ...[...new Map(products.map((p) => [p.depot?.id, p.depot])).values()]
            .filter(Boolean)
            .map((d) => ({ value: String(d.id), label: d.name })),
    ];

    const supplierOptions = [
        { value: "all", label: "All Suppliers" },
        ...[
            ...new Map(
                products.map((p) => [p.supplier?.id, p.supplier]),
            ).values(),
        ]
            .filter(Boolean)
            .map((s) => ({ value: String(s.id), label: s.company_name })),
    ];


    const columns = [
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Hash size={14} className="text-primary" />
                    <span>SL</span>
                </div>
            ),
            width: "4%",
            align: "text-center",
            render: (_, index) => (
                <span className="text-muted-foreground">
                    {(currentPage - 1) * effectiveItemsPerPage + index + 1}
                </span>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <QrCode size={14} className="text-primary" />
                    <span>Code</span>
                </div>
            ),
            width: "10%",
            render: (p) => (
                <div className="flex items-center gap-1.5">
                    <span className="text-xs font-mono">{p.code}</span>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Package size={14} className="text-primary" />
                    <span>Product & Supplier</span>
                </div>
            ),
            width: isSuperAdmin ? "30%" : "40%",
            render: (p) => (
                <div>
                    <div className="flex items-center gap-1.5 text-sm font-semibold">
                        <ShoppingBag size={12} className="text-primary/70" />
                        {p.name}
                    </div>
                    <div className="text-xs flex items-center gap-2 mt-1">
                        <span className="flex items-center gap-1 opacity-70">
                            <Layers size={10} />
                            ({p.pcs_per_carton}/Ctn)
                        </span>
                        <span className="flex items-center gap-1 text-[var(--primary)] font-medium">
                            <Users size={10} />
                            {p.supplier?.company_name}
                        </span>
                    </div>
                </div>
            ),
        },
        ...(isSuperAdmin
            ? [
                {
                    header: (
                        <div className="flex items-center gap-1.5">
                            <Building2 size={14} className="text-primary" />
                            <span>Depot</span>
                        </div>
                    ),
                    width: "15%",
                    render: (p) => (
                        <div className="flex items-center gap-1.5">
                            <Warehouse size={12} className="text-muted-foreground" />
                            <span className="text-sm">{p.depot?.name || "N/A"}</span>
                        </div>
                    ),
                },
            ]
            : []),
        {
            header: (
                <div className="flex items-center justify-end gap-1.5">
                    <DollarSign size={14} className="text-primary" />
                    <span>Pricing (BDT)</span>
                </div>
            ),
            width: "20%",
            align: "text-right",
            render: (p) => (
                <div className="flex flex-col items-end">
                    <div className="flex items-center gap-1 text-sm text-[var(--primary-dark)] font-bold">
                        <DollarSign size={12} />
                        Sale: {p.sale_price_big_unit} / {p.sale_price_small_unit}
                    </div>
                    <div className="flex items-center gap-1 text-xs opacity-80">
                        <DollarSign size={10} />
                        Buy: {p.buy_price_big_unit} / {p.buy_price_small_unit}
                    </div>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center justify-center gap-1.5">
                    <TrendingUp size={14} className="text-primary" />
                    <span>Stock Status</span>
                </div>
            ),
            width: "20%",
            align: "center",
            render: (p) => {
                const totalPcs = Number(p.stock_in_pcs || 0);
                const pcsPerCtn = Number(p.pcs_per_carton || 1);
                const cartons = Math.floor(totalPcs / pcsPerCtn);

                return (
                    <div className="space-y-1">
                        <div className="flex items-center justify-center gap-1 text-sm text-[var(--primary-dark)] font-bold">
                            <Package size={12} />
                            {cartons}{" "}
                            <span className="text-[10px] font-normal ">
                                {p.big_unit_name}
                            </span>
                        </div>
                        <div className="flex items-center justify-center gap-1 text-sm border-t border-[var(--border)] pt-1">
                            <Layers size={10} />
                            {p.stock_in_pcs}{" "}
                            <span className="text-[10px] opacity-70 ">
                                {p.small_unit_name}
                            </span>
                        </div>
                    </div>
                );
            },
        },
    ];

    return (
        <div className="">
            <div className="space-y-2">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-2">
                    <div className="flex items-center gap-3">
                        <div className="bg-blue-50 rounded text-[var(--primary)]">
                            <Package size={32} />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-800">
                                Product Inventory
                            </h1>
                            <p className="text-xs text-slate-500">
                                Monitor and manage your product stock levels
                            </p>
                        </div>
                    </div>
                    <ListImportExport
                        listType="products"
                        onImportSuccess={fetchProducts}
                    />
                    <button
                        onClick={() => navigate("/products/create")}
                        className="btn btn-primary flex justify-center gap-2"
                    >
                        <Plus size={18} /> Add New Product
                    </button>
                </div>

                {/* Filters */}
                <div className="">
                    <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-5 gap-3">
                        <div className="md:col-span-2 relative">
                            <Search
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                size={18}
                            />
                            <input
                                type="text"
                                placeholder="Search by name, code or supplier..."
                                className="form-control pl-10! w-full"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        {isSuperAdmin && (
                            <div className="w-full">
                                <Select
                                    options={depotOptions}
                                    value={depotOptions.find(
                                        (opt) => opt.value === selectedDepot,
                                    )}
                                    onChange={(opt) =>
                                        setSelectedDepot(
                                            opt ? opt.value : "all",
                                        )
                                    }
                                    styles={customSelectStyles}
                                    placeholder="Filter Depot"
                                    isSearchable
                                    isClearable
                                />
                            </div>
                        )}

                        <div className="w-full">
                            <Select
                                options={supplierOptions}
                                value={supplierOptions.find(
                                    (opt) => opt.value === selectedSupplier,
                                )}
                                onChange={(opt) =>
                                    setSelectedSupplier(opt ? opt.value : "all")
                                }
                                styles={customSelectStyles}
                                placeholder="Filter Supplier"
                                isSearchable
                                isClearable
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            <select
                                value={itemsPerPage}
                                onChange={(e) =>
                                    setItemsPerPage(e.target.value)
                                }
                                className="form-control h-9.5 text-sm"
                            >
                                <option value="10">10 Rows</option>
                                <option value="20">20 Rows</option>
                                <option value="50">50 Rows</option>
                                <option value="all">All</option>
                            </select>
                            <button
                                onClick={resetFilters}
                                className="btn btn-delete border-red-500 border !p-1"
                                title="Reset Filters"
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Table */}
                <div className="">
                    <Table
                        columns={columns}
                        data={currentItems}
                        loading={loading}
                        totalItems={filteredProducts.length}
                        itemsPerPage={itemsPerPage}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                        onEdit={(p) => navigate(`/products/edit/${p.id}`)}
                        onDelete={handleDelete}
                    />
                </div>
            </div>
        </div>
    );
};

export default ProductList;