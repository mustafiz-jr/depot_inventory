import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Plus, Search, User, Mail, Building2, ShieldCheck,
    Hash, Activity, Users,
    Clock
} from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import Table from '../table/Table';
import Select from 'react-select';
import ListImportExport from '../ListImportExport';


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
    const [depotOptions, setDepotOptions] = useState([]);
    const [selectedDepot, setSelectedDepot] = useState("all");

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "white",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "6px",
            fontSize: "0.875rem",
            minHeight: "38px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        menu: (base) => ({ ...base, zIndex: 50 }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "#f1f5f9"
                    : "white",
            color: state.isSelected ? "white" : "black",
            cursor: "pointer",
        }),
    };

    const fetchData = async () => {
        setLoading(true);
        try {
            const [userRes, depotRes] = await Promise.all([
                axios.get('/api/user-list'),
                axios.get('/api/depot-list')
            ]);

            setUsers(userRes.data || []);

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
            header: (
                <div className="flex items-center gap-1.5">
                    <Hash size={14} className="text-primary" />
                    <span>SL</span>
                </div>
            ),
            width: '2%',
            align: 'text-center',
            render: (_, index) => (
                <span className="text-muted-foreground">
                    {(currentPage - 1) * itemsPerPage + index + 1}
                </span>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <User size={14} className="text-primary" />
                    <span>User Identity</span>
                </div>
            ),
            render: (row) => (
                <div className="flex items-center gap-2">
                    <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary/10 text-primary">
                        <User size={14} />
                    </div>
                    <div className="truncate">
                        <div className="font-medium text-sm flex items-center gap-1">
                            {row.name}
                        </div>
                        <div className="text-xs flex gap-1 items-center text-gray-500">
                            <Mail size={10} /> {row.email}
                        </div>

                    </div>
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    {isSuperAdmin ? (
                        <>
                            <ShieldCheck size={14} className="text-primary" />
                            <Building2 size={14} className="text-primary" />
                        </>
                    ) : (
                        <ShieldCheck size={14} className="text-primary" />
                    )}
                    <span>{isSuperAdmin ? "Role & Depot" : "Role"}</span>
                </div>
            ),
            render: (row) => (
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5">
                        <ShieldCheck size={12} className="text-muted-foreground" />
                        <span className="text-xs">
                            {row.role?.name || 'No Role'}
                        </span>
                    </div>
                    {isSuperAdmin && (
                        <div className="flex items-center gap-1.5">
                            <Building2 size={12} className="text-muted-foreground" />
                            <span className="text-xs text-muted-foreground">
                                {row.depot?.name || 'Global Access'}
                            </span>
                        </div>
                    )}
                </div>
            )
        },
        {
            header: (
                <div>
                    Deactivation Date & Time
                </div>
            ),
            align: 'text-center',
            render: (row) => (
                <div className="text-xs flex gap-1 items-center text-gray-500">
                    <Clock size={10} />
                    {
                        new Date(row.deactivation_scheduled_at).toLocaleString("en-BD", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                            hour12: false,
                        })
                    }
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center justify-center gap-1.5">
                    <Activity size={14} className="text-primary" />
                    <span>Status</span>
                </div>
            ),
            align: 'text-center',
            render: (row) => (
                <span
                    className={`text-xs font-bold py-1 px-2 rounded-full inline-flex items-center gap-1 w-fit
                        ${row.status === 1
                            ? "bg-green-50 text-[var(--primary)] border border-green-200"
                            : "bg-red-50 text-[var(--danger)] border border-red-200"
                        }`}>
                    <Activity size={9} />
                    {row.status == 1 ? 'Active' : 'Locked'}
                </span>
            )
        }
    ];

    const handleEdit = (row) => navigate(`/user-update/${row.id}`);

    const handleDelete = async (id) => {
        const result = await SweetAlert.confirm(
            'Delete User?',
            'Access will be deleted immediately!'
        );

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/user-delete/${id}`);
                setUsers(users.filter(u => u.id !== id));
                // Replaced success alert with toast
                SweetAlert.toast('User record purged.', 'success');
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
                        <h2 className="page-title flex items-center gap-2">
                            <Users size={18} className="text-primary" />
                            User Management
                        </h2>
                        <p className="text-xs mt-1 text-[var(--primary)]">
                            Total: <span className="font-bold">{filteredUsers.length}</span> Users
                        </p>
                    </div>
                    <ListImportExport
                        listType="users"
                        onImportSuccess={fetchData}
                    />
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
                        <Search className="text-muted-foreground" size={14} />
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
                                isClearable={true}
                                placeholder="Filter by Depot"
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Table Area */}
            <div className="">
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