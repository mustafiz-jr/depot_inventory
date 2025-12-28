import React, { useState, useEffect } from 'react';
import { Trash2, Plus, Search, Building2, Filter, Edit3 } from 'lucide-react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const LoanList = () => {
    const navigate = useNavigate();
    const [loans, setLoans] = useState([]);
    const [depots, setDepots] = useState([]);
    const [loading, setLoading] = useState(true);

    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [selectedStatus, setSelectedStatus] = useState("all");

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";
    const userName = localStorage.getItem("user_name");
    const userEmail = localStorage.getItem('user_email');
    const userRoleId = localStorage.getItem('role_id');
    const depotName = localStorage.getItem('depot_name');
    useEffect(() => {
        fetchLoans();
        if (isSuperAdmin) fetchDepots();
    }, [isSuperAdmin]);

    const fetchLoans = async () => {
        try {
            setLoading(true);
            const response = await axios.get('/api/loan-list');
            setLoans(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            console.error("Fetch error:", error);
        } finally {
            setLoading(false);
        }
    };

    const fetchDepots = async () => {
        try {
            const response = await axios.get('/api/depots-list');
            setDepots(response.data);
        } catch (error) {
            console.error("Depot fetch error:", error);
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm("Are you sure you want to delete this loan record permanently?")) {
            try {
                const response = await axios.delete(`/api/loan-delete/${id}`);
                if (response.status === 200) {
                    setLoans(loans.filter(loan => loan.id !== id));
                    alert("Record deleted successfully.");
                }
            } catch (error) {
                alert("Failed to delete.");
            }
        }
    };

    const filteredLoans = loans.filter((loan) => {
        const matchesSearch =
            loan.lender_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            loan.loan_reference_no?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesDepot = selectedDepot === "all" || String(loan.depot_id) === String(selectedDepot);
        const matchesStatus = selectedStatus === "all" || loan.loan_status === selectedStatus;
        return matchesSearch && matchesDepot && matchesStatus;
    });

    // if (loading) return <div className="p-10 text-center text-[#07508f]">Loading Financial Records...</div>;

    return (
        <div className="bg-[#F8F9FA] h-screen overflow-hidden flex flex-col p-3">
            <div className="max-w-7xl mx-auto w-full flex flex-col h-full space-y-3">

                {/* --- Sticky Header & Controls --- */}
                <div className="sticky top-0 z-10 flex flex-col md:flex-row justify-between items-end gap-4 bg-white p-3 border rounded-sm shadow-sm">
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <input
                                type="text"
                                placeholder="Search Reference/Lender..."
                                className="w-full pl-10 pr-4 py-2 border rounded-sm text-sm focus:border-[#07508f] outline-none"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>

                        {isSuperAdmin ? (
                            <div className="relative">
                                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                                <select
                                    className="w-full pl-10 pr-4 py-2 border rounded-sm text-sm bg-white outline-none"
                                    value={selectedDepot}
                                    onChange={(e) => setSelectedDepot(e.target.value)}
                                >
                                    <option value="all">All Depots</option>
                                    {depots.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                </select>
                            </div>
                        ) : (
                            <div className="flex items-center px-4 py-2 bg-slate-50 border text-slate-500 text-sm rounded-sm">
                                <Building2 size={16} className="mr-2" /> Your Depot View
                            </div>
                        )}

                        <div className="relative">
                            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <select
                                className="w-full pl-10 pr-4 py-2 border rounded-sm text-sm bg-white outline-none"
                                value={selectedStatus}
                                onChange={(e) => setSelectedStatus(e.target.value)}
                            >
                                <option value="all">All Status</option>
                                <option value="running">Running</option>
                                <option value="completed">Completed</option>
                            </select>
                        </div>
                    </div>

                    <button
                        onClick={() => navigate('/loan-form')}
                        className="bg-[#07508f] text-white px-4 py-2 rounded-sm text-xs  hover:bg-[#053d6d] transition-all whitespace-nowrap"
                    >
                        + ADD LOAN
                    </button>
                </div>

                {/* --- Scrollable Table Section --- */}
                <div className="bg-white border rounded-sm overflow-hidden shadow-sm flex-1 flex flex-col">
                    <div className="overflow-y-auto flex-1">
                        <table className="w-full text-left border-collapse min-w-[800px]">
                            {/* Sticky Table Header */}
                            <thead className="bg-slate-50 border-b sticky top-0 z-20 shadow-sm">
                                <tr>
                                    <th className="p-2 text-xs font-black text-slate-500 ">SL</th>
                                    <th className="p-2 text-xs font-black text-slate-500 ">Ref No</th>
                                    <th className="p-2 text-xs font-black text-slate-500 ">Lender</th>
                                    <th className="p-2 text-xs font-black text-slate-500 ">Depot</th>
                                    <th className="p-2 text-xs font-black text-slate-500 ">Amount</th>
                                    <th className="p-2 text-xs font-black text-slate-500 ">Status</th>
                                    <th className="p-2 text-xs font-black text-slate-500  text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredLoans.length > 0 ? filteredLoans.map((loan, index) => (
                                    <tr key={loan.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="p-2 text-xs font-medium text-slate-400">{index + 1}</td>
                                        <td className="p-2 text-xs  text-[#07508f]">{loan.loan_reference_no}</td>
                                        <td className="p-2">
                                            <div className="text-sm  text-slate-800">{loan.lender_name}</div>
                                            <div className="text-sm text-slate-400">{loan.lender_email}</div>
                                        </td>
                                        <td className="p-2">
                                            <span className="text-sm  px-2 py-1 bg-blue-50 text-blue-700 rounded-sm border border-blue-100">
                                                {loan.depot?.name || 'Unknown'}
                                            </span>
                                        </td>
                                        <td className="p-2 text-sm font-black text-slate-900">
                                            ৳{parseFloat(loan.principal_amount).toLocaleString()}
                                        </td>
                                        <td className="p-2">
                                            <span className={`px-2 py-1 text-sm font-black  rounded-sm border ${loan.loan_status === 'running'
                                                ? 'bg-green-50 text-green-600 border-green-100'
                                                : 'bg-blue-50 text-blue-600 border-blue-100'
                                                }`}>
                                                {loan.loan_status}
                                            </span>
                                        </td>
                                        <td className="p-2 text-right">
                                            <div className="flex justify-end gap-3">
                                                <button onClick={() => navigate(`/loan-form/${loan.id}`)} className="text-slate-400 hover:text-[#07508f] transition-colors"><Edit3 size={16} /></button>
                                                <button onClick={() => handleDelete(loan.id)} className="text-slate-400 hover:text-red-600 transition-colors"><Trash2 size={16} /></button>
                                            </div>
                                        </td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan="7" className="px-3 py-20 text-center text-slate-400 ">No records found.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LoanList;