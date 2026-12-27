import React, { useState, useEffect, useMemo } from "react";
import {
    Search, Building2, Calendar, FileText, DollarSign,
    Download, Hash, PrinterIcon, Edit
} from "lucide-react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Select from "react-select";
import Table from "../table/Table";
import SweetAlert from "../form/SweetAlert";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const PurchaseReturnList = () => {
    const navigate = useNavigate();
    const { t } = useLanguage();
    const { hasPermission } = usePermissions();
    const [returns, setReturns] = useState([]);
    const [depots, setDepots] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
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
            backgroundColor: state.isSelected ? "var(--primary)" : state.isFocused ? "var(--bg-hover)" : "var(--bg-card)",
            color: state.isSelected ? "#ffffff" : "var(--text-primary)",
            cursor: "pointer",
        }),
    };

    const fetchReturns = async () => {
        setLoading(true);
        try {
            const res = await axios.get("/api/purchase-return-list");
            setReturns(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            console.error("Fetch error:", error);
            SweetAlert.error("Error", "Failed to load purchase return data.");
            setReturns([]);
        } finally {
            setLoading(false);
        }
    };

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
        fetchReturns();
        if (isSuperAdmin) fetchDepots();
        fetchSuppliers();
    }, []);

    const filteredReturns = useMemo(() => {
        return returns.filter((r) => {
            if (selectedDepot !== "all" && String(r.depot_id) !== selectedDepot) {
                return false;
            }

            if (selectedSupplier && String(r.supplier_id) !== selectedSupplier.value) {
                return false;
            }

            if (fromDate) {
                const returnDate = r.date?.split('T')[0];
                if (returnDate < fromDate) return false;
            }
            if (toDate) {
                const returnDate = r.date?.split('T')[0];
                if (returnDate > toDate) return false;
            }

            const search = searchTerm.toLowerCase();
            if (search) {
                const matchInvoice = r.return_invoice_no?.toLowerCase().includes(search);
                const matchSupplier = r.supplier?.company_name?.toLowerCase().includes(search);
                if (!matchInvoice && !matchSupplier) return false;
            }

            return true;
        });
    }, [returns, selectedDepot, selectedSupplier, fromDate, toDate, searchTerm]);

    const effectiveItemsPerPage = itemsPerPage === "all" ? Math.max(filteredReturns.length, 1) : itemsPerPage;
    const currentItems = filteredReturns.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedDepot, selectedSupplier, fromDate, toDate]);

    const handleDownloadPdf = (returnInvoiceNo) => {
        window.open(`/api/purchase-return-invoice-pdf/${returnInvoiceNo}`, "_blank");
    };

    const handleEditReturn = async (row) => {
        const password = await SweetAlert.passwordPrompt(
            "Verify Password",
            `Enter your login password to edit return invoice ${row.return_invoice_no}.`
        );
        if (password === undefined) return;

        try {
            const res = await axios.post("/api/checkPass", { password });
            if (res.data.success) {
                navigate(`/purchase-return-edit/${row.id}`);
            } else {
                SweetAlert.toast(res.data.message || "Password mismatched!", "error");
            }
        } catch (error) {
            SweetAlert.toast(error.response?.data?.message || "Password verification failed.", "error");
        }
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
            header: <div className="flex items-center gap-1.5"><FileText size={14} className="text-primary" /><span>Return Invoice</span></div>,
            width: "14%",
            render: (row) => <span className="font-mono font-semibold">{row.return_invoice_no}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><Building2 size={14} className="text-primary" /><span>Supplier</span></div>,
            width: "18%",
            render: (row) => <span>{row.supplier?.company_name || "N/A"}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><DollarSign size={14} className="text-primary" /><span>Total Amount</span></div>,
            width: "12%",
            render: (row) => <span>{Number(row.total_amount).toLocaleString()}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><FileText size={14} className="text-primary" /><span>Note</span></div>,
            width: "15%",
            render: (row) => <span className="text-xs">{row.note || "—"}</span>
        },
        {
            header: "Action",
            width: "10%",
            render: (row) => (
                <div className="flex items-center gap-1.5">
                    {hasPermission("purchase_return.invoice_pdf") && (
                        <button
                            type="button"
                            onClick={() => handleDownloadPdf(row.return_invoice_no)}
                            className="btn btn-edit flex items-center gap-1"
                            title="Print"
                        >
                            <PrinterIcon size={15} />
                        </button>
                    )}
                    {hasPermission("purchase_return.edit") && (
                        <button
                            type="button"
                            onClick={() => handleEditReturn(row)}
                            className="btn btn-edit flex items-center gap-1"
                            title="Edit Purchase Return"
                        >
                            <Edit size={15} />
                        </button>
                    )}
                </div>
            ),
        },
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
                        <FileText size={16} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t("purchase_return_list_title", "Purchase Return List")}
                            </h1>
                            <span className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[11px] font-medium tabular-nums">
                                {filteredReturns.length}
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("purchase_return_list_sub", "Browse purchase return invoices, filter by supplier or date, and edit or reprint PDFs.")}
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    className="h-8 px-3.5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-none w-fit"
                    onClick={() => navigate("/purchase-return")}
                >
                    {t("new_purchase_return_btn", "+ New Purchase Return")}
                </button>
            </div>

            {/* FILTER TOOLBAR */}
            <div className="py-2 border-y border-[var(--border-subtle)]">
                <div className="flex flex-wrap items-end gap-2">
                    <div className="flex items-center gap-2 px-2.5 h-[36px] border border-[var(--border)] rounded bg-[var(--bg-subtle)] focus-within:bg-[var(--bg-card)] focus-within:border-[var(--primary)] flex-1 min-w-[200px] transition">
                        <Search className="text-[var(--text-muted)] shrink-0" size={15} />
                        <input
                            type="text"
                            placeholder={t("search_invoice_supplier", "Search invoice or supplier...")}
                            className="w-full outline-none text-sm bg-transparent text-[var(--text-primary)]"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    {isSuperAdmin && (
                        <div className="w-full sm:w-44 shrink-0">
                            <Select
                                options={[
                                    { value: "all", label: "All Depots" },
                                    ...depots,
                                ]}
                                value={[{ value: "all", label: "All Depots" }, ...depots].find((d) => d.value === selectedDepot) || null}
                                onChange={(opt) => setSelectedDepot(opt ? opt.value : "all")}
                                styles={customSelectStyles}
                                placeholder="Filter depot..."
                                isSearchable
                                isClearable
                                classNamePrefix="react-select"
                            />
                        </div>
                    )}

                    <div className="w-full sm:w-48 shrink-0">
                        <Select
                            options={suppliers}
                            value={selectedSupplier}
                            onChange={(opt) => setSelectedSupplier(opt)}
                            styles={customSelectStyles}
                            placeholder="Filter supplier..."
                            isSearchable
                            isClearable
                            classNamePrefix="react-select"
                        />
                    </div>

                    <div className="flex items-end gap-2 shrink-0">
                        <div className="flex flex-col">
                            <label className="text-[11px] font-medium text-[var(--text-secondary)] mb-0.5">{t("start_date", "Start Date")}</label>
                            <input
                                type="date"
                                className="h-[36px] px-2.5 border border-[var(--border)] rounded text-xs bg-[var(--bg-card)] text-[var(--text-primary)] outline-none"
                                value={fromDate}
                                onChange={(e) => setFromDate(e.target.value)}
                            />
                        </div>
                        <div className="flex flex-col">
                            <label className="text-[11px] font-medium text-[var(--text-secondary)] mb-0.5">{t("end_date", "End Date")}</label>
                            <input
                                type="date"
                                className="h-[36px] px-2.5 border border-[var(--border)] rounded text-xs bg-[var(--bg-card)] text-[var(--text-primary)] outline-none"
                                value={toDate}
                                onChange={(e) => setToDate(e.target.value)}
                            />
                        </div>
                    </div>
                </div>
            </div>

            <Table
                columns={columns}
                data={currentItems}
                loading={loading}
                totalItems={filteredReturns.length}
                itemsPerPage={effectiveItemsPerPage}
                itemsPerPageValue={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
            />
        </div>
    );
};

export default PurchaseReturnList;