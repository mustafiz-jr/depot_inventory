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

    // User details from localStorage
    const userRole = localStorage.getItem("user_role");
    const userDepotId = localStorage.getItem("depot_id");

    const [employees, setEmployees] = useState([]);
    const [depots, setDepots] = useState([]); // Depot state
    const [selectedDepot, setSelectedDepot] = useState(""); // Selected Depot ID
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [currentBalance, setCurrentBalance] = useState(0);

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

    const getAuthConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    });

    // --- Fetch Data on Load ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                const config = getAuthConfig();
                // Fetch employees and depots based on role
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
                    setFormData({
                        ...data,
                        employee_name: data.employee?.name || "",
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
    }, [id, isEditMode, userRole]);

    const fetchBalance = (empId) => {
        axios
            .get(`/api/employee-current-balance/${empId}`, getAuthConfig())
            .then((res) => {
                setCurrentBalance(parseFloat(res.data.balance || 0));
            })
            .catch(() => setCurrentBalance(0));
    };

    // --- Filter Logic ---
    const depotOptions = depots.map((d) => ({
        value: d.id,
        label: d.name,
    }));

    // Filter employees based on selected depot
    const filteredEmployeeOptions = employees
        .filter((emp) => !selectedDepot || emp.depot_id === parseInt(selectedDepot))
        .map((emp) => ({
            value: emp.id,
            label: `${emp.name} (${emp.email || emp.phone || "No Contact"})`,
            emp_data: emp,
        }));

    // --- Handlers ---
    const handleEmployeeChange = (selected) => {
        if (!selected) {
            setFormData((prev) => ({
                ...prev,
                employee_id: "",
                employee_name: "",
                depot_id: "",
                base_salary: "",
                net_salary: "0",
            }));
            setCurrentBalance(0);
            return;
        }

        const emp = selected.emp_data;
        setFormData((prev) => ({
            ...prev,
            employee_id: emp.id,
            employee_name: emp.name,
            depot_id: emp.depot_id,
            base_salary: emp.salary,
            net_salary: emp.salary,
        }));
        fetchBalance(emp.id);
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (["base_salary", "bonus", "deduction"].includes(name)) {
            const cleanValue = value.replace(/[^0-9.]/g, "");
            setFormData((prev) => ({ ...prev, [name]: cleanValue }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }
    };

    // Calculate Net Salary
    useEffect(() => {
        const base = parseFloat(formData.base_salary || 0);
        const bonus = parseFloat(formData.bonus || 0);
        const deduction = parseFloat(formData.deduction || 0);
        const net = base + bonus - deduction;
        setFormData((prev) => ({ ...prev, net_salary: net.toString() }));
    }, [formData.base_salary, formData.bonus, formData.deduction]);

    const handleSubmit = async (e) => {
        e.preventDefault();

        const finalDepotId = userRole === "super-admin" ? selectedDepot : userDepotId;

        if (!finalDepotId) return SweetAlert.error("Error", "Please select a depot.");
        if (!formData.employee_id) return SweetAlert.error("Error", "Select an employee.");

        const result = await SweetAlert.confirm(
            isEditMode ? "Update Record?" : "Confirm Payment?",
            `Confirming for ${formData.employee_name} - ${formData.net_salary} TK`
        );

        if (!result.isConfirmed) return;

        setIsSubmitting(true);
        const endpoint = isEditMode
            ? `/api/employee-salary-update/${id}`
            : "/api/employee-salary-pay";

        try {
            await axios.post(endpoint, { ...formData, depot_id: finalDepotId }, getAuthConfig());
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
            <div className="page-header mb-2">
                <button onClick={() => navigate(-1)} className="back-btn">
                    <ArrowLeft size={14} /> Back
                </button>
                <h1 className="page-title mt-1">
                    {isEditMode ? "Edit Salary Payment" : "Employee Salary Posting"}
                </h1>
            </div>

            {/* Balance Display */}
            <div className="flex justify-end mb-4">
                <div className="text-right">
                    <span className="text-small font-semibold">
                        {currentBalance < 0 ? <span className="text-red-500">Advance/Overpaid</span> : <span className="text-gray-600">Net Payable</span>}
                    </span>
                    <h2 className={`text-metric font-bold ${currentBalance < 0 ? "text-red-600" : "text-green-600"}`}>
                        {Math.abs(currentBalance).toLocaleString()} <span className="text-sm">TK</span>
                    </h2>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                {/* Depot Selection for Super Admin */}
                {userRole === "super-admin" && (
                    <div className="lg:col-span-2 form-group">
                        <label className="text-label flex items-center gap-2 mb-1">
                            <Building2 size={14} /> Search & Select Depot
                        </label>
                        <Select
                            options={depotOptions}
                            value={depotOptions.find((opt) => opt.value === parseInt(selectedDepot))}
                            onChange={(s) => {
                                setSelectedDepot(s ? s.value : "");
                                setFormData((p) => ({ ...p, employee_id: "" }));
                            }}
                            isClearable
                            placeholder="Select Depot..."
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
                        value={filteredEmployeeOptions.find((e) => e.value === formData.employee_id)}
                        onChange={handleEmployeeChange}
                        isLoading={isLoading}
                        isClearable
                        placeholder="Type name or contact..."
                    />
                </div>

                <Input label="Salary Month" name="month" type="month" icon={Calendar} value={formData.month} onChange={handleChange} required />
                <Input label="Payment Date" name="payment_date" type="date" icon={Calendar} value={formData.payment_date} onChange={handleChange} required />
                <Input label="Base Salary" name="base_salary" type="text" icon={DollarSign} value={formData.base_salary} onChange={handleChange} required />
                <Input label="Bonus" name="bonus" type="text" icon={DollarSign} value={formData.bonus} onChange={handleChange} />
                <Input label="Deduction" name="deduction" type="text" icon={Hash} value={formData.deduction} onChange={handleChange} />

                <div className="form-group">
                    <label className="text-label flex items-center gap-2 mb-1">
                        <CheckCircle2 size={14} /> Payment Type
                    </label>
                    <select name="payment_type" className="form-control font-bold" value={formData.payment_type} onChange={handleChange} required>
                        <option value="">Select Type</option>
                        <option value="salary pay">Salary</option>
                        <option value="advance">Advance</option>
                        <option value="bonus">Bonus</option>
                    </select>
                </div>

                <div className="lg:col-span-2">
                    <Input label="Net Payable Amount" readOnly className="font-bold text-primary" value={parseFloat(formData.net_salary).toLocaleString()} />
                </div>

                <div className="lg:col-span-2 form-group">
                    <label className="text-label flex items-center gap-2 mb-1">
                        <FileText size={14} /> Remarks / Note
                    </label>
                    <textarea rows="3" name="note" className="form-control" value={formData.note} onChange={handleChange} placeholder="Notes..." />
                </div>

                <div className="lg:col-span-2 flex gap-3 mt-4">
                    <button type="button" onClick={() => navigate(-1)} className="btn btn-delete border w-1/4">Discard</button>
                    <button type="submit" disabled={isSubmitting} className="btn btn-primary w-3/4 font-bold">
                        {isSubmitting ? "Processing..." : isEditMode ? "Update Salary" : "Pay Salary"}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default EmployeePayment;