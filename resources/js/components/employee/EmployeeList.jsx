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

    const promptSalaryMonth = async (title, description, includeTaDa = false) => {
        const defaultMonth = new Date().toISOString().slice(0, 7);
        const taDaFields = includeTaDa
            ? `
                <div class="text-left mt-3">
                    <label class="form-label" for="salary-tada-input">
                        ${isBn ? "টিএ/ডিএ পরিমাণ (ঐচ্ছিক)" : "TA/DA Amount (Optional)"}
                    </label>
                    <input
                        type="text"
                        inputMode="decimal"
                        id="salary-tada-input"
                        class="form-control"
                        placeholder="0.00"
                        value="0"
                        oninput="let v=this.value.replace(/[^0-9.]/g,''); const i=v.indexOf('.'); if(i!==-1){v=v.slice(0,i+1)+v.slice(i+1).replace(/\\./g,'');} const p=v.split('.'); if(p[1]&&p[1].length>2){v=p[0]+'.'+p[1].slice(0,2);} this.value=v;"
                    />
                </div>
                <div class="text-left mt-2">
                    <label class="form-label" for="salary-tada-note-input">
                        ${isBn ? "টিএ/ডিএ নোট (ঐচ্ছিক)" : "TA/DA Note (Optional)"}
                    </label>
                    <input
                        type="text"
                        id="salary-tada-note-input"
                        class="form-control"
                        placeholder="${isBn ? "যেমন: ফিল্ড ভিজিট / যাতায়াত খরচ" : "e.g. Field visit / travel expense"}"
                    />
                </div>
            `
            : "";

        const { value: result } = await SweetAlert.fire({
            title,
            html: `
                <p style="font-size:13px; color:var(--text-secondary); margin-bottom:10px;">${description}</p>
                <div class="text-left">
                    <label class="form-label" for="salary-month-input">
                        ${isBn ? "মাস নির্বাচন করুন" : "Select Month"}
                    </label>
                    <input
                        type="month"
                        id="salary-month-input"
                        class="form-control"
                        value="${defaultMonth}"
                    />
                </div>
                ${taDaFields}
            `,
            showCancelButton: true,
            confirmButtonText: isBn ? "জেনারেট করুন" : "Generate",
            cancelButtonText: isBn ? "বাতিল" : "Cancel",
            preConfirm: () => {
                const month = document.getElementById("salary-month-input")?.value;
                if (!month) {
                    SweetAlert.toast(isBn ? "অনুগ্রহ করে মাস নির্বাচন করুন।" : "Please select a month.", "error");
                    return false;
                }
                if (!includeTaDa) {
                    return { month };
                }
                const rawTaDa = parseFloat(document.getElementById("salary-tada-input")?.value || "0");
                const ta_da_amount = Number.isFinite(rawTaDa) && rawTaDa > 0 ? rawTaDa : 0;
                const ta_da_note = (document.getElementById("salary-tada-note-input")?.value || "").trim();
                return { month, ta_da_amount, ta_da_note };
            },
        });

        return result || null;
    };

    const handleOpenSalaryMemo = async (emp) => {
        const defaultMonth = new Date().toISOString().slice(0, 7);
        await SweetAlert.fire({
            title: isBn ? "স্যালারি মেমো" : "Salary Memo",
            html: `
                <p style="font-size:13px; color:var(--text-secondary); margin-bottom:10px;">
                    ${isBn
                        ? `<strong>${emp.name}</strong>-এর স্যালারি মেমো PDF দেখতে মাস নির্বাচন করুন।`
                        : `Select month to open the Salary Memo PDF for <strong>${emp.name}</strong>.`}
                </p>
                <div style="text-align:left;">
                    <label class="form-label" for="memo-month-input">
                        ${isBn ? "মাস নির্বাচন করুন" : "Select Month"}
                    </label>
                    <input
                        type="month"
                        id="memo-month-input"
                        class="form-control"
                        value="${defaultMonth}"
                    />
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: isBn ? "ওকে" : "OK",
            cancelButtonText: isBn ? "বাতিল" : "Cancel",
            preConfirm: () => {
                const value = document.getElementById("memo-month-input")?.value;
                if (!value) {
                    SweetAlert.toast(isBn ? "অনুগ্রহ করে মাস নির্বাচন করুন।" : "Please select a month.", "error");
                    return false;
                }
                const url = `/api/employee-salary-memo?employee_id=${emp.id}&month=${encodeURIComponent(value)}&lang=${encodeURIComponent(lang)}`;
                // Open synchronously inside the OK click gesture so browser popup blockers do not block it
                const win = window.open(url, "_blank");
                if (!win) {
                    window.location.href = url;
                }
                return value;
            },
        });
    };

    const handleGenerateSingleSalary = async (emp) => {
        if (emp.status !== "active") {
            return SweetAlert.error(
                "Denied!",
                "Salary can only be generated for active employees."
            );
        }

        const payload = await promptSalaryMonth(
            isBn ? "বেতন জেনারেট" : "Generate Salary",
            isBn
                ? `<strong>${emp.name}</strong>-এর মাসিক বেতন (এবং ঐচ্ছিক টিএ/ডিএ) জেনারেট করতে মাস নির্বাচন করুন।`
                : `Choose the month to generate attendance-based salary (and optional TA/DA) for <strong>${emp.name}</strong>.`,
            true
        );

        if (payload?.month) {
            try {
                const response = await axios.post(
                    "/api/single-employee-salary-generate",
                    {
                        employee_id: emp.id,
                        month: payload.month,
                        ta_da_amount: payload.ta_da_amount || 0,
                        ta_da_note: payload.ta_da_note || null,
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
            selectedDepot === "all" ? (isBn ? "সকল ডিপো" : "All Depots") : (isBn ? "নির্বাচিত ডিপো" : "the selected Depot");

        const targetEmployees = employees.filter((emp) => {
            if (emp.status !== "active") return false;
            if (selectedDepot !== "all" && String(emp.depot_id) !== String(selectedDepot)) {
                return false;
            }
            return true;
        });

        const defaultMonth = new Date().toISOString().slice(0, 7);
        const rowsHtml = targetEmployees.length > 0
            ? targetEmployees
                .map(
                    (emp) => `
                        <tr>
                            <td style="padding:5px 6px; border-bottom:1px solid var(--border); text-align:left; font-size:12px; color:var(--text-primary);">
                                <strong>${emp.name}</strong>
                                <span style="color:var(--text-muted); font-size:11px;"> (${emp.designation || "Staff"})</span>
                            </td>
                            <td style="padding:4px 6px; border-bottom:1px solid var(--border); width:112px;">
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    data-emp-tada-id="${emp.id}"
                                    value="0"
                                    placeholder="0.00"
                                    oninput="let v=this.value.replace(/[^0-9.]/g,''); const i=v.indexOf('.'); if(i!==-1){v=v.slice(0,i+1)+v.slice(i+1).replace(/\\./g,'');} const p=v.split('.'); if(p[1]&&p[1].length>2){v=p[0]+'.'+p[1].slice(0,2);} this.value=v;"
                                    style="width:100%; height:32px; padding:2px 6px; border:1px solid var(--border); background:var(--bg-card); color:var(--text-primary); border-radius:4px; text-align:right; font-size:12px;"
                                />
                            </td>
                        </tr>
                    `
                )
                .join("")
            : `<tr><td colspan="2" style="padding:10px; text-align:center; color:var(--text-muted); font-size:12px;">${
                  isBn ? "কোনো অ্যাক্টিভ কর্মচারী পাওয়া যায়নি।" : "No active employees found."
              }</td></tr>`;

        const { value: payload } = await SweetAlert.fire({
            title: isBn ? "সবার বেতন ও টিএ/ডিএ জেনারেট" : "Generate All Salaries & TA/DA",
            width: "min(560px, 95vw)",
            html: `
                <p style="font-size:12px; color:var(--text-secondary); margin-bottom:10px;">
                    ${isBn
                        ? `<strong>${depotLabel}</strong>-এর অ্যাক্টিভ কর্মচারীদের মাস নির্বাচন করুন এবং প্রয়োজনে ডান পাশে TA/DA লিখুন।`
                        : `Select month for active employees in <strong>${depotLabel}</strong> and enter optional TA/DA on the right.`}
                </p>
                <div style="text-align:left; margin-bottom:10px;">
                    <label class="form-label" for="bulk-salary-month-input">
                        ${isBn ? "মাস নির্বাচন করুন" : "Select Month"}
                    </label>
                    <input
                        type="month"
                        id="bulk-salary-month-input"
                        class="form-control"
                        value="${defaultMonth}"
                    />
                </div>
                <div style="max-height:240px; overflow-y:auto; overflow-x:auto; border:1px solid var(--border); border-radius:4px;">
                    <table style="width:100%; border-collapse:collapse;">
                        <thead>
                            <tr style="background:var(--bg-subtle);">
                                <th style="padding:6px; text-align:left; font-size:11px; color:var(--text-secondary); border-bottom:1px solid var(--border);">
                                    ${isBn ? "কর্মচারী" : "Employee"}
                                </th>
                                <th style="padding:6px; text-align:right; font-size:11px; color:var(--text-secondary); border-bottom:1px solid var(--border); width:112px;">
                                    ${isBn ? "টিএ/ডিএ (৳)" : "TA/DA (৳)"}
                                </th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: isBn ? "সবার জেনারেট করুন" : "Generate All",
            cancelButtonText: isBn ? "বাতিল" : "Cancel",
            preConfirm: () => {
                const month = document.getElementById("bulk-salary-month-input")?.value;
                if (!month) {
                    SweetAlert.toast(isBn ? "অনুগ্রহ করে মাস নির্বাচন করুন।" : "Please select a month.", "error");
                    return false;
                }
                const ta_da_map = {};
                document.querySelectorAll("[data-emp-tada-id]").forEach((input) => {
                    const empId = input.getAttribute("data-emp-tada-id");
                    const val = parseFloat(input.value || "0");
                    if (Number.isFinite(val) && val > 0) {
                        ta_da_map[empId] = val;
                    }
                });
                return { month, ta_da_map };
            },
        });

        if (payload?.month) {
            setGenerating(true);
            try {
                const response = await axios.post(
                    "/api/all-employee-salary-generate",
                    {
                        depot_id: selectedDepot,
                        month: payload.month,
                        ta_da_map: payload.ta_da_map || {},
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
                        <div className="flex flex-wrap items-center justify-center gap-1">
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
                            {(hasPermission("employee_ledger.view") ||
                                hasPermission("salary.pay") ||
                                hasPermission("salary.generate")) && (
                                <button
                                    type="button"
                                    onClick={() => handleOpenSalaryMemo(emp)}
                                    className="px-2.5 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer border border-[var(--border)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                                    title={isBn ? "মাসিক স্যালারি মেমো PDF দেখুন" : "View Monthly Salary Memo PDF"}
                                >
                                    <FileText size={12} /> {isBn ? "মেমো" : "Memo"}
                                </button>
                            )}
                        </div>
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
