import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import {
    DollarSign,
    Calendar,
    FileText,
    User,
    ArrowLeft,
    CheckCircle2,
    Hash,
    Building2,
} from "lucide-react";
import Input from "../form/Input";
import Select from "react-select";

const EmployeePayment = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();

    const userRole = localStorage.getItem("user_role");
    const userDepotId = localStorage.getItem("depot_id");

    const [employees, setEmployees] = useState([]);
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [currentBalance, setCurrentBalance] = useState(null);
    const [isBalanceLoading, setIsBalanceLoading] = useState(false);

    const [formData, setFormData] = useState({
        employee_id: "",
        depot_id: "",
        employee_name: "",
        month: "",
        base_salary: "",
        bonus: "0",
        deduction: "0",
        net_salary: "0",
        payment_date: new Date().toISOString().split("T")[0],
        payment_type: "",
        status: "pending",
        note: "",
    });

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

    const getAuthConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const config = getAuthConfig();
                const [empRes, depotRes] = await Promise.all([
                    axios.get("/api/employee-list", config),
                    userRole === "super-admin"
                        ? axios.get("/api/depot-list", config)
                        : Promise.resolve({ data: [] }),
                ]);

                setEmployees(empRes.data);
                if (userRole === "super-admin") setDepots(depotRes.data);

                if (isEditMode) {
                    const editRes = await axios.get(
                        `/api/employee-salary-details/${id}`,
                        config
                    );
                    const data = editRes.data;

                    // Convert backend numbers to decimal strings for display
                    const baseSalaryValue = data.base_salary !== undefined && data.base_salary !== null
                        ? data.base_salary.toString()
                        : "";
                    const bonusValue = data.bonus !== undefined && data.bonus !== null
                        ? data.bonus.toString()
                        : "0";
                    const deductionValue = data.deduction !== undefined && data.deduction !== null
                        ? data.deduction.toString()
                        : "0";

                    setFormData({
                        employee_id: data.employee_id,
                        depot_id: data.depot_id,
                        employee_name: data.employee?.name || "",
                        month: data.month || "",
                        base_salary: baseSalaryValue,
                        bonus: bonusValue,
                        deduction: deductionValue,
                        net_salary: data.net_salary?.toString() || "0",
                        payment_date: data.payment_date || new Date().toISOString().split("T")[0],
                        payment_type: data.payment_type || "",
                        status: data.status || "pending",
                        note: data.note || "",
                    });
                    setSelectedDepot(data.depot_id);
                    fetchBalance(data.employee_id);
                }
            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, userRole]);

    const fetchBalance = async (empId) => {
        if (!empId) return;
        setIsBalanceLoading(true);
        try {
            const response = await axios.get(`/api/employee-current-balance/${empId}`, getAuthConfig());
            const balance = parseFloat(response.data.balance || 0);
            setCurrentBalance(balance);
        } catch (error) {
            setCurrentBalance(0);
        } finally {
            setIsBalanceLoading(false);
        }
    };

    const depotOptions = depots.map((d) => ({
        value: d.id,
        label: d.name,
    }));

    const filteredEmployeeOptions = employees
        .filter((emp) => !selectedDepot || emp.depot_id === parseInt(selectedDepot))
        .map((emp) => ({
            value: emp.id,
            label: `${emp.name} (${emp.email || emp.phone || "No Contact"})`,
            emp_data: emp,
        }));

    const handleEmployeeChange = (selected) => {
        if (!selected) {
            setFormData((prev) => ({
                ...prev,
                employee_id: "",
                employee_name: "",
                depot_id: "",
                base_salary: "",
                bonus: "0",
                deduction: "0",
                net_salary: "0",
            }));
            setCurrentBalance(null);
            return;
        }

        const emp = selected.emp_data;
        const salaryValue = emp.salary ? emp.salary.toString() : "";
        setFormData((prev) => ({
            ...prev,
            employee_id: emp.id,
            employee_name: emp.name,
            depot_id: emp.depot_id,
            base_salary: salaryValue,
            net_salary: salaryValue || "0",
        }));
        fetchBalance(emp.id);
    };

    const handleDecimalChange = (value) => {
        // Allow only digits and a single decimal point, limit to 2 decimals
        let cleaned = value.replace(/[^0-9.]/g, "");
        const firstDotIndex = cleaned.indexOf(".");
        if (firstDotIndex !== -1) {
            const beforeDot = cleaned.slice(0, firstDotIndex + 1);
            const afterDot = cleaned.slice(firstDotIndex + 1).replace(/\./g, "");
            cleaned = beforeDot + afterDot;
        }
        if (cleaned.includes(".")) {
            const parts = cleaned.split(".");
            if (parts[1] && parts[1].length > 2) {
                parts[1] = parts[1].slice(0, 2);
                cleaned = parts.join(".");
            }
        }
        return cleaned;
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (["base_salary", "bonus", "deduction"].includes(name)) {
            const cleaned = handleDecimalChange(value);
            setFormData((prev) => ({ ...prev, [name]: cleaned }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }
    };

    // Auto calculate net salary
    useEffect(() => {
        const base = parseFloat(formData.base_salary) || 0;
        const bonus = parseFloat(formData.bonus) || 0;
        const deduction = parseFloat(formData.deduction) || 0;
        const net = base + bonus - deduction;
        setFormData((prev) => ({ ...prev, net_salary: net.toString() }));
    }, [formData.base_salary, formData.bonus, formData.deduction]);

    const formatCurrency = (num) => {
        if (!num && num !== 0) return "";
        const cleanNum = num.toString().replace(/,/g, "");
        if (isNaN(cleanNum) || cleanNum === "") return "";
        const parts = cleanNum.split(".");
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        return parts.join(".");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const finalDepotId = userRole === "super-admin" ? selectedDepot : userDepotId;

        if (!finalDepotId) return SweetAlert.error("Error", "Please select a depot.");
        if (!formData.employee_id) return SweetAlert.error("Error", "Select an employee.");

        const netSalary = parseFloat(formData.net_salary) || 0;
        if (netSalary <= 0)
            return SweetAlert.error("Invalid Amount", "Net payable must be positive.");

        const result = await SweetAlert.confirm(
            isEditMode ? "Update Record?" : "Confirm Payment?",
            `Confirming for ${formData.employee_name} - ${formatCurrency(netSalary)} TK`
        );

        if (!result.isConfirmed) return;

        setIsSubmitting(true);
        const endpoint = isEditMode
            ? `/api/employee-salary-update/${id}`
            : "/api/employee-salary-pay";

        // Convert amounts to float before sending
        const payload = {
            ...formData,
            depot_id: finalDepotId,
            base_salary: parseFloat(formData.base_salary) || 0,
            bonus: parseFloat(formData.bonus) || 0,
            deduction: parseFloat(formData.deduction) || 0,
            net_salary: netSalary,
        };

        try {
            await axios.post(endpoint, payload, getAuthConfig());
            SweetAlert.success("Success!", "Record saved successfully.");
            navigate(-1);
        } catch (error) {
            SweetAlert.error("Failed", error.response?.data?.message || "Submit failed.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">
            {/* Header */}
            <div className="page-header mb-2">
                <button onClick={() => navigate(-1)} className="back-btn">
                    <ArrowLeft size={14} /> Back
                </button>
                <h1 className="page-title mt-1">
                    {isEditMode ? "Edit Salary Payment" : "Employee Salary Posting"}
                </h1>
            </div>

            {/* Balance Display */}
            <div className="flex flex-col lg:flex-row justify-end gap-4 mb-1">
                <div className="text-left lg:text-right">
                    <span className="text-small ">Current Balance</span>
                    <div className="mt-1">
                        {isBalanceLoading ? (
                            <span className="text-muted font-bold">Checking...</span>
                        ) : currentBalance !== null ? (
                            <div>
                                <h2
                                    className="text-metric m-0"
                                    style={{
                                        color:
                                            currentBalance < 0
                                                ? "var(--danger)"
                                                : "var(--success)",
                                    }}
                                >
                                    {Math.abs(currentBalance).toLocaleString()}{" "}
                                    <span className="text-sm"> TK</span>
                                </h2>
                                <span
                                    className="text-xs font-bold px-2 py-0.5 rounded-full"
                                    style={{
                                        background:
                                            currentBalance < 0
                                                ? "#FEE2E2"
                                                : "#DCFCE7",
                                        color:
                                            currentBalance < 0
                                                ? "var(--danger)"
                                                : "var(--success)",
                                    }}
                                >
                                    {currentBalance < 0
                                        ? "ADVANCE PAID"
                                        : "NET PAYABLE"}
                                </span>
                            </div>
                        ) : (
                            <h2 className="text-metric text-gray-400">0.00</h2>
                        )}
                    </div>
                </div>
            </div>

            {/* Form Grid */}
            <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-1">
                    {/* Depot Selection for Super Admin */}
                    {userRole === "super-admin" && (
                        <div className="lg:col-span-2 form-group">
                            <label className="text-label flex items-center gap-2 mb-1">
                                <Building2 size={14} /> Select Depot
                            </label>
                            <Select
                                options={depotOptions}
                                value={depotOptions.find(
                                    (opt) => opt.value === parseInt(selectedDepot)
                                )}
                                onChange={(s) => {
                                    setSelectedDepot(s ? s.value : "");
                                    setFormData((p) => ({
                                        ...p,
                                        employee_id: "",
                                        base_salary: "",
                                        bonus: "0",
                                        deduction: "0",
                                        net_salary: "0",
                                    }));
                                    setCurrentBalance(null);
                                }}
                                isClearable
                                placeholder="Search & Select Depot..."
                                styles={customSelectStyles}
                            />
                        </div>
                    )}

                    {/* Employee Select */}
                    <div className="lg:col-span-2 form-group">
                        <label className="text-label flex items-center gap-2 mb-1">
                            <User size={14} /> Search & Select Employee
                        </label>
                        <Select
                            options={filteredEmployeeOptions}
                            value={filteredEmployeeOptions.find(
                                (e) => e.value === formData.employee_id
                            )}
                            onChange={handleEmployeeChange}
                            isLoading={isLoading}
                            isClearable
                            placeholder="Type name or contact..."
                            styles={customSelectStyles}
                        />
                    </div>

                    {/* Two-column fields */}
                    <Input
                        label="Salary Month"
                        name="month"
                        type="month"
                        icon={Calendar}
                        value={formData.month}
                        onChange={handleChange}
                        required
                    />
                    <Input
                        label="Payment Date"
                        name="payment_date"
                        type="date"
                        icon={Calendar}
                        value={formData.payment_date}
                        onChange={handleChange}
                        required
                    />
                    <Input
                        label="Base Salary"
                        name="base_salary"
                        type="text"
                        icon={DollarSign}
                        value={formatCurrency(formData.base_salary)}
                        onChange={handleChange}
                        required
                    />
                    <Input
                        label="Bonus"
                        name="bonus"
                        type="text"
                        icon={DollarSign}
                        value={formatCurrency(formData.bonus)}
                        onChange={handleChange}
                    />
                    <Input
                        label="Deduction"
                        name="deduction"
                        type="text"
                        icon={Hash}
                        value={formatCurrency(formData.deduction)}
                        onChange={handleChange}
                    />

                    <div className="form-group">
                        <label className="form-label flex items-center gap-2 mb-1">
                            <CheckCircle2 size={14} /> Entry Type
                        </label>
                        <select
                            name="payment_type"
                            className="form-control"
                            value={formData.payment_type}
                            onChange={handleChange}
                            required
                        >
                            <option value="">Select Type</option>
                            <option value="salary pay">Salary</option>
                            <option value="advance">Advance</option>
                            <option value="bonus">Bonus</option>
                        </select>
                    </div>

                    {/* Net Payable */}
                    <div className="lg:col-span-2">
                        <Input
                            label="Net Payable Amount"
                            readOnly
                            className="font-bold text-primary"
                            value={formatCurrency(formData.net_salary)}
                        />
                    </div>

                    {/* Note */}
                    <div className="lg:col-span-2 form-group">
                        <label className="text-label flex items-center gap-2 mb-1">
                            <FileText size={14} /> Remarks / Note
                        </label>
                        <textarea
                            rows="3"
                            name="note"
                            className="form-control"
                            value={formData.note}
                            onChange={handleChange}
                            placeholder="Notes..."
                        />
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row col-span-2 gap-3 pt-2 mt-1">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="btn btn-delete border-red-500 border"
                    >
                        Discard
                    </button>
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="btn btn-primary w-full"
                        style={{ fontWeight: "bold" }}
                    >
                        {isSubmitting
                            ? "Processing..."
                            : isEditMode
                                ? "Update Salary"
                                : "Pay Salary"}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default EmployeePayment;