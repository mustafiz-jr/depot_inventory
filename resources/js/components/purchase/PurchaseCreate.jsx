import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    Trash2,
    PlusCircle,
    Save,
    ShoppingCart,
} from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import Table from "../table/Table";
import Input from "../form/Input";

const PurchaseCreate = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { supplierId } = location.state || {};
    const depotId = localStorage.getItem("depot_id");

    const [products, setProducts] = useState([]);
    const [supplierData, setSupplierData] = useState(null);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([]);
    const [users, setUsers] = useState([]);
    const [invoiceNo, setInvoiceNo] = useState("");

    const [stagedItem, setStagedItem] = useState({
        carton_qty: 0,
        piece_qty: 0,
        bonus_piece: 0,
        carton_price: 0,
        piece_price: 0,
        discount_per_ctn: 0,
        net_carton_price: 0,
        total: 0,
    });

    const [formData, setFormData] = useState({
        date: new Date().toISOString().split("T")[0],
        discount_percent: 0,
        discount_amount: 0,
        paid_amount: 0,
        payment_method: "cash",
        approved_by: null,
        depot_id: depotId,
        note: "",
    });

    const inputClass =
        "w-full p-1.5 border border-slate-200 bg-transparent text-sm font-bold text-center transition-all outline-none focus:outline-0 focus:border-t-transparent focus:border-x-transparent focus:border-b-cyan-400 focus:ring-0";

    useEffect(() => {
        if (supplierId) {
            setLoading(true);
            axios
                .get(`/api/purchase-create?supplier_id=${supplierId}`)
                .then((res) => {
                    const data = res.data.data;
                    setSupplierData(data.selected_supplier);
                    setInvoiceNo(data.invoice_no);

                    const userOptions = data.users.map((u) => ({
                        value: u.name,
                        label: u.name,
                    }));
                    setUsers(userOptions);

                    const productOptions = data.products.map((p) => ({
                        value: p.id,
                        label: `${p.name} (${p.code})`,
                        ...p,
                    }));
                    setProducts(productOptions);

                    setFormData((prev) => ({
                        ...prev,
                        approved_by: {
                            value: data.current_user.name,
                            label: data.current_user.name,
                        },
                    }));
                })
                .catch((err) => {
                    SweetAlert.error("Error", "Failed to load purchase data");
                })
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
            const pcsPrice =
                parseFloat(selected.buy_price_small_unit) || ctnPrice / sizing;

            setStagedItem({
                carton_qty: 1,
                piece_qty: sizing,
                bonus_piece: 0,
                carton_price: ctnPrice,
                piece_price: pcsPrice,
                discount_per_ctn: 0,
                net_carton_price: ctnPrice,
                total: ctnPrice,
            });
        }
    };

    const updateStagedItem = (field, value) => {
        let val = parseNumber(value);
        let updated = { ...stagedItem, [field]: val };
        const sizing = parseFloat(selectedProduct?.pcs_per_carton) || 1;

        if (field === "carton_qty") {
            updated.piece_qty = val * sizing;
        } else if (field === "piece_qty") {
            updated.carton_qty = sizing > 0 ? val / sizing : 0;
        } else if (field === "carton_price") {
            updated.piece_price = sizing > 0 ? val / sizing : 0;
        } else if (field === "piece_price") {
            updated.carton_price = val * sizing;
        }

        updated.net_carton_price =
            updated.carton_price - updated.discount_per_ctn;

        updated.total = updated.carton_qty * updated.net_carton_price;

        setStagedItem(updated);
    };

    const addItem = () => {
        if (!selectedProduct) return;
        if (stagedItem.piece_qty <= 0) {
            SweetAlert.error(
                "Validation",
                "Quantity must be greater than zero.",
            );
            return;
        }
        if (items.find((item) => item.product_id === selectedProduct.value)) {
            SweetAlert.error("Info", "Product already exists in the list.");
            return;
        }

        const newItem = {
            product_id: selectedProduct.value,
            name: selectedProduct.name,
            code: selectedProduct.code,
            sizing: parseFloat(selectedProduct.pcs_per_carton) || 1,
            carton_qty: stagedItem.carton_qty,
            piece_qty: stagedItem.piece_qty,
            bonus_piece: stagedItem.bonus_piece,
            carton_price: stagedItem.carton_price,
            piece_price: stagedItem.piece_price,
            discount_per_ctn: stagedItem.discount_per_ctn,
            net_carton_price: stagedItem.net_carton_price,
            total: stagedItem.total,
        };

        setItems([...items, newItem]);
        setSelectedProduct(null);
    };

    const subtotal = items.reduce((acc, item) => acc + item.total, 0);

    useEffect(() => {
        const percent = parseFloat(formData.discount_percent) || 0;

        if (percent > 0) {
            const discAmt = (subtotal * percent) / 100;

            setFormData((prev) => ({
                ...prev,
                discount_amount: discAmt.toFixed(2),
            }));
        }
    }, [formData.discount_percent, subtotal]);

    const handleDiscountAmountChange = (e) => {
        const val = parseNumber(e.target.value);

        setFormData((prev) => ({
            ...prev,
            discount_amount: val,
            discount_percent: "0",
        }));
    };

    const prevBalance = parseFloat(supplierData?.current_balance ?? 0);
    const balanceColor = prevBalance < 0 ? "text-red-600" : "text-green-600";
    const discountAmount = parseFloat(formData.discount_amount) || 0;
    const afterDiscount = subtotal - discountAmount;
    const outstanding = prevBalance - afterDiscount;
    console.log(prevBalance);
    const handleSave = async () => {
        if (!formData.date)
            return SweetAlert.error("Validation", "Purchase date is required.");
        if (!formData.approved_by)
            return SweetAlert.error(
                "Validation",
                "Please select who approved this purchase.",
            );
        if (items.length === 0)
            return SweetAlert.error(
                "Validation",
                "Cannot process an empty purchase order.",
            );

        const result = await SweetAlert.confirm(
            "Confirm Purchase?",
            "Are you sure you want to finalize this purchase?",
        );
        if (!result.isConfirmed) return;

        setLoading(true);

        const payload = {
            ...formData,
            items: items.map((item) => ({
                product_id: item.product_id,
                quantity: item.piece_qty,
                free_quantity: item.bonus_piece,
                unit_price: item.piece_price,
                net_carton_price: item.net_carton_price,
                discount_amount:
                    (item.discount_per_ctn / item.sizing) * item.carton_qty,
                net_unit_price: (item.total / item.piece_qty).toFixed(4),
                total_price: item.total,
            })),
            supplier_id: supplierId,
            subtotal_amount: subtotal,
            total_amount: afterDiscount,
            approved_by_name: formData.approved_by?.value || "",
            prevBalance: prevBalance,
        };

        try {
            const response = await axios.post("/api/purchase-store", payload);
            if (response.data.status === "success") {
                SweetAlert.success(
                    "Success!",
                    "Purchase confirmed successfully.",
                );

                setTimeout(() => {
                    window.open(`/api/purchase-invoice-pdf/${invoiceNo}`, '_blank');
                    navigate(-1);
                }, 1500);
            }
        } catch (error) {
            SweetAlert.error(
                "Error",
                error.response?.data?.message ||
                "Failed to save purchase order.",
            );
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = async () => {
        const result = await SweetAlert.confirm(
            "Are you sure?",
            "This will clear all items and changes!",
        );
        if (result.isConfirmed) navigate(-1);
    };

    const columns = [
        { header: "Product", key: "name", align: "text-left" },
        {
            header: "Ctn",
            render: (row) => parseFloat(row.carton_qty).toFixed(2),
        },
        { header: "Pcs", render: (row) => row.piece_qty },
        { header: "Bonus", render: (row) => row.bonus_piece },
        { header: "Ctn Price", render: (row) => row.carton_price.toFixed(2) },
        { header: "Pcs Price", render: (row) => row.piece_price.toFixed(2) },
        {
            header: "Disc/Ctn",
            render: (row) => row.discount_per_ctn.toFixed(2),
        },
        {
            header: "Net Ctn Price",
            render: (row) => row.net_carton_price.toFixed(2),
            align: "text-center font-bold",
        },
        {
            header: "Total",
            render: (row) => row.total.toFixed(2),
            align: "text-right font-black",
        },
        {
            header: "X",
            render: (_, index) => (
                <Trash2
                    size={16}
                    className="text-red-500 cursor-pointer"
                    onClick={() =>
                        setItems(items.filter((_, i) => i !== index))
                    }
                />
            ),
        },
    ];

    if (!supplierId)
        return (
            <div className="p-10 text-center text-[#567C8D] font-bold">
                Please select a supplier first.
            </div>
        );
    return (
        <div className="">
            <div className="p-4 flex justify-between items-center">
                <button
                    onClick={handleCancel}
                    className="back-btn"
                >
                    <ArrowLeft size={20} />
                    Back
                </button>
                <div className="flex items-center gap-2">
                    <ShoppingCart size={20} />
                    <h1 className="page-title">
                        Purchase Order
                    </h1>
                </div>
            </div>

            <div className="p-3 mx-auto">
                <div className="bg-white p-2 mb-4 border-[var(--border)] border rounded">

                    {/* Supplier Info */}
                    <div className="p-4 mb-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 ">
                        <div className="flex flex-col border-l-2 border-[#567C8D] pl-3">
                            <span className="text-xs font-bold text-[#567C8D]">
                                Supplier
                            </span>
                            <p className="text-sm font-bold text-[#2F4156]">
                                {supplierData?.company_name || "N/A"}
                            </p>
                        </div>
                        <div className="flex flex-col border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-xs font-bold text-[#567C8D]">
                                Phone
                            </span>
                            <p className="text-sm font-bold text-[#2F4156]">
                                {supplierData?.phone || "N/A"}
                            </p>
                        </div>
                        <div className="flex flex-col border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-xs font-bold text-[#567C8D]">
                                Address
                            </span>
                            <p className="text-sm font-medium text-[#567C8D] truncate">
                                {supplierData?.address || "N/A"}
                            </p>
                        </div>
                        <div className="flex flex-col border-l-2 border-[#D1DBE5] pl-3 col-span-2">
                            <span className="text-xs font-bold text-[#567C8D]">
                                Ledger Balance
                            </span>
                            <p className={`text-sm font-bold ${balanceColor}`}>
                                BDT{" "}
                                {prevBalance.toLocaleString(undefined, {
                                    minimumFractionDigits: 2,
                                })}
                            </p>
                        </div>
                    </div>

                    {/* Staging Area - Product Search & Setup */}
                    <div className="p-4 mb-3 border-t-2 border-[var(--primary)]">
                        <label htmlFor="" className="form-label mb-2!">Search & Select Product</label>
                        <Select
                            options={products}
                            value={selectedProduct}
                            onChange={handleProductSelect}
                            isClearable
                            placeholder="Search Product..."
                        />

                        {selectedProduct && (
                            <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-8 gap-2 mt-4 p-3 rounded">
                                <div className="flex flex-col">
                                    <label className="text-xs font-bold">
                                        Ctn Qty
                                    </label>
                                    <input
                                        type="text"
                                        className="p-1 border focus:outline-none rounded text-md focus:border-b-[#567C8D] focus:ring-0 text-center"
                                        value={stagedItem.carton_qty}
                                        onChange={(e) =>
                                            updateStagedItem(
                                                "carton_qty",
                                                e.target.value,
                                            )
                                        }
                                    />
                                </div>
                                <div className="flex flex-col">
                                    <label className="text-xs font-bold">
                                        Pcs Qty
                                    </label>
                                    <input
                                        type="text"
                                        className="p-1 border focus:outline-none rounded text-md focus:border-b-[#567C8D] focus:ring-0 text-center"
                                        value={stagedItem.piece_qty}
                                        onChange={(e) =>
                                            updateStagedItem(
                                                "piece_qty",
                                                e.target.value,
                                            )
                                        }
                                    />
                                </div>
                                <div className="flex flex-col">
                                    <label className="text-xs font-bold">
                                        Ctn Price
                                    </label>
                                    <input
                                        type="text"
                                        className="p-1 border focus:outline-none rounded text-md focus:border-b-[#567C8D] focus:ring-0 text-center"
                                        value={stagedItem.carton_price}
                                        onChange={(e) =>
                                            updateStagedItem(
                                                "carton_price",
                                                e.target.value,
                                            )
                                        }
                                    />
                                </div>
                                <div className="flex flex-col">
                                    <label className="text-xs font-bold">
                                        Pcs Price
                                    </label>
                                    <input
                                        type="text"
                                        className="p-1 border focus:outline-none rounded text-md focus:border-b-[#567C8D] focus:ring-0 text-center"
                                        value={stagedItem.piece_price}
                                        onChange={(e) =>
                                            updateStagedItem(
                                                "piece_price",
                                                e.target.value,
                                            )
                                        }
                                    />
                                </div>
                                <div className="flex flex-col">
                                    <label className="text-xs font-bold">
                                        Bonus
                                    </label>
                                    <input
                                        type="text"
                                        className="p-1 border focus:outline-none rounded text-md focus:border-b-[#567C8D] focus:ring-0 text-center"
                                        value={stagedItem.bonus_piece}
                                        onChange={(e) =>
                                            updateStagedItem(
                                                "bonus_piece",
                                                e.target.value,
                                            )
                                        }
                                    />
                                </div>
                                <div className="flex flex-col">
                                    <label className="text-xs font-bold">
                                        Disc/Ctn
                                    </label>
                                    <input
                                        type="text"
                                        className="p-1 border focus:outline-none rounded text-md focus:border-b-[#567C8D] focus:ring-0 text-center"
                                        value={stagedItem.discount_per_ctn}
                                        onChange={(e) =>
                                            updateStagedItem(
                                                "discount_per_ctn",
                                                e.target.value,
                                            )
                                        }
                                    />
                                </div>
                                <div className="flex flex-col">
                                    <label className="text-xs font-bold ">
                                        Net/Ctn
                                    </label>
                                    <input
                                        type="text"
                                        disabled
                                        className="p-1 border rounded text-center bg-gray-50"
                                        value={stagedItem.net_carton_price.toFixed(
                                            2,
                                        )}
                                    />
                                </div>
                                <div className="flex flex-col">
                                    <label className="text-xs font-bold text-[#567C8D]">
                                        Total Amount
                                    </label>
                                    <input
                                        type="text"
                                        disabled
                                        className="p-1 border rounded text-center font-bold bg-gray-100"
                                        value={stagedItem.total.toFixed(2)}
                                    />
                                </div>
                                <button
                                    onClick={addItem}
                                    className="btn btn-primary flex items-center justify-center gap-1"
                                >
                                    <PlusCircle size={14} /> Add
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Table Section */}
                <div className="mb-3 overflow-hidden">
                    <Table
                        columns={columns}
                        data={items.map((item, index) => ({
                            ...item,
                            sl: index + 1,
                        }))}
                        loading={loading}
                        totalItems={items.length}
                        itemsPerPage={100}
                    />
                </div>

                {/* Footer Calculations */}
                <div className="flex flex-col md:flex-row justify-between gap-4 mt-2 ">
                    <div className="w-full md:w-1/3 space-y-3 p-4 bg-white rounded border border-[var(--border)]">
                        <div className="grid grid-cols-1 gap-4 border-b border-[#D1DBE5] pb-3">
                            <div className="flex flex-col gap-1">
                                <label className="text-xs  text-[#567C8D]">
                                    Purchase Date{" "}
                                    <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="date"
                                    required
                                    className="p-2 border border-[#D1DBE5] rounded text-sm outline-none focus:border-[#567C8D]"
                                    value={formData.date}
                                    onChange={(e) =>
                                        setFormData({
                                            ...formData,
                                            date: e.target.value,
                                        })
                                    }
                                />
                            </div>
                            <div className="flex flex-col gap-1">
                                <label className="text-xs   text-[#567C8D]">
                                    Purchased By{" "}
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
                                    placeholder="Select User"
                                    className="text-sm"
                                    isClearable
                                />
                            </div>
                        </div>

                        <div className="flex justify-between items-center text-sm border-b border-[#D1DBE5] pb-2 pt-1">
                            <span className="text-[#567C8D] text-xs ">
                                Previous Ledger Balance:
                            </span>
                            <span className='text-xs  font-bold'>
                                {prevBalance.toFixed(2)}
                            </span>
                        </div>

                        <div className="flex justify-between items-center text-sm border-b border-[#D1DBE5] pb-2">
                            <span className="text-[#567C8D] text-xs ">
                                Current Invoice Total:
                            </span>
                            <span className="font-bold text-xs  text-red-600">
                                {subtotal.toFixed(2)}
                            </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 py-2 border-b border-[#D1DBE5]">
                            <div className="flex flex-col gap-1">
                                <label className="text-xs  font-bold text-[#567C8D] ">
                                    Discount %
                                </label>
                                <input
                                    type="text"
                                    className="p-2 border border-[#D1DBE5] rounded outline-none text-xs  font-bold bg-[#F4F7F9]"
                                    value={formData.discount_percent}
                                    onChange={(e) => {
                                        const val = parseNumber(e.target.value);

                                        setFormData({
                                            ...formData,
                                            discount_percent: val,
                                            discount_amount: "0",
                                        });
                                    }}
                                />
                            </div>
                            <div className="flex flex-col gap-1">
                                <label className="text-xs  font-bold text-[#567C8D] ">
                                    Discount Amount
                                </label>
                                <input
                                    type="text"
                                    className="p-2 border border-[#D1DBE5] rounded outline-none font-bold text-xs  bg-[#F4F7F9]"
                                    value={formData.discount_amount}
                                    onChange={handleDiscountAmountChange}
                                />
                            </div>
                        </div>

                        <div className="flex justify-between items-center py-1">
                            <span className="text-xs  font-bold text-[#2F4156]">
                                Net Payable (Invoice):
                            </span>
                            <span className="text-xs  font-black text-[#2F4156]">
                                {afterDiscount.toFixed(2)}
                            </span>
                        </div>

                        <div className="flex justify-between items-center py-1 border-t-2 border-[var(--primary)] pt-2 mb-2">
                            <span
                                className={`text-xs  font-bold `}
                            >
                                Total Outstanding:
                            </span>
                            <span
                                className={`text-xs  font-black`}
                            >
                                {outstanding.toFixed(2)}
                            </span>
                        </div>

                        <button
                            onClick={handleSave}
                            disabled={loading}
                            className="w-full btn btn-primary flex items-center justify-center gap-2 py-3 bg-[#567C8D] text-white rounded font-bold hover:bg-[#2F4156] transition-colors"
                        >
                            <Save size={18} />{" "}
                            {loading ? "Processing..." : "Confirm Purchase"}
                        </button>
                    </div>

                    <div className="w-full md:w-2/3 flex flex-col">
                        <label className="text-sm font-bold text-[#567C8D] mb-2 block">
                            Note / Remarks
                        </label>
                        <textarea
                            className="w-full p-4 text-sm outline-none bg-white flex-grow rounded border border-[var(--border)]"
                            placeholder="Enter additional details or remarks here..."
                            value={formData.note}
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

export default PurchaseCreate;
