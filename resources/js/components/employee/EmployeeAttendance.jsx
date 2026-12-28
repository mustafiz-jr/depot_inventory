import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import Select from "react-select";
import {
    CalendarCheck,
    Save,
    Building2,
    Calendar,
    RefreshCw,
    User,
    Briefcase,
    DollarSign,
    Activity,
    FileText,
    Hash,
} from "lucide-react";
import SweetAlert from "../form/SweetAlert";
import Input from "../form/Input";
import Table from "../table/Table";
import { useLanguage } from "../../context/LanguageContext";
import { usePermissions } from "../permission/PermissionContext";

const STATUS_OPTIONS = [
    { value: "full_day", label: "Present", color: "text-green-700" },
    { value: "absent", label: "Absent", color: "text-red-700" },
    { value: "half_day", label: "Half Day", color: "text-amber-700" },
    { value: "leave", label: "Leave", color: "text-blue-700" },
];

const calculateImpact = (dailyRate, status, isFriday) => {
    const rate = parseFloat(dailyRate) || 0;
    if (!status) return 0;

    if (isFriday) {
        if (status === "full_day") return rate;
        if (status === "half_day") return Math.round((rate / 2) * 100) / 100;
        return 0;
    }

    if (status === "absent") return -rate;
    if (status === "half_day") return -Math.round((rate / 2) * 100) / 100;
    return 0;
};

