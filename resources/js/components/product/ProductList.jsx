import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Building2, Package, Search, X } from 'lucide-react';
import axios from 'axios';
import Swal from 'sweetalert2';
import Table from '../table/Table';

const ProductList = () => {
    const navigate = useNavigate();
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filtering States
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedDepot, setSelectedDepot] = useState('all');
    const [selectedSupplier, setSelectedSupplier] = useState('all');

    // Pagination States
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const userRole = localStorage.getItem("user_role")?.toLowerCase().trim();
    const isSuperAdmin = userRole === 'super-admin' || localStorage.getItem("role_id") === "1";

    useEffect(() => {
        fetchProducts();
    }, []);

    const fetchProducts = async () => {
        setLoading(true);
        try {
            const res = await axios.get('/api/product-list');
            setProducts(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error("Error fetching products:", err);
            setProducts([]);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: 'Are you sure?',
            text: "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Yes, delete it!',
            customClass: {
                popup: 'swal-card',
                title: 'swal-title',
                confirmButton: 'btn btn-delete',
                cancelButton: 'btn btn-edit'
            }
        });

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/product-delete/${id}`);
                setProducts(products.filter(p => p.id !== id));
                Swal.fire({ title: 'Deleted!', icon: 'success', customClass: { popup: 'swal-card' } });
            } catch (err) {
                Swal.fire({ title: 'Error!', text: 'Delete failed.', icon: 'error', customClass: { popup: 'swal-card' } });
            }
        }
    };

    const resetFilters = () => {
        setSearchQuery('');
        setSelectedDepot('all');
        setSelectedSupplier('all');
        setCurrentPage(1);
    };

    const filteredProducts = products.filter(p => {
        const query = searchQuery.toLowerCase();
        const matchesSearch =
            (p.name?.toLowerCase() || "").includes(query) ||
            (p.code?.toLowerCase() || "").includes(query) ||
            (p.supplier?.company_name?.toLowerCase() || "").includes(query);

        const matchesDepot = selectedDepot === 'all' || String(p.depot_id) === String(selectedDepot);
        const matchesSupplier = selectedSupplier === 'all' || String(p.supplier_id) === String(selectedSupplier);

        return matchesSearch && matchesDepot && matchesSupplier;
    });

    const isAll = itemsPerPage === 'all';
    const effectiveItemsPerPage = isAll ? (filteredProducts.length || 1) : parseInt(itemsPerPage);

    const currentItems = filteredProducts.slice(
        (currentPage - 1) * effectiveItemsPerPage,
        currentPage * effectiveItemsPerPage
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, selectedDepot, selectedSupplier]);

    const uniqueDepots = [...new Map(products.map(p => [p.depot?.id, p.depot])).values()].filter(Boolean);
    const uniqueSuppliers = [...new Map(products.map(p => [p.supplier?.id, p.supplier])).values()].filter(Boolean);

    // --- Column Definitions ---
    const columns = [
        {
            header: "SL",
            width: '5%',
            align: 'text-center',
            render: (_, index) => <span className="text-body">{(currentPage - 1) * effectiveItemsPerPage + index + 1}</span>
        },
        {
            header: "Code",
            width: '10%',
            render: (p) => <span className="text-muted font-mono">{p.code}</span>
        },
        {
            header: "Product & Supplier",
            width: isSuperAdmin ? '30%' : '40%',
            render: (p) => (
                <div>
                    <div className="text-subtitle !text-[var(--primary-dark)] leading-tight">
                        {p.name} <span className='text-small opacity-60'>({p.pcs_per_carton}/Ctn)</span>
                    </div>
                    <div className="text-small flex items-center gap-1 mt-1">
                        <span className="opacity-70">Supplier:</span> <span className="font-semibold text-[var(--primary)]">{p.supplier?.company_name}</span>
                    </div>
                </div>
            )
        },
        ...(isSuperAdmin ? [{
            header: "Depot",
            width: '15%',
            render: (p) => (
                <span className="text-body font-semibold flex items-center gap-1 text-[var(--text-secondary)]">
                    <Building2 size={14} /> {p.depot?.name || 'N/A'}
                </span>
            )
        }] : []),
        {
            header: "Pricing (BDT)",
            width: '20%',
            align: "text-right",
            render: (p) => (
                <div className="flex flex-col items-end">
                    <div className="text-body font-bold text-[var(--primary-dark)]">
                        Sale: {p.sale_price_big_unit} / {p.sale_price_small_unit}
                    </div>
                    <div className="text-small italic opacity-70">
                        Buy: {p.buy_price_big_unit} / {p.buy_price_small_unit}
                    </div>
                </div>
            )
        },
        {
            header: "Stock Status",
            width: '20%',
            align: "text-center",
            render: (p) => {
                const totalPcs = Number(p.stock_in_pcs || 0);
                const pcsPerCtn = Number(p.pcs_per_carton || 1);
                const cartons = Math.floor(totalPcs / pcsPerCtn);

                return (
                    <div className=" py-1 px-2">
                        <div className="text-body font-bold text-[var(--primary-dark)]">
                            {cartons} <span className="text-small font-normal">{p.big_unit_name}</span>
                        </div>
                        <div className="text-small border-t border-[var(--border)] mt-1 pt-0.5">
                            {p.stock_in_pcs} <span className="opacity-70">{p.small_unit_name}</span>
                        </div>
                    </div>
                );
            }
        }
    ];

    return (
        <div className="bg-[var(--bg-main)] min-h-screen p-4">
            <div className="mx-auto space-y-4">

                {/* PAGE HEADER */}
                <div className="page-header p-4 rounded-lg ">
                    <div className="flex items-center gap-3">
                        <div className="p-2  rounded-lg text-[var(--primary)]">
                            <Package size={28} />
                        </div>
                        <div>
                            <h1 className="text-title">Inventory Management</h1>
                            <p className="text-small">Monitor and manage your product stock levels</p>
                        </div>
                    </div>
                    <button
                        onClick={() => navigate('/products/create')}
                        className="btn btn-primary flex items-center gap-2 !py-2.5 !px-6 shadow-md"
                    >
                        <Plus size={18} /> ADD NEW PRODUCT
                    </button>
                </div>

                {/* FILTERS SECTION */}
                <div className="">
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                        <div className="md:col-span-2 relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] opacity-50" size={18} />
                            <input
                                type="text"
                                placeholder="Search by name, code or supplier..."
                                className="form-control !pl-10"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        {isSuperAdmin && (
                            <select
                                className="form-control"
                                value={selectedDepot}
                                onChange={(e) => setSelectedDepot(e.target.value)}
                            >
                                <option value="all">All Depots</option>
                                {uniqueDepots.map(d => (
                                    <option key={d.id} value={d.id}>{d.name}</option>
                                ))}
                            </select>
                        )}

                        <select
                            className="form-control"
                            value={selectedSupplier}
                            onChange={(e) => setSelectedSupplier(e.target.value)}
                        >
                            <option value="all">All Suppliers</option>
                            {uniqueSuppliers.map(s => (
                                <option key={s.id} value={s.id}>{s.company_name}</option>
                            ))}
                        </select>

                        <div className="flex items-center gap-2">
                            <select
                                value={itemsPerPage}
                                onChange={(e) => setItemsPerPage(e.target.value)}
                                className="form-control"
                            >
                                <option value="10">10 Rows</option>
                                <option value="20">20 Rows</option>
                                <option value="50">50 Rows</option>
                                <option value="all">All</option>
                            </select>
                            <button
                                onClick={resetFilters}
                                className="btn btn-edit !p-2 flex items-center justify-center text-[var(--danger)] border border-[var(--border)]"
                                title="Reset Filters"
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* TABLE SECTION */}
                <div className=" overflow-hidden">
                    <Table
                        columns={columns}
                        data={currentItems}
                        loading={loading}
                        totalItems={filteredProducts.length}
                        itemsPerPage={itemsPerPage}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                        onEdit={(p) => navigate(`/products/edit/${p.id}`)}
                        onDelete={handleDelete}
                    />
                </div>
            </div>
        </div>
    );
};

export default ProductList;