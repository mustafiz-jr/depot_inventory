import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    Trash2,
    Save,
    RotateCcw,
} from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import Table from "../table/Table";
import Input from "../form/Input";

const PurchaseReturnCreate = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { supplierId } = location.state || {};
    const depotId = localStorage.getItem("depot_id");

    const [products, setProducts] = useState([]);
    const [supplierData, setSupplierData] = useState(null);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([]);
    const [returnInvoiceNo, setReturnInvoiceNo] = useState("");
    const [users, setUsers] = useState([]);
    const [stagedItem, setStagedItem] = useState({
        carton_qty: "0",
        piece_qty: "0",
        carton_price: 0,
        piece_price: 0,
        total: 0,
    });

    const [formData, setFormData] = useState({
        date: new Date().toISOString().split("T")[0],
        depot_id: depotId,
        note: "",
    });

    useEffect(() => {
        if (supplierId) {
            setLoading(true);
            axios.get(`/api/purchase-return-create?supplier_id=${supplierId}`)
                .then((res) => {
                    const data = res.data.data;
                    setSupplierData(data.selected_supplier);
                    setReturnInvoiceNo(data.return_invoice_no);
                    setUsers(data.users.map(u => ({ value: u.id, label: u.name })));
                    const productOptions = data.products
                        .filter(p => parseFloat(p.stock) > 0)
                        .map((p) => ({
                            value: p.id,
                            label: `${p.name} (Stock: ${p.stock})`,
                            ...p,
                        }));
                    setProducts(productOptions);
                })
                .catch(() => SweetAlert.error("Error", "Failed to load return data"))
                .finally(() => setLoading(false));
        }
    }, [supplierId]);

    const parseNumber = (value) => {
        const cleaned = String(value).replace(/[^0-9.-]/g, "");
        return cleaned === "" || isNaN(cleaned) ? 0 : parseFloat(cleaned);
    };

    const handleProductSelect = (selected) => {
        setSelectedProduct(selected);
        if (selected) {
            const sizing = parseFloat(selected.pcs_per_carton) || 1;
            const ctnPrice = parseFloat(selected.buy_price_big_unit) || 0;
            const pcsPrice = parseFloat(selected.buy_price_small_unit) || (ctnPrice / sizing);

            setStagedItem({
                carton_qty: "0",
                piece_qty: "0",
                carton_price: ctnPrice,
                piece_price: pcsPrice,
                total: 0,
            });
        }
    };

    const updateStagedItem = (field, value) => {
        let val = parseNumber(value);
        let updated = { ...stagedItem, [field]: value }; // Keep as string for input
        const sizing = parseFloat(selectedProduct?.pcs_per_carton) || 1;

        if (field === "carton_qty") {
            updated.piece_qty = (val * sizing).toString();
        } else if (field === "piece_qty") {
            updated.carton_qty = sizing > 0 ? (val / sizing).toFixed(2).toString() : "0";
        }

        const currentPcsQty = parseNumber(updated.piece_qty);
        const currentPcsPrice = parseNumber(updated.piece_price);
        updated.total = currentPcsQty * currentPcsPrice;

        setStagedItem(updated);
    };

    const addItem = () => {
        if (!selectedProduct) return;
        const returningQty = parseNumber(stagedItem.piece_qty);
        const availableStock = parseFloat(selectedProduct.stock);

        if (returningQty <= 0) return SweetAlert.error("Validation Error", "Please enter valid quantity.");
        if (returningQty > availableStock) return SweetAlert.error("Stock Limit", "Exceeds available stock.");

        const existingItemIndex = items.findIndex(item => item.product_id === selectedProduct.value);

        if (existingItemIndex !== -1) {
            const newTotalQty = items[existingItemIndex].piece_qty + returningQty;
            if (newTotalQty > availableStock) return SweetAlert.error("Stock Limit", "Total return exceeds stock.");

            const updatedItems = [...items];
            updatedItems[existingItemIndex].piece_qty = newTotalQty;
            updatedItems[existingItemIndex].total_price += stagedItem.total;
            setItems(updatedItems);
        } else {
            setItems([...items, {
                product_id: selectedProduct.value,
                name: selectedProduct.name,
                code: selectedProduct.code,
                piece_qty: returningQty,
                unit_price: parseNumber(stagedItem.piece_price),
                total_price: stagedItem.total,
            }]);
        }

        setSelectedProduct(null);
    };

    const totalReturnAmount = items.reduce((acc, item) => acc + item.total_price, 0);

    const handleSave = async () => {
        if (items.length === 0) return SweetAlert.error("Validation", "Add items first.");
        const result = await SweetAlert.confirm("Confirm?", "Process this return?");
        if (!result.isConfirmed) return;

        setLoading(true);
        try {
            const response = await axios.post("/api/purchase-return-store", {
                ...formData,
                supplier_id: supplierId,
                return_invoice_no: returnInvoiceNo,
                total_amount: totalReturnAmount,
                returned_by: formData.returned_by?.label,
                items: items.map(i => ({
                    product_id: i.product_id,
                    quantity: i.piece_qty,
                    unit_price: i.unit_price,
                    total_price: i.total_price,
                }))
            });
            if (response.data.status === "success") {
                SweetAlert.success("Success", "Return saved.");
                window.open(`/api/purchase-return-invoice-pdf/${returnInvoiceNo}`, '_blank');
                navigate(-1);
            }
        } catch (error) {
            SweetAlert.error("Error", error.response?.data?.message || "Failed.");
        } finally { setLoading(false); }
    };

    const columns = [
        { header: "Product", key: "name", align: "text-left" },
        { header: "Qty (Pcs)", render: (row) => row.piece_qty },
        { header: "Unit Price", render: (row) => row.unit_price.toFixed(2) },
        { header: "Total", render: (row) => row.total_price.toFixed(2), align: "text-right font-bold" },
        {
            header: "Action",
            render: (_, index) => (
                <Trash2 size={16} className="text-red-500 cursor-pointer" onClick={() => setItems(items.filter((_, i) => i !== index))} />
            ),
        },
    ];

    return (
        <div className="">
            <div className="p-4 flex justify-between items-center border-b border-[#D1DBE5] bg-white">
                <button onClick={() => navigate(-1)} className="text-sm text-red-600 flex items-center gap-1 font-semibold">
                    <ArrowLeft size={20} /> Back
                </button>
                <div className="flex items-center gap-2 text-red-600">
                    <RotateCcw size={20} />
                    <h1 className="text-sm font-bold tracking-widest uppercase">Purchase Return</h1>
                </div>
            </div>

            <div className="p-3">
                <div className="p-4 mb-3 grid grid-cols-1 md:grid-cols-4 gap-4 bg-white rounded-lg border border-[#D1DBE5]">
                    <div className="border-l-2 border-red-600 pl-3">
                        <span className="text-[10px] uppercase font-bold text-red-600">Supplier</span>
                        <p className="text-sm font-bold">{supplierData?.company_name || "N/A"}</p>
                    </div>
                    <div className="border-l-2 border-red-600 pl-3">
                        <span className="text-[10px] uppercase font-bold text-red-600">Address</span>
                        <p className="text-sm font-bold">{supplierData?.address || "N/A"}</p>
                    </div>
                    <div className="border-l-2 border-[#D1DBE5] pl-3">
                        <span className="text-[10px] uppercase font-bold text-gray-500">Invoice No</span>
                        <p className="text-sm font-bold text-red-600">{returnInvoiceNo}</p>
                    </div>
                    <div className="border-l-2 border-[#D1DBE5] pl-3">
                        <span className="text-[10px] uppercase font-bold text-gray-500">Current Balance</span>
                        <p className="text-sm font-bold text-red-600">BDT {parseFloat(supplierData?.current_balance || 0).toFixed(2)}</p>
                    </div>
                </div>

                <div className="bg-white p-4 mb-3 rounded-lg border border-[#D1DBE5]">
                    <Select options={products} value={selectedProduct} onChange={handleProductSelect} isClearable placeholder="Search Product..." />

                    {selectedProduct && (
                        <div className="grid grid-cols-2 md:grid-cols-5 items-center justify-center gap-3 mt-4">
                            <Input
                                label="Ctn Qty"
                                type="text"
                                className="!outline-none"
                                value={stagedItem.carton_qty}
                                onChange={(e) => updateStagedItem("carton_qty", e.target.value)}
                            />
                            <Input
                                label={`Pcs Qty (Max: ${selectedProduct?.stock})`}
                                type="text"
                                className={` !outline-none ${parseNumber(stagedItem.piece_qty) > selectedProduct?.stock ? 'bg-red-50 text-red-600' : ''}`}
                                value={stagedItem.piece_qty}
                                onChange={(e) => updateStagedItem("piece_qty", e.target.value)}
                            />
                            <Input
                                label="Pcs Price"
                                type="text"
                                className=" !outline-none"
                                value={stagedItem.piece_price}
                                onChange={(e) => updateStagedItem("piece_price", e.target.value)}
                            />
                            <Input
                                label="Total Price"
                                type="text"
                                readOnly
                                className=" !outline-none bg-gray-50 font-bold"
                                value={stagedItem.total.toFixed(2)}
                            />
                            <button onClick={addItem} className="btn bg-red-600 text-white hover:bg-red-800 ">Add</button>
                        </div>
                    )}
                </div>

                <div className="mb-3">
                    <Table columns={columns} data={items} loading={loading} totalItems={items.length} itemsPerPage={100} />
                </div>

                <div className="flex flex-col md:flex-row gap-4">
                    <div className="w-full md:w-1/3 p-4 bg-white border border-[#D1DBE5] rounded-lg">
                        <Input
                            label="Return Date"
                            type="date"
                            className=" !outline-none"
                            value={formData.date}
                            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                        />
                        <div className="flex flex-col gap-1">
                            <label className="text-xs  uppercase text-[#567C8D]">
                                Purchased By{" "}
                                <span className="text-red-500">*</span>
                            </label>
                            <Select
                                options={users}
                                value={formData.returned_by}
                                onChange={(opt) =>
                                    setFormData({
                                        ...formData,
                                        returned_by: opt,
                                    })
                                }
                                placeholder="Select User"
                                className="text-sm"
                                isClearable
                            />
                        </div>
                        <div className="flex justify-between items-center py-4 border-t mt-4 font-bold">
                            <span className="text-sm text-gray-500">Total Amount:</span>
                            <span className="text-xl text-red-600">{totalReturnAmount.toFixed(2)}/-</span>
                        </div>
                        <button onClick={handleSave} disabled={loading} className="w-full py-3 bg-red-600 text-white rounded font-bold hover:bg-red-700 flex items-center justify-center gap-2">
                            <Save size={18} /> {loading ? "Processing..." : "Confirm Return"}
                        </button>
                    </div>
                    <div className="w-full md:w-2/3">
                        <label className="text-sm font-bold text-gray-600 mb-2 block">Note</label>
                        <textarea className="w-full p-4 h-32 border outline-none rounded-lg bg-white" placeholder="Return reason..." value={formData.note} onChange={(e) => setFormData({ ...formData, note: e.target.value })}></textarea>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PurchaseReturnCreate;