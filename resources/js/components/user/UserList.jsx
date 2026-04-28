import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, UserCircle, Building2, ShieldCheck, Mail } from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import Table from '../table/Table';
import Select from 'react-select'; // react-select ইমপোর্ট করা হয়েছে

const UserList = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const itemsPerPage = 10;

    const userRole = localStorage.getItem('user_role')?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";
    const userDepotId = localStorage.getItem('depot_id');

    const [users, setUsers] = useState([]);
    const [depotOptions, setDepotOptions] = useState([]); // Select এর ফরম্যাটে ডাটা রাখার জন্য
    const [selectedDepot, setSelectedDepot] = useState("all");

    // react-select custom styles (UserForm থেকে নেওয়া)
    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: 'white',
            borderColor: state.isFocused ? 'var(--primary)' : 'var(--border)',
            borderRadius: '4px',
            minHeight: '34px',
            fontSize: '0.75rem',
            boxShadow: 'none',
            '&:hover': { borderColor: 'var(--primary)' }
        }),
        placeholder: (base) => ({ ...base, color: 'var(--text-secondary)', opacity: 0.6 }),
        menu: (base) => ({ ...base, fontSize: '0.75rem', zIndex: 50 }),
        option: (base, state) => ({
            ...base,
            backgroundColor: state.isSelected ? 'var(--primary)' : state.isFocused ? '#f3f4f6' : 'white',
            color: state.isSelected ? 'white' : 'black',
            cursor: 'pointer'
        })
    };

    const fetchData = async () => {
        setLoading(true);
        try {
            const [userRes, depotRes] = await Promise.all([
                axios.get('/api/user-list'),
                axios.get('/api/depot-list')
            ]);
            
            setUsers(userRes.data || []);

            // Depot options formatting for react-select
            const formattedDepots = [
                { value: "all", label: "ALL DEPOTS" },
                ...(depotRes.data || []).map(d => ({
                    value: String(d.id),
                    label: d.name.toUpperCase()
                }))
            ];
            setDepotOptions(formattedDepots);

            if (!isSuperAdmin && userDepotId) {
                setSelectedDepot(String(userDepotId));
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
            width: '3%',
            align: 'text-center',
            render: (_, index) => (currentPage - 1) * itemsPerPage + index + 1
        },
        {
            header: "User Identity",
            width: "35%",
            render: (row) => (
                <div className="flex items-center gap-2">
                    <div className="truncate">
                        <div className="font-medium text-sm">
                            {row.name}
                        </div>
                        <div className="text-xs flex gap-1 items-center text-gray-500">
                            <Mail size={9} /> {row.email}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: isSuperAdmin ? "Role & Depot" : 'Role',
            width: "35%",
            render: (row) => (
                <div className="flex flex-col">
                    <div className="flex items-center gap-1">
                        <ShieldCheck size={10} className="text-gray-400" />
                        <span className="text-xs">
                            {row.role?.name || 'No Role'}
                        </span>
                    </div>
                    {isSuperAdmin && (
                        <div className="flex items-center gap-1">
                            <Building2 size={10} className="text-gray-400" />
                            <span className="text-xs text-gray-500">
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
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${row.status == 1 ? 'bg-[var(--success)] text-white' : 'bg-[var(--danger)] text-white'}`}>
                    {row.status == 1 ? 'ACTIVE' : 'LOCKED'}
                </span>
            )
        }
    ];

    const handleEdit = (row) => navigate(`/user-update/${row.id}`);

    const handleDelete = async (id) => {
        const result = await SweetAlert.confirm(
            'Delete User?',
            'Access will be removed immediately!'
        );

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/user-delete/${id}`);
                setUsers(users.filter(u => u.id !== id));
                SweetAlert.success('Deleted!', 'User record purged.');
            } catch (error) {
                SweetAlert.error('Error!', 'Failed to Delete account.');
            }
        }
    };

    const filteredUsers = users.filter(u => {
        const matchesSearch = (u.name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
            (u.email?.toLowerCase() || "").includes(searchTerm.toLowerCase());
        const matchesDepot = selectedDepot === "all" || String(u.depot_id) === selectedDepot;
        return matchesSearch && matchesDepot;
    });

    const paginatedData = filteredUsers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    return (
        <div className="flex flex-col h-full">
            {/* Header Area */}
            <div className="p-3 ">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 p-2">
                    <div>
                        <h2 className="page-title">User Management</h2>
                        <p className="text-xs mt-1 text-[var(--primary)]">
                            Total: {filteredUsers.length} Users
                        </p>
                    </div>

                    <div className="flex justify-end items-center gap-2">
                        <button
                            onClick={() => navigate('/user-create')}
                            className="btn btn-primary flex items-center gap-2 text-xs font-black shadow-sm"
                        >
                            <Plus size={14} strokeWidth={3} /> Register New User
                        </button>
                    </div>
                </div>

                {/* Filter Section */}
                <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2 px-4">
                    <div className="flex items-center gap-2 px-2 border border-[var(--border)] rounded-sm transition-all bg-white">
                        <Search className="" size={14} />
                        <input
                            type="text"
                            placeholder="Search users..."
                            className="w-full py-1.5 outline-none text-xs"
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        />
                    </div>

                    {isSuperAdmin && (
                        <div className="w-full">
                            <Select
                                options={depotOptions}
                                value={depotOptions.find(opt => opt.value === selectedDepot)}
                                onChange={(opt) => {
                                    setSelectedDepot(opt ? opt.value : "all");
                                    setCurrentPage(1);
                                }}
                                styles={customSelectStyles}
                                isSearchable={true}
                                isClearable = {true}
                                placeholder="Filter by Depot"
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Table Area */}
            <div className="flex-1">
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