import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Trash2, PlusCircle, Save, ShoppingBag } from "lucide-react";
import axios from "axios";
import SweetAlert from "../form/SweetAlert";
import Select from "react-select";
import Table from "../table/Table";
import Input from "../form/Input";

const SalesCreate = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { customerId } = location.state || {};
    const depotId = localStorage.getItem("depot_id");

    const [products, setProducts] = useState([]);
    const [customerData, setCustomerData] = useState(null);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([]);
    const [users, setUsers] = useState([]);
    const [invoiceNo, setInvoiceNo] = useState("");

    const [stagedItem, setStagedItem] = useState({
        carton_qty: "0",
        piece_qty: "0",
        bonus_piece: "0",
        carton_price: "0",
        piece_price: "0",
        discount_per_ctn: "0",
        net_carton_price: "0",
        total: "0",
    });

    const [formData, setFormData] = useState({
        date: new Date().toISOString().split("T")[0],
        discount_percent: "0",
        discount_amount: "0",
        paid_amount: "0",
        payment_method: "cash",
        approved_by: null,
        depot_id: depotId,
        note: "",
    });

    const customSelectStyles = {
        control: (base, state) => ({
            ...base,
            backgroundColor: "white",
            borderColor: state.isFocused ? "var(--primary)" : "var(--border)",
            borderRadius: "6px",
            fontSize: "0.875rem",
            minHeight: "38px",
            boxShadow: "none",
            "&:hover": { borderColor: "var(--primary)" },
        }),
        menu: (base) => ({ ...base, zIndex: 50 }),
        option: (base, state) => ({
            ...base,
            fontSize: "0.875rem",
            backgroundColor: state.isSelected
                ? "var(--primary)"
                : state.isFocused
                    ? "#f1f5f9"
                    : "white",
            color: state.isSelected ? "white" : "black",
            cursor: "pointer",
        }),
    };

    useEffect(() => {
        if (customerId) {
            setLoading(true);
            axios
                .get(`/api/sale-create?customer_id=${customerId}`)
                .then((res) => {
                    const data = res.data.data;
                    setCustomerData(data.selected_customer);
                    setInvoiceNo(data.invoice_no);

                    const userOptions = data.users.map((u) => ({
                        value: u.name,
                        label: u.name,
                    }));
                    setUsers(userOptions);

                    const productOptions = data.products
                        .filter((p) => parseFloat(p.stock_in_pcs) > 0)
                        .map((p) => ({
                            value: p.id,
                            label: `${p.name}||(${p.code})||Stock: ${p.stock_in_pcs}Pcs`,
                            ...p,
                        }));
                    setProducts(productOptions);

                    setFormData((prev) => ({
                        ...prev,
                        approved_by: null,
                    }));
                })
                .catch(() =>
                    SweetAlert.error("Error", "Failed to load sales data"),
                )
                .finally(() => setLoading(false));
        }
    }, [customerId, depotId]);

    const parseNumber = (value) => {
        if (value === "" || value === null || value === undefined) return 0;
        let cleaned = String(value).trim().replace(/[^0-9.-]/g, "");
        const parts = cleaned.split(".");
        if (parts.length > 2) {
            cleaned = parts[0] + "." + parts.slice(1).join("");
        }
        const parsed = parseFloat(cleaned);
        return isNaN(parsed) ? 0 : parsed;
    };

    const handleProductSelect = (selected) => {
        setSelectedProduct(selected);
        if (selected) {
            const sizing = parseFloat(selected.pcs_per_carton) || 1;
            const ctnPrice = parseFloat(selected.sale_price_big_unit) || 0;
            const pcsPrice = parseFloat(selected.sale_price_small_unit) || (ctnPrice / sizing);

            setStagedItem({
                carton_qty: "1",
                piece_qty: String(sizing),
                bonus_piece: "0",
                carton_price: String(ctnPrice),
                piece_price: String(pcsPrice),
                discount_per_ctn: "0",
                net_carton_price: String(ctnPrice),
                total: String(ctnPrice),
            });
        }
    };

    const updateStagedItem = (field, value) => {
        let updated = { ...stagedItem, [field]: value };

        const cartonQty = parseNumber(updated.carton_qty);
        const pieceQty = parseNumber(updated.piece_qty);
        const cartonPrice = parseNumber(updated.carton_price);
        const piecePrice = parseNumber(updated.piece_price);
        const discountPerCtn = parseNumber(updated.discount_per_ctn);

        const sizing = parseFloat(selectedProduct?.pcs_per_carton) || 1;
        const availableStock = parseFloat(selectedProduct?.stock_in_pcs) || 0;

        if (field === "carton_qty") {
            const newPieceQty = cartonQty * sizing;
            updated.piece_qty = String(newPieceQty);
        } else if (field === "piece_qty") {
            const newCartonQty = sizing > 0 ? pieceQty / sizing : 0;
            updated.carton_qty = String(newCartonQty);
        }

        if (field === "carton_price") {
            const newPiecePrice = sizing > 0 ? cartonPrice / sizing : 0;
            updated.piece_price = String(newPiecePrice);
        } else if (field === "piece_price") {
            const newCartonPrice = piecePrice * sizing;
            updated.carton_price = String(newCartonPrice);
        }

        const netCartonPrice = parseNumber(updated.carton_price) - discountPerCtn;
        updated.net_carton_price = String(netCartonPrice);

        const total = cartonQty * netCartonPrice;
        updated.total = String(total);

        if (field === "carton_qty" || field === "piece_qty") {
            const finalPieceQty = parseNumber(updated.piece_qty);
            if (finalPieceQty > availableStock) {
                SweetAlert.error(
                    "Inadequate Stock",
                    `Only ${availableStock} pcs available.`
                );
            }
        }

        setStagedItem(updated);
    };

    const addItem = () => {
        const pieceQty = parseNumber(stagedItem.piece_qty);
        if (!selectedProduct || pieceQty <= 0) {
            SweetAlert.warning("Validation", "Please enter a valid quantity.");
            return;
        }
        if (items.find((item) => item.product_id === selectedProduct.value)) {
            SweetAlert.error("Info", "Product already in cart.");
            return;
        }

        const newItem = {
            product_id: selectedProduct.value,
            name: selectedProduct.name,
            code: selectedProduct.code,
            sizing: parseFloat(selectedProduct.pcs_per_carton) || 1,
            carton_qty: parseNumber(stagedItem.carton_qty),
            piece_qty: pieceQty,
            bonus_piece: parseNumber(stagedItem.bonus_piece),
            carton_price: parseNumber(stagedItem.carton_price),
            piece_price: parseNumber(stagedItem.piece_price),
            discount_per_ctn: parseNumber(stagedItem.discount_per_ctn),
            net_carton_price: parseNumber(stagedItem.net_carton_price),
            total: parseNumber(stagedItem.total),
        };

        setItems([...items, newItem]);
        setSelectedProduct(null);
        setStagedItem({
            carton_qty: "0",
            piece_qty: "0",
            bonus_piece: "0",
            carton_price: "0",
            piece_price: "0",
            discount_per_ctn: "0",
            net_carton_price: "0",
            total: "0",
        });
    };

    const subtotal = items.reduce((acc, item) => acc + item.total, 0);
    const discountAmount = parseNumber(formData.discount_amount);
    const afterDiscount = subtotal - discountAmount;
    const prevBalance = parseFloat(customerData?.current_balance ?? 0);
    const totalOutstanding = prevBalance - afterDiscount;

    const handleDiscountAmountChange = (e) => {
        setFormData({
            ...formData,
            discount_amount: e.target.value,
            discount_percent: "0",
        });
    };

    const handleDiscountPercentChange = (e) => {
        const pct = parseNumber(e.target.value);
        const calculatedAmt = (subtotal * pct) / 100;
        setFormData({
            ...formData,
            discount_percent: e.target.value,
            discount_amount: String(calculatedAmt),
        });
    };

    const handleBack = async () => {
        const result = await SweetAlert.confirm(
            "Are you sure?",
            "Any unsaved changes will be lost. Do you want to leave?"
        );
        if (!result.isConfirmed) return;
        navigate(-1);
    };

    const handleSave = async () => {
        if (!formData.date || !formData.approved_by || items.length === 0) {
            return SweetAlert.error("Validation", "Please complete all required fields.");
        }

        const result = await SweetAlert.confirm("Confirm Sale?", "Generate this invoice?");
        if (!result.isConfirmed) return;

        setLoading(true);
        const payload = {
            ...formData,
            invoice_no: invoiceNo,
            items: items,
            customer_id: customerId,
            subtotal_amount: subtotal,
            total_amount: afterDiscount,
            discount_amount: parseNumber(formData.discount_amount),
            discount_percent: parseNumber(formData.discount_percent),
            approved_by_name: formData.approved_by?.value || "",
        };

        try {
            const response = await axios.post("/api/sale-store", payload);
            if (response.data.status === "success") {
                SweetAlert.toast("Sales invoice created.", "success");
                const newInvoiceNo = response.data.invoice_no;


                setTimeout(async () => {
                    try {
                        const pdfRes = await fetch(`/api/sale-invoice-pdf/${newInvoiceNo}`);
                        if (!pdfRes.ok) {
                            const errText = await pdfRes.text();
                            throw new Error(errText.substring(0, 200));
                        }
                        const blob = await pdfRes.blob();
                        const url = URL.createObjectURL(blob);
                        window.open(url, '_blank');
                        setTimeout(() => URL.revokeObjectURL(url), 10000);
                    } catch (pdfError) {
                        SweetAlert.error("PDF Error", pdfError.message);
                    } finally {
                        navigate(-1);
                    }
                }, 1000);
            }
        } catch (error) {
            SweetAlert.error("Error", error.response?.data?.message || "Failed to save sale.");
        } finally {
            setLoading(false);
        }
    };

    const columns = [
        {
            header: "SL",
            width: "3%",
            align: "text-center",
            render: (_, index) => <span>{index + 1}</span>,
        },
        { header: "Product", key: "name", align: "text-left" },
        {
            header: "Ctn",
            render: (row) => parseFloat(row.carton_qty).toFixed(2),
        },
        { header: "Pcs", render: (row) => row.piece_qty },
        { header: "Price/Ctn", render: (row) => row.carton_price.toFixed(2) },
        { header: "Price/Pcs", render: (row) => row.piece_price.toFixed(2) },
        { header: "Bonus", render: (row) => row.bonus_piece.toFixed(2) },
        {
            header: "Disc/Ctn",
            render: (row) => row.discount_per_ctn.toFixed(2),
            align: "",
        },
        {
            header: "Net Price/Ctn",
            render: (row) => row.net_carton_price.toFixed(2),
            align: "",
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

    if (!customerId)
        return (
            <div className="p-10 text-center ">
                Please select a customer first.
            </div>
        );

    return (
        <div className="">
            <div className="p-4 flex justify-between items-center">
                <button onClick={handleBack} className="back-btn">
                    <ArrowLeft size={20} /> Back
                </button>
                <div className="flex items-center gap-2">
                    <ShoppingBag size={20} />
                    <h1 className="page-title">Sales Order</h1>
                </div>
            </div>

            <div className="p-3 mx-auto">
                <div className="bg-white p-2 mb-4 border border-[var(--border)] rounded">
                    <div className="p-4 mb-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 font-bold">
                        <div className="border-l-2 border-[#567C8D] pl-3">
                            <span className="text-label">Customer</span>
                            <p className="text-sm ">
                                {customerData?.organization_name || "N/A"}
                            </p>
                        </div>
                        <div className="border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-label">Owner</span>
                            <p className="text-sm ">
                                {customerData?.owner_name || "N/A"}
                            </p>
                        </div>
                        <div className="border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-label">Phone</span>
                            <p className="text-sm ">
                                {customerData?.phone || "N/A"}
                            </p>
                        </div>
                        <div className="border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-label">Email</span>
                            <p className="text-sm ">
                                {customerData?.email || "N/A"}
                            </p>
                        </div>
                        <div className="border-l-2 border-[#D1DBE5] pl-3">
                            <span className="text-label">Ledger Balance</span>
                            <p
                                className={`text-sm  ${prevBalance < 0 ? "text-red-600" : "text-green-600"}`}
                            >
                                BDT {prevBalance.toLocaleString()}
                            </p>
                        </div>
                    </div>

                    <div className="p-4 mb-3 border-t-2 border-[var(--primary)]">
                        <label htmlFor="" className="form-label !mb-2">
                            Search & Select Product
                        </label>
                        <Select
                            options={products}
                            value={selectedProduct}
                            onChange={handleProductSelect}
                            placeholder={
                                loading
                                    ? "Loading products..."
                                    : products.length === 0
                                        ? "No products available with stock"
                                        : "Search Inventory Product..."
                            }
                            isLoading={loading}
                            isSearchable
                            isClearable
                            styles={customSelectStyles}
                        />

                        {selectedProduct && (
                            <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-8 gap-2 mt-4">
                                <Input
                                    label="Ctn Qty"
                                    type="text"
                                    className="text-center"
                                    value={stagedItem.carton_qty}
                                    onChange={(e) =>
                                        updateStagedItem("carton_qty", e.target.value)
                                    }
                                />
                                <Input
                                    label="Pcs Qty"
                                    type="text"
                                    className="text-center"
                                    value={stagedItem.piece_qty}
                                    onChange={(e) =>
                                        updateStagedItem("piece_qty", e.target.value)
                                    }
                                />
                                <Input
                                    label="Price/Ctn"
                                    type="text"
                                    className="text-center"
                                    value={stagedItem.carton_price}
                                    onChange={(e) =>
                                        updateStagedItem("carton_price", e.target.value)
                                    }
                                />
                                <Input
                                    label="Price/Pcs"
                                    type="text"
                                    className="text-center"
                                    value={stagedItem.piece_price}
                                    onChange={(e) =>
                                        updateStagedItem("piece_price", e.target.value)
                                    }
                                />
                                <Input
                                    label="Bonus"
                                    type="text"
                                    className="text-center"
                                    value={stagedItem.bonus_piece}
                                    onChange={(e) =>
                                        updateStagedItem("bonus_piece", e.target.value)
                                    }
                                />
                                <Input
                                    label="Disc/Ctn"
                                    type="text"
                                    className="text-center"
                                    value={stagedItem.discount_per_ctn}
                                    onChange={(e) =>
                                        updateStagedItem("discount_per_ctn", e.target.value)
                                    }
                                />
                                <Input
                                    label="Total"
                                    type="text"
                                    disabled
                                    value={stagedItem.total}
                                    className="text-center"
                                />
                                <div className="flex flex-col">
                                    <label className="form-label">
                                        Action
                                    </label>
                                    <button
                                        onClick={addItem}
                                        className="btn btn-primary flex justify-center gap-2 items-center"
                                    >
                                        <PlusCircle size={14} /> Add
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="mb-3">
                    <Table columns={columns} data={items} loading={loading} />
                </div>

                <div className="flex flex-col md:flex-row justify-between gap-4 mt-2">
                    <div className="w-full md:w-1/3 space-y-3 p-4 bg-white rounded border border-[var(--border)]">
                        <div className="grid grid-cols-1 gap-1 border-b border-[#D1DBE5] pb-3">
                            <div className="flex flex-col gap-1">
                                <Input
                                    label="Sale Date"
                                    type="date"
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
                                <label className="text-label">
                                    Sales By{" "}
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
                                    className="text-sm"
                                    isSearchable
                                    isClearable
                                    styles={customSelectStyles}
                                />
                            </div>
                        </div>

                        <div className="flex justify-between items-center text-sm border-b border-[#D1DBE5] py-2">
                            <span className="text-[#567C8D] text-xs ">
                                Ledger Balance:
                            </span>
                            <span className="text-xs  ">
                                {prevBalance.toFixed(2)}
                            </span>
                        </div>

                        <div className="flex justify-between items-center text-sm border-b border-[#D1DBE5] py-2">
                            <span className="text-[#567C8D] text-xs ">
                                Subtotal:
                            </span>
                            <span className=" text-xs ">
                                {subtotal.toFixed(2)}
                            </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 py-2 border-b border-[#D1DBE5]">
                            <div className="flex flex-col gap-1">
                                <label className="text-label ">
                                    Discount %
                                </label>
                                <Input
                                    type="text"
                                    className="p-2 border border-[#D1DBE5] rounded outline-none text-xs   bg-[#F4F7F9]"
                                    value={formData.discount_percent}
                                    onChange={handleDiscountPercentChange}
                                />
                            </div>
                            <div className="flex flex-col gap-1">
                                <label className="text-label ">
                                    Discount Amt
                                </label>
                                <Input
                                    type="text"
                                    className="p-2 border border-[#D1DBE5] rounded outline-none  text-xs  bg-[#F4F7F9]"
                                    value={formData.discount_amount}
                                    onChange={handleDiscountAmountChange}
                                />
                            </div>
                        </div>

                        <div className="flex justify-between items-center py-1">
                            <span className="text-xs   text-[#2F4156]">
                                Net Invoice:
                            </span>
                            <span className="text-xs  font-black text-[#2F4156]">
                                {afterDiscount.toFixed(2)}
                            </span>
                        </div>

                        <div className="flex justify-between items-center py-2 border-t-2 border-[var(--primary)] mt-1">
                            <span className="text-xs   ">
                                Total Outstanding:
                            </span>
                            <span className="text-xs  font-black">
                                {totalOutstanding.toFixed(2)}
                            </span>
                        </div>

                        <button
                            onClick={handleSave}
                            disabled={loading}
                            className="w-full btn btn-primary flex items-center justify-center gap-2"
                        >
                            <Save size={18} />{" "}
                            {loading ? "Processing..." : "Confirm Sale"}
                        </button>
                    </div>

                    <div className="w-full md:w-2/3 flex flex-col">
                        <label className="text-sm  text-[#567C8D] mb-2 block">
                            Note / Remarks
                        </label>
                        <textarea
                            className="w-full p-4 text-sm outline-none bg-white flex-grow rounded border border-[var(--border)]"
                            placeholder="Enter additional details..."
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

export default SalesCreate;