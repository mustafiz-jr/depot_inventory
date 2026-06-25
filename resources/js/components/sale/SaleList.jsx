import React, { useState, useEffect, useMemo } from "react";
import {
    Search, Building2, Calendar, FileText, DollarSign,
    Percent, Download, Hash, User, PrinterIcon
} from "lucide-react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Select from "react-select";
import Table from "../table/Table";
import SweetAlert from "../form/SweetAlert";

const SaleList = () => {
    const navigate = useNavigate();
    const [sales, setSales] = useState([]);
    const [depots, setDepots] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [selectedCustomer, setSelectedCustomer] = useState(null);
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

    // Fetch all sales (only once on mount)
    const fetchSales = async () => {
        setLoading(true);
        try {
            const res = await axios.get("/api/sale-list");
            setSales(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            console.error("Fetch error:", error);
            SweetAlert.error("Error", "Failed to load sales data.");
            setSales([]);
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

    // Fetch customers
    const fetchCustomers = async () => {
        try {
            const res = await axios.get("/api/customer-list");
            const options = (res.data || []).map((c) => ({
                value: String(c.id),
                label: c.organization_name,
            }));
            setCustomers(options);
        } catch (error) {
            console.error("Customer fetch error:", error);
        }
    };

    useEffect(() => {
        fetchSales();
        if (isSuperAdmin) fetchDepots();
        fetchCustomers();
    }, []);

    // Client‑side filtering (all filters applied here)
    const filteredSales = useMemo(() => {
        return sales.filter((s) => {
            // 1. Depot filter
            if (selectedDepot !== "all" && String(s.depot_id) !== selectedDepot) {
                return false;
            }

            // 2. Customer filter
            if (selectedCustomer && String(s.customer_id) !== selectedCustomer.value) {
                return false;
            }

            // 3. Date range filter
            if (fromDate) {
                const saleDate = s.date?.split('T')[0];
                if (saleDate < fromDate) return false;
            }
            if (toDate) {
                const saleDate = s.date?.split('T')[0];
                if (saleDate > toDate) return false;
            }

            // 4. Search filter (invoice or customer name)
            const search = searchTerm.toLowerCase();
            if (search) {
                const matchInvoice = s.invoice_no?.toLowerCase().includes(search);
                const matchCustomer = s.customer?.organization_name?.toLowerCase().includes(search);
                if (!matchInvoice && !matchCustomer) return false;
            }

            return true;
        });
    }, [sales, selectedDepot, selectedCustomer, fromDate, toDate, searchTerm]);

    const currentItems = filteredSales.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    // Reset to page 1 whenever filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedDepot, selectedCustomer, fromDate, toDate]);

    const handleDownloadPdf = (invoiceNo) => {
        window.open(`/api/sale-invoice-pdf/${invoiceNo}`, "_blank");
    };

    const columns = [
        {
            header: <div className="flex items-center gap-1.5"><Hash size={14} className="text-primary" /><span>SL</span></div>,
            width: "4%",
            align: "text-center",
            render: (_, i) => <span>{i + 1}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><Calendar size={14} className="text-primary" /><span>Date</span></div>,
            width: "10%",
            render: (row) => <span>{formatDate(row.date)}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><FileText size={14} className="text-primary" /><span>Invoice</span></div>,
            width: "12%",
            render: (row) => <span className="font-mono font-semibold">{row.invoice_no}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><User size={14} className="text-primary" /><span>Customer</span></div>,
            width: "18%",
            render: (row) => <span>{row.customer?.organization_name || "N/A"}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><DollarSign size={14} className="text-primary" /><span>Total</span></div>,
            width: "10%",
            render: (row) => <span>{Number(row.total_amount).toLocaleString()}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><Percent size={14} className="text-primary" /><span>Discount</span></div>,
            width: "10%",
            render: (row) => <span>{row.discount_amount || 0}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><DollarSign size={14} className="text-primary" /><span>Net</span></div>,
            width: "10%",
            render: (row) => <span>{Number(row.total_amount - (row.discount_amount || 0)).toLocaleString()}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><FileText size={14} className="text-primary" /><span>Note</span></div>,
            width: "10%",
            render: (row) => <span className="text-xs">{row.note || "—"}</span>
        },
        {
            header: "Action",
            width: "8%",
            render: (row) => (
                <button
                    onClick={() => handleDownloadPdf(row.invoice_no)}
                    className="btn btn-edit flex items-center gap-2"
                    title="Print"
                >
                    <PrinterIcon size={16} />
                </button>
            ),
        },
    ];

    return (
        <div>
            <div className="flex flex-col space-y-2">
                <h1 className="text-title flex items-center gap-2 px-4 pt-4">
                    <FileText size={20} className="text-primary" /> Sales List
                </h1>

                {/* Filters row – responsive flex layout */}
                <div className="flex flex-wrap items-end gap-3 px-4">
                    {/* Search */}
                    <div className="relative flex-1 min-w-[180px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 z-10" size={16} />
                        <input
                            type="text"
                            placeholder="Search Invoice/Customer..."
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

                    {/* Customer filter */}
                    <div className="flex-1 min-w-[150px]">
                        <Select
                            options={customers}
                            value={selectedCustomer}
                            onChange={(opt) => setSelectedCustomer(opt)}
                            styles={customSelectStyles}
                            placeholder="Select Customer"
                            isSearchable
                            isClearable
                            className="react-select-container"
                        />
                    </div>

                    {/* Date range */}
                    <div className="flex flex-1 min-w-[220px] gap-2">
                        <div className="flex flex-col">
                            <label htmlFor="" className="form-label">Start Date</label>
                            <input
                                type="date"
                                className="flex-1 py-2 px-3 border border-[var(--border)] rounded-sm text-sm bg-white outline-none"
                                value={fromDate}
                                onChange={(e) => setFromDate(e.target.value)}
                                placeholder="From"
                            />
                        </div>
                        <div className="flex flex-col">
                            <label htmlFor="" className="form-label">End Date</label>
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
                        totalItems={filteredSales.length}
                        itemsPerPage={itemsPerPage}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                    />
                </div>
            </div>
        </div>
    );
};

export default SaleList;