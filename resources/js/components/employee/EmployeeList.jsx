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
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDepot, setSelectedDepot] = useState('all');
    const [currentPage, setCurrentPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const itemsPerPage = 10;

    const userRole = localStorage.getItem('user_role');
    const isSuperAdmin = userRole === 'super-admin';

    useEffect(() => {
        fetchData();
    }, [isSuperAdmin]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [empRes, depotRes] = await Promise.all([
                axios.get('/api/employee-list'),
                isSuperAdmin ? axios.get('/api/depot-list') : Promise.resolve({ data: [] })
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

    const handleDelete = (id) => {
        Swal.fire({
            title: 'Are you sure?',
            text: "Employee record will be removed permanently.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Yes, delete it!',
            customClass: {
                popup: 'swal-card',
                title: 'swal-title',
                confirmButton: 'btn btn-delete',
                cancelButton: 'btn btn-edit'
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await axios.delete(`/api/employee-delete/${id}`);
                    setEmployees(employees.filter(e => e.id !== id));
                    Swal.fire({ title: 'Deleted!', icon: 'success', customClass: { popup: 'swal-card' } });
                } catch (err) {
                    Swal.fire({ title: 'Error!', text: 'Failed to delete.', icon: 'error', customClass: { popup: 'swal-card' } });
                }
            }
        });
    };

    const filteredEmployees = employees.filter(e => {
        const matchesSearch = (e.name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
            (e.designation?.toLowerCase() || "").includes(searchTerm.toLowerCase());
        const matchesDepot = selectedDepot === 'all' || parseInt(e.depot_id) === parseInt(selectedDepot);
        return matchesSearch && matchesDepot;
    });

    const currentItems = filteredEmployees.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    const columns = [
        {
            header: "#",
            width: '5%',
            align: 'text-center',
            render: (_, index) => <span className="text-small font-bold">{(currentPage - 1) * itemsPerPage + index + 1}</span>
        },
        {
            header: "Employee",
            width: "25%",
            render: (emp) => (
                <div className="flex flex-col">
                    <span className="font-semibold">{emp.name}</span>
                    <div>
                        <span className="text-small opacity-70">{emp.phone}</span> | <span className='text-small opacity-70'>{emp.email}</span>
                    </div>
                </div>
            )
        },
        {
            header: "Role & Depot",
            width: "20%",
            render: (emp) => (
                <div className="flex flex-col">
                    <span className="text-body font-medium text-[var(--primary)]">{emp.designation}</span>
                    {isSuperAdmin && (
                        <div className="flex items-center gap-1 text-small italic">
                            <Building2 size={12} /> {emp.depot?.name || 'N/A'}
                        </div>
                    )}
                </div>
            )
        },
        {
            header: "Salary",
            width: "15%",
            align: "text-right",
            render: (emp) => <span className="font-mono font-bold text-[var(--primary-dark)]">
                {parseFloat(emp.salary || 0).toLocaleString()}
            </span>
        },
        {
            header: "Status",
            width: "10%",
            align: "text-center",
            render: (emp) => (
                <span className={`text-[10px] uppercase font-bold px-3 py-1 rounded-full border 
                    ${emp.status === 'active'
                        ? 'bg-emerald-50 text-[var(--success)] border-emerald-200'
                        : 'bg-rose-50 text-[var(--danger)] border-rose-200'}`}>
                    {emp.status}
                </span>
            )
        }
    ];

    return (
        <div className="bg-[var(--bg-main)] p-6">
            <div className=" mx-auto space-y-6">

                {/* PAGE HEADER */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-4">
                    <div>
                        <h2 className="text-title flex items-center gap-2">
                            <Users size={28} className="text-[var(--primary)]" /> Employee Registry
                        </h2>
                        <p className="text-small">Manage staff records and depot assignments</p>
                    </div>
                    <button
                        onClick={() => navigate('/employee-create')}
                        className="btn btn-primary flex items-center gap-2 shadow-md py-2.5"
                    >
                        <Plus size={18} /> ADD NEW EMPLOYEE
                    </button>
                </div>

                {/* FILTERS CARD */}
                <div className="flex flex-col md:flex-row gap-4 mb-6">
                    <div className="flex-1 flex items-center gap-3 px-4 border border-[var(--border)] rounded-lg bg-slate-50 focus-within:bg-white focus-within:border-[var(--primary)] transition-all">
                        <Search className="text-secondary" size={18} />
                        <input
                            type="text"
                            placeholder="Search by name, Designation..."
                            className="w-full py-2.5 outline-none text-body bg-transparent"
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        />
                    </div>

                    {userRole === 'super-admin' && (
                        <div className="w-full md:w-72 flex items-center gap-3 px-4 border border-[var(--border)] rounded-lg bg-slate-50 focus-within:bg-white focus-within:border-[var(--primary)]">
                            <Building2 className="text-primary shrink-0" size={18} />
                            <select
                                className="w-full py-2.5 outline-none text-body bg-transparent font-semibold cursor-pointer"
                                value={selectedDepot}
                                onChange={(e) => { setSelectedDepot(e.target.value); setCurrentPage(1); }}
                            >
                                <option value="all">ALL DEPOTS</option>
                                {depots.map(depot => (
                                    <option key={depot.id} value={depot.id.toString()}>{depot.name.toUpperCase()}</option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>

                {/* TABLE SECTION */}
                <div className=" p-0 overflow-hidden border-[var(--border)]">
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
        </div>
    );
};

export default EmployeeList;