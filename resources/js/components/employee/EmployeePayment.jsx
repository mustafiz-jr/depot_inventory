import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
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

        axios.get(`/api/employee-current-balance/${selected.value}`)
            .then(res => {
                const balanceValue = parseFloat(res.data.balance) || 0;
                setCurrentBalance(balanceValue);
            })
            .catch(err => {
                console.error("Balance fetch error:", err);
                setCurrentBalance(0);
            });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();


        if (!formData.employee_id) {
            return SweetAlert.error('Select Employee', 'Please search and select an employee first.');
        }

        if (!formData.payment_type) {
            return SweetAlert.error('Payment Type Required', 'Please select a payment type (Salary/Advance/Bonus).');
        }


        const result = await SweetAlert.confirm(
            isEditMode ? 'Update Salary Record?' : 'Post Salary/Payment?',
            `Confirming payment for ${formData.employee_name} - Amount: ${parseFloat(formData.net_salary).toLocaleString()} TK`,
            'Yes, Confirm!'
        );

        if (!result.isConfirmed) return;

        setIsSubmitting(true);
        const endpoint = isEditMode ? `/api/employee-salary-update/${id}` : '/api/employee-salary-pay';

        try {
            const response = await axios.post(endpoint, formData);

            if (response.data.status === 'success') {

                SweetAlert.success('Success!', response.data.message);


                setTimeout(() => {
                    navigate(-1);
                }, 2000);
            }
        } catch (error) {

            SweetAlert.error(
                'Submission Failed',
                error.response?.data?.message || "An error occurred while processing the payment."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="p-4 w-full m-auto md:w-[80%]">

            {/* Header */}
            <div className="page-header mb-2">
                <div>
                    <button
                        onClick={() => navigate('/employee-portal')}
                        className="back-btn"
                    >
                        <ArrowLeft size={14} /> Back to List
                    </button>

                    <h1 className="text-title mt-1">
                        {isEditMode ? 'Edit Salary Payment' : 'Employee Salary Posting'}
                    </h1>
                </div>
            </div>

            {/* Payment Type + Balance Section */}
            <div className="flex flex-col lg:flex-row justify-between gap-4 mb-1">
                <div className="form-group min-w-[250px]">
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

                {/* Balance Display with Conditional Color */}
                <div className="text-left lg:text-right">
                    <span className="text-small font-semibold">
                        {currentBalance < 0 ? (
                            <span className="text-red-500">Extra Paid / Advance</span>
                        ) : (
                            <span className="text-gray-600">Net Payable Salary</span>
                        )}
                    </span>
                    <h2 className={`text-metric mt-1 font-bold ${currentBalance < 0 ? 'text-red-600' : 'text-green-600'}`}>

                        {Math.abs(currentBalance).toLocaleString()}
                        <span className="text-sm"> TK</span>

                        {currentBalance < 0 && <small className="text-xs ml-1">(Adv.)</small>}
                    </h2>
                </div>
            </div>

            <form onSubmit={handleSubmit}>

                {/* Responsive Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-1">

                    {/* Employee Select */}
                    <div className="lg:col-span-2 form-group">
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
                        className="form-group flex items-center"
                    >
                        <Input
                            label=" NET PAYABLE AMOUNT"
                            readOnly
                            className="text-muted font-semibold text-[var(--primary)]"
                            value={parseFloat(formData.net_salary).toLocaleString()}
                        />
                    </div>

                    {/* Note */}
                    <div className="lg:col-span-2 form-group">
                        <label className="text-label flex items-center gap-2 mb-1">
                            <FileText size={14} /> REMARKS / NOTE
                        </label>

                        <textarea
                            rows="3"
                            name="note"
                            className="form-control"
                            value={formData.note}
                            onChange={handleChange}
                            placeholder="Add payment reference or notes..."
                        ></textarea>
                    </div>
                </div>

                {/* Buttons */}
                <div className="flex flex-col sm:flex-row gap-3 pt-2 mt-1">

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