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

    const { invoiceNo } = location.state || {};
    const depotId = localStorage.getItem("depot_id");

    const [products, setProducts] = useState([]);
    const [customerData, setCustomerData] = useState(null);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([]);
    const [returnInvoiceNo, setReturnInvoiceNo] = useState("");
    const [users, setUsers] = useState([]);
    const [saleId, setSaleId] = useState(null);
    const [stagedItem, setStagedItem] = useState({
        carton_qty: "0",
        piece_qty: "0",
        piece_price: 0,
        total: 0,
    });

    const [formData, setFormData] = useState({
        date: new Date().toISOString().split("T")[0],
        depot_id: depotId,
        note: "",
        approved_by: null,
    });

    useEffect(() => {
        if (invoiceNo) {
            setLoading(true);
            axios
                .get(`/api/sales-return-create?invoice_no=${invoiceNo}`)
                .then((res) => {
                    const data = res.data.data;
                    setCustomerData(data.selected_customer);
                    setReturnInvoiceNo(data.return_invoice_no);
                    setUsers(
                        data.users.map((u) => ({ value: u.id, label: u.name })),
                    );
                    setSaleId(data.sale_details.id);
                    const productOptions = data.products.map((p) => ({
                        value: p.id,
                        label: `${p.name} (${p.code}) (${p.sold_qty})`,
                        sale_item_id: p.sale_item_id,
                        ...p,
                    }));
                    setProducts(productOptions);
                })
                .catch((err) => {
                    SweetAlert.error(
                        "Error",
                        err.response?.data?.message || "Invoice not found",
                    );
                    navigate(-1);
                })
                .finally(() => setLoading(false));
        } else {
            navigate("/sales-return");
        }
    }, [invoiceNo]);

    const parseNumber = (val) => {
        const cleaned = String(val).replace(/[^0-9.-]/g, "");
        return cleaned === "" || isNaN(cleaned) ? 0 : parseFloat(cleaned);
    };

    const handleProductSelect = (selected) => {
        setSelectedProduct(selected);
        if (selected) {
            const pcsPrice = parseFloat(selected.sale_price) || 0;
            setStagedItem({
                carton_qty: "0",
                piece_qty: "0",
                piece_price: pcsPrice,
                total: 0,
            });
        }
    };

    const updateStagedItem = (field, value) => {
        let val = parseNumber(value);
        let updated = { ...stagedItem, [field]: value };
        const sizing = parseFloat(selectedProduct?.pcs_per_carton) || 1;

        if (field === "carton_qty") {
            updated.piece_qty = (val * sizing).toString();
        } else if (field === "piece_qty") {
            updated.carton_qty =
                sizing > 0 ? (val / sizing).toFixed(2).toString() : "0";
        }

        const currentPcsQty = parseNumber(updated.piece_qty);
        const currentPcsPrice = parseNumber(updated.piece_price);
        updated.total = currentPcsQty * currentPcsPrice;

        setStagedItem(updated);
    };

    const addItem = () => {
        if (!selectedProduct) return;

        const returningQty = parseNumber(stagedItem.piece_qty);
        const maxAllowed = parseNumber(selectedProduct.sold_qty);
        const unitPrice = parseNumber(stagedItem.piece_price);

        if (returningQty <= 0) {
            return SweetAlert.error(
                "Validation Error",
                "Quantity must be greater than 0.",
            );
        }

        const existingIndex = items.findIndex(
            (item) => item.product_id === selectedProduct.value,
        );

        const alreadyInTableQty =
            existingIndex !== -1 ? items[existingIndex].piece_qty : 0;
        const totalAttemptedQty = alreadyInTableQty + returningQty;

        if (totalAttemptedQty > maxAllowed) {
            return SweetAlert.error(
                "Limit Exceeded",
                `Total return (${totalAttemptedQty}) exceeds invoice quantity (${maxAllowed}).`,
            );
        }

        if (existingIndex !== -1) {
            const updatedItems = [...items];
            updatedItems[existingIndex] = {
                ...updatedItems[existingIndex],
                piece_qty: totalAttemptedQty,
                total_price: totalAttemptedQty * unitPrice,
            };
            setItems(updatedItems);
        } else {
            setItems([
                ...items,
                {
                    product_id: selectedProduct.value,
                    sale_item_id: selectedProduct.sale_item_id,
                    name: selectedProduct.name,
                    code: selectedProduct.code,
                    pcs_per_carton: parseNumber(selectedProduct.pcs_per_carton),
                    piece_qty: returningQty,
                    unit_price: unitPrice,
                    total_price: stagedItem.total,
                },
            ]);
        }

        setSelectedProduct(null);

        setStagedItem({
            carton_qty: "0",
            piece_qty: "0",
            piece_price: 0,
            total: 0,
        });
    };

    const totalReturnAmount = items.reduce(
        (acc, item) => acc + item.total_price,
        0,
    );

    const handleSave = async () => {
        if (!formData.approved_by) {
            return SweetAlert.error(
                "Validation Error",
                "Please select the authority (Recieved By).",
            );
        }

        if (items.length === 0)
            return SweetAlert.error(
                "Empty Return",
                "Please add at least one product.",
            );
        if (!formData.approved_by)
            return SweetAlert.error(
                "Validation",
                "Please select who approved this return.",
            );

        const result = await SweetAlert.confirm(
            "Confirm Sale Return?",
            "This will update stock and customer ledger.",
        );
        if (!result.isConfirmed) return;

        setLoading(true);
        try {
            const payload = {
                sale_id: saleId,
                customer_id: customerData?.id,
                return_invoice_no: returnInvoiceNo,
                date: formData.date,
                note: formData.note,
                approved_by: formData.approved_by?.label || "N/A",
                total_amount: totalReturnAmount,
                items: items.map((i) => ({
                    product_id: i.product_id,
                    sale_item_id: i.sale_item_id,
                    quantity: i.piece_qty,
                    unit_price: i.unit_price,
                    total_price: i.total_price,
                })),
            };

            const response = await axios.post(
                "/api/sales-return-store",
                payload,
            );

            if (response.data.status === "success") {
                SweetAlert.success(
                    "Success",
                    "Sales Return Processed Successfully.",
                );
                window.open(
                    `/api/sales-return-invoice-pdf/${returnInvoiceNo}`,
                    "_blank",
                );
                navigate("/sales-return");
            }
        } catch (error) {
            SweetAlert.error(
                "Error",
                error.response?.data?.message || "Something went wrong.",
            );
        } finally {
            setLoading(false);
        }
    };

    const columns = [
        { header: "Product Name", key: "name", align: "text-left" },
        { header: "Code", key: "code" },
        {
            header: "Qty (Pcs)",
            render: (row) => (
                <span className="font-semibold">{row.piece_qty}</span>
            ),
        },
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
                    size={18}
                    className="text-red-500 cursor-pointer hover:scale-125 transition"
                    onClick={() =>
                        setItems(items.filter((_, i) => i !== index))
                    }
                />
            ),
        },
    ];

    return (
        <div className="">
            <div className="p-3 flex justify-between items-center ">
                <button onClick={() => navigate(-1)} className="back-btn">
                    <ArrowLeft size={20} /> Back
                </button>
                <div className="flex items-center gap-2 text-red-700">
                    <RotateCcw size={20} />
                    <h1 className="page-title !text-red-700">Sales Return </h1>
                </div>
            </div>

            <div className="p-3 mx-auto">
                {/* Customer Info Card */}
                <div className="bg-white p-2 mb-4 border border-[var(--border)] rounded">
                    <div className="p-4 mb-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                        <div className="border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-xs  font-bold text-gray-800">
                                Customer
                            </span>
                            <p className="text-sm font-bold text-red-700">
                                {customerData?.organization_name ||
                                    "Loading..."}
                                (<span className="text-[8px]"></span>
                                {customerData?.owner_name})
                            </p>
                        </div>
                        <div className="border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-xs font-bold text-gray-800">
                                Address
                            </span>
                            <p className="text-sm font-bold text-red-700">
                                {customerData?.address || "Generating..."}
                            </p>
                        </div>
                        <div className="border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-xs font-bold text-gray-800">
                                Sales Invoice No.
                            </span>
                            <p className="text-sm font-bold text-red-700">
                                {invoiceNo}
                            </p>
                        </div>
                        <div className="border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-xs font-bold text-gray-800">
                                Current Balance
                            </span>
                            <p
                                className={`text-sm font-bold ${customerData?.current_balance < 0 ? "text-red-700" : "text-green-600"}`}
                            >
                                {parseFloat(
                                    customerData?.current_balance || 0,
                                ).toFixed(2)}{" "}

                            </p>
                        </div>
                    </div>

                    {/* Product Selection */}
                    <div className="p-3">
                        <label htmlFor="" className="form-label ">
                            Search & Select Product
                        </label>
                        <Select
                            options={products}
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
                            <div className="grid grid-cols-2 md:grid-cols-5 items-center gap-4 mt-5 rounded animate-in fade-in duration-300">
                                <Input
                                    label="Ctn Qty"
                                    type="text"
                                    value={stagedItem.carton_qty}
                                    onChange={(e) =>
                                        updateStagedItem(
                                            "carton_qty",
                                            e.target.value,
                                        )
                                    }
                                />
                                <Input
                                    label="Pcs Qty"
                                    type="text"
                                    value={stagedItem.piece_qty}
                                    onChange={(e) =>
                                        updateStagedItem(
                                            "piece_qty",
                                            e.target.value,
                                        )
                                    }
                                />
                                <Input
                                    label="Unit Price"
                                    type="text"
                                    value={stagedItem.piece_price}
                                    onChange={(e) =>
                                        updateStagedItem(
                                            "piece_price",
                                            e.target.value,
                                        )
                                    }
                                />
                                <Input
                                    label="Total Refund"
                                    type="text"
                                    value={stagedItem.total.toFixed(2)}
                                    readOnly
                                />
                                <button
                                    onClick={addItem}
                                    className=" bg-red-600 text-white btn rounded font-bold hover:bg-red-700 transition"
                                >
                                    Add to Cart
                                </button>
                            </div>
                        )}
                    </div>
                </div>
                {/* Table Section */}
                <div className="mb-3">
                    <Table
                        columns={columns}
                        data={items}
                        loading={loading}
                        totalItems={items.length}
                        itemsPerPage={50}
                    />
                </div>

                {/* Footer Section */}
                <div className="flex flex-col md:flex-row gap-2">
                    <div className="w-full md:w-1/3 p-4 bg-white border border-[#D1DBE5] rounded">
                        <Input
                            label="Return Date"
                            type="date"
                            value={formData.date}
                            className="outline-none"
                            onChange={(e) =>
                                setFormData({
                                    ...formData,
                                    date: e.target.value,
                                })
                            }
                        />
                        <div className="">
                            <label className="form-label">
                                Received By{" "}
                                <span className="text-red-500">*</span>
                            </label>
                            <Select
                                options={users}
                                value={formData.approved_by}
                                onChange={(opt) =>
                                    setFormData({
                                        ...formData,
                                        approved_by: opt,
                                    })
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
                            <span className="text-xs  font-bold text-gray-800">
                                Total Amount:
                            </span>
                            <span className="text-sm text-red-700">
                                {totalReturnAmount.toFixed(2)}
                            </span>
                        </div>
                        <button
                            onClick={handleSave}
                            disabled={loading || items.length === 0}
                            className=" bg-red-600 text-white btn rounded font-bold hover:bg-red-700 transition flex gap-2 w-full items-center justify-center"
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
                            className="w-full p-4 outline-none rounded bg-white"
                            placeholder="Returning reason....."
                            value={formData.note}
                            rows={8}
                            onChange={(e) =>
                                setFormData({
                                    ...formData,
                                    note: e.target.value,
                                })
                            }
                        ></textarea>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SalesReturnCreate;
