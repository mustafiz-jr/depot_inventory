import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, Plus, Building2, Package, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import axios from 'axios';

const ProductList = () => {
    const navigate = useNavigate();
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    // Filtering States
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedDepot, setSelectedDepot] = useState('all');
    const [selectedSupplier, setSelectedSupplier] = useState('all');
    const userRole = localStorage.getItem("user_role");
    useEffect(() => {
        fetchProducts();
    }, []);

    const fetchProducts = async () => {
        try {
            const res = await axios.get('/api/product-list');
            setProducts(res.data || []);
        } catch (err) {
            console.error("Error fetching products:", err);
        } finally {
            setLoading(false);
        }
    };

    // --- Filter Logic ---
    const filteredProducts = products.filter(p => {
        const query = searchQuery.toLowerCase();

        const matchesSearch =
            p.name.toLowerCase().includes(query) ||
            p.code.toLowerCase().includes(query) ||
            (p.supplier?.company_name && p.supplier.company_name.toLowerCase().includes(query));

        const matchesDepot = selectedDepot === 'all' || p.depot_id?.toString() === selectedDepot;
        const matchesSupplier = selectedSupplier === 'all' || p.supplier_id?.toString() === selectedSupplier;

        return matchesSearch && matchesDepot && matchesSupplier;
    });

    // --- Pagination Calculation ---
    const isAll = itemsPerPage === 'all';
    const totalItems = filteredProducts.length;
    const effectiveItemsPerPage = isAll ? totalItems : parseInt(itemsPerPage);
    const totalPages = isAll ? 1 : Math.ceil(totalItems / effectiveItemsPerPage);
    const currentItems = filteredProducts.slice((currentPage - 1) * effectiveItemsPerPage, currentPage * effectiveItemsPerPage);

    // Get Unique Depots & Suppliers for Select Options
    const uniqueDepots = [...new Map(products.map(p => [p.depot?.id, p.depot])).values()].filter(Boolean);
    const uniqueSuppliers = [...new Map(products.map(p => [p.supplier?.id, p.supplier])).values()].filter(Boolean);

    const handleDelete = async (id) => {
        if (!window.confirm("Delete this product?")) return;
        try {
            await axios.delete(`/api/product-delete/${id}`);
            setProducts(products.filter(p => p.id !== id));
        } catch (err) { alert("Delete failed"); }
    };

    const resetFilters = () => {
        setSearchQuery('');
        setSelectedDepot('all');
        setSelectedSupplier('all');
        setCurrentPage(1);
    };

    return (
        <div className="min-h-screen p-4 font-sans text-slate-900 bg-slate-50">
            <div className="mx-auto space-y-3">

                {/* HEADER */}
                <div className="flex justify-between items-center bg-white p-5 border border-slate-200 rounded-sm">
                    <h2 className="text-xl flex items-center gap-2 font-black tracking-tight text-slate-800">
                        <Package size={24} /> Product Inventory
                    </h2>
                    <button onClick={() => navigate('/products/create')} className="bg-[#07508f] text-white px-5 py-2 rounded-sm text-sm font-bold flex items-center gap-2 hover:bg-black transition-all">
                        <Plus size={16} /> Add Product
                    </button>
                </div>

                {/* CONTROLS & FILTERS */}
                <div className="bg-white p-4 border border-slate-200 rounded-sm space-y-4">
                    <div className="flex flex-wrap items-center gap-4">

                        {/* 1. Search Box */}
                        <div className="relative flex-1 min-w-[250px]">
                            <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
                            <input
                                type="text"
                                placeholder="Search by name or code..."
                                value={searchQuery}
                                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                                className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-sm text-sm outline-none focus:border-[#07508f]"
                            />
                        </div>

                        {/* 2. Depot Filter */}
                        {userRole === 'super-admin' ?
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-500 uppercase">Depot:</span>
                                <select
                                    value={selectedDepot}
                                    onChange={(e) => { setSelectedDepot(e.target.value); setCurrentPage(1); }}
                                    className="border border-slate-300 rounded px-2 py-2 text-sm outline-none bg-white text-slate-800 min-w-[140px]"
                                >
                                    <option value="all">All Depots</option>
                                    {uniqueDepots.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                </select>
                            </div>
                            :

                            <div></div>
                        }

                        {/* 3. Supplier Filter */}
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-500 uppercase">Supplier:</span>
                            <select
                                value={selectedSupplier}
                                onChange={(e) => { setSelectedSupplier(e.target.value); setCurrentPage(1); }}
                                className="border border-slate-300 rounded px-2 py-2 text-sm outline-none bg-white text-slate-800 min-w-[140px]"
                            >
                                <option value="all">All Suppliers</option>
                                {uniqueSuppliers.map(s => <option key={s.id} value={s.id}>{s.company_name}</option>)}
                            </select>
                        </div>

                        {/* 4. Show Rows */}
                        <div className="flex items-center gap-2 border-l pl-4">
                            <span className="text-xs font-bold text-slate-500 uppercase">Rows:</span>
                            <select value={itemsPerPage} onChange={(e) => { setItemsPerPage(e.target.value); setCurrentPage(1); }} className="border border-slate-300 rounded px-1 py-1.5 text-sm outline-none bg-white">
                                <option value="10">10</option>
                                <option value="20">20</option>
                                <option value="50">50</option>
                                <option value="all">All</option>
                            </select>
                        </div>

                        {/* Reset Button */}
                        <button onClick={resetFilters} className="p-2 text-slate-400 hover:text-red-500 transition-colors" title="Reset Filters">
                            <X size={20} />
                        </button>
                    </div>

                    <div className="text-xs font-bold text-slate-400 tracking-widest uppercase border-t pt-2">
                        Found: <span className="text-slate-800">{totalItems} Products</span>
                    </div>
                </div>

                {/* TABLE CONTAINER */}
                <div className="bg-white border border-slate-200 rounded-sm overflow-hidden flex flex-col shadow-sm">
                    <table className="w-full text-left border-collapse table-fixed">
                        <thead>
                            <tr className="bg-slate-200 border-b border-slate-300">
                                <th className="p-3 text-sm font-black w-[10%] text-slate-600 uppercase">Code</th>
                                <th className="p-3 text-sm font-black w-[25%] text-slate-800 uppercase">Product Name</th>
                                <th className="p-3 text-sm font-black w-[25%] text-slate-800 uppercase">Supplier & Depot</th>
                                <th className="p-3 text-sm font-black w-[12%] text-slate-600 text-center uppercase">Ctn/Bag Price</th>
                                <th className="p-3 text-sm font-black w-[12%] text-slate-600 text-center uppercase">Price/Pcs</th>
                                <th className="p-3 text-sm font-black w-[12%] text-slate-600 text-center uppercase">Stock Status</th>
                                <th className="p-3 text-sm font-black w-[10%] text-slate-600 text-center uppercase">Actions</th>
                            </tr>
                        </thead>
                    </table>

                    <div className="overflow-y-auto max-h-[55vh] bg-white">
                        <table className="w-full text-left border-collapse table-fixed">
                            <tbody className="divide-y divide-slate-100">
                                {loading ? (
                                    <tr><td colSpan="7" className="text-center py-20 text-sm font-black text-slate-300">LOADING DATA...</td></tr>
                                ) : currentItems.length > 0 ? (
                                    currentItems.map(p => (
                                        <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                                            <td className="p-3 w-[10%] text-sm font-mono text-slate-500">{p.code}</td>
                                            <td className="p-3 w-[25%] text-sm font-bold text-slate-900">{p.name}</td>
                                            <td className="p-3 w-[25%]">
                                                <div className="text-sm font-bold text-slate-700">{p.supplier?.company_name}</div>
                                                <div className="text-xs text-slate-400 flex items-center gap-1 mt-1"><Building2 size={12} /> {p.depot?.name}</div>
                                            </td>
                                            <td className="p-3 w-[12%] text-center border-x border-slate-50">
                                                <div className="text-xs text-slate-400 italic">B: ৳{p.buy_price_big_unit}</div>
                                                <div className="text-sm font-bold text-slate-700">S: ৳{p.sale_price_big_unit}</div>
                                            </td>
                                            <td className="p-3 w-[12%] text-center border-r border-slate-50">
                                                <div className="text-xs text-slate-400 italic">B: ৳{p.buy_price_small_unit}</div>
                                                <div className="text-sm font-bold text-slate-700">S: ৳{p.sale_price_small_unit}</div>
                                            </td>
                                            <td className="p-3 w-[12%] text-center bg-slate-50/30 border-r border-slate-50">
                                                <div className="text-sm font-black text-slate-800">{Number(p.big_unit_stock).toFixed(0)} <span className="text-[10px] text-slate-400 uppercase">{p.big_unit_name}</span></div>
                                                <div className="text-sm font-black text-slate-500 border-t border-slate-200 mt-1 pt-0.5">{Number(p.small_unit_stock).toFixed(0)} <span className="text-[10px] text-slate-400 uppercase">{p.small_unit_name}</span></div>
                                            </td>
                                            <td className="p-3 w-[10%]">
                                                <div className="flex justify-center items-center gap-4">
                                                    <button onClick={() => navigate(`/products/edit/${p.id}`)} className="text-sm font-black text-[#07508f] hover:underline">Edit</button>
                                                    <button onClick={() => handleDelete(p.id)} className="text-red-600 hover:text-red-800 transition-colors">
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr><td colSpan="7" className="text-center py-20 text-slate-400 font-bold">No products found matching filters.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* PAGINATION */}
                {/* PAGINATION */}
                {!isAll && totalPages > 1 && (
                    <div className="flex justify-center items-center gap-1 py-4">
                        <button disabled={currentPage === 1} onClick={() => setCurrentPage(prev => prev - 1)} className="p-1.5 border border-slate-300 rounded-sm bg-white text-slate-600 disabled:opacity-30"><ChevronLeft size={14} /></button>
                        {[...Array(totalPages)].map((_, i) => (
                            <button key={i} onClick={() => setCurrentPage(i + 1)} className={`px-3 py-1 border text-sm font-bold rounded-sm ${currentPage === i + 1 ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'}`}>{i + 1}</button>
                        ))}
                        <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(prev => prev + 1)} className="p-1.5 border border-slate-300 rounded-sm bg-white text-slate-600 disabled:opacity-30"><ChevronRight size={14} /></button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ProductList;