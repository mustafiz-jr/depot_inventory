import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Building2, Users } from "lucide-react";
import axios from "axios";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import Table from "../table/Table";

const EmployeeList = () => {
    const navigate = useNavigate();
    const [employees, setEmployees] = useState([]);
    const [depotOptions, setDepotOptions] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const itemsPerPage = 10;

    const userRole = localStorage.getItem("user_role");
    const isSuperAdmin = userRole === "super-admin";
    const [generating, setGenerating] = useState(false);
    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "transparent",
            border: "none",
            boxShadow: "none",
            fontSize: "0.875rem",
            fontWeight: "600",
            cursor: "pointer",
            minHeight: "40px",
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
        fetchData();
    }, [isSuperAdmin]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [empRes, depotRes] = await Promise.all([
                axios.get("/api/employee-list"),
                isSuperAdmin
                    ? axios.get("/api/depot-list")
                    : Promise.resolve({ data: [] }),
            ]);

            setEmployees(empRes.data || []);

            if (isSuperAdmin) {
                const options = [
                    { value: "all", label: "ALL DEPOTS" },
                    ...(depotRes.data || []).map((d) => ({
                        value: d.id.toString(),
                        label: d.name.toUpperCase(),
                    })),
                ];
                setDepotOptions(options);
            }
        } catch (err) {
            console.error("Error fetching data:", err);
            setEmployees([]);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        const result = await SweetAlert.confirm(
            "Are you sure?",
            "Employee record will be removed permanently.",
        );

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/employee-delete/${id}`);
                setEmployees(employees.filter((e) => e.id !== id));
                SweetAlert.success(
                    "Deleted!",
                    "Employee record has been removed.",
                );
            } catch (err) {
                SweetAlert.error("Error!", "Failed to delete employee record.");
            }
        }
    };

    const handleGenerateSingleSalary = async (emp) => {
        if (emp.status !== "active") {
            return SweetAlert.error(
                "Denied!",
                "Salary can only be generated for active employees.",
            );
        }

        const result = await SweetAlert.confirm(
            "Generate Salary?",
            `Are you sure you want to generate salary for ${emp.name}?`,
        );

        if (result.isConfirmed) {
            try {
                const response = await axios.post(
                    "/api/single-employee-salary-generate",
                    {
                        employee_id: emp.id,
                    },
                );

                if (response.data.status === "success") {
                    SweetAlert.success("Success!", response.data.message);
                    fetchData();
                }
            } catch (err) {
                SweetAlert.error(
                    "Failed!",
                    err.response?.data?.message ||
                        "Error occurred while generating salary.",
                );
            }
        }
    };

    const handleGenerateAllSalary = async () => {
        const depotLabel =
            selectedDepot === "all" ? "All Depots" : "the selected Depot";

        const result = await SweetAlert.confirm(
            "Generate All Salaries?",
            `This will generate pending salaries for all active employees in ${depotLabel}.`,
        );

        if (result.isConfirmed) {
            setGenerating(true);
            try {
                const response = await axios.post(
                    "/api/all-employee-salary-generate",
                    {
                        depot_id: selectedDepot,
                    },
                );

                if (response.data.status === "success") {
                    SweetAlert.success("Done!", response.data.message);
                    fetchData();
                }
            } catch (err) {
                SweetAlert.error(
                    "Error!",
                    err.response?.data?.message || "Bulk generation failed.",
                );
            } finally {
                setGenerating(false);
            }
        }
    };

    const filteredEmployees = employees.filter((e) => {
        const matchesSearch =
            (e.name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
            (e.designation?.toLowerCase() || "").includes(
                searchTerm.toLowerCase(),
            );
        const matchesDepot =
            selectedDepot === "all" ||
            parseInt(e.depot_id) === parseInt(selectedDepot);
        return matchesSearch && matchesDepot;
    });

    const currentItems = filteredEmployees.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage,
    );

    const columns = [
        {
            header: "#",
            width: "3%",
            align: "text-center",
            render: (_, index) => (
                <span className="">
                    {(currentPage - 1) * itemsPerPage + index + 1}
                </span>
            ),
        },
        {
            header: "Employee",
            width: "25%",
            render: (emp) => (
                <div className="flex flex-col">
                    <span className="font-semibold">{emp.name}</span>
                    <div>
                        <span className="text-small">{emp.phone}</span> |{" "}
                        <span className="text-small">{emp.email}</span>
                    </div>
                </div>
            ),
        },
        {
            header: "Role & Depot",
            width: "20%",
            render: (emp) => (
                <div className="flex flex-col">
                    <span className="text-body">{emp.designation}</span>
                    {isSuperAdmin && (
                        <div className="flex items-center gap-1 text-xs">
                            <Building2 size={12} /> {emp.depot?.name || "N/A"}
                        </div>
                    )}
                </div>
            ),
        },
        {
            header: "Salary",
            width: "15%",
            align: "text-right",
            render: (emp) => (
                <span className="font-bold text-[var(--primary-dark)]">
                    {parseFloat(emp.salary || 0).toLocaleString()}/-
                </span>
            ),
        },
        {
            header: "Status",
            width: "10%",
            align: "text-center",
            render: (emp) => (
                <div className="flex flex-col gap-1">
                    <span
                        className={`text-xs text-center font-bold py-1 rounded-full border 
                        ${
                            emp.status === "active"
                                ? "bg-green-50 text-[var(--primary)] border-green-200"
                                : "bg-red-50 text-[var(--danger)] border-red-200"
                        }`}
                    >
                        {emp.status}
                    </span>
                    {emp.status === "active" && (
                        <button
                            onClick={() => handleGenerateSingleSalary(emp)}
                            disabled={emp.status !== "active"}
                            className="btn btn-delete border-red-500 border !p-1"
                            title="Generate Monthly Salary"
                        >
                            Generate Salary
                        </button>
                    )}
                </div>
            ),
        },
    ];

    return (
        <div className="">
            <div className=" space-y-2">
                {/* PAGE HEADER */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-3">
                    <div>
                        <h2 className="page-title">Employee Registry</h2>
                        <p className="text-xs mt-1 text-[var(--primary)]">
                            Total Employees: {filteredEmployees.length}
                        </p>
                    </div>
                    <button
                        onClick={() => navigate("/employee-create")}
                        className="btn btn-primary flex justify-center gap-2"
                    >
                        <Plus size={18} /> Register New Employee
                    </button>
                </div>

                {/* FILTERS CARD */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <div className="flex items-center gap-2 px-4 border border-[var(--border)] rounded bg-slate-50 focus-within:bg-white focus-within:border-[var(--primary)] transition-all">
                        <Search className="" size={18} />
                        <input
                            type="text"
                            placeholder="Search by name, Designation..."
                            className="w-full py-2.5 outline-none text-body bg-transparent"
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                setCurrentPage(1);
                            }}
                        />
                    </div>

                    {isSuperAdmin && (
                        <div className="border border-[var(--border)] rounded">
                            <Select
                                options={depotOptions}
                                value={depotOptions.find(
                                    (opt) => opt.value === selectedDepot,
                                )}
                                onChange={(option) => {
                                    setSelectedDepot(
                                        option ? option.value : "all",
                                    );
                                    setCurrentPage(1);
                                }}
                                styles={customSelectStyles}
                                isSearchable={true}
                                isClearable={true}
                                placeholder="Filter by Depot"
                            />
                        </div>
                    )}
                    <button
                        onClick={handleGenerateAllSalary}
                        disabled={generating}
                        className="btn btn-delete border-red-500 border !p-1"
                    >
                        {generating ? "Processing..." : "Generate All Salaries"}
                    </button>
                </div>

                {/* TABLE SECTION */}
                <div className="">
                    <Table
                        columns={columns}
                        data={currentItems}
                        loading={loading}
                        onEdit={(emp) => navigate(`/employee-update/${emp.id}`)}
                        onDelete={handleDelete}
                        currentPage={currentPage}
                        itemsPerPage={itemsPerPage}
                        setCurrentPage={setCurrentPage}
                        totalItems={filteredEmployees.length}
                    />
                </div>
            </div>
        </div>
    );
};

export default EmployeeList;
