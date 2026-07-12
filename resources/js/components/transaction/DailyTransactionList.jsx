import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Plus, Search, DollarSign, Calendar, Printer } from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import Table from "../table/Table";
import Select from "react-select";

const DailyTransactionList = () => {
    const navigate = useNavigate();
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;


    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = userRole === "super-admin" || localStorage.getItem("role_id") === "1";
    const [depotOptions, setDepotOptions] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("all");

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

    const fetchDepots = async () => {
        if (!isSuperAdmin) return;
        try {
            const response = await axios.get("/api/depot-list");
            const options = [
                { value: "all", label: "ALL DEPOTS" },
                ...(response.data || []).map((d) => ({
                    value: String(d.id),
                    label: d.name.toUpperCase(),
                })),
            ];
            setDepotOptions(options);
        } catch (error) {
            console.error("Error fetching depots:", error);
        }
    };

    const fetchData = async () => {
        setLoading(true);
        try {
            const params = {};
            if (searchTerm) params.search = searchTerm;
            if (startDate) params.date_from = startDate;
            if (endDate) params.date_to = endDate;

            if (isSuperAdmin && selectedDepot && selectedDepot !== "all") {
                params.depot_id = selectedDepot;
            }

            const response = await axios.get("/api/daily-transactions", { params });
            setTransactions(response.data || []);
        } catch (error) {
            SweetAlert.error("Error", "Failed to load transactions.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDepots();
        fetchData();
    }, []);


    useEffect(() => {
        fetchData();
    }, [searchTerm, startDate, endDate, selectedDepot]);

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
                SweetAlert.error("Error", "Failed to delete entry.");
            }
        }
    };

    const clearDateFilter = () => {
        setStartDate("");
        setEndDate("");
        setCurrentPage(1);
    };

    const handlePrintSummary = () => {
        if (!startDate || !endDate) {
            SweetAlert.warning(
                "Select Date Range",
                "Please select both Start Date and End Date to generate the report."
            );
            return;
        }

        let url = `/api/daily-transaction-report?start_date=${startDate}&end_date=${endDate}`;
        if (isSuperAdmin && selectedDepot && selectedDepot !== "all") {
            url += `&depot_id=${selectedDepot}`;
        }
        window.open(url, "_blank");
    };


    const filteredData = transactions;
    const paginatedData = filteredData.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    const columns = [
        {
            header: "Date",
            width: "12%",
            render: (row) => <span className="font-medium">{row.date}</span>
        },
        {
            header: "Type",
            width: "10%",
            render: (row) => (
                <span className={` ${row.type === "income" ? "active-badge" : "inactive-badge"}`}>
                    {row.type === "income" ? "Income" : "Expense"}
                </span>
            )
        },
        {
            header: "Amount",
            width: "15%",
            align: "text-right",
            render: (row) => (
                <span className={`font-bold ${row.type === "income" ? "text-green-600" : "text-red-600"}`}>
                    {row.type === "income" ? "+" : "-"} {parseFloat(row.amount).toLocaleString()} TK
                </span>
            )
        },
        {
            header: "Category",
            width: "15%",
            render: (row) => row.category || "—"
        },
        {
            header: "Reference",
            width: "10%",
            render: (row) => row.reference_no || "—"
        },
        {
            header: "Note",
            width: "",
            render: (row) => (
                <span className="text-sm text-gray-500 break-words whitespace-normal">
                    {row.note || "—"}
                </span>
            )
        }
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
                        Total Entries: <span className="font-bold">{filteredData.length}</span>
                    </p>
                </div>
                <button
                    onClick={() => navigate("/daily-transaction/create")}
                    className="btn btn-primary flex items-center gap-2"
                >
                    <Plus size={14} /> New Transaction
                </button>
            </div>

            <div className="form-group mt-3 flex flex-wrap items-center gap-3">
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
                    <div className="min-w-[180px]">
                        <Select
                            options={depotOptions}
                            value={depotOptions.find(opt => opt.value === selectedDepot)}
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
                    <label className="form-label">Start Date</label>
                    <input
                        type="date"
                        className="border border-[var(--border)] rounded-sm px-2 py-1.5 text-sm bg-white focus:outline-none"
                        value={startDate}
                        onChange={(e) => {
                            setStartDate(e.target.value);
                            setCurrentPage(1);
                        }}
                    />
                </div>

                <span className="text-muted-foreground text-sm">to</span>

                <div className="flex flex-col">
                    <label className="form-label">End Date</label>
                    <input
                        type="date"
                        className="border border-[var(--border)] rounded-sm px-2 py-1.5 text-sm bg-white focus:outline-none"
                        value={endDate}
                        onChange={(e) => {
                            setEndDate(e.target.value);
                            setCurrentPage(1);
                        }}
                    />
                </div>

                <div className="flex items-center gap-2 mt-2 sm:mt-0">
                    {(startDate || endDate) && (
                        <button
                            onClick={clearDateFilter}
                            className="text-sm text-red-500 hover:text-red-700 underline"
                        >
                            Clear
                        </button>
                    )}

                    <button
                        onClick={handlePrintSummary}
                        className="btn btn-primary flex gap-2"
                    >
                        <Printer size={16} />
                        Print Summary
                    </button>
                </div>
            </div>

            <Table
                columns={columns}
                data={paginatedData}
                onEdit={isSuperAdmin ? (row) => navigate(`/daily-transaction/${row.id}`) : null}
                onDelete={isSuperAdmin ? handleDelete : null}
                currentPage={currentPage}
                itemsPerPage={itemsPerPage}
                setCurrentPage={setCurrentPage}
                totalItems={filteredData.length}
                loading={loading}
            />
        </div>
    );
};

export default DailyTransactionList;