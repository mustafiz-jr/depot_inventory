import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Plus, Search, Building2, Users, User, Phone, Mail,
    Briefcase, DollarSign, Activity, FileText, RefreshCw
} from "lucide-react";
import axios from "axios";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import Table from "../table/Table";
import ListImportExport from "../ListImportExport";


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
            "Employee record will be deleted permanently.",
        );

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/employee-delete/${id}`);
                setEmployees(employees.filter((e) => e.id !== id));
                // Replaced success alert with toast
                SweetAlert.toast("Employee record has been deleted.", "success");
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
                    // Replaced success alert with toast
                    SweetAlert.toast(response.data.message, "success");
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
                    // Replaced success alert with toast
                    SweetAlert.toast(response.data.message, "success");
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
            header: (
                <div className="flex items-center gap-1.5">
                    <span className="font-bold">#</span>
                </div>
            ),
            width: "4%",
            align: "text-center",
            render: (_, index) => (
                <span className="text-muted-foreground">
                    {(currentPage - 1) * itemsPerPage + index + 1}
                </span>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <User size={14} className="text-primary" />
                    <span>Employee</span>
                </div>
            ),
            width: "28%",
            render: (emp) => (
                <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                        <User size={14} className="text-primary/70" />
                        <span className="font-semibold">{emp.name}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1">
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Phone size={10} /> {emp.phone || 'N/A'}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Mail size={10} /> {emp.email || 'N/A'}
                        </div>
                    </div>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Briefcase size={14} className="text-primary" />
                    <span>Role & Depot</span>
                </div>
            ),
            width: "22%",
            render: (emp) => (
                <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                        <Briefcase size={12} className="text-muted-foreground" />
                        <span className="text-body">{emp.designation}</span>
                    </div>
                    {isSuperAdmin && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                            <Building2 size={12} /> {emp.depot?.name || "N/A"}
                        </div>
                    )}
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center justify-end gap-1.5">
                    <DollarSign size={14} className="text-primary" />
                    <span>Salary</span>
                </div>
            ),
            width: "15%",
            align: "text-right",
            render: (emp) => (
                <span className="font-bold text-[var(--primary-dark)] flex items-center justify-end gap-1">
                    <DollarSign size={12} />
                    {parseFloat(emp.salary || 0).toLocaleString()}
                </span>
            ),
        },
        {
            header: (
                <div className="flex items-center justify-center gap-1.5">
                    <Activity size={14} className="text-primary" />
                    <span>Status</span>
                </div>
            ),
            width: "20%",
            align: "center",
            render: (emp) => (
                <div className="flex flex-col gap-1 items-center">
                    <span
                        className={`text-xs font-bold py-1 px-2 rounded-full inline-flex items-center gap-1 w-fit
                        ${emp.status === "active"
                                ? "bg-green-50 text-[var(--primary)] border border-green-200"
                                : "bg-red-50 text-[var(--danger)] border border-red-200"
                            }`}
                    >
                        <Activity size={10} />
                        {emp.status}
                    </span>
                    {emp.status === "active" && (
                        <button
                            onClick={() => handleGenerateSingleSalary(emp)}
                            disabled={emp.status !== "active"}
                            className="btn btn-delete border-red-500 border !p-1 text-xs flex items-center gap-1"
                            title="Generate Monthly Salary"
                        >
                            <FileText size={12} /> Generate Salary
                        </button>
                    )}
                </div>
            ),
        },
    ];

    return (
        <div className="">
            <div className="space-y-2">
                {/* PAGE HEADER */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-3">
                    <div>
                        <h2 className="page-title flex items-center gap-2">
                            <Users size={20} className="text-primary" />
                            Employee Registry
                        </h2>
                        <p className="text-xs mt-1 text-[var(--primary)]">
                            Total Employees: <span className="font-bold">{filteredEmployees.length}</span>
                        </p>
                    </div>
                    <ListImportExport
                        listType="employees"
                        onImportSuccess={fetchData}
                    />
                    <button
                        onClick={() => navigate("/employee-create")}
                        className="btn btn-primary flex justify-center gap-2"
                    >
                        <Plus size={18} /> Register New Employee
                    </button>
                </div>

             
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <div className="flex items-center gap-2 px-4 border border-[var(--border)] rounded bg-white transition-all">
                        <Search className="text-muted-foreground" size={18} />
                        <input
                            type="text"
                            placeholder="Search by name, designation..."
                            className="w-full py-2.5 outline-none text-body bg-transparent"
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                setCurrentPage(1);
                            }}
                        />
                    </div>

                    {isSuperAdmin && (
                        <div className="">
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
                        className="btn btn-delete border-red-500 border !p-2 flex items-center justify-center gap-2"
                    >
                        {generating ? (
                            <>
                                <RefreshCw size={16} className="animate-spin" />
                                Processing...
                            </>
                        ) : (
                            <>
                                <FileText size={16} />
                                Generate All Salaries
                            </>
                        )}
                    </button>
                </div>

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