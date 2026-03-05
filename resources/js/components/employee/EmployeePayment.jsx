import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import Swal from 'sweetalert2';
import {
    DollarSign, Calendar, FileText, User,
    ArrowLeft, CheckCircle2, Hash
} from 'lucide-react';
import Input from '../form/Input';
import Select from 'react-select';

const EmployeePayment = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const dropdownRef = useRef(null);

    const [employees, setEmployees] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [currentBalance, setCurrentBalance] = useState(0);

    const [formData, setFormData] = useState({
        employee_id: '',
        depot_id: '',
        employee_name: '',
        month: '',
        base_salary: '',
        bonus: '0',
        deduction: '0',
        net_salary: '0',
        payment_date: new Date().toISOString().split('T')[0],
        payment_type: '',
        status: 'pending',
        note: ''
    });

    // --- Fetch Employees and Edit Data ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                const empRes = await axios.get('/api/employee-list');
                setEmployees(empRes.data);

                if (isEditMode) {
                    const editRes = await axios.get(`/api/employee-salary-details/${id}`);
                    const data = editRes.data;
                    setFormData({
                        ...data,
                        employee_name: data.employee?.name || '',
                    });
                    const balanceRes = await axios.get(`/api/employee-current-balance/${data.employee_id}`);
                    setCurrentBalance(parseFloat(balanceRes.data.balance || 0));
                }
            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id, isEditMode]);

    // --- Calculate Net Salary ---
    useEffect(() => {
        const base = parseFloat(formData.base_salary || 0);
        const bonus = parseFloat(formData.bonus || 0);
        const deduction = parseFloat(formData.deduction || 0);
        const net = (base + bonus) - deduction;
        setFormData(prev => ({ ...prev, net_salary: net.toString() }));
    }, [formData.base_salary, formData.bonus, formData.deduction]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (['base_salary', 'bonus', 'deduction'].includes(name)) {
            const cleanValue = value.replace(/[^0-9.]/g, '');
            setFormData(prev => ({ ...prev, [name]: cleanValue }));
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleEmployeeChange = (selected) => {
        if (!selected) {
            setFormData(prev => ({
                ...prev,
                employee_id: '',
                employee_name: '',
                depot_id: '',
                base_salary: '',
                net_salary: '0'
            }));
            setCurrentBalance(0);
            return;
        }

        const emp = employees.find(e => e.id === selected.value);
        if (!emp) return;

        setFormData(prev => ({
            ...prev,
            employee_id: emp.id,
            employee_name: emp.name,
            depot_id: emp.depot_id,
            base_salary: emp.salary,
            net_salary: emp.salary
        }));

        axios.get(`/api/employee-current-balance/${emp.id}`)
            .then(res => setCurrentBalance(parseFloat(res.data.balance || 0)))
            .catch(() => setCurrentBalance(0));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.employee_id) return Swal.fire({ icon: 'warning', title: 'Select Employee', customClass: { popup: 'swal-card' } });

        const result = await Swal.fire({
            title: isEditMode ? 'Update Salary Record?' : 'Post Salary/Payment?',
            text: `Confirming payment for ${formData.employee_name} - Amount: ${formData.net_salary} TK`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Yes, Confirm!',
            customClass: {
                popup: 'swal-card',
                confirmButton: 'swal-confirm btn',
                cancelButton: 'swal-cancel btn'
            }
        });

        if (!result.isConfirmed) return;
        setIsSubmitting(true);

        const endpoint = isEditMode ? `/api/employee-salary-update/${id}` : '/api/employee-salary-pay';

        try {
            const response = await axios.post(endpoint, formData);
            if (response.data.status === 'success') {
                Swal.fire({ icon: 'success', title: 'Success!', text: response.data.message, timer: 2000, showConfirmButton: false });
                navigate('/ledger-report');
            }
        } catch (error) {
            Swal.fire({ icon: 'error', title: 'Failed', text: error.response?.data?.message || "Error occurred." });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="container mx-auto px-3 sm:px-4 lg:px-6 py-4">

            {/* Header */}
            <div className="page-header mb-4">
                <div>
                    <button
                        onClick={() => navigate('/employee-portal')}
                        className="logout-btn flex items-center gap-1 font-bold text-xs mb-1"
                    >
                        <ArrowLeft size={15} strokeWidth={2.5} /> BACK TO LIST
                    </button>

                    <h1 className="text-title">
                        {isEditMode ? 'Edit Salary Record' : 'Employee Salary Posting'}
                    </h1>
                </div>
            </div>

            {/* Payment Type + Balance */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 mb-4 p-3 rounded-lg">

                <div className="w-full lg:w-1/2">
                    <label className="text-label flex items-center gap-2 mb-1">
                        <CheckCircle2 size={14} /> PAYMENT TYPE
                    </label>

                    <select
                        required
                        name="payment_type"
                        className="form-control font-bold"
                        value={formData.payment_type}
                        onChange={handleChange}
                    >
                        <option value="">SELECT TYPE</option>
                        <option value="salary pay">SALARY</option>
                        <option value="advance">ADVANCE PAYMENT</option>
                        <option value="bonus">BONUS</option>
                    </select>
                </div>

                <div className="text-left lg:text-right w-full lg:w-auto">
                    <span className="text-small font-semibold uppercase">
                        {currentBalance < 0 ? "Advance Taken" : "Payable Balance"}
                    </span>

                    <h2 className={`text-metric mt-1 ${currentBalance < 0 ? 'text-red-600' : ''}`}>
                        {Math.abs(currentBalance).toLocaleString()}
                        <span className="text-sm"> TK</span>
                    </h2>
                </div>
            </div>

            <form onSubmit={handleSubmit}>

                {/* Responsive Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

                    {/* Employee Select */}
                    <div className="lg:col-span-2">
                        <label className="text-label flex items-center gap-2 mb-1">
                            <User size={14} /> SEARCH & SELECT EMPLOYEE
                        </label>

                        <Select
                            options={employees.map(emp => ({
                                value: emp.id,
                                label: `${emp.name} (${emp.email || emp.phone || 'No Contact'})`
                            }))}
                            value={employees.map(emp => ({
                                value: emp.id,
                                label: `${emp.name} (${emp.email || emp.phone || 'No Contact'})`
                            })).find(e => e.value === formData.employee_id)}
                            onChange={handleEmployeeChange}
                            isClearable
                            isLoading={isLoading}
                            placeholder="Type name, email or phone..."
                            theme={(theme) => ({
                                ...theme,
                                colors: { ...theme.colors, primary: 'var(--primary)' }
                            })}
                        />
                    </div>

                    <Input
                        label="SALARY MONTH"
                        name="month"
                        type="month"
                        icon={Calendar}
                        value={formData.month}
                        onChange={handleChange}
                        required
                    />

                    <Input
                        label="PAYMENT DATE"
                        name="payment_date"
                        type="date"
                        icon={Calendar}
                        value={formData.payment_date}
                        onChange={handleChange}
                        required
                    />

                    <Input
                        label="BASE SALARY"
                        name="base_salary"
                        type="text"
                        icon={DollarSign}
                        value={formData.base_salary}
                        onChange={handleChange}
                        required
                    />

                    <Input
                        label="BONUS"
                        name="bonus"
                        type="text"
                        icon={DollarSign}
                        value={formData.bonus}
                        onChange={handleChange}
                    />

                    <Input
                        label="DEDUCTION"
                        name="deduction"
                        type="text"
                        icon={Hash}
                        value={formData.deduction}
                        onChange={handleChange}
                    />

                    <div>
                        <label className="text-label flex items-center gap-2 mb-1">
                            <CheckCircle2 size={14} /> PAYMENT STATUS
                        </label>

                        <select
                            name="status"
                            className="form-control font-bold"
                            value={formData.status}
                            onChange={handleChange}
                        >
                            <option value="pending">PENDING</option>
                            <option value="paid">PAID</option>
                        </select>
                    </div>

                    {/* Net Salary Box */}
                    <div
                        className="lg:col-span-2 p-3 rounded border-l-4"
                        style={{ borderColor: 'var(--success)' }}
                    >
                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1">
                            <span className="text-subtitle">
                                NET PAYABLE AMOUNT
                            </span>

                            <span
                                className="text-heading"
                                style={{ color: 'var(--primary-dark)' }}
                            >
                                {parseFloat(formData.net_salary).toLocaleString()} TK
                            </span>
                        </div>
                    </div>

                    {/* Note */}
                    <div className="lg:col-span-2">
                        <label className="text-label flex items-center gap-2 mb-1">
                            <FileText size={14} /> REMARKS / NOTE
                        </label>

                        <textarea
                            rows="2"
                            name="note"
                            className="form-control"
                            value={formData.note}
                            onChange={handleChange}
                            placeholder="Add payment reference or notes..."
                        ></textarea>
                    </div>
                </div>

                {/* Buttons */}
                <div className="flex flex-col sm:flex-row gap-3 pt-4 mt-4 border-t">

                    <button
                        type="button"
                        onClick={() => navigate('/employee-portal')}
                        className="btn btn-delete border-red-500 border"
                    >
                        Discard
                    </button>

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="btn btn-primary w-full font-bold"
                    >
                        {isSubmitting
                            ? 'PROCESSING...'
                            : isEditMode
                                ? 'Update Salary'
                                : 'Pay Salary'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default EmployeePayment;