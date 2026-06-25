import React, { useState, useEffect } from "react";
import {
    Search, Building2, Filter, Plus, User, Mail, DollarSign,
    Calendar, CreditCard, TrendingUp, CheckCircle, XCircle,
    Percent, Clock, Hash, Briefcase, Activity, RefreshCw
} from "lucide-react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import Table from "../table/Table";
import ListImportExport from "../ListImportExport";

const LoanList = () => {
    const navigate = useNavigate();
    const [loans, setLoans] = useState([]);
    const [depots, setDepots] = useState([]);

    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [selectedStatus, setSelectedStatus] = useState("all");

    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;
    const [loading, setLoading] = useState(true);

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
                // Replaced success alert with toast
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

                // Replaced success alert with toast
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
                // Replaced success alert with toast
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

    const currentItems = filteredLoans.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage,
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedDepot, selectedStatus]);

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
                <span className="text-muted-foreground">{index + 1}</span>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <User size={14} className="text-primary" />
                    <span>Loan Identity</span>
                </div>
            ),
            width: "20%",
            render: (row) => (
                <div className="flex flex-col">
                    <div className="flex items-center gap-1.5">
                        <User size={14} className="text-primary/70" />
                        <span className="text-sm font-semibold">
                            {row.lender_name}
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1">
                        <Mail size={12} className="text-muted-foreground" />
                        <span className="text-xs">{row.lender_email || "N/A"}</span>
                    </div>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <DollarSign size={14} className="text-primary" />
                    <span>Amount Details</span>
                </div>
            ),
            width: "18%",
            render: (row) => (
                <div className="text-xs space-y-1">
                    <div className="flex items-center gap-1.5">
                        <DollarSign size={12} className="text-muted-foreground" />
                        <span>Principal: {Number(row.principal_amount).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <CreditCard size={12} className="text-muted-foreground" />
                        <span>Payable: {Number(row.total_payable_computed).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Percent size={12} className="text-muted-foreground" />
                        <span>Interest/Year: {row.annual_interest_rate}%</span>
                    </div>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <CheckCircle size={14} className="text-primary" />
                    <span>Paid & Due</span>
                </div>
            ),
            width: "18%",
            render: (row) => {
                const paid = Number(row.total_paid_amount) || 0;
                const due = Number(row.current_balance_due) || 0;
                return (
                    <div className="flex flex-col text-xs space-y-1">
                        <div className="flex items-center gap-1.5">
                            <CheckCircle size={12} className="text-green-600" />
                            <span>Paid: <b className="text-green-600">{paid.toLocaleString()}</b></span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <XCircle size={12} className="text-red-600" />
                            <span>Due: <b className="text-red-600">{due.toLocaleString()}</b></span>
                        </div>
                        <span
                            className={`text-xs py-0.5 px-2 rounded-full text-center inline-flex items-center justify-center gap-1 w-fit ${row.lender_type === "bank"
                                ? "bg-green-50 text-green-700 border-green-50"
                                : "bg-red-50 text-red-700 border-green-50"
                                }`}
                        >
                            <Building2 size={10} />
                            {row.lender_type?.toUpperCase()}
                        </span>
                    </div>
                );
            },
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Calendar size={14} className="text-primary" />
                    <span>Duration & Dates</span>
                </div>
            ),
            width: "15%",
            render: (row) => (
                <div className="flex flex-col space-y-1">
                    <div className="flex items-center gap-1.5">
                        <Clock size={12} className="text-muted-foreground" />
                        <span className="font-bold text-xs">
                            {row.loan_duration_value} {row.loan_duration_unit}
                        </span>
                    </div>
                    <div className="flex flex-col text-xs">
                        <div className="flex items-center gap-1">
                            <Calendar size={10} className="text-muted-foreground" />
                            <span>Start: {row.start_date}</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <Calendar size={10} className="text-muted-foreground" />
                            <span>End: {row.end_date || "N/A"}</span>
                        </div>
                    </div>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    {isSuperAdmin ? <Building2 size={14} className="text-primary" /> : <Activity size={14} className="text-primary" />}
                    <span>{isSuperAdmin ? "Depot & Status" : "Status"}</span>
                </div>
            ),
            width: "15%",
            render: (row) => (
                <div className="flex flex-col gap-1 items-center">
                    {isSuperAdmin && (
                        <div className="flex items-center gap-1 text-xs font-semibold">
                            <Building2 size={12} className="text-primary/70" />
                            <span>{row.depot?.name || "N/A"}</span>
                        </div>
                    )}
                    <span
                        className={`text-xs py-0.5 px-2 rounded-full flex items-center gap-1 w-fit ${row.status === "active"
                            ? "bg-green-50 text-green-700 border-green-50"
                            : row.status === "completed"
                                ? "bg-blue-50 text-blue-700 border-blue-50"
                                : "bg-red-50 text-red-700 border-red-50"
                            }`}
                    >
                        <Activity size={10} />
                        {row.status.toUpperCase()}
                    </span>
                    {row.lender_type === "private_investor" && (
                        <button
                            onClick={() => handleGenerateSingleInterest(row.id)}
                            disabled={loading}
                            className="btn btn-delete border-red-500 border !p-1 flex items-center gap-1 text-xs"
                            title="Generate Monthly Interest"
                        >
                            <TrendingUp size={12} />
                            {loading ? "..." : "+ Interest/Month"}
                        </button>
                    )}
                </div>
            ),
        },
    ];

    return (
        <div className="">
            <div className="flex flex-col space-y-2">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-4">
                    <h1 className="page-title flex items-center gap-2">
                        <CreditCard size={20} className="text-primary" />
                        Loan Registry
                    </h1>
                    <ListImportExport
                        listType="loans"
                        onImportSuccess={fetchLoans}
                    />
                    <button
                        onClick={() => navigate("/loan-create")}
                        className="btn btn-primary flex items-center gap-2"
                    >
                        <Plus size={16} /> Add New Loan
                    </button>
                </div>

                <div className="flex flex-col md:flex-row justify-between items-end gap-4">
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-2 w-full">
                        <div className="relative">
                            <Search
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 z-10"
                                size={16}
                            />
                            <input
                                type="text"
                                placeholder="Search Reference/Lender..."
                                className="w-full pl-10 pr-4 py-2 border border-[var(--border)] rounded-sm text-sm bg-white outline-none"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>

                        {isSuperAdmin && (
                            <div className="">
                                <Select
                                    options={[
                                        { value: "all", label: "All Depots" },
                                        ...depots,
                                    ]}
                                    value={[
                                        { value: "all", label: "All Depots" },
                                        ...depots,
                                    ].find((d) => d.value === selectedDepot)}
                                    onChange={(opt) =>
                                        setSelectedDepot(
                                            opt ? opt.value : "all",
                                        )
                                    }
                                    styles={customSelectStyles}
                                    placeholder="Select Depot"
                                    isSearchable
                                    isClearable
                                    className="react-select-container"
                                />
                            </div>
                        )}

                        <div className="relative">
                            <Filter
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 z-10"
                                size={16}
                            />
                            <select
                                className="w-full pl-10 pr-4 py-2 border border-[var(--border)] rounded-sm text-sm bg-white outline-none"
                                value={selectedStatus}
                                onChange={(e) =>
                                    setSelectedStatus(e.target.value)
                                }
                            >
                                <option value="all">All Status</option>
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                                <option value="completed">Completed</option>
                            </select>
                        </div>
                        <button
                            onClick={() => handleGenerateAllInterest()}
                            disabled={loading}
                            className="btn btn-delete border-red-500 border !p-2 flex items-center justify-center gap-2"
                            title="Generate Monthly Interest for Private Investors"
                        >
                            {loading ? (
                                <>
                                    <RefreshCw size={14} className="animate-spin" />
                                    Processing...
                                </>
                            ) : (
                                <>
                                    <TrendingUp size={14} />
                                    All Interests/Month
                                </>
                            )}
                        </button>
                    </div>
                </div>

                <div className="">
                    <Table
                        columns={columns}
                        data={currentItems}
                        loading={loading}
                        totalItems={filteredLoans.length}
                        itemsPerPage={itemsPerPage}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                        onEdit={(row) => navigate(`/loan-update/${row.id}`)}
                        onDelete={handleDelete}
                    />
                </div>
            </div>
        </div>
    );
};

export default LoanList;