import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Plus, Search, DollarSign } from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import Table from "../table/Table";

const DailyTransactionList = () => {
    const navigate = useNavigate();
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const fetchData = async () => {
        setLoading(true);
        try {
            const response = await axios.get("/api/daily-transactions");
            setTransactions(response.data || []);
        } catch (error) {
            SweetAlert.error("Error", "Failed to load transactions.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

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

    const filteredData = transactions.filter(t =>
        (t.category || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (t.reference_no || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (t.note || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.date.includes(searchTerm)
    );

    const paginatedData = filteredData.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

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
                    <Plus size={14} /> Add New
                </button>
            </div>

            <div className="form-group mt-3">
                <div className="flex items-center gap-2 w-full pl-2 pr-4 py-2 border border-[var(--border)] rounded-sm text-sm bg-white">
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
            </div>

            <Table
                columns={columns}
                data={paginatedData}
                onEdit={(row) => navigate(`/daily-transaction/${row.id}`)}
                onDelete={handleDelete}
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