import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";

const MySwal = withReactContent(Swal);

const isBn = () => {
    try {
        return localStorage.getItem("torvexpos_lang") === "bn";
    } catch (_) {
        return false;
    }
};

const isDarkMode = () => {
    try {
        return (
            document.documentElement.classList.contains("dark") ||
            document.body.classList.contains("dark") ||
            document.documentElement.getAttribute("data-theme") === "dark" ||
            document.body.getAttribute("data-theme") === "dark"
        );
    } catch (_) {
        return false;
    }
};

const BN_ALERT_MAP = {
    "are you sure?": "আপনি কি নিশ্চিত?",
    "confirm?": "নিশ্চিত করবেন?",
    confirm: "নিশ্চিত করুন",
    "confirm return": "রিটার্ন নিশ্চিত করুন",
    "confirm sales return": "সেলস রিটার্ন নিশ্চিত করুন",
    "update sales return": "সেলস রিটার্ন আপডেট করুন",
    "update return?": "রিটার্ন আপডেট করবেন?",
    "unsaved changes": "অসংরক্ষিত পরিবর্তন",
    "verify password": "পাসওয়ার্ড যাচাই করুন",
    "enter password": "পাসওয়ার্ড দিন",
    "super admin password": "সুপার অ্যাডমিন পাসওয়ার্ড দিন",
    "access denied": "প্রবেশাধিকার নেই",
    error: "ত্রুটি!",
    "error!": "ত্রুটি!",
    success: "সফল!",
    "success!": "সফল!",
    warning: "সতর্কতা",
    info: "তথ্য",
    validation: "যাচাইকরণ ত্রুটি",
    "validation error": "যাচাইকরণ ত্রুটি",
    duplicate: "ইতিমধ্যে যুক্ত আছে",
    "empty cart": "কার্ট খালি",
    "over quantity": "পরিমাণ বেশি",
    "stock limit": "স্টক সীমা অতিক্রম",
    "delete failed": "মুছে ফেলা ব্যর্থ",
    "cannot delete": "মুছে ফেলা যাবে না",
    "cannot edit": "এডিট করা যাবে না",
    "export failed": "এক্সপোর্ট ব্যর্থ",
    "login failed": "লগইন ব্যর্থ",
    "yes, proceed": "হ্যাঁ, এগিয়ে যান",
    "yes, delete it": "হ্যাঁ, মুছে ফেলুন",
    cancel: "বাতিল",
    ok: "ঠিক আছে",
    "password mismatched!": "পাসওয়ার্ড মেলেনি!",
    "password verification failed.": "পাসওয়ার্ড যাচাই ব্যর্থ হয়েছে।",
    "something went wrong.": "কোনো একটি সমস্যা হয়েছে।",
    "something went wrong during saving.": "সংরক্ষণের সময় একটি সমস্যা হয়েছে।",
    "failed.": "ব্যর্থ হয়েছে।",
    "transaction posted successfully!": "লেনদেন সফলভাবে সম্পন্ন হয়েছে!",
    "user record purged.": "ব্যবহারকারীর তথ্য মুছে ফেলা হয়েছে।",
    "user modified successfully.": "ব্যবহারকারীর তথ্য সফলভাবে আপডেট হয়েছে।",
    "user registered successfully.": "নতুন ব্যবহারকারী সফলভাবে তৈরি হয়েছে।",
    "role has been deleted.": "রোল সফলভাবে মুছে ফেলা হয়েছে।",
    "security role modified successfully.": "রোল সফলভাবে আপডেট হয়েছে।",
    "new role definition completed.": "নতুন রোল সফলভাবে তৈরি হয়েছে।",
    "depot updated successfully.": "ডিপো সফলভাবে আপডেট হয়েছে।",
    "new depot registered successfully.": "নতুন ডিপো সফলভাবে নিবন্ধিত হয়েছে।",
    "excel file downloaded successfully.":
        "এক্সেল ফাইল সফলভাবে ডাউনলোড হয়েছে।",
    "return saved.": "রিটার্ন সফলভাবে সংরক্ষিত হয়েছে।",
    "return updated.": "রিটার্ন সফলভাবে আপডেট হয়েছে।",
    "sales return processed.": "সেলস রিটার্ন সম্পন্ন হয়েছে।",
    "sales return updated.": "সেলস রিটার্ন আপডেট হয়েছে।",
    "role permissions saved successfully.":
        "রোল পারমিশন সফলভাবে সংরক্ষিত হয়েছে।",
    "depot permissions saved successfully.":
        "ডিপো পারমিশন সফলভাবে সংরক্ষিত হয়েছে।",
    "schedule removed.": "শিডিউল বাতিল করা হয়েছে।",
    "deactivation scheduled successfully.":
        "বন্ধের সময় সফলভাবে নির্ধারিত হয়েছে।",
    "please select a product first.":
        "অনুগ্রহ করে প্রথমে একটি প্রোডাক্ট নির্বাচন করুন।",
    "enter a valid return quantity.": "সঠিক রিটার্ন পরিমাণ লিখুন।",
    "enter a valid unit price.": "সঠিক একক মূল্য লিখুন।",
    "please select an approver.": "অনুগ্রহ করে অনুমোদনকারী নির্বাচন করুন।",
    "please add at least one product to return.":
        "রিটার্নের জন্য কমপক্ষে একটি প্রোডাক্ট যোগ করুন।",
    "please enter valid quantity.": "সঠিক পরিমাণ লিখুন।",
    "exceeds available stock.": "মজুদ স্টকের চেয়ে বেশি।",
    "add items first.": "প্রথমে আইটেম যোগ করুন।",
    "process this return?": "এই রিটার্নটি সম্পন্ন করবেন?",
    "update this purchase return?": "এই পারচেজ রিটার্নটি আপডেট করবেন?",
    "you have unsaved return data. are you sure you want to leave?":
        "অসংরক্ষিত তথ্য রয়েছে। আপনি কি নিশ্চিতভাবে ফিরে যেতে চান?",
    "any unsaved changes will be lost. do you want to leave?":
        "অসংরক্ষিত পরিবর্তনগুলো হারিয়ে যাবে। আপনি কি ফিরে যেতে চান?",
    "please enter your account password to proceed.":
        "এগিয়ে যেতে আপনার অ্যাকাউন্টের পাসওয়ার্ড দিন।",
    "please enter your password to access this section.":
        "এই অংশে প্রবেশ করতে আপনার পাসওয়ার্ড দিন।",
    "you do not have permission to export data.":
        "ডেটা এক্সপোর্ট করার অনুমতি আপনার নেই।",
    "you do not have permission to import data.":
        "ডেটা ইমপোর্ট করার অনুমতি আপনার নেই।",
    "failed to load depot data": "ডিপো তথ্য লোড করা যায়নি।",
    "failed to load roles.": "রোল তালিকা লোড করা যায়নি।",
    "failed to load role permissions.": "রোল পারমিশন লোড করা যায়নি।",
    "failed to save role permissions.": "রোল পারমিশন সংরক্ষণ করা যায়নি।",
    "failed to load depot permissions.": "ডিপো পারমিশন লোড করা যায়নি।",
    "failed to save depot permissions.": "ডিপো পারমিশন সংরক্ষণ করা যায়নি।",
    "failed to delete role.": "রোল মুছে ফেলা যায়নি।",
    "failed to toggle status.": "স্ট্যাটাস পরিবর্তন করা যায়নি।",
    "failed to update schedule.": "শিডিউল আপডেট করা যায়নি।",
    "failed to load sales data.": "বিক্রয় তথ্য লোড করা যায়নি।",
    "failed to load sales return data.": "সেলস রিটার্ন তথ্য লোড করা যায়নি।",
    "could not load user data.": "ব্যবহারকারীর তথ্য লোড করা যায়নি।",
    "could not load role data.": "রোলের তথ্য লোড করা যায়নি।",
    "failed to retrieve depot details.": "ডিপোর বিস্তারিত লোড করা যায়নি।",
    "you are not authorized to manage users.":
        "ব্যবহারকারী পরিচালনার অনুমতি আপনার নেই।",
};

