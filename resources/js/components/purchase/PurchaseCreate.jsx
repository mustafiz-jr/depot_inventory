import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Trash2, PlusCircle, Save, ShoppingCart } from 'lucide-react';
import axios from "axios";
import Swal from 'sweetalert2';
import Select from 'react-select';

const PurchaseCreate = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { supplierId } = location.state || {};

    const [products, setProducts] = useState([]);
    const [supplierData, setSupplierData] = useState(null);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([]);
    const [users, setUsers] = useState([]);
    const [formData, setFormData] = useState({
        date: new Date().toISOString().split('T')[0],
        invoice_no: "",
        discount_percent: 0,
        discount_amount: 0,
        paid_amount: 0,
        payment_method: 'cash',
        approved_by: "",
        note: ""
    });

    useEffect(() => {
        if (supplierId) {
            setLoading(true);
            axios.get(`/api/purchase-create?supplier_id=${supplierId}`)
                .then(res => {
                    const data = res.data.data;
                    setSupplierData(data.selected_supplier);
                    const userOptions = data.users.map(u => ({
                        value: u.name,
                        label: u.name
                    }));
                    setUsers(userOptions);
                    const productOptions = data.products.map(p => ({
                        value: p.id,
                        label: `${p.name} (${p.code})`,
                        ...p
                    }));
                    setProducts(productOptions);

                    setFormData(prev => ({
                        ...prev,
                        invoice_no: data.invoice_no,
                        approved_by: data.current_user.name
                    }));
                })
                .catch(err => {
                    Swal.fire('Error', 'Failed to load purchase data', 'error');
                })
                .finally(() => setLoading(false));
        }
    }, [supplierId]);

    const addItem = () => {
        if (!selectedProduct) return;
        if (items.find(item => item.product_id === selectedProduct.value)) {
            Swal.fire('Info', 'Product already in list.', 'info');
            return;
        }
        const finalSizing = parseFloat(selectedProduct.pcs_per_carton) || 1;
        const newItem = {
            product_id: selectedProduct.value,
            name: selectedProduct.name,
            code: selectedProduct.code,
            sizing: finalSizing,
            carton_qty: 1,
            piece_qty: finalSizing,
            bonus_piece: 0,
            carton_price: parseFloat(selectedProduct.buy_price_big_unit) || 0,
            piece_price: (parseFloat(selectedProduct.buy_price_big_unit) || 0) / finalSizing,
            carton_discount: 0
        };
        setItems([...items, newItem]);
        setSelectedProduct(null);
    };

    const parseNumber = (value) => {
        const cleaned = String(value).replace(/[^0-9.-]/g, '');
        return cleaned === '' || isNaN(cleaned) ? 0 : parseFloat(cleaned);
    };

    const updateItem = (index, field, value) => {
        const newItems = [...items];
        const item = newItems[index];
        const numericValue = parseNumber(value);

        if (field === 'carton_qty') {
            item.carton_qty = numericValue;
            item.piece_qty = (numericValue * item.sizing).toFixed(2);
        } else if (field === 'piece_qty') {
            item.piece_qty = numericValue;
            item.carton_qty = item.sizing > 0 ? (numericValue / item.sizing).toFixed(2) : 0;
        } else if (field === 'carton_price') {
            item.carton_price = numericValue;
            item.piece_price = item.sizing > 0 ? (numericValue / item.sizing) : 0;
        } else if (field === 'piece_price') {
            item.piece_price = numericValue;
            item.carton_price = numericValue * item.sizing;
        } else {
            item[field] = numericValue;
        }
        setItems(newItems);
    };


    const subtotal = items.reduce(
        (acc, item) =>
            acc + ((parseFloat(item.carton_price) - parseFloat(item.carton_discount)) * parseFloat(item.carton_qty)),
        0
    );

    useEffect(() => {
        const percent = parseFloat(formData.discount_percent) || 0;
        const discAmt = (subtotal * percent) / 100;

        setFormData(prev => ({
            ...prev,
            discount_amount: discAmt
        }));
    }, [formData.discount_percent, subtotal]);


    const prevBalance = parseFloat(supplierData?.current_balance ?? 0);


    const balanceColor = prevBalance < 0 ? "text-red-600" : "text-green-600";



    const discountAmount = parseFloat(formData.discount_amount) || 0;


    const afterDiscount = subtotal - discountAmount;


    const handleSave = async () => {
        if (items.length === 0) {
            return Swal.fire('Error', 'Cart is empty!', 'error');
        }

        const result = await Swal.fire({
            title: 'Confirm Purchase?',
            text: "Are you sure you want to confirm this purchase?",
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, Confirm',
            cancelButtonText: 'Cancel'
        });

        if (!result.isConfirmed) return;

        setLoading(true);

        const purchasePayload = {
            depot_id: supplierData?.depot_id,
            supplier_id: supplierId,
            invoice_no: formData.invoice_no,
            date: formData.date,
            subtotal_amount: subtotal,
            discount_percent: formData.discount_percent,
            discount_amount: formData.discount_amount,
            total_amount: afterDiscount,
            approved_by_name: formData.approved_by,
            note: formData.note,
            items: items.map(item => ({
                product_id: item.product_id,
                quantity: item.piece_qty,
                free_quantity: item.bonus_piece,
                unit_price: item.piece_price,
                discount_amount: item.sizing > 0 ? (item.carton_discount / item.sizing) : 0,
                total_price: (item.carton_price - item.carton_discount) * item.carton_qty,
            }))
        };

        try {
            await axios.get('/sanctum/csrf-cookie');
            await axios.post('/api/purchase-store', purchasePayload);

            Swal.fire('Success', 'Purchase confirmed successfully!', 'success');
            navigate('/purchase-supplier-select');

        } catch (error) {
            Swal.fire('Error', error.response?.data?.message || 'Failed to save.', 'error');
        } finally {
            setLoading(false);
        }
    };


    const handleCancel = () => {
        Swal.fire({
            title: 'Are you sure?',
            text: "This will clear all items and reset the form!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#07508f',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, cancel it!'
        }).then((result) => {
            if (result.isConfirmed) {
                setItems([]);
                setSupplierData(null);
                setProducts([]);
                setSelectedProduct(null);
                setFormData({
                    date: new Date().toISOString().split('T')[0],
                    invoice_no: "",
                    discount_percent: 0,
                    discount_amount: 0,
                    paid_amount: 0,
                    payment_method: 'cash',
                    approved_by: "",
                    note: ""
                });

                navigate(-1);
            }
        });
    };

    if (!supplierId) return <div className="p-10 text-center text-[#07508f] font-bold">Please select a supplier first.</div>;


    return (
        <div className="min-h-screen text-black">
            <div className="p-4 flex justify-between items-center border-b border-black/10">
                <button onClick={handleCancel} className="text-sm text-[#07508f] flex items-center gap-1 hover:underline">
                    <ArrowLeft size={20} />Cancel Purchase
                </button>
                <div className="flex items-center gap-2">
                    <ShoppingCart size={20} />
                    <h1 className="text-sm font-bold tracking-widest uppercase">Purchase Order Management</h1>
                </div>
            </div>

            <div className="p-3 mx-auto">
                {/* Supplier Info */}
                <div className="p-2 mb-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="flex flex-col border-l-2 border-[#07508f] pl-3">
                        <span className="text-[10px] uppercase font-bold text-slate-400">Supplier</span>
                        <p className="text-sm font-bold text-black">{supplierData?.company_name || 'N/A'}</p>
                    </div>
                    <div className="flex flex-col border-l-2 border-slate-200 pl-3">
                        <span className="text-[10px] uppercase font-bold text-slate-400">Phone</span>
                        <p className="text-sm font-bold text-black">{supplierData?.phone || 'N/A'}</p>
                    </div>
                    <div className="flex flex-col border-l-2 border-slate-200 pl-3">
                        <span className="text-[10px] uppercase font-bold text-slate-400">Address</span>
                        <p className="text-sm font-medium text-slate-600 truncate">{supplierData?.address || 'N/A'}</p>
                    </div>
                    <div className="flex flex-col border-l-2 border-slate-200 pl-3">
                        <span className="text-[10px] uppercase font-bold text-slate-400">Ledger Balance</span>
                        <p className={`text-sm font-bold ${balanceColor}`}>
                            BDT {prevBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </p>
                    </div>
                    <div className="flex flex-col border-l-2 border-slate-200 pl-3">
                        <span className="text-[10px] uppercase font-bold text-slate-400">Invoice No</span>
                        <p className="text-sm font-bold text-[#07508f]">{formData.invoice_no}</p>
                    </div>
                </div>

                {/* Product Search */}
                <div className="flex flex-col md:flex-row gap-3 mb-2">
                    <div className="flex-1">
                        <Select options={products} value={selectedProduct} onChange={setSelectedProduct} placeholder="Search Product..." className="border-0 text-sm" isClearable />
                    </div>
                    <button onClick={addItem} disabled={!selectedProduct} className="flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2 rounded-md font-black text-sm transition-all shadow-sm disabled:bg-slate-400">
                        <PlusCircle size={14} /> Add to Cart
                    </button>
                </div>

                {/* Table */}
                <div className="border-x border-b border-slate-200 overflow-hidden mb-6 rounded">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-slate-100 border-b border-slate-300 text-xs text-slate-600 font-bold">
                                <th className="p-3 text-center">SL</th>
                                <th className="p-3">Product</th>
                                <th className="p-3 text-center">Ctn Qty</th>
                                <th className="p-3 text-center">Pcs Qty</th>
                                <th className="p-3 text-center">Bonus(Pcs)</th>
                                <th className="p-3 text-center">Ctn/Price</th>
                                <th className="p-3 text-center">Pcs/Price</th>
                                <th className="p-3 text-center">Ctn Disc</th>
                                <th className="p-3 text-right">Total</th>
                                <th className="p-3 text-center">X</th>
                            </tr>
                        </thead>
                        <tbody className="text-xs">
                            {items.map((item, index) => (
                                <tr key={index} className="border-b border-slate-300 hover:bg-slate-50">
                                    <td className="p-3 text-center">{index + 1}</td>
                                    <td className="p-3 font-bold w-[20%]">{item.name}</td>
                                    <td className="p-3"><input type="text" className="w-full border-b text-center font-bold outline-none focus:border-b-slate-500 py-1" value={item.carton_qty} onChange={e => updateItem(index, 'carton_qty', e.target.value)} /></td>
                                    <td className="p-3"><input type="text" className="w-full border-b text-center font-bold outline-none focus:border-b-slate-500 py-1" value={item.piece_qty} onChange={e => updateItem(index, 'piece_qty', e.target.value)} /></td>
                                    <td className="p-3"><input type="text" className="w-full border-b text-center font-bold outline-none focus:border-b-slate-500 py-1" value={item.bonus_piece} onChange={e => updateItem(index, 'bonus_piece', e.target.value)} /></td>
                                    <td className="p-3"><input type="text" className="w-full border-b text-center font-bold outline-none focus:border-b-slate-500 py-1" value={item.carton_price} onChange={e => updateItem(index, 'carton_price', e.target.value)} /></td>
                                    <td className="p-3"><input type="text" className="w-full border-b text-center font-bold outline-none focus:border-b-slate-500 py-1" value={item.piece_price.toFixed(2)} onChange={e => updateItem(index, 'piece_price', e.target.value)} /></td>
                                    <td className="p-3"><input type="text" className="w-full border-b text-center font-bold outline-none focus:border-b-slate-500 py-1" value={item.carton_discount} onChange={e => updateItem(index, 'carton_discount', e.target.value)} /></td>
                                    <td className="p-3 text-right font-black">{((item.carton_price - item.carton_discount) * item.carton_qty).toFixed(2)}/-</td>
                                    <td className="p-3 text-center text-red-500 cursor-pointer" onClick={() => setItems(items.filter((_, i) => i !== index))}><Trash2 size={16} className="mx-auto" /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Footer Calculations */}
                <div className="flex flex-col md:flex-row justify-between gap-3 mt-4">
                    <div className="w-full md:w-1/2 space-y-2 p-3 bg-white border border-slate-300 rounded-sm">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold uppercase text-slate-500">Purchase Date</label>
                            <input type="date" className="p-1 border border-slate-300 rounded text-sm outline-none focus:border-[#07508f]" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold uppercase text-slate-500">Approved By</label>
                            <Select options={users} value={users.find(u => u.value === formData.approved_by)} onChange={(opt) => setFormData({ ...formData, approved_by: opt.value })} placeholder="Select User" className="text-sm" />
                        </div>

                        <div className="flex justify-between items-center text-sm border-b border-slate-200 pb-2">
                            <span className="text-slate-600 font-medium">Previous Balance:</span>
                            <span className={`font-bold ${balanceColor}`}>
                                {prevBalance.toFixed(2)}
                            </span>
                        </div>

                        <div className="flex justify-between items-center text-sm border-b border-slate-200 pb-2">
                            <span className="text-slate-600 font-semibold">Current Invoice:</span>
                            <span className="font-bold">{subtotal.toFixed(2)}</span>
                        </div>

                        <div className="space-y-3 py-2 border-b border-slate-200">
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-slate-400 uppercase">Discount %</label>
                                <input type="text" className="p-1 border border-slate-200 rounded outline-none font-bold text-sm bg-slate-50" value={formData.discount_percent} onChange={(e) => setFormData({ ...formData, discount_percent: e.target.value })} />
                            </div>
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-slate-400 uppercase">Discount Amount</label>
                                <input type="text" className="p-1 border border-slate-200 rounded outline-none font-bold text-sm bg-slate-50" value={formData.discount_amount} onChange={(e) => setFormData({ ...formData, discount_amount: e.target.value })} />
                            </div>
                        </div>

                        <div className="flex justify-between items-center py-1">
                            <span className="text-sm font-bold uppercase">Payable Amount:</span>
                            <span className="text-md font-black">{afterDiscount.toFixed(2)}/-</span>
                        </div>

                        <button onClick={handleSave} disabled={loading} className=" flex items-center justify-center gap-2 bg-[#07508f] hover:bg-[#064073] text-white px-4 py-2.5 rounded-sm font-black text-sm transition-all shadow-sm">
                            <Save size={18} /> {loading ? "Saving..." : "Confirm Purchase"}
                        </button>
                    </div>
                    <div className="w-full">
                        <label className="text-sm font-bold text-slate-500">Note / Remarks</label>
                        <textarea rows="8" className="w-full p-3 border text-sm outline-none" placeholder="Enter details..." value={formData.note} onChange={(e) => setFormData({ ...formData, note: e.target.value })}></textarea>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PurchaseCreate;