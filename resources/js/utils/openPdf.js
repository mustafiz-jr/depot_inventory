import axios from "axios";
import SweetAlert from "../components/form/SweetAlert";

/**
 * Fetch a Sanctum-authenticated PDF endpoint via axios (always sends session
 * cookie, XSRF token, X-Requested-With, and same-origin Referer) and render
 * the PDF blob cleanly in a new tab.
 *
 * Prevents browser `window.open(..., "noopener")` from dropping Referer headers
 * (which causes Sanctum's stateful middleware to redirect to /login -> Dashboard)
 * and surfaces real backend errors (403/422/500) in SweetAlert.
 */
export async function openPdfInNewTab(url, { isBn = false, title = "Report", openSyncPlaceholder = true } = {}) {
    let popup = null;
    if (openSyncPlaceholder) {
        popup = window.open("", "_blank");
        if (popup) {
            try {
                popup.document.title = isBn ? "রিপোর্ট লোড হচ্ছে..." : `Loading ${title}...`;
                popup.document.body.innerHTML =
                    '<div style="font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#e8eff4;color:#1e293b;font-size:15px;font-weight:600;">' +
                    (isBn ? "PDF রিপোর্ট তৈরি হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন..." : "Generating PDF report, please wait...") +
                    "</div>";
            } catch (_) {
                // ignore
            }
        }
    }

    try {
        const res = await axios.get(url, {
            responseType: "blob",
            withCredentials: true,
            headers: {
                "X-Requested-With": "XMLHttpRequest",
                Accept: "application/pdf, application/json",
            },
        });

        const contentType = String(res.headers?.["content-type"] || "").toLowerCase();
        if (!contentType.includes("application/pdf")) {
            let message = isBn
                ? "সার্ভার থেকে বৈধ PDF পাওয়া যায়নি।"
                : "Server did not return a valid PDF report.";
            try {
                const text = await res.data.text();
                const parsed = JSON.parse(text);
                message = parsed.message || parsed.error || message;
            } catch (_) {
                // non-JSON body
            }
            if (popup && !popup.closed) popup.close();
            SweetAlert.error(isBn ? "রিপোর্ট ব্যর্থ" : "Report Failed", message);
            return false;
        }

        const blob = new Blob([res.data], { type: "application/pdf" });
        const blobUrl = window.URL.createObjectURL(blob);

        if (popup && !popup.closed) {
            popup.location.replace(blobUrl);
            try {
                popup.opener = null;
            } catch (_) {
                // ignore
            }
        } else {
            const opened = window.open(blobUrl, "_blank");
            if (!opened) {
                // Popup blocker fallback: trigger inline download
                const a = document.createElement("a");
                a.href = blobUrl;
                a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "report"}.pdf`;
                document.body.appendChild(a);
                a.click();
                a.remove();
            }
        }

        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 120000);
        return true;
    } catch (error) {
        if (popup && !popup.closed) popup.close();

        let message = isBn
            ? "PDF রিপোর্ট লোড করতে সমস্যা হয়েছে।"
            : "Failed to load PDF report.";
        const status = error?.response?.status;
        const data = error?.response?.data;

        if (data instanceof Blob) {
            try {
                const text = await data.text();
                const parsed = JSON.parse(text);
                message = parsed.message || parsed.error || message;
            } catch (_) {
                // non-JSON blob error
            }
        } else if (data?.message || data?.error) {
            message = data.message || data.error;
        } else if (error?.message) {
            message = error.message;
        }

        SweetAlert.error(
            isBn
                ? `রিপোর্ট ব্যর্থ${status ? ` (${status})` : ""}`
                : `Report Failed${status ? ` (${status})` : ""}`,
            message
        );
        return false;
    }
}