const tr = (value) => {
    if (typeof value !== "string" || !isBn()) return value;
    const key = value.trim().toLowerCase();
    return BN_ALERT_MAP[key] || value;
};

const getBaseOptions = () => {
    const dark = isDarkMode();

    return {
        width: "min(390px, calc(100vw - 24px))",
        padding: "1.25rem 1.1rem",
        background: dark
            ? "var(--neu-surface, var(--bg-card, #0f172a))"
            : "var(--neu-surface, var(--bg-card, #ffffff))",
        color: dark
            ? "var(--text-primary, #f1f5f9)"
            : "var(--text-primary, #0f172a)",
        confirmButtonColor: "var(--primary, #2563eb)",
        cancelButtonColor: "var(--danger, #dc2626)",
        buttonsStyling: true,
        animation: false,
        showClass: {
            popup: "",
            backdrop: "",
            icon: "",
        },
        hideClass: {
            popup: "",
            backdrop: "",
            icon: "",
        },
        backdrop: dark ? "rgba(2, 8, 15, 0.55)" : "rgba(15, 23, 42, 0.28)",
        customClass: {
            popup: "neu-swal-popup !rounded-[22px] !font-sans !max-h-[90vh] !overflow-y-auto !opacity-100 !backdrop-blur-none",
            title: "neu-swal-title !text-sm sm:!text-base lg:!text-lg !font-bold !text-[var(--text-primary)] !pt-1 !pb-0 !opacity-100",
            htmlContainer:
                "neu-swal-body !text-xs sm:!text-[13px] lg:!text-sm !text-[var(--text-secondary)] !mt-2 !mb-3.5 !overflow-x-hidden !opacity-100",
            actions: "!gap-2.5 !mt-3 !flex-wrap !opacity-100",
            confirmButton:
                "neu-swal-btn neu-swal-confirm !rounded-xl !px-4 sm:!px-5 !py-2 !min-h-[38px] !text-xs sm:!text-[13px] !font-semibold !m-0 !opacity-100",
            cancelButton:
                "neu-swal-btn neu-swal-cancel !rounded-xl !px-4 sm:!px-5 !py-2 !min-h-[38px] !text-xs sm:!text-[13px] !font-semibold !m-0 !opacity-100",
            input: "neu-swal-input !h-10 !text-sm !rounded-xl !text-[var(--text-primary)] !mx-0 !my-2 !px-3 !w-full !opacity-100",
        },
        didOpen: (popup) => {
            // CSS ওভাররাইড বা ট্রান্সপারেন্সি/ঝাপসা ভাব আটকাতে সলিড স্টাইল ফোর্স
            // এবং SweetAlert2-এর close animationend/transitionend হ্যাং আটকাতে animation/transition বন্ধ
            popup.style.opacity = "1";
            popup.style.filter = "none";
            popup.style.backdropFilter = "none";
            popup.style.webkitBackdropFilter = "none";
            popup.style.animation = "none";
            popup.style.transition = "none";
            popup.style.backgroundColor = dark
                ? "var(--neu-surface, var(--bg-card, #0f172a))"
                : "var(--neu-surface, var(--bg-card, #ffffff))";

            const icon = popup.querySelector(".swal2-icon");
            if (icon) {
                icon.style.opacity = "1";
                icon.style.filter = "none";
            }
            const title = popup.querySelector(".swal2-title");
            if (title) title.style.opacity = "1";
            const body = popup.querySelector(".swal2-html-container");
            if (body) body.style.opacity = "1";
            const buttons = popup.querySelectorAll(".swal2-actions button");
            buttons.forEach((btn) => {
                btn.style.opacity = "1";
                btn.style.filter = "none";
            });
        },
    };
};

