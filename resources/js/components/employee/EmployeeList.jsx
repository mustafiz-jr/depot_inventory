import React, { useState } from 'react';
import { Edit, Trash2, Plus, Search, User, Phone, Briefcase, Calendar, Building2, DollarSign, Download, Filter } from 'lucide-react';
import EmployeeForm from './EmployeeForm';

const EmployeeList = () => {
    const [isCreating, setIsCreating] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");

    const userName = localStorage.getItem("user_name");
    const userRole = localStorage.getItem("user_role");
    const userEmail = localStorage.getItem('user_email');
    const userRoleId = localStorage.getItem('role_id');
    const depotName = localStorage.getItem('depot_name');
    const [employees, setEmployees] = useState([
        { id: 1, name: "Ariful Islam", designation: "Manager", phone: "01711223344", email: "arif@example.com", address: "Banani, Dhaka", joining_date: "2023-05-10", salary: "45000", status: "active", depot_id: 101 },
        { id: 2, name: "Nusrat Jahan", designation: "Accountant", phone: "01811223344", email: "nusrat@example.com", address: "GEC, Chattogram", joining_date: "2023-06-15", salary: "35000", status: "inactive", depot_id: 102 },
    ]);

    const handleSave = (formData) => {
        if (editingEmployee) {
            setEmployees(employees.map(e => e.id === editingEmployee.id ? { ...formData, id: e.id } : e));
        } else {
            setEmployees([{ ...formData, id: Date.now() }, ...employees]);
        }
        handleClose();
    };

    const handleClose = () => {
        setIsCreating(false);
        setEditingEmployee(null);
    };

    const handleDelete = (id) => {
        if (window.confirm("CRITICAL: Permanent deletion of employee record? This action cannot be undone.")) {
            setEmployees(employees.filter(e => e.id !== id));
        }
    };

    if (isCreating || editingEmployee) {
        return <EmployeeForm onCancel={handleClose} onSave={handleSave} initialData={editingEmployee} />;
    }

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-4  text-slate-800">
            <div className=" mx-auto space-y-4">

                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font- text-slate-900 tracking-tight ">Personnel Registry</h2>
                        <p className="text-sm  mt-1  tracking-widest ">
                            Authorized Workforce: {employees.length} Active Records
                        </p>
                    </div>
                    <div className="flex gap-3">
                        <button className="flex items-center justify-center gap-2 border border-[#E9ECEF] bg-white  px-4 py-2.5 rounded-sm  text-sm  tracking-widest hover:bg-slate-50 transition-colors shadow-sm">
                            <Download size={14} /> Export Payroll
                        </button>
                        <button
                            onClick={() => setIsCreating(true)}
                            className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#015c7d] text-white px-3 py-2.5 rounded-sm font-black text-sm  tracking-widest transition-all shadow"
                        >
                            <Plus size={14} strokeWidth={3} /> Register Employee
                        </button>
                    </div>
                </div>

                {/* Search & Stats Bar */}
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                    <div className="lg:col-span-3 bg-white border border-[#E9ECEF] p-1 rounded-sm flex items-center gap-3 shadow-sm">
                        <div className="bg-[#F8F9FA] p-3  border-r border-[#E9ECEF]">
                            <Search size={18} />
                        </div>
                        <input
                            type="text"
                            placeholder="SEARCH BY STAFF NAME, ROLE, OR CONTACT ID..."
                            className="w-full outline-none text-sm   bg-transparent  tracking-wider"
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="bg-[#07508f] text-white p-4 flex items-center justify-between rounded-sm shadow-md">
                        <span className="text-sm font-black  tracking-tighter opacity-80">Total Monthly Liability</span>
                        <span className="text-lg font-black">৳{employees.reduce((acc, curr) => acc + parseFloat(curr.salary), 0).toLocaleString()}</span>
                    </div>
                </div>

                {/* Table Area */}
                <div className="bg-white border border-[#E9ECEF] rounded-sm overflow-hidden shadow-sm ">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-[#FBFBFB] border-b border-[#E9ECEF]">
                                    <th className="p-2 text-sm font-black   tracking-[0.2em]">Employee Identity</th>
                                    <th className="p-2 text-sm font-black   tracking-[0.2em]">Role & Placement</th>
                                    <th className="p-2 text-sm font-black   tracking-[0.2em]">Salary & Tenure</th>
                                    <th className="p-2 text-sm font-black   tracking-[0.2em]">Status</th>
                                    <th className="p-2 text-sm font-black   tracking-[0.2em] text-right">Operations</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {employees
                                    .filter(e => e.name.toLowerCase().includes(searchTerm.toLowerCase()) || e.designation.toLowerCase().includes(searchTerm.toLowerCase()))
                                    .map((emp) => (
                                        <tr key={emp.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="px-3 py-5">
                                                <div className="flex items-center gap-4">
                                                    <div className="h-10 w-10 bg-slate-100 flex items-center justify-center text-[#07508f] font-black text-sm border ">
                                                        {emp.name.charAt(0)}
                                                    </div>
                                                    <div>
                                                        <div className=" text-slate-900 text-xs  tracking-tight">{emp.name}</div>
                                                        <div className="text-sm   flex items-center gap-1 mt-1">
                                                            <Phone size={10} className="text-[#1A2E40]" /> {emp.phone}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-3 py-5 text-sm ">
                                                <div className="flex items-center gap-2  ">
                                                    <Briefcase size={12} className="text-[#07508f]" /> {emp.designation}
                                                </div>
                                                <div className="flex items-center gap-2  text-sm mt-1 tracking-widest ">
                                                    <Building2 size={12} /> DEP-{emp.depot_id}
                                                </div>
                                            </td>
                                            <td className="px-3 py-5">
                                                <div className="text-sm font-black text-slate-800">
                                                    <span className="text-[#07508f] mr-1 text-sm">BDT</span>
                                                    {parseFloat(emp.salary).toLocaleString()}
                                                </div>
                                                <div className="flex items-center gap-1  text-sm  mt-1 ">
                                                    <Calendar size={10} /> Joined {emp.joining_date}
                                                </div>
                                            </td>
                                            <td className="px-3 py-5">
                                                <span className={`inline-block px-2 py-0.5 text-sm font-black  tracking-widest border ${emp.status === 'active'
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                    : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                                                    {emp.status}
                                                </span>
                                            </td>
                                            <td className="px-3 py-5 text-right">
                                                <div className="flex justify-end items-center gap-3">
                                                    <button
                                                        onClick={() => setEditingEmployee(emp)}
                                                        className="text-sm font-black text-[#07508f] hover:underline underline-offset-4  tracking-tighter"
                                                    >
                                                        Profile
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(emp.id)}
                                                        className="p-1.5  hover:text-[#1A2E40] transition-colors"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EmployeeList;