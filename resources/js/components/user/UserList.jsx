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
    const [loading, setLoading] = useState(true);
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
                axios.get('/api/depot-list')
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
            width: '45px',
            align: 'text-center',
            render: (_, index) => <span className="font-bold text-muted text-[10px]">{(currentPage - 1) * itemsPerPage + index + 1}</span>
        },
        {
            header: "User Identity",
            width: "35%",
            render: (row) => (
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-[var(--accent-soft)] text-[var(--primary)] rounded-sm shrink-0">
                        <UserCircle size={15} />
                    </div>
                    <div className="truncate">
                        <div className="font-black text-[11px] text-[var(--text-primary)] leading-tight truncate">
                            {row.name}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)] font-medium lowercase truncate">
                            <Mail size={9} /> {row.email}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: userRole === 'super-admin' ? "Role & Depot" : 'Role',
            width: "35%",
            render: (row) => (
                <div className="flex flex-col">
                    <div className="flex items-center gap-1">
                        <ShieldCheck size={10} className="text-[var(--primary)]" />
                        <span className="text-[10px] font-black text-[var(--text-primary)] uppercase">
                            {row.role?.name || 'No Role'}
                        </span>
                    </div>
                    {userRole === 'super-admin' && (
                        <div className="flex items-center gap-1">
                            <Building2 size={10} className="text-[var(--text-secondary)]" />
                            <span className="text-[10px] font-bold text-[var(--text-secondary)] truncate">
                                {row.depot?.name || 'Global Access'}
                            </span>
                        </div>
                    )}
                </div>
            )
        },
        {
            header: "Status",
            width: "80px",
            align: 'text-center',
            render: (row) => (
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${row.status == 1 ? 'bg-[var(--success)] text-white' : 'bg-[var(--danger)] text-white'}`}>
                    {row.status == 1 ? 'ACTIVE' : 'LOCKED'}
                </span>
            )
        }
    ];

    const handleEdit = (row) => navigate(`/user-update/${row.id}`);

    const handleDelete = async (id) => {
        Swal.fire({
            title: 'Terminate User?',
            text: "Access will be removed immediately!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: 'var(--primary)',
            cancelButtonColor: 'var(--danger)',
            confirmButtonText: 'Yes, Delete',
            customClass: { popup: 'swal-card', title: 'swal-title' }
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await axios.delete(`/api/user-delete/${id}`);
                    setUsers(users.filter(u => u.id !== id));
                    Swal.fire('Deleted!', 'User record purged.', 'success');
                } catch (error) {
                    Swal.fire('Error!', 'Failed to terminate account.', 'error');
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

    const paginatedData = filteredUsers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    return (
        <div className="flex flex-col h-full">
            {/* Header Area */}
            <div className="p-3 ">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4">
                    <div>
                        <h2 className="text-title text-base leading-none">User Management</h2>
                        <p className="text-small mt-1 font-bold uppercase tracking-wider">
                            Total: {filteredUsers.length} Users
                        </p>
                    </div>

                    <div className="flex justify-end items-center gap-2">
                        <button
                            onClick={() => navigate('/user-create')}
                            className="btn btn-primary flex items-center gap-2 text-xs font-black shadow-sm"
                        >
                            <Plus size={14} strokeWidth={3} /> CREATE NEW USER
                        </button>
                    </div>
                </div>

                {/* Filter Section: 2 Column for Desktop, 1 for Mobile */}
                <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                    <div className="flex items-center gap-2 px-2 border border-[var(--border)] rounded-sm focus-within:border-[var(--primary)] transition-all bg-white">
                        <Search className="text-[var(--text-secondary)]" size={14} />
                        <input
                            type="text"
                            placeholder="Search users..."
                            className="w-full py-1.5 outline-none text-xs bg-transparent text-[var(--text-primary)]"
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        />
                    </div>

                    {userRole === 'super-admin' && (
                        <div className="flex items-center gap-2 px-2 border border-[var(--border)] rounded-sm bg-white focus-within:border-[var(--primary)]">
                            <Building2 className="text-[var(--primary)]" size={14} />
                            <select
                                className="w-full py-1.5 outline-none text-xs bg-transparent font-bold cursor-pointer text-[var(--text-primary)]"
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
            </div>

            {/* Table Area */}
            <div className="flex-1 p-2">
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