const SweetAlert = {
    confirm: async (title, text, confirmButtonText) => {
        const bn = isBn();
        return MySwal.fire({
            ...getBaseOptions(),
            title: tr(title) || (bn ? "আপনি কি নিশ্চিত?" : "Are you sure?"),
            text:
                tr(text) ||
                (bn
                    ? "এই পরিবর্তনটি আর ফিরিয়ে নেওয়া যাবে না!"
                    : "You won't be able to revert this!"),
            icon: "warning",
            iconColor: "var(--warning, #d97706)",
            showCancelButton: true,
            confirmButtonText:
                tr(confirmButtonText) ||
                (bn ? "হ্যাঁ, এগিয়ে যান" : "Yes, Proceed"),
            cancelButtonText: bn ? "বাতিল" : "Cancel",
        });
    },

    success: (title, text) => {
        const bn = isBn();
        MySwal.fire({
            ...getBaseOptions(),
            title: tr(title) || (bn ? "সফল!" : "Success!"),
            text:
                tr(text) ||
                (bn
                    ? "কাজটি সফলভাবে সম্পন্ন হয়েছে।"
                    : "Operation completed successfully."),
            icon: "success",
            iconColor: "var(--success, #16a34a)",
            timer: 2200,
            showConfirmButton: false,
        });
    },

    error: (title, text) => {
        const bn = isBn();
        MySwal.fire({
            ...getBaseOptions(),
            title: tr(title) || (bn ? "ত্রুটি!" : "Error!"),
            text:
                tr(text) ||
                (bn ? "কোনো একটি সমস্যা হয়েছে।" : "Something went wrong."),
            icon: "error",
            iconColor: "var(--danger, #dc2626)",
            confirmButtonColor: "var(--danger, #dc2626)",
            confirmButtonText: bn ? "ঠিক আছে" : "OK",
            allowOutsideClick: true,
            allowEscapeKey: true,
            returnFocus: false,
        });
    },

    info: (title, text) => {
        const bn = isBn();
        MySwal.fire({
            ...getBaseOptions(),
            title: tr(title) || (bn ? "তথ্য" : "Info"),
            text: tr(text),
            icon: "info",
            iconColor: "var(--primary, #2563eb)",
            confirmButtonText: bn ? "ঠিক আছে" : "OK",
        });
    },

    warning: (title, text) => {
        const bn = isBn();
        MySwal.fire({
            ...getBaseOptions(),
            title: tr(title) || (bn ? "সতর্কতা" : "Warning"),
            text: tr(text),
            icon: "warning",
            iconColor: "var(--warning, #d97706)",
            confirmButtonText: bn ? "ঠিক আছে" : "OK",
        });
    },

    toast: (title, icon = "success") => {
        const dark = isDarkMode();
        const Toast = MySwal.mixin({
            toast: true,
            backdrop: false,
            position: "top-end",
            showConfirmButton: false,
            timer: 2200,
            timerProgressBar: true,
            background: dark
                ? "var(--neu-surface, var(--bg-card, #0f172a))"
                : "var(--neu-surface, var(--bg-card, #ffffff))",
            color: dark
                ? "var(--text-primary, #f1f5f9)"
                : "var(--text-primary, #0f172a)",
            iconColor:
                icon === "error"
                    ? "var(--danger, #dc2626)"
                    : icon === "warning"
                      ? "var(--warning, #d97706)"
                      : icon === "info"
                        ? "var(--primary, #2563eb)"
                        : "var(--success, #16a34a)",
            customClass: {
                container:
                    "neu-swal-toast-container !bg-transparent !shadow-none !backdrop-blur-none",
                popup: "neu-swal-toast dr-toast-glide !rounded-2xl !py-2.5 !px-3.5 !opacity-100 !backdrop-blur-none",
                title: "!text-xs !font-semibold !text-[var(--text-primary)] !opacity-100",
            },
            didOpen: (toast) => {
                toast.style.opacity = "1";
                toast.style.filter = "none";
                if (toast.parentElement) {
                    toast.parentElement.style.background = "transparent";
                    toast.parentElement.style.backdropFilter = "none";
                    toast.parentElement.style.webkitBackdropFilter = "none";
                    toast.parentElement.style.boxShadow = "none";
                }
                toast.addEventListener("mouseenter", Swal.stopTimer);
                toast.addEventListener("mouseleave", Swal.resumeTimer);
            },
        });
        Toast.fire({
            icon,
            title: tr(title),
        });
    },

    passwordPrompt: async (title, text) => {
        const bn = isBn();
        const { value: password } = await MySwal.fire({
            ...getBaseOptions(),
            title: tr(title) || (bn ? "পাসওয়ার্ড দিন" : "Enter Password"),
            text:
                tr(text) ||
                (bn
                    ? "এই অংশে প্রবেশ করতে আপনার পাসওয়ার্ড দিন।"
                    : "Please enter your password to access this section."),
            input: "password",
            inputPlaceholder: bn
                ? "আপনার পাসওয়ার্ড লিখুন"
                : "Enter your password",
            showCancelButton: true,
            confirmButtonText: bn ? "নিশ্চিত করুন" : "OK",
            cancelButtonText: bn ? "বাতিল" : "Cancel",
            inputAttributes: {
                autocapitalize: "off",
                autocomplete: "current-password",
            },
        });
        return password;
    },

    fire: (options = {}) => {
        const bn = isBn();
        const base = getBaseOptions();
        const mergedDidOpen = (popup) => {
            if (typeof base.didOpen === "function") base.didOpen(popup);
            if (typeof options.didOpen === "function") options.didOpen(popup);
        };
        return MySwal.fire({
            ...base,
            icon: "warning",
            iconColor: "var(--warning, #d97706)",
            showCancelButton: true,
            ...options,
            didOpen: mergedDidOpen,
            title: tr(options.title),
            text: tr(options.text),
            confirmButtonText:
                tr(options.confirmButtonText) ||
                (bn ? "হ্যাঁ, এগিয়ে যান" : "Yes, Proceed"),
            cancelButtonText:
                tr(options.cancelButtonText) || (bn ? "বাতিল" : "Cancel"),
            customClass: {
                ...base.customClass,
                ...(options.customClass || {}),
            },
        });
    },
};

export default SweetAlert;