const EmployeeAttendance = () => {
    const { t } = useLanguage();
    const { hasPermission } = usePermissions();
    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = userRole === "super-admin" || localStorage.getItem("role_id") === "1";

    const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
    const [reportMonth, setReportMonth] = useState(() => new Date().toISOString().slice(0, 7));
    const [dayName, setDayName] = useState("");
    const [isFriday, setIsFriday] = useState(false);
    const [depotOptions, setDepotOptions] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("");
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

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
        menu: (base) => ({
            ...base,
            zIndex: 50,
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border)",
        }),
        singleValue: (base) => ({ ...base, color: "var(--text-primary)" }),
        input: (base) => ({ ...base, color: "var(--text-primary)" }),
        placeholder: (base) => ({ ...base, color: "var(--text-muted)" }),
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

    useEffect(() => {
        if (isSuperAdmin) {
            axios
                .get("/api/depot-list")
                .then((res) => {
                    const options = [
                        { value: "", label: "ALL DEPOTS" },
                        ...(res.data || []).map((d) => ({
                            value: String(d.id),
                            label: d.name.toUpperCase(),
                        })),
                    ];
                    setDepotOptions(options);
                })
                .catch((err) => console.error("Depot fetch error:", err));
        }
    }, [isSuperAdmin]);

    const fetchAttendance = useCallback(async () => {
        if (!date) return;
        setLoading(true);
        try {
            const params = { date };
            if (isSuperAdmin && selectedDepot) {
                params.depot_id = selectedDepot;
            }
            const res = await axios.get("/api/employee-attendance", { params });
            const fridayFlag = Boolean(res.data.is_friday);
            setDayName(res.data.day_name || "");
            setIsFriday(fridayFlag);
            const fetchedRows = (res.data.data || []).map((item) => ({
                ...item,
                status: item.status || "",
                earned_amount: item.status
                    ? calculateImpact(item.daily_rate, item.status, fridayFlag)
                    : 0,
                note: item.note || "",
            }));
            setRows(fetchedRows);
        } catch (err) {
            console.error("Attendance fetch error:", err);
            SweetAlert.error("Error", err.response?.data?.message || "Failed to load attendance data.");
            setRows([]);
        } finally {
            setLoading(false);
        }
    }, [date, isSuperAdmin, selectedDepot]);

    useEffect(() => {
        fetchAttendance();
    }, [fetchAttendance]);

    const handleStatusChange = (employeeId, newStatus) => {
        setRows((prev) =>
            prev.map((row) =>
                row.employee_id === employeeId
                    ? {
                        ...row,
                        status: newStatus,
                        earned_amount: calculateImpact(row.daily_rate, newStatus, isFriday),
                    }
                    : row
            )
        );
    };

    const handleNoteChange = (employeeId, noteValue) => {
        setRows((prev) =>
            prev.map((row) =>
                row.employee_id === employeeId ? { ...row, note: noteValue } : row
            )
        );
    };

    const handleMarkAll = (status) => {
        setRows((prev) =>
            prev.map((row) => ({
                ...row,
                status,
                earned_amount: calculateImpact(row.daily_rate, status, isFriday),
            }))
        );
    };

    const handleSaveAttendance = async () => {
        const markedRows = rows.filter((r) => r.status);
        if (markedRows.length === 0) {
            SweetAlert.warning("No Selection", "Please select attendance status for at least one employee.");
            return;
        }

        const result = await SweetAlert.confirm(
            "Save Attendance?",
            `Save attendance for ${markedRows.length} employee(s) on ${date}${dayName ? ` (${dayName})` : ""}?`
        );
        if (!result.isConfirmed) return;

        setSaving(true);
        try {
            const payload = {
                attendance_date: date,
                attendances: markedRows.map((r) => ({
                    employee_id: r.employee_id,
                    status: r.status,
                    note: r.note || null,
                })),
            };
            const res = await axios.post("/api/employee-attendance-store", payload);
            SweetAlert.toast(res.data.message || "Attendance saved successfully.", "success");
            fetchAttendance();
        } catch (err) {
            const msg =
                err.response?.data?.message ||
                (err.response?.data?.errors
                    ? Object.values(err.response.data.errors)[0]?.[0]
                    : null) ||
                "Failed to save attendance.";
            SweetAlert.error("Error!", msg);
        } finally {
            setSaving(false);
        }
    };

    const handleViewMonthlyReport = () => {
        if (!reportMonth) {
            SweetAlert.error("Incomplete", "Please select a month first.");
            return;
        }
        const params = new URLSearchParams({ month: reportMonth });
        if (isSuperAdmin && selectedDepot) {
            params.append("depot_id", selectedDepot);
        }
        window.open(`/api/employee-attendance-monthly-report?${params.toString()}`, "_blank");
    };

    const formatImpact = (val) => {
        const num = parseFloat(val) || 0;
        const formatted = Math.abs(num).toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
        if (num > 0) return `+${formatted} (Bonus)`;
        if (num < 0) return `-${formatted} (Deduct)`;
        return "0.00";
    };

    const markedCount = rows.filter((r) => r.status).length;
    const totalImpact = rows.reduce((sum, r) => sum + (parseFloat(r.earned_amount) || 0), 0);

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
                    <span>Employee</span>
                </div>
            ),
            width: "20%",
            render: (row) => (
                <div className="flex flex-col">
                    <div className="flex items-center gap-1.5">
                        <User size={13} className="text-primary/70" />
                        <span className="font-semibold text-body">{row.name}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                            <Briefcase size={10} /> {row.designation}
                        </span>
                        {isSuperAdmin && row.depot_name && (
                            <span className="inline-flex items-center gap-1">
                                <Building2 size={10} /> {row.depot_name}
                            </span>
                        )}
                    </div>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center justify-end gap-1.5">
                    <DollarSign size={14} className="text-primary" />
                    <span>Basic / Daily</span>
                </div>
            ),
            width: "13%",
            align: "text-right",
            render: (row) => (
                <div className="flex flex-col items-end">
                    <span className="font-semibold text-[var(--primary-dark)]">
                        {Number(row.salary).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                        })}
                    </span>
                    <span className="text-xs text-muted-foreground">
                        {Number(row.daily_rate).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                        })}{" "}
                        / day
                    </span>
                </div>
            ),
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Activity size={14} className="text-primary" />
                    <span>Status</span>
                </div>
            ),
            width: "22%",
            render: (row) => (
                <select
                    name={`attendance_status_${row.employee_id}`}
                    value={row.status}
                    onChange={(e) => handleStatusChange(row.employee_id, e.target.value)}
                    className="form-control text-xs"
                >
                    <option value="">Select Attendance</option>
                    {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                            {opt.label}
                        </option>
                    ))}
                </select>
            ),
        },
        {
            header: (
                <div className="flex items-center justify-end gap-1.5">
                    <DollarSign size={14} className="text-primary" />
                    <span>Bonus / Deduct</span>
                </div>
            ),
            width: "14%",
            align: "text-right",
            render: (row) => {
                const impact = parseFloat(row.earned_amount) || 0;
                return (
                    <span
                        className={`font-bold text-xs ${
                            impact > 0
                                ? "text-green-700"
                                : impact < 0
                                    ? "text-red-700"
                                    : "text-muted-foreground"
                        }`}
                    >
                        {formatImpact(impact)}
                    </span>
                );
            },
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <FileText size={14} className="text-primary" />
                    <span>Note</span>
                </div>
            ),
            width: "20%",
            render: (row) => (
                <Input
                    name={`note_${row.employee_id}`}
                    value={row.note}
                    onChange={(e) => handleNoteChange(row.employee_id, e.target.value)}
                    placeholder="Optional note..."
                    icon={FileText}
                    className="text-xs"
                />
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
                            <CalendarCheck size={20} className="text-primary" />
                            {t("daily_employee_attendance", "Daily Employee Attendance")}
                        </h2>
                        <p className="text-xs mt-1 text-[var(--primary)]">
                            Active Employees: <span className="font-bold">{rows.length}</span>
                            {dayName && (
                                <span
                                    className={`ml-2 px-2 py-0.5 rounded-full font-semibold ${
                                        isFriday
                                            ? "active-badge"
                                            : "bg-[var(--bg-subtle)] text-[var(--primary)] border border-[var(--border)]"
                                    }`}
                                >
                                    {dayName}
                                    {isFriday
                                        ? " • Present = +Bonus, Absent = No Deduction"
                                        : " • Absent = -1 Day Salary"}
                                </span>
                            )}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={handleSaveAttendance}
                        disabled={saving || loading || rows.length === 0}
                        className="btn btn-primary flex justify-center items-center gap-2 disabled:opacity-50"
                    >
                        {saving ? (
                            <>
                                <RefreshCw size={16} className="animate-spin" />
                                Saving...
                            </>
                        ) : (
                            <>
                                <Save size={16} />
                                {t("save_attendance", "Save Attendance")}
                            </>
                        )}
                    </button>
                </div>

                {/* FILTERS */}
                <div className={`grid grid-cols-1 ${isSuperAdmin ? "md:grid-cols-4" : "md:grid-cols-3"} gap-2 px-3 items-end`}>
                    <Input
                        label={t("attendance_date", "Attendance Date")}
                        name="attendance_date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        icon={Calendar}
                    />

                    {isSuperAdmin && (
                        <div className="form-group">
                            <label className="form-label text-label flex items-center gap-1">
                                <Building2 size={14} /> Filter by Depot
                            </label>
                            <Select
                                options={depotOptions}
                                value={
                                    depotOptions.find((opt) => opt.value === selectedDepot) ||
                                    depotOptions[0] ||
                                    null
                                }
                                onChange={(opt) => setSelectedDepot(opt ? opt.value : "")}
                                styles={customSelectStyles}
                                isSearchable
                                placeholder="Filter by Depot"
                            />
                        </div>
                    )}

                    <div className="form-group">
                        <label className="form-label text-label">{t("quick_mark_all", "Quick Mark All")}</label>
                        <div className="flex flex-wrap gap-1.5">
                            {STATUS_OPTIONS.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => handleMarkAll(opt.value)}
                                    disabled={rows.length === 0}
                                    className="px-2.5 py-2 rounded border border-[var(--border)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-medium disabled:opacity-50"
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {hasPermission("attendance.report") && (
                        <div className="flex items-end gap-2">
                            <div className="flex-1">
                                <Input
                                    label="Report Month"
                                    name="report_month"
                                    type="month"
                                    value={reportMonth}
                                    onChange={(e) => setReportMonth(e.target.value)}
                                    icon={Calendar}
                                />
                            </div>
                            <button
                                type="button"
                                onClick={handleViewMonthlyReport}
                                className="btn btn-primary mb-[1rem] whitespace-nowrap flex items-center gap-1.5"
                            >
                                <FileText size={16} />
                                View Report
                            </button>
                        </div>
                    )}
                </div>

                {/* TABLE */}
                <div className="">
                    <Table
                        columns={columns}
                        data={rows}
                        loading={loading}
                        showPagination={false}
                    />
                </div>

                {/* FOOTER SUMMARY */}
                {rows.length > 0 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mx-3 p-3 ui-card rounded border border-[var(--border)]">
                        <div className="flex flex-wrap items-center gap-4 text-sm">
                            <span>
                                Marked: <strong>{markedCount}</strong> / {rows.length}
                            </span>
                            <span>
                                Net Impact Today:{" "}
                                <strong
                                    className={
                                        totalImpact > 0
                                            ? "text-green-700"
                                            : totalImpact < 0
                                                ? "text-red-700"
                                                : "text-[var(--primary)]"
                                    }
                                >
                                    {formatImpact(totalImpact)} TK
                                </strong>
                            </span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default EmployeeAttendance;
