import React from "react";

const SalePurchaseInvoice = ({ data }) => {
    const brandColor = "#0097a7";

    return (
        <div id="invoice-content" style={{ width: "210mm", minHeight: "297mm", padding: "10mm", backgroundColor: "#fff", fontFamily: "Arial, sans-serif", margin: "0 auto" }}>
            {/* Header Section */}
            <table style={{ width: "100%", borderBottom: `3px solid ${brandColor}`, marginBottom: "20px" }}>
                <tbody>
                    <tr>
                        <td style={{ verticalAlign: "top" }}>
                            <h1 style={{ color: brandColor, fontSize: "28px", margin: 0 }}>{data?.depot?.name || "Company Name"}</h1>
                            <p style={{ margin: "2px 0", fontSize: "12px" }}>{data?.depot?.address}</p>
                            <p style={{ margin: "2px 0", fontSize: "12px" }}>Phone: {data?.depot?.phone}</p>
                        </td>
                        <td style={{ textAlign: "right", verticalAlign: "bottom" }}>
                            <h2 style={{ color: brandColor, margin: 0, letterSpacing: "2px" }}>PURCHASE INVOICE</h2>
                        </td>
                    </tr>
                </tbody>
            </table>

            {/* Info Section */}
            <table style={{ width: "100%", fontSize: "13px", marginBottom: "20px" }}>
                <tbody>
                    <tr>
                        <td style={{ width: "55%", verticalAlign: "top" }}>
                            <InfoLine label="Supplier Name" value={data?.supplier?.company_name} />
                            <InfoLine label="Address" value={data?.supplier?.address} />
                            <InfoLine label="Phone" value={data?.supplier?.phone} />
                        </td>
                        <td style={{ width: "45%", verticalAlign: "top" }}>
                            <InfoLine label="Date" value={data?.date} />
                            <InfoLine label="Invoice No" value={data?.invoice_no} />
                        </td>
                    </tr>
                </tbody>
            </table>

            {/* Products Table */}
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                <thead>
                    <tr style={{ backgroundColor: "#f0f0f0" }}>
                        <th style={styles.th}>SL</th>
                        <th style={{ ...styles.th, textAlign: "left" }}>Product Description</th>
                        <th style={styles.th}>Pcs</th>
                        <th style={styles.th}>Ctn</th>
                        <th style={styles.th}>Bonus</th>
                        <th style={styles.th}>Rate (Pcs)</th>
                        <th style={styles.th}>Total</th>
                    </tr>
                </thead>
                <tbody>
                    {data?.items?.map((item, index) => (
                        <tr key={index}>
                            <td style={styles.tdCenter}>{index + 1}</td>
                            <td style={styles.td}>{item.product?.name}</td>
                            <td style={styles.tdCenter}>{parseInt(item.quantity)}</td>
                            <td style={styles.tdCenter}>{(item.quantity / (item.product?.pcs_per_carton || 1)).toFixed(1)}</td>
                            <td style={styles.tdCenter}>{parseInt(item.free_quantity || 0)}</td>
                            <td style={styles.tdRight}>{item.unit_price}</td>
                            <td style={styles.tdRight}>{item.total_price}</td>
                        </tr>
                    ))}
                    {/* Empty rows to maintain structure */}
                    {[...Array(Math.max(0, 10 - (data?.items?.length || 0)))].map((_, i) => (
                        <tr key={i}><td colSpan="7" style={{ ...styles.td, height: "25px" }}></td></tr>
                    ))}
                </tbody>
                <tfoot>
                    <tr>
                        <td colSpan="6" style={{ ...styles.tdRight, fontWeight: "bold" }}>Sub-Total:</td>
                        <td style={styles.tdRight}>{data?.subtotal_amount}</td>
                    </tr>
                    <tr>
                        <td colSpan="6" style={{ ...styles.tdRight, fontWeight: "bold" }}>Discount:</td>
                        <td style={styles.tdRight}>{data?.discount_amount}</td>
                    </tr>
                    <tr style={{ backgroundColor: "#f9f9f9" }}>
                        <td colSpan="6" style={{ ...styles.tdRight, fontWeight: "bold", fontSize: "14px" }}>Total Amount:</td>
                        <td style={{ ...styles.tdRight, fontWeight: "bold", fontSize: "14px" }}>{data?.total_amount}</td>
                    </tr>
                </tfoot>
            </table>

            {/* Summary Section */}
            <div style={{ marginTop: "30px" }}>
                <table style={{ width: "250px", borderCollapse: "collapse", fontSize: "12px" }}>
                    <tbody>
                        <tr><td style={styles.td}>Prev. Balance</td><td style={styles.tdRight}>{data?.prev_balance || "0.00"}</td></tr>
                        <tr style={{ backgroundColor: "#e0f7fa" }}>
                            <td style={{ ...styles.td, fontWeight: "bold" }}>Net Outstanding</td>
                            <td style={{ ...styles.tdRight, fontWeight: "bold" }}>
                                {(parseFloat(data?.prev_balance || 0) + parseFloat(data?.total_amount || 0)).toFixed(2)}
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            {/* Signature Area */}
            <table style={{ width: "100%", marginTop: "80px", textAlign: "center", fontSize: "12px" }}>
                <tbody>
                    <tr>
                        <td style={styles.sigCell}><div style={styles.sigLine}>Authorized By</div></td>
                        <td style={styles.sigCell}><div style={styles.sigLine}>Delivered By</div></td>
                        <td style={styles.sigCell}><div style={styles.sigLine}>Received By</div></td>
                    </tr>
                </tbody>
            </table>
        </div>
    );
};

const InfoLine = ({ label, value }) => (
    <div style={{ marginBottom: "6px" }}>
        <span style={{ fontWeight: "bold", width: "110px", display: "inline-block" }}>{label}:</span>
        <span style={{ borderBottom: "1px dotted #666", paddingBottom: "1px", minWidth: "150px", display: "inline-block" }}>{value || ""}</span>
    </div>
);

const styles = {
    th: { border: "1px solid #000", padding: "6px" },
    td: { border: "1px solid #000", padding: "5px" },
    tdCenter: { border: "1px solid #000", padding: "5px", textAlign: "center" },
    tdRight: { border: "1px solid #000", padding: "5px", textAlign: "right" },
    sigCell: { width: "33.33%", padding: "0 20px" },
    sigLine: { borderTop: "1px solid #000", paddingTop: "5px", fontWeight: "bold" }
};

export default SalePurchaseInvoice;