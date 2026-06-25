import React, { useState, useEffect, useMemo } from "react";
import {
    Search, Building2, Calendar, FileText, DollarSign,
    Percent, Hash, PrinterIcon
} from "lucide-react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Select from "react-select";
import Table from "../table/Table";
import SweetAlert from "../form/SweetAlert";

const PurchaseList = () => {
    const navigate = useNavigate();
    const [purchases, setPurchases] = useState([]);
    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;
    const [loading, setLoading] = useState(true);

    const isSuperAdmin = localStorage.getItem("role_id") === "1";

    const formatDate = (dateString) => {
        if (!dateString) return "—";
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return dateString;
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${day}-${month}-${year}`;
    };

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
            backgroundColor: state.isSelected ? "var(--primary)" : state.isFocused ? "#f1f5f9" : "white",
            color: state.isSelected ? "white" : "black",
            cursor: "pointer",
        }),
    };

    // Fetch all purchases (only once on mount)
    const fetchPurchases = async () => {
        setLoading(true);
        try {
            const res = await axios.get("/api/purchase-list");
            setPurchases(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            console.error("Fetch error:", error);
            SweetAlert.error("Error", "Failed to load purchase data.");
            setPurchases([]);
        } finally {
            setLoading(false);
        }
    };

    // Fetch depots (only for super admin)
    const fetchDepots = async () => {
        try {
            const res = await axios.get("/api/depot-list");
            const options = (res.data || []).map((d) => ({
                value: String(d.id),
                label: d.name,
            }));
            setDepots(options);
        } catch (error) {
            console.error("Depot fetch error:", error);
        }
    };

    // Fetch suppliers
    const fetchSuppliers = async () => {
        try {
            const res = await axios.get("/api/supplier-list");
            const options = (res.data || []).map((s) => ({
                value: String(s.id),
                label: s.company_name,
            }));
            setSuppliers(options);
        } catch (error) {
            console.error("Supplier fetch error:", error);
        }
    };

    useEffect(() => {
        fetchPurchases();
        if (isSuperAdmin) fetchDepots();
        fetchSuppliers();
    }, []);

    // Client‑side filtering (all filters applied here)
    const filteredPurchases = useMemo(() => {
        return purchases.filter((p) => {
            // 1. Depot filter
            if (selectedDepot !== "all" && String(p.depot_id) !== selectedDepot) {
                return false;
            }

            // 2. Supplier filter
            if (selectedSupplier && String(p.supplier_id) !== selectedSupplier.value) {
                return false;
            }

            // 3. Date range filter
            if (fromDate) {
                const purchaseDate = p.date?.split('T')[0]; // assuming date is ISO string
                if (purchaseDate < fromDate) return false;
            }
            if (toDate) {
                const purchaseDate = p.date?.split('T')[0];
                if (purchaseDate > toDate) return false;
            }

            // 4. Search filter (invoice or supplier name)
            const search = searchTerm.toLowerCase();
            if (search) {
                const matchInvoice = p.invoice_no?.toLowerCase().includes(search);
                const matchSupplier = p.supplier?.company_name?.toLowerCase().includes(search);
                if (!matchInvoice && !matchSupplier) return false;
            }

            return true;
        });
    }, [purchases, selectedDepot, selectedSupplier, fromDate, toDate, searchTerm]);

    const currentItems = filteredPurchases.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    // Reset to page 1 whenever filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedDepot, selectedSupplier, fromDate, toDate]);

    const handleDownloadPdf = (invoiceNo) => {
        window.open(`/api/purchase-invoice-pdf/${invoiceNo}`, "_blank");
    };

    const columns = [
        {
            header: <div className="flex items-center gap-1.5"><Hash size={14} className="text-primary" /><span>SL</span></div>,
            width: "4%",
            align: "text-center",
            render: (_, index) => <span className="text-muted-foreground">{index + 1}</span>,
        },
        {
            header: <div className="flex items-center gap-1.5"><Calendar size={14} className="text-primary" /><span>Date</span></div>,
            width: "10%",
            render: (row) => <span>{formatDate(row.date)}</span>,
        },
        {
            header: <div className="flex items-center gap-1.5"><FileText size={14} className="text-primary" /><span>Invoice No</span></div>,
            width: "12%",
            render: (row) => <span className="font-mono font-semibold">{row.invoice_no}</span>,
        },
        {
            header: <div className="flex items-center gap-1.5"><Building2 size={14} className="text-primary" /><span>Supplier</span></div>,
            width: "18%",
            render: (row) => <span>{row.supplier?.company_name || "N/A"}</span>,
        },
        {
            header: <div className="flex items-center gap-1.5"><DollarSign size={14} className="text-primary" /><span>Amount</span></div>,
            width: "12%",
            render: (row) => <span>{Number(row.total_amount).toLocaleString()}</span>,
        },
        {
            header: <div className="flex items-center gap-1.5"><Percent size={14} className="text-primary" /><span>Discount</span></div>,
            width: "10%",
            render: (row) => <span>{row.discount_amount || 0}</span>,
        },
        {
            header: <div className="flex items-center gap-1.5"><DollarSign size={14} className="text-primary" /><span>Net Amount</span></div>,
            width: "12%",
            render: (row) => <span>{Number(row.total_amount - (row.discount_amount || 0)).toLocaleString()}</span>,
        },
        {
            header: <div className="flex items-center gap-1.5"><FileText size={14} className="text-primary" /><span>Note</span></div>,
            width: "12%",
            render: (row) => <span className="text-xs">{row.note || "—"}</span>,
        },
        {
            header: "Action",
            width: "10%",
            render: (row) => (
                <button
                    onClick={() => handleDownloadPdf(row.invoice_no)}
                    className="btn btn-edit flex items-center gap-2"
                    title="Print "
                >
                    <PrinterIcon size={16} />
                </button>
            ),
        },
    ];

    return (
        <div>
            <div className="flex flex-col space-y-2">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-4">
                    <h1 className="text-title flex items-center gap-2">
                        <FileText size={20} className="text-primary" />
                        Purchase List
                    </h1>
                </div>

                {/* Filters row – responsive flex layout */}
                <div className="flex flex-wrap items-end gap-3 px-4">
                    {/* Search */}
                    <div className="relative flex-1 min-w-[180px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 z-10" size={16} />
                        <input
                            type="text"
                            placeholder="Search Invoice/Supplier..."
                            className="w-full pl-10 pr-4 py-2 border border-[var(--border)] rounded-sm text-sm bg-white outline-none"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    {/* Depot filter (Super Admin only) */}
                    {isSuperAdmin && (
                        <div className="flex-1 min-w-[150px]">
                            <Select
                                options={[
                                    { value: "all", label: "All Depots" },
                                    ...depots,
                                ]}
                                value={[{ value: "all", label: "All Depots" }, ...depots].find((d) => d.value === selectedDepot)}
                                onChange={(opt) => setSelectedDepot(opt ? opt.value : "all")}
                                styles={customSelectStyles}
                                placeholder="Select Depot"
                                isSearchable
                                isClearable
                                className="react-select-container"
                            />
                        </div>
                    )}

                    {/* Supplier filter */}
                    <div className="flex-1 min-w-[150px]">
                        <Select
                            options={suppliers}
                            value={selectedSupplier}
                            onChange={(opt) => setSelectedSupplier(opt)}
                            styles={customSelectStyles}
                            placeholder="Select Supplier"
                            isSearchable
                            isClearable
                            className="react-select-container"
                        />
                    </div>

                    {/* Date range */}
                    <div className="flex flex-1 min-w-[220px] gap-2">
                        <div className="flex flex-col">
                            <label className="form-label">Start Date</label>
                            <input
                                type="date"
                                className="flex-1 py-2 px-3 border border-[var(--border)] rounded-sm text-sm bg-white outline-none"
                                value={fromDate}
                                onChange={(e) => setFromDate(e.target.value)}
                                placeholder="From"
                            />
                        </div>

                        <div className="flex flex-col">
                            <label className="form-label">End Date</label>
                            <input
                                type="date"
                                className="flex-1 py-2 px-3 border border-[var(--border)] rounded-sm text-sm bg-white outline-none"
                                value={toDate}
                                onChange={(e) => setToDate(e.target.value)}
                                placeholder="To"
                            />
                        </div>
                    </div>
                </div>

                {/* Table */}
                <div className="px-4">
                    <Table
                        columns={columns}
                        data={currentItems}
                        loading={loading}
                        totalItems={filteredPurchases.length}
                        itemsPerPage={itemsPerPage}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                    />
                </div>
            </div>
        </div>
    );
};

export default PurchaseList;