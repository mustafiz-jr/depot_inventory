import React, { useState } from 'react';
import { Edit, Trash2, Plus, Search, Package, ArrowUpRight, Filter, Download } from 'lucide-react';
import ProductForm from './ProductForm';

const ProductList = () => {
    const [isCreating, setIsCreating] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");

    const [products, setProducts] = useState([
        // --- CATEGORY: RICE ---
        { id: 1, name: "Premium Basmati Rice", code: "RIC-001", pack_quantity: 5, stock_quantity: 500, buy_price: 120.50, sale_price: 150.00, pack_unit_name: "Bags", stock_unit_name: "Kg", depot_id: 1, supplier_id: 5 },
        { id: 2, name: "Miniket Rice Standard", code: "RIC-002", pack_quantity: 25, stock_quantity: 1250, buy_price: 58.00, sale_price: 65.00, pack_unit_name: "Sacks", stock_unit_name: "Kg", depot_id: 1, supplier_id: 5 },
        { id: 3, name: "Chinigura Aroma Rice", code: "RIC-003", pack_quantity: 1, stock_quantity: 100, buy_price: 110.00, sale_price: 135.00, pack_unit_name: "Packets", stock_unit_name: "Kg", depot_id: 1, supplier_id: 2 },
        { id: 4, name: "Najirshail Premium", code: "RIC-004", pack_quantity: 50, stock_quantity: 2500, buy_price: 72.00, sale_price: 85.00, pack_unit_name: "Sacks", stock_unit_name: "Kg", depot_id: 1, supplier_id: 5 },

        // --- CATEGORY: OIL ---
        { id: 5, name: "Soybean Oil (Fortified)", code: "OIL-001", pack_quantity: 5, stock_quantity: 200, buy_price: 780.00, sale_price: 830.00, pack_unit_name: "Cartons", stock_unit_name: "Ltr", depot_id: 1, supplier_id: 3 },
        { id: 6, name: "Mustard Oil Pure", code: "OIL-002", pack_quantity: 12, stock_quantity: 144, buy_price: 280.00, sale_price: 320.00, pack_unit_name: "Crates", stock_unit_name: "Ltr", depot_id: 1, supplier_id: 3 },
        { id: 7, name: "Sunflower Oil Gold", code: "OIL-003", pack_quantity: 6, stock_quantity: 60, buy_price: 950.00, sale_price: 1100.00, pack_unit_name: "Cartons", stock_unit_name: "Ltr", depot_id: 1, supplier_id: 8 },

        // --- CATEGORY: LENTILS / PULSES ---
        { id: 8, name: "Masur Dal (Red Lentil)", code: "LEN-001", pack_quantity: 50, stock_quantity: 1000, buy_price: 95.00, sale_price: 110.00, pack_unit_name: "Sacks", stock_unit_name: "Kg", depot_id: 1, supplier_id: 4 },
        { id: 9, name: "Moong Dal Premium", code: "LEN-002", pack_quantity: 25, stock_quantity: 500, buy_price: 130.00, sale_price: 155.00, pack_unit_name: "Sacks", stock_unit_name: "Kg", depot_id: 1, supplier_id: 4 },
        { id: 10, name: "Chola Boot (Chickpeas)", code: "LEN-003", pack_quantity: 50, stock_quantity: 1500, buy_price: 85.00, sale_price: 105.00, pack_unit_name: "Sacks", stock_unit_name: "Kg", depot_id: 1, supplier_id: 4 },

        // --- CATEGORY: FLOUR & SUGAR ---
        { id: 11, name: "Wheat Flour (Atta)", code: "FLR-001", pack_quantity: 2, stock_quantity: 400, buy_price: 105.00, sale_price: 125.00, pack_unit_name: "Packets", stock_unit_name: "Kg", depot_id: 1, supplier_id: 6 },
        { id: 12, name: "Refined Flour (Maida)", code: "FLR-002", pack_quantity: 50, stock_quantity: 1000, buy_price: 60.00, sale_price: 72.00, pack_unit_name: "Sacks", stock_unit_name: "Kg", depot_id: 1, supplier_id: 6 },
        { id: 13, name: "White Sugar Premium", code: "SGR-001", pack_quantity: 50, stock_quantity: 2000, buy_price: 125.00, sale_price: 140.00, pack_unit_name: "Sacks", stock_unit_name: "Kg", depot_id: 1, supplier_id: 7 },
        { id: 14, name: "Brown Sugar (Deshi)", code: "SGR-002", pack_quantity: 1, stock_quantity: 150, buy_price: 145.00, sale_price: 170.00, pack_unit_name: "Packets", stock_unit_name: "Kg", depot_id: 1, supplier_id: 7 },

        // --- CATEGORY: SPICES ---
        { id: 15, name: "Turmeric Powder", code: "SPC-001", pack_quantity: 24, stock_quantity: 240, buy_price: 45.00, sale_price: 60.00, pack_unit_name: "Box", stock_unit_name: "Pkt", depot_id: 1, supplier_id: 2 },
        { id: 16, name: "Red Chili Powder", code: "SPC-002", pack_quantity: 24, stock_quantity: 240, buy_price: 55.00, sale_price: 75.00, pack_unit_name: "Box", stock_unit_name: "Pkt", depot_id: 1, supplier_id: 2 },
        { id: 17, name: "Coriander Powder", code: "SPC-003", pack_quantity: 24, stock_quantity: 120, buy_price: 40.00, sale_price: 55.00, pack_unit_name: "Box", stock_unit_name: "Pkt", depot_id: 1, supplier_id: 2 },
        { id: 18, name: "Cumin Whole (Jeera)", code: "SPC-004", pack_quantity: 10, stock_quantity: 100, buy_price: 750.00, sale_price: 900.00, pack_unit_name: "Bags", stock_unit_name: "Kg", depot_id: 1, supplier_id: 9 },

        // --- CATEGORY: SALT & TEA ---
        { id: 19, name: "Iodized Table Salt", code: "SLT-001", pack_quantity: 25, stock_quantity: 500, buy_price: 32.00, sale_price: 40.00, pack_unit_name: "Cartons", stock_unit_name: "Kg", depot_id: 1, supplier_id: 10 },
        { id: 20, name: "Black Tea Premium", code: "TEA-001", pack_quantity: 40, stock_quantity: 200, buy_price: 210.00, sale_price: 260.00, pack_unit_name: "Cartons", stock_unit_name: "Pkt", depot_id: 1, supplier_id: 11 },

        // --- CATEGORY: DAIRY & OTHERS ---
        { id: 21, name: "Powder Milk (Full Cream)", code: "DRY-001", pack_quantity: 12, stock_quantity: 144, buy_price: 820.00, sale_price: 950.00, pack_unit_name: "Cartons", stock_unit_name: "Kg", depot_id: 1, supplier_id: 12 },
        { id: 22, name: "Condensed Milk", code: "DRY-002", pack_quantity: 48, stock_quantity: 480, buy_price: 75.00, sale_price: 90.00, pack_unit_name: "Cases", stock_unit_name: "Can", depot_id: 1, supplier_id: 12 },
        { id: 23, name: "Tomato Ketchup", code: "SAU-001", pack_quantity: 12, stock_quantity: 120, buy_price: 180.00, sale_price: 220.00, pack_unit_name: "Cases", stock_unit_name: "Btl", depot_id: 1, supplier_id: 2 },
        { id: 24, name: "Liquid Dish Wash", code: "CLT-001", pack_quantity: 24, stock_quantity: 240, buy_price: 95.00, sale_price: 120.00, pack_unit_name: "Cartons", stock_unit_name: "Btl", depot_id: 1, supplier_id: 13 },
        { id: 25, name: "Laundry Detergent", code: "CLT-002", pack_quantity: 20, stock_quantity: 400, buy_price: 140.00, sale_price: 175.00, pack_unit_name: "Bags", stock_unit_name: "Kg", depot_id: 1, supplier_id: 13 },

        // --- CATEGORY: BEVERAGES ---
        { id: 26, name: "Mineral Water 500ml", code: "BEV-001", pack_quantity: 24, stock_quantity: 2400, buy_price: 12.00, sale_price: 20.00, pack_unit_name: "Cases", stock_unit_name: "Btl", depot_id: 1, supplier_id: 14 },
        { id: 27, name: "Energy Drink Can", code: "BEV-002", pack_quantity: 24, stock_quantity: 240, buy_price: 35.00, sale_price: 50.00, pack_unit_name: "Trays", stock_unit_name: "Can", depot_id: 1, supplier_id: 14 },
        { id: 28, name: "Instant Coffee Mix", code: "BEV-003", pack_quantity: 100, stock_quantity: 1000, buy_price: 12.00, sale_price: 18.00, pack_unit_name: "Box", stock_unit_name: "Sachet", depot_id: 1, supplier_id: 11 },

        // --- CATEGORY: SNACKS ---
        { id: 29, name: "Potato Crackers", code: "SNK-001", pack_quantity: 60, stock_quantity: 600, buy_price: 8.00, sale_price: 15.00, pack_unit_name: "Bales", stock_unit_name: "Pkt", depot_id: 1, supplier_id: 15 },
        { id: 30, name: "Toast Biscuit Large", code: "SNK-002", pack_quantity: 12, stock_quantity: 120, buy_price: 45.00, sale_price: 60.00, pack_unit_name: "Cartons", stock_unit_name: "Pkt", depot_id: 1, supplier_id: 15 },
    ]);

    const handleDelete = (id) => {
        if (window.confirm("Action required: Are you sure you want to remove this product from the master inventory?")) {
            setProducts(products.filter(p => p.id !== id));
        }
    };

    if (isCreating || editingProduct) {
        return <ProductForm onCancel={() => { setIsCreating(false); setEditingProduct(null); }} onSave={() => { }} initialData={editingProduct} />;
    }

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-8  text-slate-800">
            <div className=" mx-auto space-y-8">

                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Master product inventory</h2>
                        <p className="text-sm  mt-1">Tracking {products.length} stock keeping units (SKUs) across all depots</p>
                    </div>
                    <div className="flex gap-3">
                        <button className="flex items-center justify-center gap-2 border border-[#E9ECEF] bg-white  px-4 py-2.5 rounded-sm font-bold text-sm hover:bg-slate-50 transition-colors">
                            <Download size={18} /> Export
                        </button>
                        <button onClick={() => setIsCreating(true)} className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#015c7d] text-white px-6 py-2.5 rounded-sm font-black text-sm  tracking-widest transition-all shadow]">
                            <Plus size={18} /> Add new product
                        </button>
                    </div>
                </div>

                {/* Search and Filters */}
                <div className="bg-white border border-[#E9ECEF] p-4 rounded-sm flex flex-col md:flex-row items-center gap-4 shadow-sm">
                    <div className="flex items-center gap-3 flex-1 w-full">
                        <Search className="" size={18} />
                        <input
                            type="text"
                            placeholder="Search by product name, SKU, or category..."
                            className="w-full outline-none text-sm  bg-transparent"
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="h-8 w-px bg-slate-100 hidden md:block"></div>
                    <button className="flex items-center gap-2  text-sm font-bold hover:text-[#07508f] transition-colors">
                        <Filter size={16} /> Advanced filters
                    </button>
                </div>

                {/* Inventory Table */}
                <div className="bg-white border border-[#E9ECEF] rounded-sm overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-[#FBFBFB] border-b border-[#E9ECEF]">
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider">Product details</th>
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider">Current stock</th>
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider">Pricing (BDT)</th>
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider">Unit margin</th>
                                    <th className="px-6 py-4 text-xs font-bold   tracking-wider text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {products
                                    .filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.code.toLowerCase().includes(searchTerm.toLowerCase()))
                                    .map((product) => {
                                        const profit = product.sale_price - product.buy_price;
                                        return (
                                            <tr key={product.id} className="hover:bg-slate-50/50 transition-colors group">
                                                <td className="px-6 py-5">
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-10 h-10 flex items-center justify-center bg-slate-100 text-[#07508f] rounded-sm">
                                                            <Package size={20} />
                                                        </div>
                                                        <div>
                                                            <div className="font-bold text-slate-900 text-sm">{product.name}</div>
                                                            <div className="text-[10px]   mt-0.5  tracking-wider">
                                                                SKU: {product.code}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-5">
                                                    <div className="font-bold text-slate-800 text-sm">{product.stock_quantity} {product.stock_unit_name}</div>
                                                    <div className="text-[11px]  mt-1 italic">
                                                        Packaging: {product.pack_quantity} {product.pack_unit_name || 'Units'}/pack
                                                    </div>
                                                </td>
                                                <td className="px-6 py-5">
                                                    <div className="space-y-1">
                                                        <div className="flex items-center justify-between max-w-[100px] text-[11px]">
                                                            <span className="">Buying:</span>
                                                            <span className="font-medium">৳{product.buy_price.toFixed(2)}</span>
                                                        </div>
                                                        <div className="flex items-center justify-between max-w-[100px] text-sm">
                                                            <span className=" text-xs">Selling:</span>
                                                            <span className="font-bold text-[#07508f]">৳{product.sale_price.toFixed(2)}</span>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-5">
                                                    <div className="flex items-center gap-1.5 text-sm font-bold text-blue-600">
                                                        ৳{profit.toFixed(2)}
                                                        <ArrowUpRight size={14} className="text-blue-400" />
                                                    </div>
                                                    <div className="text-[10px]   font-bold tracking-tighter mt-1">
                                                        {((profit / product.buy_price) * 100).toFixed(1)}% Mark-up
                                                    </div>
                                                </td>
                                                <td className="px-6 py-5 text-right">
                                                    <div className="flex justify-end items-center gap-4">
                                                        <button
                                                            onClick={() => setEditingProduct(product)}
                                                            className="text-xs font-bold text-[#07508f] hover:underline underline-offset-4"
                                                        >
                                                            Edit stock
                                                        </button>
                                                        <button
                                                            onClick={() => handleDelete(product.id)}
                                                            className="p-2  hover:text-[#1A2E40] transition-colors"
                                                        >
                                                            <Trash2 size={18} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ProductList;