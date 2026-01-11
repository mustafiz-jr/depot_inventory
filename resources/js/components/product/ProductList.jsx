import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Building2, Package, Search, Filter, X } from 'lucide-react';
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
            title: 'Are you sure to delete the product?',
            text: "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, delete it!'
        });

        if (result.isConfirmed) {
            try {
                await axios.delete(`/api/product-delete/${id}`);
                setProducts(products.filter(p => p.id !== id));
                Swal.fire('Deleted!', 'Product has been deleted.', 'success');
            } catch (err) {
                Swal.fire('Error!', 'Delete failed.', 'error');
            }
        }
    };

    const resetFilters = () => {
        setSearchQuery('');
        setSelectedDepot('all');
        setSelectedSupplier('all');
        setCurrentPage(1);
    };

    // --- Filtering Logic ---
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
            render: (_, index) => <span className="">{(currentPage - 1) * effectiveItemsPerPage + index + 1}</span>
        },
        {
            header: "Code",
            width: '10%',
            render: (p) => <span className="font-mono text-slate-500">{p.code}</span>
        },
        {
            header: "Product & Supplier",
            width: isSuperAdmin ? '30%' : '40%',
            render: (p) => (
                <div>
                    <div className="font-bold text-slate-900 leading-tight">{p.name}</div>
                    <div className="text-xs font-semibold text-slate-500 mt-0.5 flex items-center gap-1">
                        <span className="text-slate-400 font-normal">By:</span> {p.supplier?.company_name}
                    </div>
                </div>
            )
        },
        ...(isSuperAdmin ? [{
            header: "Depot",
            width: '15%',
            render: (p) => (
                <span className="font-bold text-slate-600 flex items-center gap-1">
                    <Building2 size={12} className="text-slate-400" /> {p.depot?.name || 'N/A'}
                </span>
            )
        }] : []),
        {
            header: "Price (Ctn/Pcs)",
            width: '20%',
            align: "text-center",
            render: (p) => (
                <div className="flex flex-col">
                    <div className="text-slate-900 font-semibold text-xs">
                        Sale: {p.sale_price_big_unit} / {p.sale_price_small_unit}
                    </div>
                    <div className="text-slate-500 text-[10px] italic">
                        Buy: {p.buy_price_big_unit} / {p.buy_price_small_unit}
                    </div>
                </div>
            )
        },
        {
            header: "Stock Status",
            width: '20%',
            align: "text-center",
            render: (p) => (
                <div className="bg-slate-50/50 py-1 rounded-sm">
                    <div className="text-xs font-bold text-slate-800 uppercase">
                        {Number(p.big_unit_stock || 0).toFixed(0)} <span className="text-slate-400 lowercase">{p.big_unit_name}</span>
                    </div>
                    <div className="text-xs font-medium text-slate-500 border-t border-slate-200 mt-1 pt-0.5 uppercase">
                        {Number(p.small_unit_stock || 0).toFixed(0)} <span className="text-slate-400 lowercase">{p.small_unit_name}</span>
                    </div>
                </div>
            )
        }
    ];

    return (
        <div className="h-screen overflow-hidden flex flex-col p-2">
            <div className="mx-auto w-full flex flex-col h-full space-y-2">
                {/* Header */}
                <div className="flex p-2 justify-between items-center">
                    <h1 className='text-2xl font-semibold text-slate-800 flex items-center gap-2'>
                        <Package size={24} className="text-slate-600" /> Product Inventory
                    </h1>
                    <button
                        onClick={() => navigate('/products/create')}
                        className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm  transition-all shadow-sm"
                    >
                        + Add New Product
                    </button>
                </div>

                {/* Filters */}
                <div className="flex flex-col md:flex-row justify-between items-end gap-2 p-2">
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-4 gap-2 w-full">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <input
                                type="text"
                                placeholder="Search Name/Code..."
                                className="w-full pl-10 pr-4 py-2 border rounded-sm text-sm focus:border-[#07508f] outline-none"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        {isSuperAdmin && (
                            <div className="relative">
                                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                                <select
                                    className="w-full pl-10 pr-4 py-2 border rounded-sm text-sm bg-white outline-none"
                                    value={selectedDepot}
                                    onChange={(e) => setSelectedDepot(e.target.value)}
                                >
                                    <option value="all">All Depots</option>
                                    {uniqueDepots.map(d => (
                                        <option key={d.id} value={d.id}>{d.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="relative">

                            <select
                                className="w-full p-2 border rounded-sm text-sm bg-white outline-none"
                                value={selectedSupplier}
                                onChange={(e) => setSelectedSupplier(e.target.value)}
                            >
                                <option value="all">All Suppliers</option>
                                {uniqueSuppliers.map(s => (
                                    <option key={s.id} value={s.id}>{s.company_name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-center gap-2">
                            <select
                                value={itemsPerPage}
                                onChange={(e) => setItemsPerPage(e.target.value)}
                                className="w-full p-2 border rounded-sm text-sm bg-white outline-none focus:border-[#07508f]"
                            >
                                <option value="10">10 Rows</option>
                                <option value="20">20 Rows</option>
                                <option value="50">50 Rows</option>
                                <option value="all">Show All</option>
                            </select>
                            <button
                                onClick={resetFilters}
                                className="p-2 text-slate-400 hover:text-red-500 transition-colors border rounded-sm"
                                title="Reset Filters"
                            >
                                <X size={18} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Table Section */}
                <div className="flex-1">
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