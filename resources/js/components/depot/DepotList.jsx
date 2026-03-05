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
            header: "SL",
            width: '5%',
            align: 'text-center',
            render: (_, index) => (
                <span className="text-small">
                    {(currentPage - 1) * itemsPerPage + index + 1}
                </span>
            )
        },
        {
            header: "Depot Details",
            width: "35%",
            render: (row) => (
                <div className="flex items-center gap-2">
                    <div className="p-1 ui-card-soft">
                        <Building2 size={16} />
                    </div>
                    <div>
                        <div className="text-subtitle">
                            {row.name}
                        </div>
                        <div className="text-small flex items-center gap-1">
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
                    <div className="flex items-center gap-1 text-small">
                        <User size={12} />
                        {row.owner_name}
                    </div>
                    <div className="flex items-center gap-1 text-muted">
                        <Phone size={11} />
                        {row.phone}
                    </div>
                </div>
            )
        },
        {
            header: "Location",
            width: "25%",
            render: (row) => (
                <div className="flex items-start gap-1 text-small">
                    <MapPin size={12} />
                    <span>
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
            text: "This will remove all associated records!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Yes, Delete',
            customClass: {
                popup: 'swal-card',
                title: 'swal-title',
                confirmButton: 'swal-confirm',
                cancelButton: 'swal-cancel'
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await axios.delete(`/api/depot-delete/${id}`);
                    setDepots(depots.filter(d => d.id !== id));
                    Swal.fire('Deleted!', 'Depot removed.', 'success');
                } catch {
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
        <div className="">

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 p-4">
                <div>
                    <h2 className="page-title">Depot Management</h2>
                    <p className="text-small">
                        Registered Depots: {filteredDepots.length}
                    </p>
                </div>

                <button
                    onClick={() => navigate('/depot-create')}
                    className="btn flex justify-center items-center gap-2 btn-primary"
                >
                    <Plus size={14} /> Register Depot
                </button>
            </div>

            {/* Search */}
            <div className="form-group">
                <div className="flex items-center gap-2 form-control">
                    <Search size={16} />
                    <input
                        type="text"
                        placeholder="Search depot, owner, phone..."
                        className="w-full outline-none bg-transparent text-body"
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