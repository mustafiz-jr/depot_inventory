import axios from "axios";
import Swal from "sweetalert2";

export const downloadPurchasePdf = async (id) => {
    const element = document.getElementById("invoice-content");
    if (!element) return Swal.fire("Error", "Invoice content not found!", "error");

    const htmlContent = `
        <!DOCTYPE html>
        <html>
            <head>
                <meta charset="UTF-8">
                <script src="https://cdn.tailwindcss.com"></script>
                <style>
                    body { font-family: 'Arial', sans-serif; -webkit-print-color-adjust: exact; }
                    @page { size: A4; margin: 0; }
                    .print-bg-teal { background-color: #0f766e !important; }
                </style>
            </head>
            <body>
                ${element.outerHTML}
            </body>
        </html>
    `;

    Swal.fire({
        title: 'Generating PDF...',
        didOpen: () => { Swal.showLoading(); }
    });

    try {
        const res = await axios.post(
            `/api/purchase-invoice/${id}/pdf`,
            { html: htmlContent },
            {
                responseType: "blob",
                headers: { 'Accept': 'application/pdf' }
            }
        );

        const blob = new Blob([res.data], { type: 'application/pdf' });
        const url = window.URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = `Purchase-Invoice-${id}.pdf`;
        document.body.appendChild(link);
        link.click();

        setTimeout(() => {
            window.URL.revokeObjectURL(url);
            link.remove();
        }, 100);

        Swal.close();
    } catch (error) {
        console.error("PDF Download Error:", error);
        Swal.fire("Error", "Could not generate PDF. Please try again.", "error");
    }
};