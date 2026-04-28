import React, { useState, useEffect } from "react";
import { Search, Building2, Filter } from "lucide-react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select"; // react-select ইম্পোর্ট করা হয়েছে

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

    // react-select কাস্টম স্টাইল (আপনার প্রজেক্টের থিম অনুযায়ী)
    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "white",
            borderColor: state.isFocused ? "#07508f" : "#e2e8f0",
            borderRadius: "0.125rem", // rounded-sm
            padding: "1px",
            fontSize: "0.875rem", // text-sm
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
                // react-select এর ফরম্যাটে ডেটা ম্যাপ করা হয়েছে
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
            selectedStatus === "all" || loan.loan_status === selectedStatus;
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
            render: (_, index) => (
                <span className="">{index + 1}</span>
            ),
        },
        {
            header: "Loan Identity",
            width: "22%",
            render: (row) => (
                <div className="flex flex-col leading-tight">
                    <span className="text-sm font-bold">{row.lender_name}</span>
                    <span className="text-xs">{row.loan_reference_no}</span>
                    <span className="text-xs">
                        {row.lender_email || "No Email Provided"}
                    </span>
                </div>
            ),
        },
        {
            header: "Amount Details",
            width: "20%",
            render: (row) => (
                <div className="flex flex-col text-xs">
                    <div className="flex border-b border-slate-100 gap-1 pb-0.5">
                        <span>Principal:</span>
                        <span>
                            {Number(row.principal_amount).toLocaleString()}
                        </span>
                    </div>
                    <div className="flex gap-1 pt-0.5">
                        <span>Payable:</span>
                        <span>
                            {Number(row.total_amount_payable).toLocaleString()}
                        </span>
                    </div>
                    <div className="text-xs text-right text-slate-400">
                        {row.annual_interest_rate}% ({row.interest_type})
                    </div>
                </div>
            ),
        },
        {
            header: "Progress & Due",
            width: "18%",
            render: (row) => (
                <div className="flex flex-col text-xs">
                    <div className="flex">
                        <span>Paid:</span>
                        <span className="font-bold">
                            {Number(row.total_paid_amount).toLocaleString()}
                        </span>
                    </div>
                    <div className="flex border-b border-slate-100 pb-0.5">
                        <span>Due:</span>
                        <span className="font-bold">
                            {Number(row.current_balance_due).toLocaleString()}
                        </span>
                    </div>
                    <div className="text-xs text-slate-500">
                        Inst: {Number(row.installment_value).toLocaleString()} /{" "}
                        {row.repayment_schedule}
                    </div>
                </div>
            ),
        },
        {
            header: "Tenure & Dates",
            width: "15%",
            render: (row) => (
                <div className="flex flex-col">
                    <div className="text-slate-700 font-bold text-xs">
                        {row.loan_duration_value} {row.loan_duration_unit}
                    </div>
                    <div className="flex flex-col text-xs text-slate-500">
                        <span>Start: {row.disbursement_date}</span>
                        <span className="text-slate-400">
                            Maturity: {row.maturity_date || "N/A"}
                        </span>
                    </div>
                </div>
            ),
        },
        ...(isSuperAdmin
            ? [
                  {
                      header: "Depot & Status",
                      width: "15%",
                      align: "text-center",
                      render: (row) => (
                          <div className="flex flex-col items-center gap-1">
                              <span className="font-bold text-slate-600 text-xs bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
                                  {row.depot?.name || "N/A"}
                              </span>
                              <span
                                  className={`px-3 py-1 rounded-full text-xs ${
                                      row.loan_status === "running"
                                          ? "bg-blue-100 text-[#07508f]"
                                          : row.loan_status === "completed"
                                            ? "bg-green-100 text-green-700"
                                            : row.loan_status === "defaulted"
                                              ? "bg-red-100 text-red-700"
                                              : "bg-slate-100 text-slate-600"
                                  }`}
                              >
                                  {row.loan_status}
                              </span>
                          </div>
                      ),
                  },
              ]
            : [
                  {
                      header: "Status",
                      width: "10%",
                      align: "text-center",
                      render: (row) => (
                          <span
                              className={`px-3 py-0.5 rounded-full text-xs ${
                                  row.loan_status === "running"
                                      ? "bg-blue-100 text-[#07508f]"
                                      : row.loan_status === "completed"
                                        ? "bg-green-100 text-green-700"
                                        : "bg-slate-100 text-slate-600"
                              }`}
                          >
                              {row.loan_status}
                          </span>
                      ),
                  },
              ]),
    ];

    return (
        <div className="">
            <div className=" flex flex-col space-y-2">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-4">
                    <h1 className="page-title">
                        Loan Registry
                    </h1>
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
                                <option value="running">Running</option>
                                <option value="completed">Completed</option>
                            </select>
                        </div>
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
