import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Building2, Users } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import Table from '../table/Table';

const EmployeeList = () => {
    const navigate = useNavigate();
    const [employees, setEmployees] = useState([]);
    const [depots, setDepots] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedDepot, setSelectedDepot] = useState('all');
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const userRole = localStorage.getItem('user_role');
    const isSuperAdmin = userRole === 'super-admin';

    useEffect(() => {
        fetchEmployees();
        if (isSuperAdmin) {
            fetchDepots();
        }
    }, []);

    const fetchEmployees = async () => {
        setLoading(true);
        try {
            const [empRes, depotRes] = await Promise.all([
                axios.get('/api/employee-list'),
                isSuperAdmin ? axios.get('/api/depots') : Promise.resolve({ data: [] })
            ]);

            setEmployees(empRes.data || []);
            if (isSuperAdmin) {
                setDepots(depotRes.data || []);
            }
        } catch (err) {
            console.error("Error fetching data:", err);
            setEmployees([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchDepots = async () => {
        try {
            const res = await axios.get('/api/depots');
            setDepots(res.data || []);
        } catch (err) {
            console.error("Error fetching depots:", err);
        }
    };
    const [loading, setLoading] = useState(true);
    const handleDelete = (id) => {
        Swal.fire({
            title: 'Are you sure to delete the Employee?',
            text: "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, delete it!'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const response = await axios.delete(`/api/employee-delete/${id}`);
                    if (response.status === 200) {
                        setEmployees(employees.filter(e => e.id !== id));
                        Swal.fire('Deleted!', 'Employee record has been deleted.', 'success');
                    }
                } catch (err) {
                    Swal.fire('Error!', 'Failed to delete the record.', 'error');
                }
            }
        });
    };

    const filteredEmployees = employees.filter(e => {
        const matchesSearch = (e.name?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
            (e.designation?.toLowerCase() || "").includes(searchQuery.toLowerCase());
        const matchesDepot = selectedDepot === 'all' || parseInt(e.depot_id) === parseInt(selectedDepot);
        return matchesSearch && matchesDepot;
    });

    const currentItems = filteredEmployees.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    // --- Table Column Definitions ---
    const columns = [
        {
            header: "#",
            width: '5%',
            align: 'text-center',
            render: (_, index) => <span>{(currentPage - 1) * itemsPerPage + index + 1}</span>
        }, {
            header: "Employee",
            width: "20%",
            render: (emp) => (
                <div className="p-1">
                    <div>{emp.name}</div>
                    <div className='text-slate-500'>{emp.phone}</div>
                </div>
            )
        },
        {
            header: "Designation",
            width: "20%",
            render: (emp) =>
                <div>
                    <span>
                        {emp.designation}
                    </span>
                    <br />
                    {isSuperAdmin ?
                        <div className="flex items-center gap-1 text-slate-600">
                            <Building2 size={12} />
                            {emp.depot?.name || 'N/A'}
                        </div>
                        : ''}
                </div>
        },
        {
            header: "Address",
            width: "20%",
            render: (emp) => (
                <div title={emp.address}>
                    {emp.address || <span>N/A</span>}
                </div>
            )
        },
        {
            header: "Salary",
            width: "15%",
            align: "text-center",
            render: (emp) => <span>{parseFloat(emp.salary || 0).toLocaleString()}</span>
        },
        {
            header: "Status",
            width: "10%",
            align: "text-center",
            render: (emp) => (
                <span className={`text-[10px] font-bold px-2 py-1 rounded-sm border 
                    ${emp.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 rounded-full border-emerald-200'
                        : 'bg-rose-50 text-rose-700 rounded-full border-rose-200'}`}>
                    {emp.status}
                </span>
            )
        }
    ];

    return (
        <div className="min-h-screen p-4 font-sans text-slate-900 bg-slate-50">
            <div className="mx-auto space-y-6">
                {/* HEADER */}
                <div className="flex justify-between items-center">
                    <h2 className="text-xl flex items-center gap-2 text-slate-800 font-bold">
                        <Users size={24} /> Employee Registry
                    </h2>
                    <button
                        onClick={() => navigate('/employee-create')}
                        className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm  transition-all shadow-sm"
                    >
                        <Plus size={16} /> Add New Employee
                    </button>
                </div>

                {/* SEARCH & FILTER BAR */}
                <div className="rounded-sm flex flex-col md:flex-row gap-4">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search employee name or role..."
                            value={searchQuery}
                            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-sm text-sm outline-none focus:border-[#07508f]"
                        />
                    </div>
                    {isSuperAdmin && (
                        <div className="md:w-64">
                            <select
                                value={selectedDepot}
                                onChange={(e) => { setSelectedDepot(e.target.value); setCurrentPage(1); }}
                                className="w-full px-3 py-2 border border-slate-300 rounded-sm text-sm outline-none focus:border-[#07508f] font-semibold text-slate-700"
                            >
                                <option value="all">All Depots</option>
                                {depots.map(depot => (
                                    <option key={depot.id} value={depot.id}>{depot.name}</option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>

                {/* TABLE COMPONENT */}
                <Table
                    columns={columns}
                    data={currentItems}
                    loading={loading}
                    onEdit={(emp) => navigate(`/employee-update/${emp.id}`)}
                    onDelete={handleDelete}
                    currentPage={currentPage}
                    itemsPerPage={itemsPerPage}
                    setCurrentPage={setCurrentPage}
                    totalItems={filteredEmployees.length}
                />
            </div>
        </div>
    );
};

export default EmployeeList;