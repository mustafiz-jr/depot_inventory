import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Plus, Search, Building2, MapPin, Phone, User, Hash,
    Home, Users, Activity
} from 'lucide-react';
import axios from 'axios';
import SweetAlert from '../form/SweetAlert';
import Table from '../table/Table';
import ListImportExport from '../ListImportExport';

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
            const response = await axios.get('/api/depot-list');
            setDepots(response.data || []);
        } catch (error) {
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
            header: (
                <div className="flex items-center gap-1.5">
                    <Hash size={14} className="text-primary" />
                    <span>SL</span>
                </div>
            ),
            width: '5%',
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
                    <Building2 size={14} className="text-primary" />
                    <span>Depot Details</span>
                </div>
            ),
            width: "35%",
            render: (row) => (
                <div className="flex items-center gap-2">
                    <div className="bg-primary/10 p-1.5 rounded-md text-primary">
                        <Home size={16} />
                    </div>
                    <div>
                        <div className="font-semibold text-body">
                            {row.name}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Hash size={10} /> ID: {row.username}
                        </div>
                    </div>
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <Users size={14} className="text-primary" />
                    <span>Management</span>
                </div>
            ),
            width: "25%",
            render: (row) => (
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5">
                        <User size={12} className="text-muted-foreground" />
                        <span className="text-body">{row.owner_name}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <Phone size={11} className="text-muted-foreground" />
                        <span className="text-small">{row.phone}</span>
                    </div>
                </div>
            )
        },
        {
            header: (
                <div className="flex items-center gap-1.5">
                    <MapPin size={14} className="text-primary" />
                    <span>Location</span>
                </div>
            ),
            width: "25%",
            render: (row) => (
                <div className="flex items-start gap-1.5">
                    <MapPin size={12} className="text-muted-foreground shrink-0 mt-0.5" />
                    <span className="text-body break-words">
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
        const result = await SweetAlert.confirm(
            'Delete Depot?',
            'This will remove all associated records!'
        );

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/depot-delete/${id}`);
                setDepots(depots.filter(d => d.id !== id));
             
                SweetAlert.toast('Depot Deleted!.', 'success');
            } catch (error) {
                SweetAlert.error('Error!', 'Failed to delete depot.');
            }
        }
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
        <div className="">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-4">
                <div>
                    <h2 className="page-title flex items-center gap-2">
                        <Building2 size={18} className="text-primary" />
                        Depot Management
                    </h2>
                    <p className="text-xs mt-1 text-[var(--primary)]">
                        Registered Depots: <span className="font-bold">{filteredDepots.length}</span>
                    </p>
                </div>
                <ListImportExport
                    listType="depots"
                    onImportSuccess={fetchData}
                />
                <button
                    onClick={() => navigate('/depot-create')}
                    className="btn flex justify-center items-center gap-2 btn-primary"
                >
                    <Plus size={14} /> Register Depot
                </button>
            </div>

            {/* Search */}
            <div className="form-group px-4">
                <div className="flex items-center gap-2 w-full pl-2 pr-4 py-2 border border-[var(--border)] rounded-sm text-sm bg-white outline-none">
                    <Search size={16} className="text-muted-foreground" />
                    <input
                        type="text"
                        placeholder="Search depot, owner, phone..."
                        className="w-full focus:outline-0"
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value);
                            setCurrentPage(1);
                        }}
                    />
                </div>
            </div>

            {/* Table */}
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
    );
};

export default DepotList;