import React, { useState, useEffect, useMemo } from "react";
import {
    Search, Building2, Calendar, FileText, DollarSign,
    Percent, Hash, PrinterIcon, Edit
} from "lucide-react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import Select from "react-select";
import Table from "../table/Table";
import SweetAlert from "../form/SweetAlert";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const PurchaseList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const isBn = lang === "bn";
    const { hasPermission } = usePermissions();
    const [purchases, setPurchases] = useState([]);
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
        fetchPurchases();
        if (isSuperAdmin) fetchDepots();
        fetchSuppliers();
    }, []);

    const filteredPurchases = useMemo(() => {
        return purchases.filter((p) => {
            if (selectedDepot !== "all" && String(p.depot_id) !== selectedDepot) {
                return false;
            }

            if (selectedSupplier && String(p.supplier_id) !== selectedSupplier.value) {
                return false;
            }

            if (fromDate) {
                const purchaseDate = p.date?.split('T')[0];
                if (purchaseDate < fromDate) return false;
            }
            if (toDate) {
                const purchaseDate = p.date?.split('T')[0];
                if (purchaseDate > toDate) return false;
            }

            const search = searchTerm.toLowerCase();
            if (search) {
                const matchInvoice = p.invoice_no?.toLowerCase().includes(search);
                const matchSupplier = p.supplier?.company_name?.toLowerCase().includes(search);
                if (!matchInvoice && !matchSupplier) return false;
            }

            return true;
        });
    }, [purchases, selectedDepot, selectedSupplier, fromDate, toDate, searchTerm]);

    const effectiveItemsPerPage = itemsPerPage === "all" ? Math.max(filteredPurchases.length, 1) : itemsPerPage;
    const currentItems = filteredPurchases.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedDepot, selectedSupplier, fromDate, toDate]);

    const handleDownloadPdf = (invoiceNo) => {
        window.open(`/api/purchase-invoice-pdf/${invoiceNo}`, "_blank");
    };

    const handleEditPurchase = async (row) => {
        const password = await SweetAlert.passwordPrompt(
            "Verify Password",
            `Enter your login password to edit purchase invoice ${row.invoice_no}.`
        );
        if (password === undefined) return;

        try {
            const res = await axios.post("/api/checkPass", { password });
            if (res.data.success) {
                navigate(`/purchase-edit/${row.id}`);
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
            render: (_, index) => <span className="text-muted-foreground">{index + 1}</span>,
        },
        {
            header: <div className="flex items-center gap-1.5"><Calendar size={14} className="text-primary" /><span>{isBn ? "তারিখ" : "Date"}</span></div>,
            width: "10%",
            render: (row) => <span>{formatDate(row.date)}</span>,
        },
        {
            header: <div className="flex items-center gap-1.5"><FileText size={14} className="text-primary" /><span>{isBn ? "ইনভয়েস নং" : "Invoice No"}</span></div>,
            width: "12%",
            render: (row) => (
                <span className="neu-well-inline px-2 py-0.5 rounded-lg text-xs font-mono font-semibold text-[var(--primary)]">
                    {row.invoice_no}
                </span>
            ),
        },
        {
            header: <div className="flex items-center gap-1.5"><Building2 size={14} className="text-primary" /><span>{isBn ? "সাপ্লায়ার" : "Supplier"}</span></div>,
            width: "18%",
            render: (row) => <span>{row.supplier?.company_name || (isBn ? "প্রযোজ্য নয়" : "N/A")}</span>,
        },
        {
            header: <div className="flex items-center gap-1.5"><DollarSign size={14} className="text-primary" /><span>{isBn ? "মোট টাকা" : "Amount"}</span></div>,
            width: "12%",
            render: (row) => <span>{Number(row.total_amount).toLocaleString()}</span>,
        },
        {
            header: <div className="flex items-center gap-1.5"><Percent size={14} className="text-primary" /><span>{isBn ? "ছাড়" : "Discount"}</span></div>,
            width: "10%",
            render: (row) => <span>{row.discount_amount || 0}</span>,
        },
        {
            header: <div className="flex items-center gap-1.5"><DollarSign size={14} className="text-primary" /><span>{isBn ? "নিট টাকা" : "Net Amount"}</span></div>,
            width: "12%",
            render: (row) => <span>{Number(row.total_amount - (row.discount_amount || 0)).toLocaleString()}</span>,
        },
        {
            header: <div className="flex items-center gap-1.5"><FileText size={14} className="text-primary" /><span>{isBn ? "নোট" : "Note"}</span></div>,
            width: "12%",
            render: (row) => <span className="text-xs">{row.note || "—"}</span>,
        },
        {
            header: isBn ? "অ্যাকশন" : "Action",
            width: "10%",
            render: (row) => (
                <div className="flex items-center gap-1.5">
                    {hasPermission("purchase.invoice_pdf") && (
                        <button
                            type="button"
                            onClick={() => handleDownloadPdf(row.invoice_no)}
                            className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--primary)] cursor-pointer transition"
                            title={isBn ? "প্রিন্ট" : "Print"}
                        >
                            <PrinterIcon size={15} />
                        </button>
                    )}
                    {hasPermission("purchase.edit") && (
                        <button
                            type="button"
                            onClick={() => handleEditPurchase(row)}
                            className="neu-btn w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--primary)] cursor-pointer transition"
                            title={isBn ? "ক্রয় সম্পাদনা" : "Edit Purchase"}
                        >
                            <Edit size={15} />
                        </button>
                    )}
                </div>
            ),
        },
    ];

    return (
        <div className="neu-purchase-list w-full p-2.5 sm:p-3 space-y-3">
            {/* PAGE HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div
                        className="neu-well-inline w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{ color: "var(--primary)" }}
                    >
                        <FileText size={19} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t("purchase_list_title", "Purchase List")}
                            </h1>
                            <span className="neu-well-inline px-2.5 py-0.5 rounded-full text-[var(--text-secondary)] text-xs lg:text-[13px] font-semibold tabular-nums">
                                {filteredPurchases.length}
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                            {t("purchase_list_sub", "Browse purchase invoices, filter by supplier or date, and reprint PDFs.")}
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    className="h-9 lg:h-10 px-4 rounded-xl neu-btn-primary text-white text-xs lg:text-sm font-semibold inline-flex items-center gap-1.5 w-fit shrink-0 cursor-pointer transition"
                    onClick={() => navigate("/purchase")}
                >
                    {t("new_purchase_btn", "+ New Purchase")}
                </button>
            </div>

            {/* FILTER TOOLBAR */}
            <div className="neu-card p-2.5 sm:p-3">
                <div className="flex flex-wrap items-end gap-2">
                    <div className="neu-well-inline flex items-center gap-2 px-3 h-10 rounded-xl w-full sm:flex-1 min-w-0 sm:min-w-[200px] border border-[var(--neu-bevel)] transition">
                        <Search className="text-[var(--text-muted)] shrink-0" size={16} />
                        <input
                            type="text"
                            placeholder={t("search_invoice_supplier", "Search invoice or supplier...")}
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
                                menuPortalTarget={document.body}
                                menuPosition="fixed"
                            />
                        </div>
                    )}

                    <div className="w-full sm:w-48 shrink-0">
                        <Select
                            options={suppliers}
                            value={selectedSupplier}
                            onChange={(opt) => setSelectedSupplier(opt)}
                            styles={customSelectStyles}
                            placeholder={isBn ? "সাপ্লায়ার ফিল্টার..." : "Filter supplier..."}
                            isSearchable
                            isClearable
                            classNamePrefix="react-select"
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                        />
                    </div>

                    <div className="flex items-end gap-2 shrink-0">
                        <div className="flex flex-col">
                            <label className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1">{t("start_date", "Start Date")}</label>
                            <input
                                type="date"
                                className="neu-well-inline h-10 px-3 border border-[var(--neu-bevel)] rounded-xl text-xs text-[var(--text-primary)] outline-none"
                                value={fromDate}
                                onChange={(e) => setFromDate(e.target.value)}
                            />
                        </div>
                        <div className="flex flex-col">
                            <label className="text-[11px] font-semibold text-[var(--text-secondary)] mb-1">{t("end_date", "End Date")}</label>
                            <input
                                type="date"
                                className="neu-well-inline h-10 px-3 border border-[var(--neu-bevel)] rounded-xl text-xs text-[var(--text-primary)] outline-none"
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
                totalItems={filteredPurchases.length}
                itemsPerPage={effectiveItemsPerPage}
                itemsPerPageValue={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
            />
            <style>{`
                @media (min-width: 1024px) {
                    .neu-purchase-list h1 {
                        font-size: 1.4rem !important;
                    }
                    .neu-purchase-list p {
                        font-size: 0.875rem !important;
                    }
                    .neu-purchase-list label {
                        font-size: 0.84rem !important;
                    }
                    .neu-purchase-list .text-\\[11px\\] {
                        font-size: 0.78rem !important;
                    }
                    .neu-purchase-list .text-xs {
                        font-size: 0.84rem !important;
                    }
                    .neu-purchase-list .text-sm {
                        font-size: 0.92rem !important;
                    }
                    .neu-purchase-list input,
                    .neu-purchase-list select,
                    .neu-purchase-list .react-select__control {
                        font-size: 0.9rem !important;
                    }
                    .neu-purchase-list button {
                        font-size: 0.84rem !important;
                    }
                    .neu-purchase-list .ui-table th {
                        font-size: 0.8rem !important;
                    }
                    .neu-purchase-list .ui-table td {
                        font-size: 0.88rem !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default PurchaseList;