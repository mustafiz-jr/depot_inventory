// resources/js/components/SalesReturnCreate.jsx
import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Trash2, Save, RotateCcw } from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import Table from "../table/Table";
import Input from "../form/Input";

const SalesReturnCreate = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const { customer, products: initialProducts, return_invoice_no, users: initialUsers } = location.state || {};

    const depotId = localStorage.getItem("depot_id");

    const [products, setProducts] = useState([]);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([]);
    const [returnInvoiceNo, setReturnInvoiceNo] = useState("");
    const [users, setUsers] = useState([]);
    const [stagedQty, setStagedQty] = useState('');
    const [stagedPrice, setStagedPrice] = useState('');

    const [formData, setFormData] = useState({
        date: new Date().toISOString().split("T")[0],
        depot_id: depotId,
        note: "",
        approved_by: null,
    });

    useEffect(() => {
        if (!customer || !initialProducts) {
            SweetAlert.error('Error', 'Missing customer or product data');
            navigate('/sales-return');
            return;
        }
        const opts = initialProducts.map(p => ({
            value: p.id,
            label: `${p.name} (${p.code}) - Available: ${p.available_qty}`,
            available_qty: p.available_qty,
            ...p,
        }));
        setProducts(opts);
        setReturnInvoiceNo(return_invoice_no || '');

        if (initialUsers) {
            const userOpts = initialUsers.map(u => ({ value: u.id, label: u.name }));
            setUsers(userOpts);
        } else {
            axios.get('/api/users')
                .then(res => {
                    const userOpts = (res.data.data || res.data).map(u => ({ value: u.id, label: u.name }));
                    setUsers(userOpts);
                })
                .catch(err => console.error('Error fetching users:', err));
        }
    }, [customer, initialProducts, return_invoice_no, initialUsers]);

    const handleProductSelect = (selected) => {
        setSelectedProduct(selected);
        if (selected) {
            setStagedPrice(selected.sale_price || '');
        }
    };

    const addItem = () => {
        if (!selectedProduct) {
            SweetAlert.error('Error', 'Please select a product');
            return;
        }
        const qty = parseFloat(stagedQty);
        const price = parseFloat(stagedPrice);
        if (isNaN(qty) || qty <= 0) {
            SweetAlert.error('Error', 'Please enter a valid quantity');
            return;
        }
        if (isNaN(price) || price < 0) {
            SweetAlert.error('Error', 'Please enter a valid unit price');
            return;
        }
        const maxAvailable = selectedProduct.available_qty;
        const existing = items.find(i => i.product_id === selectedProduct.value);
        const totalQty = (existing ? existing.quantity : 0) + qty;
        if (totalQty > maxAvailable) {
            SweetAlert.error('Limit Exceeded', `You can return up to ${maxAvailable} pcs.`);
            return;
        }

        const newItem = {
            product_id: selectedProduct.value,
            name: selectedProduct.name,
            code: selectedProduct.code,
            quantity: qty,
            unit_price: price,
            total_price: qty * price,
        };

        if (existing) {
            setItems(items.map(i =>
                i.product_id === selectedProduct.value ? newItem : i
            ));
        } else {
            setItems([...items, newItem]);
        }

        setSelectedProduct(null);
        setStagedQty('');
        setStagedPrice('');
    };

    const removeItem = (index) => {
        setItems(items.filter((_, i) => i !== index));
    };

    const totalReturnAmount = items.reduce((sum, i) => sum + i.total_price, 0);

    const handleSave = async () => {
        if (items.length === 0) {
            SweetAlert.error('Error', 'Please add at least one product');
            return;
        }
        if (!formData.approved_by) {
            return SweetAlert.error('Validation', 'Please select who approved this return.');
        }

        const result = await SweetAlert.confirm(
            'Confirm Sales Return',
            `Total return amount: ${totalReturnAmount.toFixed(2)}. Proceed?`
        );
        if (!result.isConfirmed) return;

        setLoading(true);
        try {
            const payload = {
                customer_id: customer.value,
                return_invoice_no: returnInvoiceNo,
                date: formData.date,
                note: formData.note,
                approved_by: formData.approved_by?.label || 'N/A',
                items: items.map(i => ({
                    product_id: i.product_id,
                    quantity: i.quantity,
                    unit_price: i.unit_price,
                })),
            };

            const response = await axios.post('/sales-return-store', payload);
            if (response.data.status === 'success') {
                SweetAlert.success('Success', 'Sales return processed successfully.');
                window.open(`/sales-return-invoice-pdf/${response.data.invoice}`, '_blank');
                navigate('/sales-return');
            }
        } catch (error) {
            SweetAlert.error('Error', error.response?.data?.message || 'Something went wrong.');
        } finally {
            setLoading(false);
        }
    };

    const columns = [
        { header: 'Product Name', key: 'name' },
        { header: 'Code', key: 'code' },
        { header: 'Qty (Pcs)', render: row => row.quantity },
        { header: 'Unit Price', render: row => row.unit_price.toFixed(2) },
        { header: 'Total', render: row => row.total_price.toFixed(2), align: 'text-right font-bold' },
        {
            header: 'Action',
            render: (_, index) => (
                <Trash2
                    size={18}
                    className="text-red-500 cursor-pointer hover:scale-125 transition"
                    onClick={() => removeItem(index)}
                />
            ),
        },
    ];

    return (
        <div>
            <div className="p-3 flex justify-between items-center">
                <button onClick={() => navigate(-1)} className="back-btn">
                    <ArrowLeft size={20} /> Back
                </button>
                <div className="flex items-center gap-2 text-red-700">
                    <RotateCcw size={20} />
                    <h1 className="page-title !text-red-700">Sales Return</h1>
                </div>
            </div>

            <div className="p-3 mx-auto">
                {/* Customer Info */}
                <div className="bg-white p-4 mb-4 border border-[var(--border)] rounded">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <span className="text-xs font-bold text-gray-800">Customer</span>
                            <p className="text-sm font-bold text-red-700">{customer?.label}</p>
                        </div>
                        <div>
                            <span className="text-xs font-bold text-gray-800">Return Date</span>
                            <Input
                                type="date"
                                value={formData.date}
                                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                className="block"
                            />
                        </div>
                        <div>
                            <span className="text-xs font-bold text-gray-800">Received By</span>
                            <Select
                                options={users}
                                value={formData.approved_by}
                                onChange={(opt) => setFormData({ ...formData, approved_by: opt })}
                                placeholder="Select authority"
                                isClearable
                            />
                        </div>
                    </div>
                </div>

                {/* Product Selection */}
                <div className="bg-white p-4 mb-4 border border-[var(--border)] rounded">
                    <label className="form-label">Select Product</label>
                    <Select
                        options={products}
                        value={selectedProduct}
                        onChange={handleProductSelect}
                        isClearable
                        placeholder="Search product..."
                    />
                    {selectedProduct && (
                        <div className="grid grid-cols-3 md:grid-cols-5 gap-4 mt-4">
                            <Input
                                label="Quantity (Pcs)"
                                type="number"
                                value={stagedQty}
                                onChange={(e) => setStagedQty(e.target.value)}
                                min="0.01"
                                step="any"
                            />
                            <Input
                                label="Unit Price"
                                type="number"
                                value={stagedPrice}
                                onChange={(e) => setStagedPrice(e.target.value)}
                                min="0"
                                step="any"
                            />
                            <div className="flex items-end">
                                <button
                                    onClick={addItem}
                                    className="bg-red-600 text-white btn rounded font-bold hover:bg-red-700 transition"
                                >
                                    Add
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Items Table */}
                <div className="mb-4">
                    <Table columns={columns} data={items} loading={loading} totalItems={items.length} itemsPerPage={50} />
                </div>

                {/* Footer */}
                <div className="flex flex-col md:flex-row gap-4">
                    <div className="w-full md:w-1/3 p-4 bg-white border border-[#D1DBE5] rounded">
                        <div className="flex justify-between items-center py-2 font-bold">
                            <span>Total Amount:</span>
                            <span className="text-red-700">{totalReturnAmount.toFixed(2)}</span>
                        </div>
                        <button
                            onClick={handleSave}
                            disabled={loading || items.length === 0}
                            className="bg-red-600 text-white btn rounded font-bold hover:bg-red-700 transition flex gap-2 w-full items-center justify-center"
                        >
                            <Save size={20} /> {loading ? 'Processing...' : 'Submit Return'}
                        </button>
                    </div>
                    <div className="w-full md:w-2/3">
                        <label className="text-sm form-label">Return Reason / Note</label>
                        <textarea
                            className="w-full p-4 outline-none rounded bg-white"
                            placeholder="Reason for return..."
                            value={formData.note}
                            rows={6}
                            onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SalesReturnCreate;