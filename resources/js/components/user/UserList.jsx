import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, UserCircle, Building2, ShieldCheck, Mail } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import Table from '../table/Table';

const UserList = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const userRole = localStorage.getItem('user_role');
    const userDepotId = localStorage.getItem('depot_id');

    const [users, setUsers] = useState([]);
    const [depots, setDepots] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("");

    const fetchData = async () => {
        setLoading(true);
        try {
            const [userRes, depotRes] = await Promise.all([
                axios.get('/api/user-list'),
                axios.get('/api/depots')
            ]);
            setUsers(userRes.data || []);
            setDepots(depotRes.data || []);

            if (userRole !== 'super-admin' && userDepotId) {
                setSelectedDepot(userDepotId);
            }
        } catch (error) {
            console.error("Error fetching user data:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const columns = [
        {
            header: "SL",
            width: '5%',
            align: 'text-center',
            render: (_, index) => <span className="font-bold text-slate-400">{(currentPage - 1) * itemsPerPage + index + 1}</span>
        },
        {
            header: "User Identity",
            width: "30%",
            render: (row) => (
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-slate-100 text-[#07508f] rounded-sm">
                        <UserCircle size={18} />
                    </div>
                    <div>
                        <div className="font-black text-xs text-slate-800 leading-none mb-1 tracking-tight">
                            {row.name}
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium lowercase">
                            <Mail size={10} /> {row.email}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: userRole == 'super-admin' ? "Role & Depot" : 'Role',
            width: "25%",
            render: (row) => (
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                        <div className="p-1 bg-blue-50 text-blue-600 rounded">
                            <ShieldCheck size={14} />
                        </div>
                        <span className="text-[11px] font-black text-slate-700">
                            {row.role?.name || 'No Role'}
                        </span>
                    </div>

                    {userRole == 'super-admin' ?
                        <div className="flex items-center gap-2 p-1">
                            <Building2 size={13} className="text-slate-400" />
                            <span className="text-[11px] font-bold text-slate-500">
                                {row.depot?.name || 'Global Access'}
                            </span>
                        </div>
                        : ''}
                </div>
            )
        },
        {
            header: "Account Status",
            width: "15%",
            render: (row) => (
                <span className={`px-2 py-1 rounded-full text-[10px] font-black  ${row.status == 1 ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                    {row.status == 1 ? 'Active' : 'Locked'}
                </span>
            )
        }
    ];

    const [loading, setLoading] = useState(true);
    const handleEdit = (row) => {
        navigate(`/user-update/${row.id}`);
    };

    const handleDelete = async (id) => {
        Swal.fire({
            title: 'Terminate User Access?',
            text: "This user will no longer be able to login!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, Delete User'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await axios.delete(`/api/user-delete/${id}`);
                    setUsers(users.filter(u => u.id !== id));
                    Swal.fire('Deleted!', 'User record has been purged.', 'success');
                } catch (error) {
                    Swal.fire('Error!', 'Failed to terminate user account.', 'error');
                }
            }
        });
    };

    const filteredUsers = users.filter(u => {
        const matchesSearch = (u.name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
            (u.email?.toLowerCase() || "").includes(searchTerm.toLowerCase());

        const matchesDepot = selectedDepot === "" || selectedDepot === "all" || String(u.depot_id) === String(selectedDepot);

        return matchesSearch && matchesDepot;
    });

    const paginatedData = filteredUsers.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    return (
        <div className="space-y-3 flex flex-col h-full">
            {/* Header Area */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 shadow-sm border border-slate-100">
                <div>
                    <h2 className="text-xl font-black text-slate-900 tracking-tight">
                        User Management
                    </h2>
                    <p className="text-[10px] mt-1 text-slate-400 font-bold ">
                        Total System Users: {filteredUsers.length}
                    </p>
                </div>
                <button
                    onClick={() => navigate('/user-create')}
                    className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm  transition-all shadow-sm"
                >
                    <Plus size={16} strokeWidth={3} /> Create New User
                </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col md:flex-row gap-3 bg-white p-3 rounded-sm border border-slate-200 shadow-sm shrink-0">
                <div className="flex-1 flex items-center gap-3 px-3 border border-slate-200 rounded-sm focus-within:border-[#07508f] transition-all">
                    <Search className="text-slate-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search by name or email..."
                        className="w-full py-2 outline-none text-sm bg-transparent"
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    />
                </div>

                {userRole === 'super-admin' && (
                    <div className="w-full md:w-64 flex items-center gap-2 px-3 border border-slate-200 rounded-sm bg-slate-50 focus-within:border-[#07508f] transition-all">
                        <Building2 className="text-[#07508f] shrink-0" size={18} />
                        <select
                            className="w-full py-2 outline-none text-sm bg-transparent font-medium cursor-pointer"
                            value={selectedDepot}
                            onChange={(e) => { setSelectedDepot(e.target.value); setCurrentPage(1); }}
                        >
                            <option value="all">All Depots</option>
                            {depots.map(depot => (
                                <option key={depot.id} value={depot.id.toString()}>{depot.name}</option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            {/* Table Component */}
            <div className="flex-1 min-h-[400px]">
                <Table
                    columns={columns}
                    data={paginatedData}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    currentPage={currentPage}
                    itemsPerPage={itemsPerPage}
                    setCurrentPage={setCurrentPage}
                    totalItems={filteredUsers.length}
                    loading={loading}
                />
            </div>
        </div>
    );
};

export default UserList;