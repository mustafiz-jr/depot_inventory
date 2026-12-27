import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Plus,
    Search,
    Building2,
    Users,
    User,
    Phone,
    Mail,
    Briefcase,
    FileText,
    RefreshCw,
    CalendarCheck,
} from "lucide-react";
import axios from "axios";
import Select from "react-select";
import SweetAlert from "../form/SweetAlert";
import Table from "../table/Table";
import ListImportExport from "../ListImportExport";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const EmployeeList = () => {
    const navigate = useNavigate();
    const { t, lang } = useLanguage();
    const { hasPermission } = usePermissions();
    const isBn = lang === "bn";
    const [employees, setEmployees] = useState([]);
    const [depotOptions, setDepotOptions] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const userRole = localStorage.getItem("user_role");
    const isSuperAdmin = userRole === "super-admin";
    const [generating, setGenerating] = useState(false);

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "var(--bg-card)",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "4px",
            fontSize: "0.8125rem",
            minHeight: "36px",
            height: "36px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        valueContainer: (base) => ({
            ...base,
            height: "34px",
            padding: "0 8px",
        }),
        indicatorsContainer: (base) => ({
            ...base,
            height: "34px",
        }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)", margin: 0, padding: 0 }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
        menu: (base) => ({
            ...base,
            zIndex: 50,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.8125rem",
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
                    { value: "all", label: "All Depots" },
                    ...(depotRes.data || []).map((d) => ({
                        value: d.id.toString(),
                        label: d.name,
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
            "Employee record will be deleted permanently."
        );

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/employee-delete/${id}`);
                setEmployees(employees.filter((e) => e.id !== id));
                SweetAlert.toast("Employee record has been deleted.", "success");
            } catch (err) {
                SweetAlert.error("Error!", "Failed to delete employee record.");
            }
        }
    };

    const promptSalaryMonth = async (title, description) => {
        const defaultMonth = new Date().toISOString().slice(0, 7);
        const { value: selectedMonth } = await SweetAlert.fire({
            title,
            html: `
                <p class="text-sm text-gray-600 mb-3">${description}</p>
                <div class="text-left">
                    <label class="form-label" for="salary-month-input">Select Month</label>
                    <input
                        type="month"
                        id="salary-month-input"
                        class="form-control"
                        value="${defaultMonth}"
                    />
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: "Generate",
            cancelButtonText: "Cancel",
            preConfirm: () => {
                const value = document.getElementById("salary-month-input")?.value;
                if (!value) {
                    SweetAlert.toast("Please select a month.", "error");
                    return false;
                }
                return value;
            },
        });

        return selectedMonth || null;
    };

    const handleGenerateSingleSalary = async (emp) => {
        if (emp.status !== "active") {
            return SweetAlert.error(
                "Denied!",
                "Salary can only be generated for active employees."
            );
        }

        const selectedMonth = await promptSalaryMonth(
            "Generate Salary",
            `Choose the month to generate attendance-based salary for <strong>${emp.name}</strong>.`
        );

        if (selectedMonth) {
            try {
                const response = await axios.post(
                    "/api/single-employee-salary-generate",
                    {
                        employee_id: emp.id,
                        month: selectedMonth,
                    }
                );

                if (response.data.status === "success") {
                    SweetAlert.toast(response.data.message, "success");
                    fetchData();
                }
            } catch (err) {
                SweetAlert.error(
                    "Failed!",
                    err.response?.data?.message ||
                    "Error occurred while generating salary."
                );
            }
        }
    };

    const handleGenerateAllSalary = async () => {
        const depotLabel =
            selectedDepot === "all" ? "All Depots" : "the selected Depot";

        const selectedMonth = await promptSalaryMonth(
            "Generate All Salaries",
            `Choose the month to generate attendance-based salaries for all active employees in <strong>${depotLabel}</strong>.`
        );

        if (selectedMonth) {
            setGenerating(true);
            try {
                const response = await axios.post(
                    "/api/all-employee-salary-generate",
                    {
                        depot_id: selectedDepot,
                        month: selectedMonth,
                    }
                );

                if (response.data.status === "success") {
                    SweetAlert.toast(response.data.message, "success");
                    fetchData();
                }
            } catch (err) {
                SweetAlert.error(
                    "Error!",
                    err.response?.data?.message || "Bulk generation failed."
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
                searchTerm.toLowerCase()
            );
        const matchesDepot =
            selectedDepot === "all" ||
            parseInt(e.depot_id, 10) === parseInt(selectedDepot, 10);
        return matchesSearch && matchesDepot;
    });

    const effectiveItemsPerPage =
        itemsPerPage === "all" ? Math.max(filteredEmployees.length, 1) : itemsPerPage;
    const currentItems = filteredEmployees.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage
    );

    const columns = [
        {
            header: <span className="font-semibold">#</span>,
            key: "sl",
            width: "5%",
            align: "text-center",
            render: (_, index) => (
                <span className="text-[var(--text-muted)] tabular-nums text-xs">
                    {itemsPerPage === "all"
                        ? index + 1
                        : (currentPage - 1) * effectiveItemsPerPage + index + 1}
                </span>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <User size={13} className="text-[var(--primary)]" />
                    <span>{isBn ? "কর্মচারী" : "Employee"}</span>
                </div>
            ),
            width: "30%",
            render: (emp) => (
                <div className="flex flex-col">
                    <span className="font-semibold text-[var(--text-primary)] text-sm">
                        {emp.name}
                    </span>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
                        <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                            <Phone size={11} /> {emp.phone || "N/A"}
                        </span>
                        {emp.email && (
                            <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                                <Mail size={11} /> {emp.email}
                            </span>
                        )}
                    </div>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Briefcase size={13} className="text-[var(--primary)]" />
                    <span>{isBn ? `পদবি${isSuperAdmin ? " ও ডিপো" : ""}` : `Designation${isSuperAdmin ? " & Depot" : ""}`}</span>
                </div>
            ),
            width: "23%",
            render: (emp) => (
                <div className="flex flex-col">
                    <span className="text-sm text-[var(--text-primary)]">
                        {emp.designation || "—"}
                    </span>
                    {isSuperAdmin && (
                        <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] mt-0.5">
                            <Building2 size={11} /> {emp.depot?.name || "N/A"}
                        </span>
                    )}
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center justify-end gap-1">
                    <span>{isBn ? "বেতন" : "Salary"}</span>
                </div>
            ),
            width: "14%",
            align: "text-right",
            render: (emp) => (
                <span className="font-semibold text-[var(--text-primary)] tabular-nums text-sm">
                    ৳{parseFloat(emp.salary || 0).toLocaleString()}
                </span>
            ),
        },
        {
            header: <span>{isBn ? "অবস্থা" : "Status"}</span>,
            width: "18%",
            align: "center",
            render: (emp) => {
                const isActive = emp.status === "active";
                return (
                    <div className="flex flex-col gap-1 items-center">
                        <span
                            className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border capitalize"
                            style={{
                                backgroundColor: isActive
                                    ? "var(--success-bg)"
                                    : "var(--danger-bg)",
                                borderColor: isActive
                                    ? "var(--success-border)"
                                    : "var(--danger-border)",
                                color: isActive ? "var(--success)" : "var(--danger)",
                            }}
                        >
                            {isActive
                                ? (isBn ? "চালু" : "active")
                                : (isBn ? "বন্ধ" : emp.status)}
                        </span>
                        {isActive && hasPermission("salary.generate") && (
                            <button
                                type="button"
                                onClick={() => handleGenerateSingleSalary(emp)}
                                className="px-2.5 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer border"
                                style={{
                                    backgroundColor: "var(--primary-soft)",
                                    borderColor: "var(--primary)",
                                    color: "var(--primary)",
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.backgroundColor = "var(--primary)";
                                    e.currentTarget.style.color = "#ffffff";
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.backgroundColor = "var(--primary-soft)";
                                    e.currentTarget.style.color = "var(--primary)";
                                }}
                                title={isBn ? "মাসিক বেতন তৈরি করুন" : "Generate Monthly Salary"}
                            >
                                <FileText size={12} /> {isBn ? "বেতন তৈরি" : "Generate Salary"}
                            </button>
                        )}
                    </div>
                );
            },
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
                        <Users size={16} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
                                {t("employee_registry", "Employee Registry")}
                            </h1>
                            <span className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[11px] font-medium tabular-nums">
                                {filteredEmployees.length}
                            </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                            {t("employee_registry_sub", "Manage staff profiles, attendance, and monthly salary generation.")}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">

                    <ListImportExport
                        listType="employees"
                        onImportSuccess={fetchData}
                    />
                    <button
                        type="button"
                        onClick={() => navigate("/employee-create")}
                        className="h-8 px-3.5 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-none"
                    >
                        <Plus size={14} /> {t("add_employee", "Add Employee")}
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
                            placeholder={t("search_employees", "Search by name or designation...")}
                            className="w-full outline-none text-sm bg-transparent text-[var(--text-primary)]"
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                setCurrentPage(1);
                            }}
                        />
                    </div>

                    {isSuperAdmin && (
                        <div className="w-full md:w-56 shrink-0">
                            <Select
                                options={depotOptions.map((opt) =>
                                    opt.value === "all"
                                        ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" }
                                        : opt
                                )}
                                value={
                                    depotOptions
                                        .map((opt) =>
                                            opt.value === "all"
                                                ? { ...opt, label: isBn ? "সকল ডিপো" : "All Depots" }
                                                : opt
                                        )
                                        .find((opt) => opt.value === selectedDepot) || null
                                }
                                onChange={(option) => {
                                    setSelectedDepot(
                                        option ? option.value : "all"
                                    );
                                    setCurrentPage(1);
                                }}
                                styles={customSelectStyles}
                                isSearchable
                                isClearable
                                placeholder={isBn ? "ডিপো অনুযায়ী ফিল্টার..." : "Filter by depot..."}
                                classNamePrefix="react-select"
                            />
                        </div>
                    )}

                    {hasPermission("salary.generate") && (
                        <button
                            type="button"
                            onClick={handleGenerateAllSalary}
                            disabled={generating}
                            className="h-[36px] px-4 rounded bg-[var(--primary)] hover:bg-[var(--primary-dark)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50 transition cursor-pointer shadow-none"
                        >
                            {generating ? (
                                <>
                                    <RefreshCw size={14} className="animate-spin" />
                                    {isBn ? "প্রসেসিং..." : "Processing..."}
                                </>
                            ) : (
                                <>
                                    <FileText size={14} />
                                    {t("generate_all_salaries", "Generate All Salaries")}
                                </>
                            )}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => navigate("/employee-attendance")}
                        className="h-[36px] px-4 rounded text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer border"
                        style={{
                            backgroundColor: "var(--primary-soft)",
                            borderColor: "var(--primary)",
                            color: "var(--primary)",
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = "var(--primary)";
                            e.currentTarget.style.color = "#ffffff";
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = "var(--primary-soft)";
                            e.currentTarget.style.color = "var(--primary)";
                        }}
                    >
                        <CalendarCheck size={14}/>
                        {t("attendance_btn", "Attendance")}
                    </button>
                </div>
            </div>

            {/* TABLE */}
            <Table
                columns={columns}
                data={currentItems}
                loading={loading}
                onEdit={hasPermission("employees.edit") ? (emp) => navigate(`/employee-update/${emp.id}`) : null}
                onDelete={hasPermission("employees.delete") ? handleDelete : null}
                currentPage={currentPage}
                itemsPerPage={effectiveItemsPerPage}
                itemsPerPageValue={itemsPerPage}
                onItemsPerPageChange={setItemsPerPage}
                setCurrentPage={setCurrentPage}
                totalItems={filteredEmployees.length}
            />
        </div>
    );
};

export default EmployeeList;
