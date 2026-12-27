import React, { useState, useEffect } from "react";
import {
    Search, Building2, Filter, Plus, User, Phone, DollarSign,
    Calendar, CreditCard, TrendingUp, CheckCircle, XCircle,
    Percent, Clock, Hash, Briefcase, Activity, RefreshCw
} from "lucide-react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import Table from "../table/Table";
import ListImportExport from "../ListImportExport";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const LoanList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const isBn = lang === "bn";
    const [loans, setLoans] = useState([]);
    const [depots, setDepots] = useState([]);

    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [selectedStatus, setSelectedStatus] = useState("all");

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [loading, setLoading] = useState(true);

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin =
        userRole === "super-admin" || localStorage.getItem("role_id") === "1";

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
        fetchLoans();
        if (isSuperAdmin) fetchDepots();
    }, [isSuperAdmin]);

    const fetchLoans = async () => {
        setLoading(true);
        try {
            const [loanRes, depotRes] = await Promise.all([
                axios.get("/api/loan-list"),
                isSuperAdmin
                    ? axios.get("/api/depot-list")
                    : Promise.resolve({ data: [] }),
            ]);

            setLoans(Array.isArray(loanRes.data) ? loanRes.data : []);
            if (isSuperAdmin) {
                const depotOptions = (depotRes.data || []).map((d) => ({
                    value: String(d.id),
                    label: d.name,
                }));
                setDepots(depotOptions);
            }
        } catch (error) {
            console.error("Fetch error:", error);
            SweetAlert.error("Error", "Failed to load loan data.");
            setLoans([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchDepots = async () => {
        try {
            const response = await axios.get("/api/depot-list");
            const options = (response.data || []).map((d) => ({
                value: String(d.id),
                label: d.name,
            }));
            setDepots(options);
        } catch (error) {
            console.error("Depot fetch error:", error);
        }
    };

    const handleDelete = async (id) => {
        const result = await SweetAlert.confirm(
            "Delete Loan?",
            "This action cannot be undone. Are you sure you want to proceed?",
        );

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/loan-delete/${id}`);
                setLoans(loans.filter((loan) => loan.id !== id));
                SweetAlert.toast("The loan record has been deleted.", "success");
            } catch (error) {
                SweetAlert.error(
                    "Error!",
                    error.response?.data?.message || "Failed to delete.",
                );
            }
        }
    };

    const handleGenerateSingleInterest = async (id) => {
        const result = await SweetAlert.confirm(
            "Generate Interest?",
            "This will calculate monthly interest and add it to the ledger. Continue?",
        );

        if (result.isConfirmed) {
            setLoading(true);

            try {
                const response = await axios.post(
                    `/api/private-loan-interest/${id}`,
                );

                await fetchLoans();

                setLoading(false);

                SweetAlert.toast(
                    `Interest of ${Number(response.data.interest_amount).toLocaleString()} has been added.`,
                    "success"
                );
            } catch (error) {
                setLoading(false);
                SweetAlert.error(
                    "Error!",
                    error.response?.data?.message ||
                    "Failed to generate interest.",
                );
            }
        }
    };

    const handleGenerateAllInterest = async () => {
        const depotLabel =
            selectedDepot === "all" ? "all depots" : "the selected depot";

        const result = await SweetAlert.confirm(
            "Generate Interest?",
            `Do you want to generate interest for private investors in ${depotLabel}? Continue?`,
        );

        if (result.isConfirmed) {
            setLoading(true);
            try {
                const response = await axios.post(
                    `/api/all-private-loan-interest`,
                    {
                        depot_id: selectedDepot,
                    },
                );

                await fetchLoans();
                SweetAlert.toast(
                    `Total Interest of ${Number(response.data.total_interest_added).toLocaleString()} has been added.`,
                    "success"
                );
            } catch (error) {
                SweetAlert.error(
                    "Error!",
                    error.response?.data?.message ||
                    "Failed to generate interest.",
                );
            } finally {
                setLoading(false);
            }
        }
    };

    const filteredLoans = loans.filter((loan) => {
        const matchesSearch =
            loan.lender_name
                ?.toLowerCase()
                .includes(searchTerm.toLowerCase()) ||
            loan.loan_reference_no
                ?.toLowerCase()
                .includes(searchTerm.toLowerCase());
        const matchesDepot =
            selectedDepot === "all" ||
            String(loan.depot_id) === String(selectedDepot);
        const matchesStatus =
            selectedStatus === "all" || loan.status === selectedStatus;
        return matchesSearch && matchesDepot && matchesStatus;
    });

    const effectiveItemsPerPage = itemsPerPage === "all" ? Math.max(filteredLoans.length, 1) : itemsPerPage;
    const currentItems = filteredLoans.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage,
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedDepot, selectedStatus]);

    const columns = [
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Hash size={14} className="text-primary" />
                    <span>{isBn ? "ক্রমিক" : "SL"}</span>
                </div>
            ),
            width: "4%",
            align: "text-center",
            render: (_, index) => (
                <span className="text-[var(--text-muted)] tabular-nums">{index + 1}</span>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <User size={14} className="text-[var(--primary)]" />
                    <span>{isBn ? "লোনের পরিচয়" : "Loan Identity"}</span>
                </div>
            ),
            width: "20%",
            render: (row) => (
                <div className="flex flex-col">
                    <div className="flex items-center gap-1.5">
                        <User size={13} className="text-[var(--primary)] shrink-0" />
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {row.lender_name}
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1">
                        <Phone size={12} className="text-[var(--text-muted)] shrink-0" />
                        <span className="text-xs text-[var(--text-secondary)] tabular-nums">{row.lender_phone || "N/A"}</span>
                    </div>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <DollarSign size={14} className="text-[var(--primary)]" />
                    <span>{isBn ? "টাকার বিবরণ" : "Amount Details"}</span>
                </div>
            ),
            width: "18%",
            render: (row) => (
                <div className="text-xs space-y-1 text-[var(--text-secondary)]">
                    <div className="flex items-center gap-1.5">
                        <DollarSign size={12} className="text-[var(--text-muted)] shrink-0" />
                        <span>
                            {isBn ? "আসল" : "Principal"}:{" "}
                            <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                                {Number(row.principal_amount).toLocaleString()}
                            </span>
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <CreditCard size={12} className="text-[var(--text-muted)] shrink-0" />
                        <span>
                            {isBn ? "প্রদেয়" : "Payable"}:{" "}
                            <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                                {Number(row.total_payable_computed).toLocaleString()}
                            </span>
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Percent size={12} className="text-[var(--text-muted)] shrink-0" />
                        <span>
                            {isBn ? "বার্ষিক সুদ" : "Interest/Year"}:{" "}
                            <span className="font-medium text-[var(--text-primary)] tabular-nums">
                                {row.annual_interest_rate}%
                            </span>
                        </span>
                    </div>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <CheckCircle size={14} className="text-[var(--primary)]" />
                    <span>{isBn ? "পরিশোধ ও বাকি" : "Paid & Due"}</span>
                </div>
            ),
            width: "18%",
            render: (row) => {
                const paid = Number(row.total_paid_amount) || 0;
                const due = Number(row.current_balance_due) || 0;
                const isBank = row.lender_type === "bank";
                return (
                    <div className="flex flex-col text-xs space-y-1 text-[var(--text-secondary)]">
                        <div className="flex items-center gap-1.5">
                            <CheckCircle size={12} style={{ color: "var(--success)" }} className="shrink-0" />
                            <span>
                                {isBn ? "পরিশোধ" : "Paid"}:{" "}
                                <b className="tabular-nums" style={{ color: "var(--success)" }}>
                                    {paid.toLocaleString()}
                                </b>
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <XCircle size={12} style={{ color: "var(--danger)" }} className="shrink-0" />
                            <span>
                                {isBn ? "বাকি" : "Due"}:{" "}
                                <b className="tabular-nums" style={{ color: "var(--danger)" }}>
                                    {due.toLocaleString()}
                                </b>
                            </span>
                        </div>
                        <span
                            className="text-[11px] font-semibold py-0.5 px-2 rounded-full border text-center inline-flex items-center justify-center gap-1 w-fit mt-0.5"
                            style={{
                                backgroundColor: isBank ? "var(--info-bg)" : "var(--warning-bg)",
                                color: isBank ? "var(--info)" : "var(--warning)",
                                borderColor: isBank ? "var(--info-border)" : "var(--warning-border)",
                            }}
                        >
                            <Building2 size={10} />
                            {isBank
                                ? (isBn ? "ব্যাংক" : "BANK")
                                : row.lender_type === "private_investor"
                                    ? (isBn ? "প্রাইভেট ইনভেস্টর" : "PRIVATE INVESTOR")
                                    : row.lender_type?.toUpperCase()}
                        </span>
                    </div>
                );
            },
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Calendar size={14} className="text-[var(--primary)]" />
                    <span>{isBn ? "মেয়াদ ও তারিখ" : "Duration & Dates"}</span>
                </div>
            ),
            width: "15%",
            render: (row) => (
                <div className="flex flex-col space-y-1">
                    <div className="flex items-center gap-1.5">
                        <Clock size={12} className="text-[var(--text-muted)] shrink-0" />
                        <span className="font-semibold text-xs text-[var(--text-primary)] tabular-nums">
                            {row.loan_duration_value} {row.loan_duration_unit}
                        </span>
                    </div>
                    <div className="flex flex-col text-xs text-[var(--text-secondary)] space-y-0.5">
                        <div className="flex items-center gap-1">
                            <Calendar size={10} className="text-[var(--text-muted)] shrink-0" />
                            <span className="tabular-nums">{isBn ? "শুরু" : "Start"}: {row.start_date}</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <Calendar size={10} className="text-[var(--text-muted)] shrink-0" />
                            <span className="tabular-nums">{isBn ? "শেষ" : "End"}: {row.end_date || "N/A"}</span>
                        </div>
                    </div>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    {isSuperAdmin ? <Building2 size={14} className="text-[var(--primary)]" /> : <Activity size={14} className="text-[var(--primary)]" />}
                    <span>{isSuperAdmin ? (isBn ? "ডিপো ও অবস্থা" : "Depot & Status") : (isBn ? "অবস্থা" : "Status")}</span>
                </div>
            ),
            width: "15%",
            render: (row) => (
                <div className="flex flex-col gap-1.5 items-center">
                    {isSuperAdmin && (
                        <div className="flex items-center gap-1 text-xs font-semibold text-[var(--text-primary)]">
                            <Building2 size={12} className="text-[var(--primary)] shrink-0" />
                            <span>{row.depot?.name || "N/A"}</span>
                        </div>
                    )}
                    <span
                        className={` ${row.status === "active"
                            ? "active-badge"
                            : row.status === "completed"
                                ? "success-badge"
                                : "inactive-badge"
                            }`}
                    >
                        <Activity size={10} />
                        {row.status === "active"
                            ? (isBn ? "চালু" : "active")
                            : row.status === "completed"
                                ? (isBn ? "সম্পন্ন" : "completed")
                                : row.status === "inactive"
                                    ? (isBn ? "বন্ধ" : "inactive")
                                    : row.status}
                    </span>
                    {row.lender_type === "private_investor" && hasPermission("loans.interest_generate") && (
                        <button
                            type="button"
                            onClick={() => handleGenerateSingleInterest(row.id)}
                            disabled={loading}
                            className="px-2 py-1 rounded border text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                            style={{
                                backgroundColor: "var(--warning-bg)",
                                borderColor: "var(--warning-border)",
                                color: "var(--warning)",
                            }}
                            title={isBn ? "মাসিক সুদ তৈরি করুন" : "Generate Monthly Interest"}
                        >
                            <TrendingUp size={11} />
                            {loading ? "..." : (isBn ? "+ মাসিক সুদ" : "+ Interest/Month")}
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
                        <CreditCard size={16} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t("loan_registry", "Loan Registry")}
                            </h1>
                            <span className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[11px] font-medium tabular-nums">
                                {filteredLoans.length}
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("loan_registry_sub", "Track bank and private investor loans, interest, and due balances.")}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <ListImportExport
                        listType="loans"
                        onImportSuccess={fetchLoans}
                    />
                    <button
                        type="button"
                        onClick={() => navigate("/loan-create")}
                        className="h-8 px-3.5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-none"
                    >
                        <Plus size={14} /> {t("add_loan", "Add Loan")}
                    </button>
                </div>
            </div>

            {/* FILTER TOOLBAR */}
            <div className="py-2 border-y border-[var(--border-subtle)]">
                <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
                    <div className="flex items-center gap-2 px-2.5 h-[36px] border border-[var(--border)] rounded bg-[var(--bg-subtle)] focus-within:bg-[var(--bg-card)] focus-within:border-[var(--primary)] flex-1 transition">
                        <Search className="text-[var(--text-muted)] shrink-0" size={15} />
                        <input
                            type="text"
                            placeholder={t("search_loans", "Search reference or lender...")}
                            className="w-full outline-none text-sm bg-transparent text-[var(--text-primary)]"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    {isSuperAdmin && (
                        <div className="w-full md:w-52 shrink-0">
                            <Select
                                options={[
                                    { value: "all", label: isBn ? "সকল ডিপো" : "All Depots" },
                                    ...depots,
                                ]}
                                value={[
                                    { value: "all", label: isBn ? "সকল ডিপো" : "All Depots" },
                                    ...depots,
                                ].find((d) => d.value === selectedDepot) || null}
                                onChange={(opt) =>
                                    setSelectedDepot(opt ? opt.value : "all")
                                }
                                styles={customSelectStyles}
                                placeholder={isBn ? "ডিপো ফিল্টার..." : "Filter depot..."}
                                isSearchable
                                isClearable
                                classNamePrefix="react-select"
                            />
                        </div>
                    )}

                    <select
                        className="h-[36px] px-2.5 border border-[var(--border)] rounded text-xs font-medium bg-[var(--bg-card)] text-[var(--text-primary)] outline-none shrink-0"
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                    >
                        <option value="all">{isBn ? "সকল অবস্থা" : "All Status"}</option>
                        <option value="active">{isBn ? "চালু" : "Active"}</option>
                        <option value="inactive">{isBn ? "বন্ধ" : "Inactive"}</option>
                        <option value="completed">{isBn ? "সম্পন্ন" : "Completed"}</option>
                    </select>

                    {hasPermission("loans.interest_generate") && (
                        <button
                            type="button"
                            onClick={() => handleGenerateAllInterest()}
                            disabled={loading}
                            className="h-[36px] px-3.5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50 transition cursor-pointer shadow-none"
                            title={isBn ? "প্রাইভেট ইনভেস্টরদের মাসিক সুদ তৈরি করুন" : "Generate Monthly Interest for Private Investors"}
                        >
                            {loading ? (
                                <>
                                    <RefreshCw size={14} className="animate-spin" />
                                    {isBn ? "প্রসেসিং..." : "Processing..."}
                                </>
                            ) : (
                                <>
                                    <TrendingUp size={14} />
                                    {t("all_interests_month", "All Interests/Month")}
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>

            <Table
                columns={columns}
                data={currentItems}
                loading={loading}
                totalItems={filteredLoans.length}
                itemsPerPage={effectiveItemsPerPage}
                itemsPerPageValue={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
                onEdit={hasPermission("loans.edit") ? (row) => navigate(`/loan-update/${row.id}`) : null}
                onDelete={hasPermission("loans.delete") ? handleDelete : null}
            />
        </div>
    );
};

export default LoanList;