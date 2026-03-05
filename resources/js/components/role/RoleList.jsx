import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, ShieldCheck } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import Table from '../table/Table';

const RoleList = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const [roles, setRoles] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchData = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/role-list');
            const data = response.data.data || response.data;
            setRoles(data);
        } catch (error) {
            console.error("Error fetching roles:", error);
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
            render: (_, index) => <span className="text-muted font-bold text-[10px]">{(currentPage - 1) * itemsPerPage + index + 1}</span>
        },
        {
            header: "Role Name",
            width: "30%",
            render: (row) => (
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-[var(--accent-soft)] text-[var(--primary)] rounded-sm shrink-0">
                        <ShieldCheck size={14} />
                    </div>
                    <div className="text-[11px] font-black text-[var(--text-primary)] uppercase truncate">
                        {row.name}
                    </div>
                </div>
            )
        },
        {
            header: "Description",
            width: "50%",
            render: (row) => (
                <div className="text-[10px] text-[var(--text-secondary)] font-medium">
                    {row.description || 'No description provided'}
                </div>
            )
        },
        {
            header: "Status",

            align: 'text-center',
            render: (row) => (
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${row.is_active ? 'bg-[var(--success)] text-white' : 'bg-[var(--danger)] text-white'}`}>
                    {row.is_active ? 'Active' : 'Inactive'}
                </span>
            )
        }
    ];

    const handleEdit = (row) => navigate(`/role-update/${row.id}`);

    const handleDelete = async (id) => {
        Swal.fire({
            title: 'Delete Role?',
            text: "This action cannot be undone!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: 'var(--primary)',
            cancelButtonColor: 'var(--danger)',
            confirmButtonText: 'Yes, Delete',
            customClass: { popup: 'swal-card', title: 'swal-title' }
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await axios.delete(`/api/role-delete/${id}`);
                    setRoles(roles.filter(r => r.id !== id));
                    Swal.fire('Deleted!', 'Role has been removed.', 'success');
                } catch (error) {
                    Swal.fire('Error!', 'Failed to delete role.', 'error');
                }
            }
        });
    };

    const filteredRoles = roles.filter(r =>
        r.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const paginatedData = filteredRoles.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    return (
        <div className="flex flex-col bg-[var(--bg-main)]">
            {/* Header & Filter Area: Desktop-e 2 Column layout */}
            <div className="p-3">
                <div className="grid grid-cols-1 lg:grid-cols-1 gap-3 items-center">
                    {/* Title & Add Button Logic */}
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-4">
                        <div>
                            <h2 className="text-title text-base leading-none">Role Management</h2>
                            <p className="text-small mt-1 font-bold uppercase tracking-wider">
                                Total: {filteredRoles.length} Roles
                            </p>
                        </div>
                        {/* Mobile view create button */}
                        <div>

                            <button
                                onClick={() => navigate('/role-create')}
                                className="btn btn-primary flex items-center gap-1"
                            >
                                <Plus size={14} strokeWidth={3} /> Add New Role
                            </button>
                        </div>
                    </div>

                    {/* Filter & Desktop Create Button */}
                    <div className="flex flex-col md:flex-row gap-2 justify-end">
                        <div className="flex items-center gap-2 px-2 border border-[var(--border)] rounded-sm focus-within:border-[var(--primary)] transition-all bg-white w-full">
                            <Search className="text-[var(--text-secondary)]" size={14} />
                            <input
                                type="text"
                                placeholder="Search roles..."
                                className="w-full py-1.5 outline-none text-xs bg-transparent text-[var(--text-primary)]"
                                value={searchTerm}
                                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                            />
                        </div>
                    </div>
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
                    totalItems={filteredRoles.length}
                    loading={loading}
                />
            </div>
        </div>
    );
};

export default RoleList;