import React, { useState, useEffect } from 'react';
import { Search, Building2, Filter } from 'lucide-react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import Table from '../table/Table';

const LoanList = () => {
    const navigate = useNavigate();
    const [loans, setLoans] = useState([]);
    const [depots, setDepots] = useState([]);

    // Filter States
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepot, setSelectedDepot] = useState("all");
    const [selectedStatus, setSelectedStatus] = useState("all");

    // Pagination States
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";

    useEffect(() => {
        fetchLoans();
        if (isSuperAdmin) fetchDepots();
    }, [isSuperAdmin]);

    const fetchLoans = async () => {
        setLoading(true);
        try {
            const [loanRes, depotRes] = await Promise.all([
                axios.get('/api/loan-list'),
                isSuperAdmin ? axios.get('/api/depots') : Promise.resolve({ data: [] })
            ]);

            setLoans(Array.isArray(loanRes.data) ? loanRes.data : []);
            if (isSuperAdmin) {
                setDepots(Array.isArray(depotRes.data) ? depotRes.data : []);
            }
        } catch (error) {
            console.error("Fetch error:", error);
            setLoans([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchDepots = async () => {
        try {
            const response = await axios.get('/api/depots');
            setDepots(Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            console.error("Depot fetch error:", error);
        }
    };

    const [loading, setLoading] = useState(true);

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: 'Are you sure to delete the Loan?',
            text: "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, delete it!'
        });

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/loan-delete/${id}`);
                setLoans(loans.filter(loan => loan.id !== id));
                Swal.fire('Deleted!', 'Record has been deleted.', 'success');
            } catch (error) {
                Swal.fire('Error!', 'Failed to delete record.', 'error');
            }
        }
    };

    // --- Filtering Logic ---
    const filteredLoans = loans.filter((loan) => {
        const matchesSearch =
            loan.lender_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            loan.loan_reference_no?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesDepot = selectedDepot === "all" || String(loan.depot_id) === String(selectedDepot);
        const matchesStatus = selectedStatus === "all" || loan.loan_status === selectedStatus;
        return matchesSearch && matchesDepot && matchesStatus;
    });

    const currentItems = filteredLoans.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedDepot, selectedStatus]);

    const columns = [
        {
            header: "SL",
            width: '5%',
            align: 'text-center',
            render: (_, index) => <span className="text-slate-500 font-medium">{index + 1}</span>
        },
        {
            header: "Loan Identity",
            width: '22%',
            render: (row) => (
                <div className="flex flex-col leading-tight">
                    <span className="text-[10px] font-bold text-[#07508f] tracking-wider uppercase mb-0.5">
                        {row.loan_reference_no}
                    </span>
                    <span className="font-bold text-slate-800 text-[14px]">
                        {row.lender_name}
                    </span>
                    <span className="text-slate-500 text-xs italic truncate max-w-[180px]">
                        {row.lender_email || 'No Email Provided'}
                    </span>
                </div>
            )
        },
        {
            header: "Amount Details",
            width: '20%',
            render: (row) => (
                <div className="flex flex-col text-xs space-y-1">
                    <div className="flex justify-between border-b border-slate-100 pb-0.5">
                        <span className="text-slate-400 text-[10px] uppercase">Principal:</span>
                        <span className="font-bold text-slate-700">৳{Number(row.principal_amount).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between pt-0.5">
                        <span className="text-slate-400 text-[10px] uppercase">Payable:</span>
                        <span className="font-bold text-[#07508f]">৳{Number(row.total_amount_payable).toLocaleString()}</span>
                    </div>
                    <div className="text-[10px] text-right text-slate-400 italic">
                        {row.annual_interest_rate}% ({row.interest_type})
                    </div>
                </div>
            )
        },
        {
            header: "Progress & Due",
            width: '18%',
            render: (row) => (
                <div className="flex flex-col text-xs space-y-1">
                    <div className="flex justify-between text-green-600">
                        <span className="text-[10px] uppercase">Paid:</span>
                        <span className="font-bold">৳{Number(row.total_paid_amount).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-red-600 border-b border-slate-100 pb-0.5">
                        <span className="text-[10px] uppercase">Due:</span>
                        <span className="font-bold">৳{Number(row.current_balance_due).toLocaleString()}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-medium">
                        Inst: ৳{Number(row.installment_value).toLocaleString()} / {row.repayment_schedule}
                    </div>
                </div>
            )
        },
        {
            header: "Tenure & Dates",
            width: '15%',
            render: (row) => (
                <div className="flex flex-col leading-tight space-y-1">
                    <div className="text-slate-700 font-bold text-xs uppercase">
                        {row.loan_duration_value} {row.loan_duration_unit}
                    </div>
                    <div className="flex flex-col text-[10px] text-slate-500">
                        <span>Start: {row.disbursement_date}</span>
                        <span className="text-slate-400 italic">Maturity: {row.maturity_date || 'N/A'}</span>
                    </div>
                </div>
            )
        },
        ...(isSuperAdmin ? [{
            header: "Depot & Status",
            width: '15%',
            align: 'text-center',
            render: (row) => (
                <div className='flex flex-col items-center gap-1.5'>
                    <span className="font-bold text-slate-600 text-[11px] bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
                        {row.depot?.name || 'N/A'}
                    </span>
                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm ${row.loan_status === 'running' ? 'bg-blue-100 text-[#07508f]' :
                        row.loan_status === 'completed' ? 'bg-green-100 text-green-700' :
                            row.loan_status === 'defaulted' ? 'bg-red-100 text-red-700' :
                                'bg-slate-100 text-slate-600'
                        }`}>
                        {row.loan_status}
                    </span>
                </div>
            )
        }] : [{
            header: "Status",
            width: '10%',
            align: 'text-center',
            render: (row) => (
                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm ${row.loan_status === 'running' ? 'bg-blue-100 text-[#07508f]' :
                    row.loan_status === 'completed' ? 'bg-green-100 text-green-700' :
                        'bg-slate-100 text-slate-600'
                    }`}>
                    {row.loan_status}
                </span>
            )
        }])
    ];

    return (
        <div className=" flex flex-col p-2 ">
            <div className="mx-auto w-full flex flex-col space-y-2">
                <div className="flex p-2 justify-between items-center">
                    <h1 className='text-2xl font-semibold text-slate-800'>Loan Registry</h1>
                    <button
                        onClick={() => navigate('/loan-create')}
                        className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm  transition-all shadow-sm"
                    >
                        + Add New Loan
                    </button>
                </div>

                {/* Filters */}
                <div className="flex flex-col md:flex-row justify-between items-end gap-4 p-2">
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-2 w-full">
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

                        {isSuperAdmin && (
                            <div className="relative">
                                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                                <select
                                    className="w-full pl-10 pr-4 py-2 border rounded-sm text-sm bg-white outline-none"
                                    value={selectedDepot}
                                    onChange={(e) => setSelectedDepot(e.target.value)}
                                >
                                    <option value="all">All Depots</option>
                                    {depots.map(d => (
                                        <option key={d.id} value={d.id}>{d.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="relative">
                            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <select
                                className="w-full pl-10 pr-4 py-2 border rounded-sm text-sm outline-none"
                                value={selectedStatus}
                                onChange={(e) => setSelectedStatus(e.target.value)}
                            >
                                <option value="all">All Status</option>
                                <option value="running">Running</option>
                                <option value="completed">Completed</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-hidden">
                    <Table
                        columns={columns}
                        data={currentItems}
                        loading={loading}
                        totalItems={filteredLoans.length}
                        itemsPerPage={itemsPerPage}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                        onEdit={(row) => navigate(`/loan-update/${row.id}`)}
                        onDelete={handleDelete}
                    />
                </div>
            </div>
        </div>
    );
};

export default LoanList;