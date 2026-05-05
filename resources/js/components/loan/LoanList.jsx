import React, { useState, useEffect } from "react";
import { Search, Building2, Filter } from "lucide-react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";

import Table from "../table/Table";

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
            borderColor: state.isFocused ? "#07508f" : "#e2e8f0",
            borderRadius: "0.125rem",
            padding: "1px",
            fontSize: "0.875rem",
            boxShadow: "none",
            "&:hover": { borderColor: "#07508f" },
            minHeight: "38px",
        }),
        menu: (base) => ({ ...base, zIndex: 9999 }),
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
                SweetAlert.success(
                    "Deleted!",
                    "The loan record has been removed.",
                );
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

                SweetAlert.success(
                    "Success!",
                    `Interest of ${Number(response.data.interest_amount).toLocaleString()} has been added.`,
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
                SweetAlert.success(
                    "Success!",
                    `Total Interest of ${Number(response.data.total_interest_added).toLocaleString()} has been added.`,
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
            header: "SL",
            width: "3%",
            align: "text-center",
            render: (_, index) => <span className="">{index + 1}</span>,
        },
        {
            header: "Loan Identity",
            width: "20%",
            render: (row) => (
                <div className="flex flex-col">
                    <div className="flex items-center gap-1">
                        <span className="text-sm font-semibold">
                            {row.lender_name}
                        </span>
                    </div>
                    <span className="text-xs">{row.lender_email || "N/A"}</span>
                </div>
            ),
        },
        {
            header: "Amount Details",
            width: "18%",
            render: (row) => (
                <div className="text-xs">
                    <div className="flex flex-col gap-2">
                        <span>
                            Principal:{" "}
                            {Number(row.principal_amount).toLocaleString()}
                        </span>
                        <span>
                            Payable:{" "}
                            {Number(
                                row.total_payable_computed,
                            ).toLocaleString()}
                        </span>
                        <span>Interest/Year: {row.annual_interest_rate}%</span>
                    </div>
                </div>
            ),
        },
        {
            header: "Paid & Due",
            width: "18%",
            render: (row) => {
                const paid = Number(row.total_paid_amount) || 0;
                const due = Number(row.current_balance_due) || 0;
                return (
                    <div className="flex flex-col text-xs">
                        <div>
                            Paid:{" "}
                            <b className="text-green-600">
                                {paid.toLocaleString()}
                            </b>
                        </div>
                        <div>
                            Due:{" "}
                            <b className="text-red-600">
                                {due.toLocaleString()}
                            </b>
                        </div>
                        <span
                            className={`text-xs py-0.5 rounded-full text-center ${
                                row.lender_type === "bank"
                                    ? "bg-green-50 text-green-700 border-green-50"
                                    : "bg-red-50 text-red-700 border-green-50"
                            }`}
                        >
                            {row.lender_type?.toUpperCase()}
                        </span>
                    </div>
                );
            },
        },
        {
            header: "Duration & Dates",
            width: "15%",
            render: (row) => (
                <div className="flex flex-col">
                    <div className="font-bold text-xs">
                        {row.loan_duration_value} {row.loan_duration_unit}
                    </div>
                    <div className="flex flex-col text-xs">
                        <span>Start: {row.start_date}</span>
                        <span className="">End: {row.end_date || "N/A"}</span>
                    </div>
                </div>
            ),
        },
        {
            header: isSuperAdmin ? "Depot & Status" : "Status",
            width: "15%",
            render: (row) => (
                <div className="flex flex-col gap-1">
                    {isSuperAdmin && (
                        <span className="text-xs font-semibold text-center">
                            {row.depot?.name || "N/A"}
                        </span>
                    )}

                    <span
                        className={`text-xs py-0.5 rounded-full text-center ${
                            row.status === "active"
                                ? "bg-green-50 text-green-700 border-green-50"
                                : "bg-red-50 text-red-700 border-green-50"
                        }`}
                    >
                        {row.status.toUpperCase()}
                    </span>

                    <div className="flex items-center justify-center gap-2">
                        {row.lender_type === "private_investor" && (
                            <button
                                onClick={() =>
                                    handleGenerateSingleInterest(row.id)
                                }
                                disabled={loading}
                                className="btn btn-delete border-red-500 border !p-1"
                                title="Generate Monthly Interest"
                            >
                                <span className="text-xs text-center">
                                    {loading ? "..." : "+ Interest/Month"}
                                </span>
                            </button>
                        )}
                    </div>
                </div>
            ),
        },
    ];

    return (
        <div className="">
            <div className=" flex flex-col space-y-2">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-4">
                    <h1 className="page-title">Loan Registry</h1>
                    <button
                        onClick={() => navigate("/loan-create")}
                        className="btn btn-primary"
                    >
                        + Add New Loan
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
                                className="w-full pl-10 pr-4 py-2 border rounded-sm text-sm focus:border-[#07508f] outline-none"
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
                                className="w-full pl-10 pr-4 py-2 border rounded-sm text-sm outline-none bg-white"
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
                            className="btn btn-delete border-red-500 border !p-1"
                            title="Generate Monthly Interest for Private Investors"
                        >
                            <span className="text-xs text-center">
                                {loading ? "..." : "All Interests/Month"}
                            </span>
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
