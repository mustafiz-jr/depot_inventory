import React, { useState, useEffect, useMemo } from "react";
import {
    Search, Building2, Calendar, FileText, DollarSign,
    Percent, Download, Hash, User, PrinterIcon, Edit,
    List, BarChart3
} from "lucide-react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Select from "react-select";
import Table from "../table/Table";
import SweetAlert from "../form/SweetAlert";
import DateWiseSalesReport from "../report/DateWiseSalesReport";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const SaleList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const { hasPermission, hasAnyPermission } = usePermissions();
    const canViewDateWiseSales = hasAnyPermission(["reports.date_wise_sales", "reports.invoice_wise_sales"]);
    const canViewAnySalesReport = canViewDateWiseSales;
    const [activeTab, setActiveTab] = useState("list");
    const [sales, setSales] = useState([]);
    const [depots, setDepots] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [selectedCustomer, setSelectedCustomer] = useState(null);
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
            boxShadow: "var(--neu-inset-sm)",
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

    const fetchCustomers = async () => {
        try {
            const res = await axios.get("/api/customer-list");
            const options = (res.data || []).map((c) => ({
                value: String(c.id),
                label: `${c.organization_name} (${c.owner_name}) | ${c.address}`,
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

    const filteredSales = useMemo(() => {
        return sales.filter((s) => {
            if (selectedDepot !== "all" && String(s.depot_id) !== selectedDepot) {
                return false;
            }

            if (selectedCustomer && String(s.customer_id) !== selectedCustomer.value) {
                return false;
            }

            if (fromDate) {
                const saleDate = s.date?.split('T')[0];
                if (saleDate < fromDate) return false;
            }
            if (toDate) {
                const saleDate = s.date?.split('T')[0];
                if (saleDate > toDate) return false;
            }

            const search = searchTerm.toLowerCase();
            if (search) {
                const matchInvoice = s.invoice_no?.toLowerCase().includes(search);
                const matchCustomer = s.customer?.organization_name?.toLowerCase().includes(search);
                if (!matchInvoice && !matchCustomer) return false;
            }

            return true;
        });
    }, [sales, selectedDepot, selectedCustomer, fromDate, toDate, searchTerm]);

    const effectiveItemsPerPage = itemsPerPage === "all" ? Math.max(filteredSales.length, 1) : itemsPerPage;
    const currentItems = filteredSales.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedDepot, selectedCustomer, fromDate, toDate]);

    const handleDownloadPdf = (invoiceNo) => {
        window.open(`/api/sale-invoice-pdf/${invoiceNo}`, "_blank");
    };

    const handleEditSale = async (row) => {
        const password = await SweetAlert.passwordPrompt(
            "Verify Password",
            `Enter your login password to edit invoice ${row.invoice_no}.`
        );
        if (password === undefined) return;

        try {
            const res = await axios.post("/api/checkPass", { password });
            if (res.data.success) {
                navigate(`/sale-edit/${row.id}`);
            } else {
                SweetAlert.toast(res.data.message || "Password mismatched!", "error");
            }
        } catch (error) {
            SweetAlert.toast(error.response?.data?.message || "Password verification failed.", "error");
        }
    };

    const columns = [
        {
            header: <div className="flex items-center gap-1.5"><Hash size={14} className="text-primary" /><span>{isBn ? "ক্রমিক" : "SL"}</span></div>,
            width: "4%",
            align: "text-center",
            render: (_, i) => <span>{i + 1}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><Calendar size={14} className="text-primary" /><span>{isBn ? "তারিখ" : "Date"}</span></div>,
            width: "10%",
            render: (row) => <span>{formatDate(row.date)}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><FileText size={14} className="text-primary" /><span>{isBn ? "ইনভয়েস" : "Invoice"}</span></div>,
            width: "12%",
            render: (row) => (
                <span className="neu-well-inline px-2 py-0.5 rounded-lg text-xs font-mono font-semibold text-[var(--primary)]">
                    {row.invoice_no}
                </span>
            )
        },
        {
            header: <div className="flex items-center gap-1.5"><User size={14} className="text-primary" /><span>{isBn ? "কাস্টমার" : "Customer"}</span></div>,
            width: "18%",
            render: (row) => <span>{row.customer?.organization_name || (isBn ? "প্রযোজ্য নয়" : "N/A")}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><DollarSign size={14} className="text-primary" /><span>{isBn ? "মোট" : "Total"}</span></div>,
            width: "10%",
            render: (row) => <span>{Number(row.total_amount).toLocaleString()}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><Percent size={14} className="text-primary" /><span>{isBn ? "ছাড়" : "Discount"}</span></div>,
            width: "10%",
            render: (row) => <span>{row.discount_amount || 0}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><DollarSign size={14} className="text-primary" /><span>{isBn ? "নিট" : "Net"}</span></div>,
            width: "10%",
            render: (row) => <span>{Number(row.total_amount - (row.discount_amount || 0)).toLocaleString()}</span>
        },
        {
            header: <div className="flex items-center gap-1.5"><FileText size={14} className="text-primary" /><span>{isBn ? "নোট" : "Note"}</span></div>,
            width: "10%",
            render: (row) => <span className="text-xs">{row.note || "—"}</span>
        },
        {
            header: isBn ? "অ্যাকশন" : "Action",
            width: "10%",
            render: (row) => (
                <div className="flex items-center gap-1.5">
                    {hasPermission("sales.invoice_pdf") && (
                        <button
                            type="button"
                            onClick={() => handleDownloadPdf(row.invoice_no)}
                            className="btn btn-edit flex items-center gap-1"
                            title={isBn ? "প্রিন্ট" : "Print"}
                        >
                            <PrinterIcon size={15} />
                        </button>
                    )}
                    {hasPermission("sales.edit") && (
                        <button
                            type="button"
                            onClick={() => handleEditSale(row)}
                            className="btn btn-edit flex items-center gap-1"
                            title={isBn ? "বিক্রয় সম্পাদনা" : "Edit Sale"}
                        >
                            <Edit size={15} />
                        </button>
                    )}
                </div>
            ),
        },
    ];

    const effectiveReportDepot = selectedDepot === "all" ? "" : selectedDepot;

    return (
        <div className="neu-sale-list w-full p-2.5 sm:p-3 space-y-3">
            {/* PAGE HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-3">
                    <div
                        className="neu-icon-well neu-icon-well--lg neu-icon-well--primary w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    >
                        {activeTab === "reports" ? <BarChart3 size={18} /> : <FileText size={18} />}
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                                {activeTab === "reports"
                                    ? (isBn ? "বিক্রয় রিপোর্ট" : "Sales Reports")
                                    : t("sale_list_title", "Sale List")}
                            </h1>
                            {activeTab === "list" && (
                                <span className="neu-chip px-2 py-0.5 rounded-full text-[var(--text-secondary)] text-[11px] font-semibold tabular-nums">
                                    {filteredSales.length}
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            {activeTab === "reports"
                                ? (isBn
                                    ? "তারিখভিত্তিক বিক্রয় রিপোর্ট (প্রোডাক্ট/ইনভয়েস ভিত্তিক) দেখুন।"
                                    : "Generate date-wise sales reports (product or invoice wise).")
                                : t("sale_list_sub", "Browse sales invoices, filter by customer or date, and reprint PDFs.")}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {canViewAnySalesReport && (
                        <div className="neu-tab-track inline-flex items-center gap-1 p-1 rounded-xl">
                            <button
                                type="button"
                                onClick={() => setActiveTab("list")}
                                className={`neu-tab-btn px-3 py-1.5 min-h-[34px] sm:min-h-[30px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                    activeTab === "list" ? "neu-tab-btn--active" : ""
                                }`}
                            >
                                <List size={13} />
                                {isBn ? "তালিকা" : "List"}
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab("reports")}
                                className={`neu-tab-btn px-3 py-1.5 min-h-[34px] sm:min-h-[30px] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                    activeTab === "reports" ? "neu-tab-btn--active" : ""
                                }`}
                            >
                                <BarChart3 size={13} />
                                {isBn ? "রিপোর্ট" : "Reports"}
                            </button>
                        </div>
                    )}

                    <button
                        type="button"
                        className="h-9 px-3.5 rounded-xl neu-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 w-fit cursor-pointer"
                        onClick={() => navigate("/sale")}
                    >
                        {t("new_sale_btn", "+ New Sale")}
                    </button>
                </div>
            </div>

            {activeTab === "reports" && canViewAnySalesReport ? (
                <div className="space-y-3">
                    {isSuperAdmin && (
                        <div className="neu-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                                <Building2 size={14} className="text-[var(--primary)]" />
                                {isBn ? "রিপোর্টের জন্য ডিপো নির্বাচন করুন" : "Select Depot for Reports"}
                            </span>
                            <div className="w-full sm:w-56 shrink-0">
                                <Select
                                    options={[{ value: "all", label: isBn ? "সব ডিপো" : "All Depots" }, ...depots]}
                                    value={[{ value: "all", label: isBn ? "সব ডিপো" : "All Depots" }, ...depots].find((d) => d.value === selectedDepot) || null}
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

                    <div className="max-w-2xl">
                        {canViewDateWiseSales && (
                            <DateWiseSalesReport selectedDepot={effectiveReportDepot} />
                        )}
                    </div>
                </div>
            ) : (
                <>
                    {/* FILTER TOOLBAR */}
                    <div className="py-2 border-y border-[var(--border-subtle)]">
                        <div className="flex flex-wrap items-end gap-2">
                            <div className="neu-well-inline flex items-center gap-2 px-3 h-10 rounded-xl w-full sm:flex-1 min-w-0 sm:min-w-[200px] border border-[var(--neu-bevel)] transition">
                                <Search className="text-[var(--text-muted)] shrink-0" size={15} />
                                <input
                                    type="text"
                                    placeholder={t("search_invoice_customer", "Search invoice or customer...")}
                                    className="w-full h-full !bg-transparent !border-0 !shadow-none !p-0 outline-none text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>

                            {isSuperAdmin && (
                                <div className="w-full sm:w-44 shrink-0">
                                    <Select
                                        options={[
                                            { value: "all", label: isBn ? "সব ডিপো" : "All Depots" },
                                            ...depots,
                                        ]}
                                        value={[{ value: "all", label: isBn ? "সব ডিপো" : "All Depots" }, ...depots].find((d) => d.value === selectedDepot) || null}
                                        onChange={(opt) => setSelectedDepot(opt ? opt.value : "all")}
                                        styles={customSelectStyles}
                                        placeholder={isBn ? "ডিপো ফিল্টার..." : "Filter depot..."}
                                        isSearchable
                                        isClearable
                                        classNamePrefix="react-select"
                                    />
                                </div>
                            )}

                            <div className="w-full sm:w-48 shrink-0">
                                <Select
                                    options={customers}
                                    value={selectedCustomer}
                                    onChange={(opt) => setSelectedCustomer(opt)}
                                    styles={customSelectStyles}
                                    placeholder={isBn ? "কাস্টমার ফিল্টার..." : "Filter customer..."}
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
                                        className="h-10 px-2.5 rounded-xl text-xs text-[var(--text-primary)] outline-none"
                                        value={fromDate}
                                        onChange={(e) => setFromDate(e.target.value)}
                                    />
                                </div>
                                <div className="flex flex-col">
                                    <label className="text-[11px] font-medium text-[var(--text-secondary)] mb-0.5">{t("end_date", "End Date")}</label>
                                    <input
                                        type="date"
                                        className="h-10 px-2.5 rounded-xl text-xs text-[var(--text-primary)] outline-none"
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
                        rowAnimation="dr-row-slide-right"
                        loading={loading}
                        totalItems={filteredSales.length}
                        itemsPerPage={effectiveItemsPerPage}
                        itemsPerPageValue={itemsPerPage}
                        onItemsPerPageChange={setItemsPerPage}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                    />
                </>
            )}
            <style>{`
                @media (min-width: 1024px) {
                    .neu-sale-list h1 {
                        font-size: 1.4rem !important;
                    }
                    .neu-sale-list p {
                        font-size: 0.875rem !important;
                    }
                    .neu-sale-list label {
                        font-size: 0.84rem !important;
                    }
                    .neu-sale-list .text-\\[11px\\] {
                        font-size: 0.78rem !important;
                    }
                    .neu-sale-list .text-xs {
                        font-size: 0.84rem !important;
                    }
                    .neu-sale-list .text-sm {
                        font-size: 0.92rem !important;
                    }
                    .neu-sale-list input,
                    .neu-sale-list select,
                    .neu-sale-list .react-select__control {
                        font-size: 0.9rem !important;
                    }
                    .neu-sale-list button {
                        font-size: 0.84rem !important;
                    }
                    .neu-sale-list .ui-table th {
                        font-size: 0.8rem !important;
                    }
                    .neu-sale-list .ui-table td {
                        font-size: 0.88rem !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default SaleList;