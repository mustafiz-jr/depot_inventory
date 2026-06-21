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

    const { customer, returnableProducts = [], users = [], sale, invoiceNo } = location.state || {};

    const [productOptions, setProductOptions] = useState([]);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([]);

    const [stagedItem, setStagedItem] = useState({
        carton_qty: "",
        piece_qty: "",
        carton_price: 0,
        piece_price: 0,
        total: 0,
        sale_item_id: null,
    });

    const [formData, setFormData] = useState({
        date: new Date().toISOString().split("T")[0],
        note: "",
        approved_by: null,
    });

    useEffect(() => {
        if (!customer || !sale) {
            SweetAlert.error("Error", "Missing sale or customer details.");
            navigate("/sales-return");
            return;
        }

        const options = returnableProducts.map((p) => ({
            value: p.product_id,
            label: `${p.name} [Code: ${p.code}] (Avail: ${p.available_qty} ${p.small_unit_name})`,
            raw: p,
        }));
        setProductOptions(options);
    }, [customer, sale, returnableProducts]);

    const handleProductSelect = (selected) => {
        setSelectedProduct(selected);
        if (selected) {
            const raw = selected.raw;
            const pcsPerCarton = parseFloat(raw.pcs_per_carton) || 1;
            const unitPrice = parseFloat(raw.unit_price) || 0; // from sale item

            setStagedItem({
                carton_qty: "0",
                piece_qty: "0",
                carton_price: unitPrice * pcsPerCarton,
                piece_price: unitPrice,
                total: 0,
                sale_item_id: raw.sale_item_id,
            });
        }
    };

    const parseNumber = (value) => {
        const cleaned = String(value).replace(/[^0-9.-]/g, "");
        return cleaned === "" || isNaN(cleaned) ? 0 : parseFloat(cleaned);
    };

    const updateStagedItem = (field, value) => {
        let val = parseNumber(value);
        let updated = { ...stagedItem, [field]: value };
        const pcsPerCarton = parseFloat(selectedProduct?.raw?.pcs_per_carton) || 1;

        if (field === "carton_qty") {
            updated.piece_qty = (val * pcsPerCarton).toString();
        } else if (field === "piece_qty") {
            updated.carton_qty = pcsPerCarton > 0 ? (val / pcsPerCarton).toString() : "0";
        }

        const pieceQty = parseNumber(updated.piece_qty);
        const piecePrice = parseNumber(updated.piece_price);
        updated.total = pieceQty * piecePrice;

        setStagedItem(updated);
    };

    const handleAddItem = () => {
        if (!selectedProduct) {
            SweetAlert.warning("Validation", "Please select a product first.");
            return;
        }

        const returningQty = parseNumber(stagedItem.piece_qty);
        const availableQty = parseFloat(selectedProduct.raw.available_qty);

        if (returningQty <= 0) {
            SweetAlert.warning("Validation", "Enter a valid return quantity.");
            return;
        }
        if (returningQty > availableQty) {
            SweetAlert.error(
                "Over Quantity",
                `Cannot return more than available quantity (${availableQty} ${selectedProduct.raw.small_unit_name}).`
            );
            return;
        }

        const price = parseNumber(stagedItem.piece_price);
        if (price < 0) {
            SweetAlert.warning("Validation", "Enter a valid unit price.");
            return;
        }

        const exists = items.find((i) => i.product_id === selectedProduct.value);
        if (exists) {
            SweetAlert.warning("Duplicate", "This product is already added. Remove it first to modify.");
            return;
        }

        const newItem = {
            product_id: selectedProduct.value,
            name: selectedProduct.raw.name,
            code: selectedProduct.raw.code,
            piece_qty: returningQty,
            unit_price: price,
            total_price: stagedItem.total,
            unit_name: selectedProduct.raw.small_unit_name,
            sale_item_id: stagedItem.sale_item_id,
        };

        setItems([...items, newItem]);
        setSelectedProduct(null);
        setStagedItem({
            carton_qty: "0",
            piece_qty: "0",
            carton_price: 0,
            piece_price: 0,
            total: 0,
            sale_item_id: null,
        });
    };

    const handleRemoveItem = (index) => {
        const updated = [...items];
        updated.splice(index, 1);
        setItems(updated);
    };

    const totalReturnAmount = items.reduce((sum, item) => sum + item.total_price, 0);

    // ---- Back button with confirmation if data exists ----
    const handleBack = async () => {

        const result = await SweetAlert.confirm(
            "Unsaved Changes",
            "You have unsaved return data. Are you sure you want to leave?"
        );
        if (!result.isConfirmed) return;

        navigate(-1);
    };

    // ---- Submit with confirmation ----
    const handleSave = async () => {
        // First validate required fields
        if (!formData.approved_by) {
            return SweetAlert.error("Validation Error", "Please select an approver.");
        }
        if (items.length === 0) {
            return SweetAlert.warning("Empty Cart", "Please add at least one product to return.");
        }

        // Show confirmation dialog
        const confirmResult = await SweetAlert.confirm(
            "Confirm Sales Return",
            "Are you sure you want to submit this sales return? This action will update stock and customer ledger."
        );
        if (!confirmResult.isConfirmed) return;

        setLoading(true);
        const payload = {
            invoice_no: invoiceNo,
            customer_id: customer.id,
            date: formData.date,
            note: formData.note,
            approved_by: formData.approved_by?.label || formData.approved_by,
            items: items.map((i) => ({
                product_id: i.product_id,
                quantity: i.piece_qty,
                unit_price: i.unit_price,
                total_price: i.total_price,
                sale_item_id: i.sale_item_id,
            })),
        };

        try {
            const res = await axios.post("/api/sales-return-store", payload);
            if (res.data.status === "success") {
                SweetAlert.success("Success", res.data.message || "Sales Return Processed.");
                window.open(`/api/sales-return-invoice-pdf/${res.data.return_invoice_no}`, "_blank");
                navigate(-1);
            }
        } catch (error) {
            const errorMsg = error.response?.data?.message || "Something went wrong during saving.";
            SweetAlert.error("Error", errorMsg);
        } finally {
            setLoading(false);
        }
    };

    const columns = [
        { header: "Product", key: "name", align: "text-left" },
        { header: "Qty (Pcs)", render: (row) => `${row.piece_qty} ${row.unit_name}` },
        { header: "Unit Price", render: (row) => row.unit_price.toFixed(2) },
        {
            header: "Total",
            render: (row) => row.total_price.toFixed(2),
            align: "text-right font-bold",
        },
        {
            header: "Action",
            render: (_, index) => (
                <Trash2
                    size={16}
                    className="text-red-500 cursor-pointer"
                    onClick={() => handleRemoveItem(index)}
                />
            ),
        },
    ];

    return (
        <div className="">
            <div className="p-3 flex justify-between items-center">
                <button onClick={handleBack} className="back-btn">
                    <ArrowLeft size={20} /> Back
                </button>
                <div className="flex items-center gap-2 text-red-700">
                    <RotateCcw size={20} />
                    <h1 className="page-title !text-red-700">Sales Return</h1>
                </div>
            </div>

            <div className="p-3">
                <div className="bg-white p-2 mb-4 border-[var(--border)] border rounded">
                    <div className="p-4 mb-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                        <div className="border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-xs font-bold text-gray-800">Customer</span>
                            <p className="text-sm font-bold text-red-700">
                                {customer?.organization_name || "N/A"}
                            </p>
                        </div>
                        <div className="border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-xs font-bold text-gray-800">Owner</span>
                            <p className="text-sm font-bold text-red-700">
                                {customer?.owner_name || "N/A"}
                            </p>
                        </div>
                        <div className="border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-xs font-bold text-gray-800">Phone</span>
                            <p className="text-sm font-bold text-red-700">
                                {customer?.phone || "N/A"}
                            </p>
                        </div>
                        <div className="border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-xs font-bold text-gray-800">Address</span>
                            <p className="text-sm font-bold text-red-700">
                                {customer?.address || "N/A"}
                            </p>
                        </div>
                        <div className="border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-xs font-bold text-gray-800">Sale Invoice No</span>
                            <p className="text-sm font-bold text-red-700">
                                {invoiceNo || "N/A"}
                            </p>
                        </div>
                    </div>

                    <div className="p-3">
                        <label className="form-label">Search & Select Product</label>
                        <Select
                            options={productOptions}
                            value={selectedProduct}
                            onChange={handleProductSelect}
                            isClearable
                            placeholder="Search product..."
                            theme={(theme) => ({
                                ...theme,
                                colors: { ...theme.colors, primary: "#ed8e8e" },
                            })}
                        />
                        {selectedProduct && (
                            <div className="grid grid-cols-2 md:grid-cols-5 items-center justify-center gap-3 mt-4">
                                <Input
                                    label="Ctn Qty"
                                    type="text"
                                    className="outline-none"
                                    value={stagedItem.carton_qty}
                                    onChange={(e) =>
                                        updateStagedItem("carton_qty", e.target.value)
                                    }
                                />
                                <Input
                                    label={`Pcs Qty (Max: ${selectedProduct?.raw?.available_qty})`}
                                    type="text"
                                    className={`outline-none ${parseNumber(stagedItem.piece_qty) >
                                        selectedProduct?.raw?.available_qty
                                        ? "bg-red-50 text-red-600"
                                        : ""
                                        }`}
                                    value={stagedItem.piece_qty}
                                    onChange={(e) =>
                                        updateStagedItem("piece_qty", e.target.value)
                                    }
                                />
                                <Input
                                    label="Pcs Price"
                                    type="text"
                                    className="outline-none bg-gray-100"
                                    value={stagedItem.piece_price}
                                    readOnly
                                />
                                <Input
                                    label="Total Price"
                                    type="text"
                                    readOnly
                                    className="outline-none bg-gray-50 font-bold"
                                    value={stagedItem.total.toFixed(2)}
                                />
                                <button
                                    onClick={handleAddItem}
                                    className="bg-red-600 text-white btn rounded font-bold hover:bg-red-700 transition"
                                >
                                    Add to Cart
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                <div className="mb-3">
                    <Table
                        columns={columns}
                        data={items}
                        loading={loading}
                        totalItems={items.length}
                        itemsPerPage={100}
                    />
                </div>

                <div className="flex flex-col md:flex-row gap-2">
                    <div className="w-full md:w-1/3 p-4 bg-white rounded border border-[var(--border)]">
                        <Input
                            label="Return Date"
                            type="date"
                            className="outline-none"
                            value={formData.date}
                            onChange={(e) =>
                                setFormData({ ...formData, date: e.target.value })
                            }
                        />
                        <div className="">
                            <label className="form-label">
                                Approved By <span className="text-red-500">*</span>
                            </label>
                            <Select
                                options={users.map((u) => ({ value: u.id, label: u.name }))}
                                value={formData.approved_by}
                                onChange={(opt) =>
                                    setFormData({ ...formData, approved_by: opt })
                                }
                                placeholder="Select Authority"
                                isClearable
                                theme={(theme) => ({
                                    ...theme,
                                    colors: { ...theme.colors, primary: "#ed8e8e" },
                                })}
                            />
                        </div>
                        <div className="flex justify-between items-center py-2 font-bold">
                            <span className="text-xs font-bold text-gray-800">
                                Total Amount:
                            </span>
                            <span className="text-sm text-red-700">
                                {totalReturnAmount.toFixed(2)}
                            </span>
                        </div>
                        <button
                            onClick={handleSave}
                            disabled={loading || items.length === 0}
                            className="bg-red-600 text-white btn rounded font-bold hover:bg-red-700 transition flex gap-2 w-full items-center justify-center"
                        >
                            <Save size={20} />{" "}
                            {loading ? "Processing..." : "Submit Return"}
                        </button>
                    </div>
                    <div className="w-full md:w-2/3">
                        <label className="text-sm form-label">
                            Return Reason / Note
                        </label>
                        <textarea
                            className="w-full p-4 rounded border border-[var(--border)] outline-none bg-white"
                            placeholder="Returning reason....."
                            rows={8}
                            value={formData.note}
                            onChange={(e) =>
                                setFormData({ ...formData, note: e.target.value })
                            }
                        ></textarea>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SalesReturnCreate;