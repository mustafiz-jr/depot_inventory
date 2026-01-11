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
            width: '5%',
            align: 'text-center',
            render: (_, index) => <span className="font-bold text-slate-400">{index}</span>
        },
        {
            header: "Role Name",
            width: "30%",
            render: (row) => (
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-slate-100 text-[#07508f] rounded-sm">
                        <ShieldCheck size={16} />
                    </div>
                    <div className="font-black text-xs text-slate-800 ">
                        {row.name}
                    </div>
                </div>
            )
        },
        {
            header: "Description",
            width: "40%",
            render: (row) => (
                <div className="text-[11px] text-slate-500 font-medium">
                    {row.description || 'No description provided'}
                </div>
            )
        },
        {
            header: "Status",
            width: "10%",
            render: (row) => (
                <span className={`px-2 py-1 rounded-full text-[10px] font-black   ${row.is_active ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'
                    }`}>
                    {row.is_active ? 'Active' : 'Inactive'}
                </span>
            )
        }
    ];

    const handleEdit = (row) => {
        navigate(`/role-update/${row.id}`);
    };

    const handleDelete = async (id) => {
        Swal.fire({
            title: 'Are you sure?',
            text: "This role will be permanently removed!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, Delete'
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

    // Simple Filter by Name
    const filteredRoles = roles.filter(r =>
        r.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const paginatedData = filteredRoles.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    return (
        <div className="space-y-3 flex flex-col h-full">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 shadow-sm border border-slate-100">
                <div>
                    <h2 className="text-xl font-black text-slate-900 ">Role Management</h2>
                    <p className="text-[10px] mt-1 text-slate-400 font-bold  ">Total Roles: {filteredRoles.length}</p>
                </div>
                <button
                    onClick={() => navigate('/role-create')}
                    className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm  transition-all shadow-sm"
                >
                    <Plus size={16} strokeWidth={3} /> Add New Role
                </button>
            </div>

            {/* Search */}
            <div className="bg-white p-3 rounded-sm border border-slate-200 shadow-sm shrink-0">
                <div className="flex items-center gap-3 px-3 border border-slate-200 rounded-sm focus-within:border-[#07508f] transition-all max-w-md">
                    <Search className="text-slate-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search roles..."
                        className="w-full py-2 outline-none text-sm bg-transparent"
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    />
                </div>
            </div>

            {/* Table */}
            <div className="flex-1 min-h-[400px]">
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