import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Trash2, PlusCircle, Save, ShoppingCart } from 'lucide-react';
import axios from "axios";
import Swal from 'sweetalert2';
import Select from 'react-select';
import Table from '../table/Table';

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
        date: new Date().toISOString().split('T'),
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

    const downloadInvoicePDF = (invoiceNo) => {
        const pdfUrl = `${axios.defaults.baseURL || window.location.origin}/api/purchase-invoice-pdf/${invoiceNo}`;
        window.open(pdfUrl, '_blank');
    };

    const handleSave = async () => {
        if (items.length === 0) {
            return Swal.fire('Error', 'Cart is empty!', 'error');
        }

        const result = await Swal.fire({
            title: 'Confirm Purchase?',
            text: "Are you sure you want to confirm this purchase?",
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#567C8D',
            cancelButtonColor: '#EF4444',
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
            const response = await axios.post('/api/purchase-store', purchasePayload);

            if (response.data.status === 'success') {
                const invoiceNo = response.data.invoice_no;


                Swal.fire({
                    title: 'Success!',
                    text: 'Purchase confirmed successfully.',
                    icon: 'success',
                    confirmButtonColor: '#567C8D',
                    confirmButtonText: 'OK'
                }).then(() => {

                    downloadInvoicePDF(invoiceNo);


                    navigate(`/purchase-invoice-view/${invoiceNo}`);
                });
            }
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
            confirmButtonColor: '#567C8D',
            cancelButtonColor: '#EF4444',
            confirmButtonText: 'Yes, cancel it!'
        }).then((result) => {
            if (result.isConfirmed) {
                setItems([]);
                setSupplierData(null);
                setProducts([]);
                setSelectedProduct(null);
                setFormData({
                    date: new Date().toISOString().split('T'),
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

    const columns = [
        { header: "SL", key: "sl", align: "text-center", width: "50px" },
        { header: "Product", key: "name", align: "text-left font-bold" },
        {
            header: "Ctn Qty",
            render: (row, index) => (
                <input
                    type="text"
                    className="w-full border-b text-center font-bold outline-none focus:border-b-[#567C8D] py-1 bg-transparent"
                    value={row.carton_qty}
                    onChange={e => updateItem(index, 'carton_qty', e.target.value)}
                />
            )
        },
        {
            header: "Pcs Qty",
            render: (row, index) => (
                <input
                    type="text"
                    className="w-full border-b text-center font-bold outline-none focus:border-b-[#567C8D] py-1 bg-transparent"
                    value={row.piece_qty}
                    onChange={e => updateItem(index, 'piece_qty', e.target.value)}
                />
            )
        },
        {
            header: "Bonus(Pcs)",
            render: (row, index) => (
                <input
                    type="text"
                    className="w-full border-b text-center font-bold outline-none focus:border-b-[#567C8D] py-1 bg-transparent"
                    value={row.bonus_piece}
                    onChange={e => updateItem(index, 'bonus_piece', e.target.value)}
                />
            )
        },
        {
            header: "Ctn/Price",
            render: (row, index) => (
                <input
                    type="text"
                    className="w-full border-b text-center font-bold outline-none focus:border-b-[#567C8D] py-1 bg-transparent"
                    value={row.carton_price}
                    onChange={e => updateItem(index, 'carton_price', e.target.value)}
                />
            )
        },
        {
            header: "Pcs/Price",
            render: (row, index) => (
                <input
                    type="text"
                    className="w-full border-b text-center font-bold outline-none focus:border-b-[#567C8D] py-1 bg-transparent"
                    value={row.piece_price.toFixed(2)}
                    onChange={e => updateItem(index, 'piece_price', e.target.value)}
                />
            )
        },
        {
            header: "Ctn Disc",
            render: (row, index) => (
                <input
                    type="text"
                    className="w-full border-b text-center font-bold outline-none focus:border-b-[#567C8D] py-1 bg-transparent"
                    value={row.carton_discount}
                    onChange={e => updateItem(index, 'carton_discount', e.target.value)}
                />
            )
        },
        {
            header: "Total",
            align: "text-right font-black",
            render: (row) => `${((row.carton_price - row.carton_discount) * row.carton_qty).toFixed(2)}/-`
        },
        {
            header: "X",
            align: "text-center",
            render: (_, index) => (
                <Trash2
                    size={16}
                    className="mx-auto text-[#EF4444] cursor-pointer"
                    onClick={() => setItems(items.filter((_, i) => i !== index))}
                />
            )
        }
    ];

    if (!supplierId) return <div className="p-10 text-center text-[#567C8D] font-bold">Please select a supplier first.</div>;

    return (
        <div className="text-[#2F4156] bg-[#F4F7F9]">
            <div className="p-4 flex justify-between items-center border-b border-[#D1DBE5] bg-white">
                <button onClick={handleCancel} className="text-sm text-[#567C8D] flex items-center gap-1 hover:text-[#2F4156] font-semibold">
                    <ArrowLeft size={20} />Cancel Purchase
                </button>
                <div className="flex items-center gap-2 text-[#2F4156]">
                    <ShoppingCart size={20} />
                    <h1 className="text-sm font-bold tracking-widest uppercase">Purchase Order Management</h1>
                </div>
            </div>

            <div className="p-3 mx-auto">
                {/* Supplier Info */}
                <div className="p-4 mb-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 bg-white rounded-lg border border-[#D1DBE5]">
                    <div className="flex flex-col border-l-2 border-[#567C8D] pl-3">
                        <span className="text-[10px] uppercase font-bold text-[#567C8D]">Supplier</span>
                        <p className="text-sm font-bold text-[#2F4156]">{supplierData?.company_name || 'N/A'}</p>
                    </div>
                    <div className="flex flex-col border-l-2 border-[#D1DBE5] pl-3">
                        <span className="text-[10px] uppercase font-bold text-[#567C8D]">Phone</span>
                        <p className="text-sm font-bold text-[#2F4156]">{supplierData?.phone || 'N/A'}</p>
                    </div>
                    <div className="flex flex-col border-l-2 border-[#D1DBE5] pl-3">
                        <span className="text-[10px] uppercase font-bold text-[#567C8D]">Address</span>
                        <p className="text-sm font-medium text-[#567C8D] truncate">{supplierData?.address || 'N/A'}</p>
                    </div>
                    <div className="flex flex-col border-l-2 border-[#D1DBE5] pl-3">
                        <span className="text-[10px] uppercase font-bold text-[#567C8D]">Ledger Balance</span>
                        <p className={`text-sm font-bold ${balanceColor}`}>
                            BDT {prevBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </p>
                    </div>
                    <div className="flex flex-col border-l-2 border-[#D1DBE5] pl-3">
                        <span className="text-[10px] uppercase font-bold text-[#567C8D]">Invoice No</span>
                        <p className="text-sm font-bold text-[#567C8D]">{formData.invoice_no}</p>
                    </div>
                </div>

                {/* Product Search */}
                <div className="flex flex-col md:flex-row gap-2 mb-3">
                    <div className="flex-1">
                        <Select options={products} value={selectedProduct} onChange={setSelectedProduct} placeholder="Search Product..." className="text-sm" isClearable />
                    </div>
                    <button onClick={addItem} disabled={!selectedProduct} className="flex items-center justify-center gap-2 btn btn-primary">
                        <PlusCircle size={14} /> Add to Cart
                    </button>
                </div>

                {/* Table Section */}
                <div className="mb-3 rounded-lg overflow-hidden border border-[#D1DBE5]">
                    <Table
                        columns={columns}
                        data={items}
                        loading={loading}
                        totalItems={items.length}
                        itemsPerPage={100}
                    />
                </div>

                {/* Footer Calculations */}
                <div className="flex flex-col md:flex-row justify-between gap-4 mt-2">
                    <div className="w-full md:w-1/2 space-y-3 p-4 bg-white border border-[#D1DBE5] rounded-lg">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold uppercase text-[#567C8D]">Purchase Date</label>
                            <input type="date" required className="p-2 border border-[#D1DBE5] rounded text-sm outline-none focus:border-[#567C8D]" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} />
                        </div>

                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-bold uppercase text-[#567C8D]">Approved By</label>
                            <Select options={users} value={users.find(u => u.value === formData.approved_by)} onChange={(opt) => setFormData({ ...formData, approved_by: opt.value })} placeholder="Select User" className="text-sm" />
                        </div>

                        <div className="flex justify-between items-center text-sm border-b border-[#D1DBE5] pb-2">
                            <span className="text-[#567C8D] font-medium">Previous Balance:</span>
                            <span className={`font-bold ${balanceColor}`}>
                                {prevBalance.toFixed(2)}
                            </span>
                        </div>

                        <div className="flex justify-between items-center text-sm border-b border-[#D1DBE5] pb-2">
                            <span className="text-[#567C8D] font-semibold">Current Invoice:</span>
                            <span className="font-bold text-[#2F4156]">{subtotal.toFixed(2)}</span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 py-2 border-b border-[#D1DBE5]">
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-[#567C8D] uppercase">Discount %</label>
                                <input type="text" className="p-2 border border-[#D1DBE5] rounded outline-none font-bold text-sm bg-[#F4F7F9]" value={formData.discount_percent} onChange={(e) => setFormData({ ...formData, discount_percent: e.target.value })} />
                            </div>
                            <div className="flex flex-col gap-1">
                                <label className="text-[10px] font-bold text-[#567C8D] uppercase">Discount Amount</label>
                                <input type="text" className="p-2 border border-[#D1DBE5] rounded outline-none font-bold text-sm bg-[#F4F7F9]" value={formData.discount_amount} onChange={(e) => setFormData({ ...formData, discount_amount: e.target.value })} />
                            </div>
                        </div>

                        <div className="flex justify-between items-center py-2">
                            <span className="text-sm font-bold uppercase text-[#2F4156]">Payable Amount:</span>
                            <span className="text-lg font-black text-[#2F4156]">{afterDiscount.toFixed(2)}/-</span>
                        </div>

                        <button onClick={handleSave} disabled={loading} className="w-full btn btn-primary flex items-center justify-center gap-2 py-3">
                            <Save size={18} /> {loading ? "Saving..." : "Confirm Purchase"}
                        </button>
                    </div>

                    <div className="w-full md:w-1/2">
                        <label className="text-sm font-bold text-[#567C8D] mb-2 block">Note / Remarks</label>
                        <textarea rows="10" className="w-full p-4 border border-[#D1DBE5] rounded-lg text-sm outline-none focus:border-[#567C8D] bg-white" placeholder="Enter details..." value={formData.note} onChange={(e) => setFormData({ ...formData, note: e.target.value })}></textarea>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PurchaseCreate;