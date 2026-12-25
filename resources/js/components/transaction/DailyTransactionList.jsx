import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Plus, Search, DollarSign, Printer, Banknote, Landmark } from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import Table from "../table/Table";
import Select from "react-select";
import { useLanguage } from "../../context/LanguageContext";

const EMPTY_SUMMARY = {
    cash_inflow: 0,
    cash_outflow: 0,
    cash_in_hand: 0,
    bank_inflow: 0,
    bank_outflow: 0,
    bank_balance: 0,
};

const DailyTransactionList = () => {
    const navigate = useNavigate();
    const { t } = useLanguage();
    const today = new Date().toISOString().split("T")[0];

    const [transactions, setTransactions] = useState([]);
    const [summary, setSummary] = useState(EMPTY_SUMMARY);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDate, setSelectedDate] = useState(today);
    const [typeFilter, setTypeFilter] = useState("");
    const [methodFilter, setMethodFilter] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = userRole === "super-admin" || localStorage.getItem("role_id") === "1";
    const [depotOptions, setDepotOptions] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("all");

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

    const formatAmount = (val) =>
        Number(val || 0).toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

    useEffect(() => {
        if (!isSuperAdmin) return;
        axios
            .get("/api/depot-list")
            .then((response) => {
                const options = [
                    { value: "all", label: "ALL DEPOTS" },
                    ...(response.data || []).map((d) => ({
                        value: String(d.id),
                        label: d.name.toUpperCase(),
                    })),
                ];
                setDepotOptions(options);
            })
            .catch((error) => {
                console.error("Error fetching depots:", error);
            });
    }, [isSuperAdmin]);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const params = {};
            if (searchTerm.trim()) params.search = searchTerm.trim();
            if (selectedDate) params.date = selectedDate;
            if (typeFilter) params.type = typeFilter;
            if (methodFilter) params.payment_method = methodFilter;
            if (isSuperAdmin && selectedDepot && selectedDepot !== "all") {
                params.depot_id = selectedDepot;
            }

            const response = await axios.get("/api/daily-transactions", { params });
            const payload = response.data;

            if (Array.isArray(payload)) {
                setTransactions(payload);
                setSummary(EMPTY_SUMMARY);
            } else {
                setTransactions(payload?.data || []);
                setSummary({ ...EMPTY_SUMMARY, ...(payload?.summary || {}) });
            }
        } catch (error) {
            SweetAlert.error("Error", "Failed to load transactions.");
        } finally {
            setLoading(false);
        }
    }, [searchTerm, selectedDate, typeFilter, methodFilter, selectedDepot, isSuperAdmin]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchData();
        }, 200);
        return () => clearTimeout(timer);
    }, [fetchData]);

    const handleDelete = async (id) => {
        const result = await SweetAlert.confirm(
            "Delete Entry?",
            "This action cannot be undone."
        );
        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/daily-transaction/${id}`);
                SweetAlert.toast("Entry deleted successfully.", "success");
                fetchData();
            } catch (error) {
                SweetAlert.error(
                    "Error",
                    error.response?.data?.message || "Failed to delete entry."
                );
            }
        }
    };

    const handlePrintSummary = () => {
        if (!selectedDate) {
            SweetAlert.warning(
                "Select Date",
                "Please select a date to generate the daily report."
            );
            return;
        }
        if (isSuperAdmin && (!selectedDepot || selectedDepot === "all")) {
            SweetAlert.warning(
                "Select Depot",
                "Please select a specific depot to generate the report."
            );
            return;
        }

        let url = `/api/daily-transaction-report?date=${selectedDate}`;
        if (isSuperAdmin && selectedDepot && selectedDepot !== "all") {
            url += `&depot_id=${selectedDepot}`;
        }
        window.open(url, "_blank");
    };

    const methodLabel = (method) => {
        if (method === "bank") return "Online Bank";
        if (method === "online") return "Mobile Bank";
        return "Hand Cash";
    };

    const methodBadgeClass = () =>
        "bg-gray-100 text-gray-700 border border-[var(--border)]";

    const filteredData = transactions;
    const effectiveItemsPerPage = itemsPerPage === "all" ? Math.max(filteredData.length, 1) : itemsPerPage;
    const paginatedData = filteredData.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage
    );

    const columns = [
        {
            header: "Date",
            width: "10%",
            render: (row) => <span className="font-medium">{row.date}</span>,
        },
        {
            header: "Method",
            width: "9%",
            render: (row) => {
                const method = row.payment_method || "cash";
                return (
                    <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-sm ${methodBadgeClass()}`}
                    >
                        {methodLabel(method)}
                    </span>
                );
            },
        },
        {
            header: "Type",
            width: "9%",
            render: (row) => (
                <span className={row.type === "income" ? "active-badge" : "inactive-badge"}>
                    {row.type === "income" ? "Income" : "Expense"}
                </span>
            ),
        },
        {
            header: "Amount",
            width: "14%",
            align: "text-right",
            render: (row) => (
                <span className={`font-bold ${row.type === "income" ? "text-green-600" : "text-red-600"}`}>
                    {row.type === "income" ? "+" : "-"} {formatAmount(row.amount)} TK
                </span>
            ),
        },
        {
            header: "Category",
            width: "17%",
            render: (row) => row.category || "—",
        },
        {
            header: "Reference",
            width: "13%",
            render: (row) => (
                <span className="font-mono text-xs">{row.reference_no || "—"}</span>
            ),
        },
        {
            header: "Note",
            width: "",
            render: (row) => (
                <span className="text-sm text-gray-500 break-words whitespace-normal">
                    {row.note || "—"}
                </span>
            ),
        },
    ];

    return (
        <div className="p-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                    <h2 className="page-title flex items-center gap-2">
                        <DollarSign size={18} className="text-primary" />
                        Daily Transactions
                    </h2>
                    <p className="text-xs mt-1 text-[var(--primary)]">
                        {selectedDate ? `Date: ${selectedDate}` : "All Dates"} • Total Entries:{" "}
                        <span className="font-bold">{filteredData.length}</span>
                    </p>
                </div>
                <button
                    onClick={() => navigate("/daily-transaction/create")}
                    className="h-8 px-3.5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-none flex items-center gap-2"
                >
                    <Plus size={14} /> New Transaction
                </button>
            </div>

            {/* Cash & Bank Reconciliation Summary Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mt-4">
                <div className="border border-[var(--border)] bg-white rounded-sm p-3">
                    <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-[var(--primary)] mb-2 pb-1 border-b border-[var(--border)]">
                        <Banknote size={15} /> {t("cash_flow_summary", "Cash Flow Summary")}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="bg-gray-50 border border-[var(--border)] rounded-sm p-2">
                            <div className="text-[11px] text-gray-500">{t("cash_inflow", "Cash Inflow")}</div>
                            <div className="text-sm font-bold text-gray-800">
                                {formatAmount(summary.cash_inflow)} TK
                            </div>
                        </div>
                        <div className="bg-gray-50 border border-[var(--border)] rounded-sm p-2">
                            <div className="text-[11px] text-gray-500">{t("cash_outflow", "Cash Outflow")}</div>
                            <div className="text-sm font-bold text-gray-800">
                                {formatAmount(summary.cash_outflow)} TK
                            </div>
                        </div>
                        <div className="bg-gray-100 border border-[var(--primary)] rounded-sm p-2">
                            <div className="text-[11px] text-[var(--primary)] font-semibold">{t("cash_in_hand", "Cash-in-Hand")}</div>
                            <div className="text-sm font-bold text-[var(--primary)]">
                                {formatAmount(summary.cash_in_hand)} TK
                            </div>
                        </div>
                    </div>
                </div>

                <div className="border border-[var(--border)] bg-white rounded-sm p-3">
                    <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-[var(--primary)] mb-2 pb-1 border-b border-[var(--border)]">
                        <Landmark size={15} /> {t("bank_flow_summary", "Bank / Online Flow Summary")}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="bg-gray-50 border border-[var(--border)] rounded-sm p-2">
                            <div className="text-[11px] text-gray-500">{t("bank_inflow", "Bank/Online In")}</div>
                            <div className="text-sm font-bold text-gray-800">
                                {formatAmount(summary.bank_inflow)} TK
                            </div>
                        </div>
                        <div className="bg-gray-50 border border-[var(--border)] rounded-sm p-2">
                            <div className="text-[11px] text-gray-500">{t("bank_outflow", "Bank/Online Out")}</div>
                            <div className="text-sm font-bold text-gray-800">
                                {formatAmount(summary.bank_outflow)} TK
                            </div>
                        </div>
                        <div className="bg-gray-100 border border-[var(--primary)] rounded-sm p-2">
                            <div className="text-[11px] text-[var(--primary)] font-semibold">{t("bank_balance", "Bank Balance")}</div>
                            <div className="text-sm font-bold text-[var(--primary)]">
                                {formatAmount(summary.bank_balance)} TK
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Method Tabs */}
            <div className="flex flex-wrap items-center gap-2 mt-4">
                {[
                    { value: "", label: t("all_methods", "All Methods") },
                    { value: "cash", label: t("hand_cash", "Hand Cash") },
                    { value: "bank", label: t("online_bank", "Online Bank") },
                    { value: "online", label: t("mobile_bank", "Mobile Bank") },
                ].map((tab) => (
                    <button
                        key={tab.value || "all"}
                        type="button"
                        onClick={() => {
                            setMethodFilter(tab.value);
                            setCurrentPage(1);
                        }}
                        className={`px-3 py-1 rounded text-xs font-semibold border transition ${
                            methodFilter === tab.value
                                ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                                : "bg-white text-gray-700 border-[var(--border)] hover:bg-gray-50"
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Filters */}
            <div className="form-group mt-3 flex flex-wrap items-end gap-3">
                <div className="flex items-center gap-2 w-full sm:w-64 pl-2 pr-4 py-2 border border-[var(--border)] rounded-sm text-sm bg-white">
                    <Search size={16} className="text-muted-foreground" />
                    <input
                        type="text"
                        placeholder="Search by category, reference, note..."
                        className="w-full focus:outline-0"
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value);
                            setCurrentPage(1);
                        }}
                    />
                </div>

                {isSuperAdmin && (
                    <div className="w-full sm:w-auto sm:min-w-[180px]">
                        <Select
                            options={depotOptions}
                            value={depotOptions.find((opt) => opt.value === selectedDepot)}
                            onChange={(opt) => {
                                setSelectedDepot(opt ? opt.value : "all");
                                setCurrentPage(1);
                            }}
                            styles={customSelectStyles}
                            isSearchable={true}
                            isClearable={true}
                            placeholder="Filter by Depot"
                        />
                    </div>
                )}

                <div className="flex flex-col">
                    <label className="form-label">Type</label>
                    <select
                        className="border border-[var(--border)] rounded-sm px-2 py-1.5 text-sm bg-white focus:outline-none w-full sm:w-auto sm:min-w-[120px]"
                        value={typeFilter}
                        onChange={(e) => {
                            setTypeFilter(e.target.value);
                            setCurrentPage(1);
                        }}
                    >
                        <option value="">All Types</option>
                        <option value="income">Income</option>
                        <option value="expense">Expense</option>
                    </select>
                </div>

                <div className="flex flex-col">
                    <label className="form-label">Date</label>
                    <input
                        type="date"
                        className="border border-[var(--border)] rounded-sm px-2 py-1.5 text-sm bg-white focus:outline-none"
                        value={selectedDate}
                        onChange={(e) => {
                            setSelectedDate(e.target.value);
                            setCurrentPage(1);
                        }}
                    />
                </div>

                <div className="flex items-center gap-2">
                    {selectedDate && (
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedDate("");
                                setCurrentPage(1);
                            }}
                            className="text-sm text-red-500 hover:text-red-700 underline"
                        >
                            Clear Date
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={handlePrintSummary}
                        className="h-8 px-3.5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-none flex gap-2"
                    >
                        <Printer size={16} />
                        Print Daily Report
                    </button>
                </div>
            </div>

            <Table
                columns={columns}
                data={paginatedData}
                onEdit={isSuperAdmin ? (row) => navigate(`/daily-transaction/${row.id}`) : null}
                onDelete={isSuperAdmin ? handleDelete : null}
                currentPage={currentPage}
                itemsPerPage={effectiveItemsPerPage}
                itemsPerPageValue={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
                setCurrentPage={setCurrentPage}
                totalItems={filteredData.length}
                loading={loading}
            />
        </div>
    );
};

export default DailyTransactionList;
