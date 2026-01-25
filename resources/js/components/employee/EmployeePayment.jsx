import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import Swal from 'sweetalert2';
import {
    Save, X, DollarSign, Calendar, FileText, User, Search,
    ArrowLeft, CheckCircle2, AlertCircle, Building2, Hash, CreditCard
} from 'lucide-react';
import Input from '../form/Input';

const EmployeePayment = () => {
    const { id } = useParams();
    const isEditMode = !!id;
    const navigate = useNavigate();
    const dropdownRef = useRef(null);

    const [employees, setEmployees] = useState([]);
    const [filteredEmployees, setFilteredEmployees] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [showDropdown, setShowDropdown] = useState(false);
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

    // --- Outside Click Handler logic ---
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowDropdown(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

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
                    setSearchTerm(data.employee?.name || '');
                }
            } catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, [id]);

    useEffect(() => {
        const base = parseFloat(formData.base_salary || 0);
        const bonus = parseFloat(formData.bonus || 0);
        const deduction = parseFloat(formData.deduction || 0);
        const net = (base + bonus) - deduction;
        setFormData(prev => ({ ...prev, net_salary: net.toString() }));
    }, [formData.base_salary, formData.bonus, formData.deduction]);

    const handleSearch = (e) => {
        const value = e.target.value;
        setSearchTerm(value);
        setShowDropdown(true);
        const filtered = employees.filter(emp =>
            emp.name.toLowerCase().includes(value.toLowerCase()) ||
            emp.phone?.toLowerCase().includes(value.toLowerCase())
        );
        setFilteredEmployees(filtered);
    };

    const selectEmployee = async (emp) => {
        setFormData(prev => ({
            ...prev,
            employee_id: emp.id,
            employee_name: emp.name,
            depot_id: emp.depot_id,
            base_salary: emp.salary,
            net_salary: emp.salary
        }));
        setSearchTerm(emp.name);
        setShowDropdown(false);

        try {
            const res = await axios.get(`/api/employee-current-balance/${emp.id}`);
            setCurrentBalance(parseFloat(res.data.balance || 0));
        } catch (error) {
            console.error("Balance fetch error:", error);
            setCurrentBalance(0);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (['base_salary', 'bonus', 'deduction'].includes(name)) {
            const cleanValue = value.replace(/[^0-9.]/g, '');
            setFormData(prev => ({ ...prev, [name]: cleanValue }));
        } else {
            setFormData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.employee_id) {
            Swal.fire({ icon: 'warning', title: 'Select Employee' });
            return;
        }

        const result = await Swal.fire({
            title: isEditMode ? 'Update Salary Record?' : 'Post Salary/Payment?',
            text: `Confirming payment for ${formData.employee_name} - Amount: ${formData.net_salary} TK`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, Confirm!'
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
        <div className="mx-auto animate-in slide-in-from-bottom-4 duration-500 pt-2">
            <div className="flex flex-col items-center justify-center p-3 md:flex-row md:justify-between">
                <button onClick={() => navigate('/employee-portal')} className="text-sm text-[#07508f] mb-6 flex items-center gap-1 hover:underline">
                    <ArrowLeft size={14} strokeWidth={3} /> Back to Employee List
                </button>
                <div className="text-right">
                    <h3 className="text-xl font-black text-slate-900 leading-none">
                        {isEditMode ? 'Edit Salary Record' : 'Employee Salary Posting'}
                    </h3>
                </div>
            </div>

            <div className="overflow-hidden">
                <div className="p-3 flex flex-col items-center justify-center gap-2 md:flex-row md:justify-start md:gap-20 bg-[#F9FAFB]/50 w-full">
                    <div className="space-y-1 w-full md:w-[50%]">
                        <label className="text-sm font-black text-slate-700 flex items-center gap-2">
                            <CheckCircle2 size={12} strokeWidth={3} className="text-[#07508f]" />Payment Type
                        </label>
                        <select
                            required
                            name="payment_type"
                            className="w-full p-2.5 text-xs font-black border outline-none rounded-sm bg-slate-200"
                            value={formData.payment_type}
                            onChange={handleChange}
                        >
                            <option value="">Select payment type</option>
                            <option value="salary pay"> SALARY</option>
                            <option value="advance">ADVANCE PAYMENT</option>
                            <option value="bonus">BONUS</option>
                        </select>
                    </div>
                    <div className="text-right">
                        <label className="text-sm font-black text-slate-500">
                            {currentBalance < 0 ? "Advance Taken" : "Payable Amount"}
                        </label>
                        <div className="flex items-center justify-end gap-2">
                            <h1 className={`text-2xl font-black ${currentBalance < 0 ? 'text-red-600' : 'text-[#07508f]'}`}>
                                {Math.abs(currentBalance).toLocaleString()} <span className="text-xs">TK</span>
                            </h1>
                        </div>
                        <p className="text-[10px] font-bold text-gray-600 mt-1">
                            Current Net Payable: {parseFloat(formData.net_salary).toLocaleString()} TK
                        </p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="px-3 py-1 space-y-1">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="w-full space-y-1 lg:col-span-2 relative" ref={dropdownRef}>
                            <label className="text-sm font-black text-slate-500 flex items-center gap-2">
                                <User size={12} strokeWidth={3} className="text-[#07508f]" /> Search & Select Employee
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder={isLoading ? "Loading..." : "Type Employee name or phone..."}
                                    className="w-full bg-white border border-[#E9ECEF] p-2.5 pl-9 text-xs font-black outline-none focus:border-[#07508f] transition-all rounded-sm disabled:bg-gray-50"
                                    value={searchTerm}
                                    onChange={handleSearch}
                                    onFocus={() => !isEditMode && setShowDropdown(true)}
                                    disabled={isLoading || isEditMode}
                                    required
                                />
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            </div>

                            {showDropdown && (
                                <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 shadow-lg max-h-60 overflow-y-auto rounded-sm">
                                    {(searchTerm === '' ? employees : filteredEmployees).length > 0 ? (
                                        (searchTerm === '' ? employees : filteredEmployees).map(emp => (
                                            <div key={emp.id} onClick={() => selectEmployee(emp)} className="p-3 text-xs cursor-pointer hover:bg-slate-50 border-b border-slate-50 flex flex-col">
                                                <span className="font-black text-slate-700">{emp.name}</span>
                                                <span className="text-[10px] text-slate-500">Designation: {emp.designation} | Salary: {emp.salary}</span>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="p-3 text-xs text-gray-500">No employee found</div>
                                    )}
                                </div>
                            )}
                        </div>

                        <Input label="Salary Month" name="month" type="month" icon={Calendar} value={formData.month} onChange={handleChange} required />
                        <Input label="Payment Date" name="payment_date" type="date" icon={Calendar} value={formData.payment_date} onChange={handleChange} required />
                        <Input label="Base Salary" name="base_salary" type="text" icon={DollarSign} value={formData.base_salary} onChange={handleChange} required />
                        <Input label="Bonus" name="bonus" type="text" icon={DollarSign} value={formData.bonus} onChange={handleChange} />
                        <Input label="Deduction" name="deduction" type="text" icon={Hash} value={formData.deduction} onChange={handleChange} />

                        <div className="space-y-1">
                            <label className="text-sm font-black text-slate-500 flex items-center gap-2">
                                <CheckCircle2 size={12} strokeWidth={3} className="text-[#07508f]" /> Payment Status
                            </label>
                            <select name="status" className="w-full bg-white border border-[#E9ECEF] p-2.5 text-xs font-black outline-none rounded-sm" value={formData.status} onChange={handleChange}>
                                <option value="pending">Pending</option>
                                <option value="paid">Paid</option>
                            </select>
                        </div>

                        <div className="flex flex-col space-y-1 lg:col-span-2">
                            <label className="text-sm font-black text-slate-500 flex items-center gap-2">
                                <FileText size={12} strokeWidth={3} className="text-[#07508f]" /> Remarks / Note
                            </label>
                            <textarea rows="3" name="note" className="w-full border border-[#E9ECEF] p-3 text-xs outline-none focus:border-[#07508f] rounded-sm" value={formData.note} onChange={handleChange} placeholder="Enter any extra details..."></textarea>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 pt-4">
                        <button type="button" onClick={() => navigate('/employee-portal')} className="px-8 bg-white border-red-200 border py-3 font-black text-xs text-red-500 rounded-sm">DISCARD</button>
                        <button type="submit" disabled={isSubmitting} className="flex-1 bg-[#07508f] text-white py-3 font-black text-xs rounded-sm">
                            {isSubmitting ? 'Processing...' : isEditMode ? 'Update Salary' : 'Pay Salary'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EmployeePayment;