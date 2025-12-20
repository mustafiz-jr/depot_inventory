import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, XCircle, Package, Hash, Tag, DollarSign, Layers, Truck, Building2, Info } from 'lucide-react';

const ProductForm = ({ onCancel, onSave, initialData }) => {
    const [formData, setFormData] = useState({
        depot_id: '',
        supplier_id: '',
        name: '',
        code: '',
        pack_quantity: 0,
        stock_quantity: 0,
        buy_price: 0,
        sale_price: 0,
        pack_unit_name: '',
        stock_unit_name: ''
    });

    useEffect(() => {
        if (initialData) setFormData(initialData);
    }, [initialData]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);
    };

    return (
        <div className="bg-[#F8F9FA] min-h-screen p-8  text-slate-800">
            <div className=" mx-auto space-y-8">

                {/* Navigation and Title */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <button
                        onClick={onCancel}
                        className="flex items-center gap-2  hover:text-[#07508f] font-bold text-sm transition-colors group"
                    >
                        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
                        Back to inventory
                    </button>
                    <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight text-right">
                        {initialData ? 'Edit product details' : 'Add new product to master inventory'}
                    </h2>
                </div>

                {/* Form Body */}
                <div className="bg-white border border-[#E9ECEF] rounded-sm shadow-sm overflow-hidden">
                    <form onSubmit={handleSubmit} className="p-8 space-y-10">

                        {/* Section 1: Master Identification */}
                        <section className="space-y-6">
                            <div className="flex items-center gap-2 border-b  pb-2">
                                <Package size={18} className="text-[#07508f]" />
                                <h3 className="text-sm font-bold text-slate-900  tracking-wider">Master identification</h3>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Product name *</label>
                                    <input name="name" required value={formData.name} onChange={handleChange}
                                        className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-sm"
                                        placeholder="e.g. Basmati Rice 5kg" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Product code (SKU) *</label>
                                    <div className="relative">
                                        <Hash size={14} className="absolute left-3 top-1/2 -translate-y-1/2 " />
                                        <input name="code" required value={formData.code} onChange={handleChange}
                                            className="w-full pl-9 pr-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-sm "
                                            placeholder="SKU-000" />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Depot assignment *</label>
                                    <div className="relative">
                                        <Building2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 " />
                                        <input name="depot_id" type="text" required value={formData.depot_id} onChange={handleChange}
                                            className="w-full pl-9 pr-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-sm" />
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Section 2: Logistics & Unit Configuration */}
                        <section className="space-y-6">
                            <div className="flex items-center gap-2 border-b  pb-2">
                                <Layers size={18} className="text-[#07508f]" />
                                <h3 className="text-sm font-bold text-slate-900  tracking-wider">Logistics & unit configuration</h3>
                            </div>
                            <div className="bg-[#FBFBFB] p-6 rounded-sm border border-[#E9ECEF] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                <div className="space-y-2">
                                    <label className="text-[11px] font-bold   tracking-tight">Pack unit name</label>
                                    <input name="pack_unit_name" value={formData.pack_unit_name} onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none bg-white text-sm" placeholder="e.g. Carton / Bag" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[11px] font-bold   tracking-tight">Quantity per pack</label>
                                    <input name="pack_quantity" type="text" step="0.01" value={formData.pack_quantity} onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none bg-white text-sm font-bold text-[#07508f]" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[11px] font-bold   tracking-tight">Base stock unit *</label>
                                    <input name="stock_unit_name" required value={formData.stock_unit_name} onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none bg-white text-sm" placeholder="e.g. Kg / Pcs" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[11px] font-bold   tracking-tight">Opening stock qty</label>
                                    <input name="stock_quantity" type="text" step="0.01" value={formData.stock_quantity} onChange={handleChange}
                                        className="w-full px-4 py-3 border border-[#E9ECEF] rounded-sm outline-none bg-white text-sm font-bold" />
                                </div>
                            </div>
                        </section>

                        {/* Section 3: Financial Procurement Details */}
                        <section className="space-y-6">
                            <div className="flex items-center gap-2 border-b  pb-2">
                                <DollarSign size={18} className="text-[#07508f]" />
                                <h3 className="text-sm font-bold text-slate-900  tracking-wider">Financial procurement</h3>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Primary supplier id *</label>
                                    <div className="relative">
                                        <Truck size={14} className="absolute left-3 top-1/2 -translate-y-1/2 " />
                                        <input name="supplier_id" type="text" required value={formData.supplier_id} onChange={handleChange}
                                            className="w-full pl-9 pr-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-sm" />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Buying price per unit (BDT) *</label>
                                    <input name="buy_price" type="text" step="0.01" required value={formData.buy_price} onChange={handleChange}
                                        className="w-full px-4 py-3 bg-[#F8F9FA] border border-[#E9ECEF] rounded-sm outline-none focus:border-[#07508f] focus:bg-white text-sm font-bold text-slate-900" />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm flex items-center gap-2">Selling price per unit (BDT) *</label>
                                    <input name="sale_price" type="text" step="0.01" required value={formData.sale_price} onChange={handleChange}
                                        className="w-full px-4 py-3 border-2 border-[#07508f]/20 bg-white rounded-sm outline-none focus:border-[#07508f] text-sm font-bold text-[#07508f]" />
                                </div>
                            </div>
                        </section>

                        {/* Form Actions */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-8 border-t ">
                            <button type="button" onClick={onCancel} className="flex-1 flex items-center justify-center gap-2 px-6 py-3 border border-[#E9ECEF]  rounded-sm hover:bg-slate-50 font-bold text-sm transition-all">
                                <XCircle size={18} /> Discard entry
                            </button>
                            <button type="submit" className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-[#07508f] text-white rounded-sm hover:bg-[#015c7d] font-bold text-sm shadow-sm transition-all">
                                <Save size={18} /> {initialData ? 'Update master record' : 'Register product to inventory'}
                            </button>
                        </div>
                    </form>
                </div>

                {/* Data Integrity Notice */}
                <div className="flex items-start gap-3 bg-slate-100 p-4 rounded-sm border-l-4 ">
                    <Info size={18} className=" mt-0.5" />
                    <p className="text-xs  leading-relaxed">
                        <strong>Inventory Data Integrity:</strong> Ensure that the base stock unit (e.g., Kg) matches the buying and selling price calculations. Discrepancies here will impact procurement reports and depot stock reconciliations.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default ProductForm;