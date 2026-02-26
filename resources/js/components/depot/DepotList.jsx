import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Building2, MapPin, Phone, User, Hash } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import Table from '../table/Table';

const DepotList = () => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [depots, setDepots] = useState([]);
    const [loading, setLoading] = useState(true);
    const itemsPerPage = 10;

    const fetchData = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/depots');
            setDepots(response.data || []);
        } catch (error) {
            console.error("Error fetching depots:", error);
            Swal.fire('Error', 'Failed to load depot data', 'error');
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
            render: (_, index) => (
                <span className="font-bold text-slate-400">
                    {(currentPage - 1) * itemsPerPage + index + 1}
                </span>
            )
        },
        {
            header: "Depot Details",
            width: "35%",
            render: (row) => (
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-50 text-[#07508f] rounded-sm">
                        <Building2 size={18} />
                    </div>
                    <div>
                        <div className="font-black text-xs text-slate-800 leading-none mb-1 tracking-tight uppercase">
                            {row.name}
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                            <Hash size={10} /> ID: {row.username}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: "Management",
            width: "25%",
            render: (row) => (
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                        <User size={13} className="text-slate-400" />
                        <span className="text-[11px] font-bold text-slate-700">
                            {row.owner_name}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Phone size={11} className="text-slate-400" />
                        <span className="text-[11px] font-medium text-slate-500">
                            {row.phone}
                        </span>
                    </div>
                </div>
            )
        },
        {
            header: "Location",
            width: "25%",
            render: (row) => (
                <div className="flex items-start gap-2 max-w-[200px]">
                    <MapPin size={13} className="text-red-400 shrink-0 mt-0.5" />
                    <span className="text-[11px] font-medium text-slate-600 line-clamp-2">
                        {row.address || 'No Address Provided'}
                    </span>
                </div>
            )
        }
    ];

    const handleEdit = (row) => {
        navigate(`/depot-update/${row.id}`);
    };

    const handleDelete = async (id) => {
        Swal.fire({
            title: 'Delete Depot?',
            text: "This will remove all associated records with this depot!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, Delete'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await axios.delete(`/api/depot-delete/${id}`);
                    setDepots(depots.filter(d => d.id !== id));
                    Swal.fire('Deleted!', 'Depot has been removed.', 'success');
                } catch (error) {
                    Swal.fire('Error!', 'Failed to delete depot.', 'error');
                }
            }
        });
    };

    const filteredDepots = depots.filter(d =>
        (d.name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
        (d.username?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
        (d.owner_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
        (d.phone?.toLowerCase() || "").includes(searchTerm.toLowerCase())
    );

    const paginatedData = filteredDepots.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    return (
        <div className="space-y-3 flex flex-col h-full">
            {/* Header Area */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 ">
                <div>
                    <h2 className="text-xl font-black text-slate-900 tracking-tight">
                        Depot Management
                    </h2>
                    <p className="text-xs mt-1 text-slate-400 font-bold ">
                        Registered Depots: {filteredDepots.length}
                    </p>
                </div>
                <button
                    onClick={() => navigate('/depot-create')}
                    className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm transition-all shadow-sm"
                >
                    <Plus size={16} strokeWidth={3} /> Register New Depot
                </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col md:flex-row gap-3">
                <div className="flex-1 flex items-center gap-3 px-3 border border-slate-200 rounded-sm focus-within:border-[#07508f] transition-all bg-white">
                    <Search className="text-slate-400" size={18} />
                    <input
                        type="text"
                        placeholder="Search by depot name, owner, phone or username..."
                        className="w-full py-2 outline-none text-sm"
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    />
                </div>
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
                    totalItems={filteredDepots.length}
                    loading={loading}
                />
            </div>
        </div>
    );
};

export default DepotList;