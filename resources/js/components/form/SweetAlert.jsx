import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const MySwal = withReactContent(Swal);

const isBn = () => localStorage.getItem('torvexpos_lang') === 'bn';

const getBaseOptions = () => ({
    width: 'min(360px, 94vw)',
    padding: '1rem',
    background: 'var(--bg-card)',
    color: 'var(--text-primary)',
    confirmButtonColor: 'var(--primary)',
    cancelButtonColor: 'var(--danger)',
    buttonsStyling: true,
    customClass: {
        popup: '!rounded-md !border !border-[var(--border)] !shadow-lg !font-sans',
        title: '!text-sm sm:!text-base lg:!text-lg !font-semibold !text-[var(--text-primary)] !pt-1 !pb-0',
        htmlContainer: '!text-xs sm:!text-[13px] lg:!text-sm !text-[var(--text-secondary)] !mt-1.5 !mb-3',
        actions: '!gap-2 !mt-2',
        confirmButton: '!rounded !px-3.5 sm:!px-4 !py-1.5 !text-xs sm:!text-[13px] !font-semibold !shadow-none !m-0 !transition-all !duration-150 hover:!brightness-90 hover:!-translate-y-[1px] active:!scale-95',
        cancelButton: '!rounded !px-3.5 sm:!px-4 !py-1.5 !text-xs sm:!text-[13px] !font-semibold !shadow-none !m-0 !transition-all !duration-150 hover:!brightness-90 hover:!-translate-y-[1px] active:!scale-95',
        input: '!h-9 !text-xs sm:!text-sm !rounded !border !border-[var(--border)] !bg-[var(--bg-subtle)] !text-[var(--text-primary)] !mx-0 !my-2 !px-2.5 !shadow-none',
    },
});

const SweetAlert = {
    confirm: async (title, text, confirmButtonText) => {
        const bn = isBn();
        return MySwal.fire({
            ...getBaseOptions(),
            title: title || (bn ? 'আপনি কি নিশ্চিত?' : 'Are you sure?'),
            text: text || (bn ? 'এই পরিবর্তনটি আর ফিরিয়ে নেওয়া যাবে না!' : "You won't be able to revert this!"),
            icon: 'warning',
            iconColor: 'var(--warning)',
            showCancelButton: true,
            confirmButtonText: confirmButtonText || (bn ? 'হ্যাঁ, এগিয়ে যান' : 'Yes, Proceed'),
            cancelButtonText: bn ? 'বাতিল' : 'Cancel',
        });
    },

    success: (title, text) => {
        const bn = isBn();
        MySwal.fire({
            ...getBaseOptions(),
            title: title || (bn ? 'সফল!' : 'Success!'),
            text: text || (bn ? 'কাজটি সফলভাবে সম্পন্ন হয়েছে।' : 'Operation completed successfully.'),
            icon: 'success',
            iconColor: 'var(--success)',
            timer: 2200,
            showConfirmButton: false,
        });
    },

    error: (title, text) => {
        const bn = isBn();
        MySwal.fire({
            ...getBaseOptions(),
            title: title || (bn ? 'ত্রুটি!' : 'Error!'),
            text: text || (bn ? 'কোনো একটি সমস্যা হয়েছে।' : 'Something went wrong.'),
            icon: 'error',
            iconColor: 'var(--danger)',
            confirmButtonColor: 'var(--danger)',
            confirmButtonText: bn ? 'ঠিক আছে' : 'OK',
        });
    },

    info: (title, text) => {
        const bn = isBn();
        MySwal.fire({
            ...getBaseOptions(),
            title: title || (bn ? 'তথ্য' : 'Info'),
            text: text,
            icon: 'info',
            iconColor: 'var(--primary)',
            confirmButtonText: bn ? 'ঠিক আছে' : 'OK',
        });
    },

    warning: (title, text) => {
        const bn = isBn();
        MySwal.fire({
            ...getBaseOptions(),
            title: title || (bn ? 'সতর্কতা' : 'Warning'),
            text: text,
            icon: 'warning',
            iconColor: 'var(--warning)',
            confirmButtonText: bn ? 'ঠিক আছে' : 'OK',
        });
    },

    toast: (title, icon = 'success') => {
        const Toast = MySwal.mixin({
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 2200,
            timerProgressBar: true,
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            iconColor:
                icon === 'error'
                    ? 'var(--danger)'
                    : icon === 'warning'
                        ? 'var(--warning)'
                        : icon === 'info'
                            ? 'var(--primary)'
                            : 'var(--success)',
            customClass: {
                popup: '!rounded-md !border !border-[var(--border)] !shadow-md !py-2 !px-3',
                title: '!text-xs !font-medium !text-[var(--text-primary)]',
            },
            didOpen: (toast) => {
                toast.addEventListener('mouseenter', Swal.stopTimer);
                toast.addEventListener('mouseleave', Swal.resumeTimer);
            },
        });
        Toast.fire({
            icon,
            title,
        });
    },

    passwordPrompt: async (title, text) => {
        const bn = isBn();
        const { value: password } = await MySwal.fire({
            ...getBaseOptions(),
            title: title || (bn ? 'পাসওয়ার্ড দিন' : 'Enter Password'),
            text: text || (bn ? 'এই অংশে প্রবেশ করতে আপনার পাসওয়ার্ড দিন।' : 'Please enter your password to access this section.'),
            input: 'password',
            inputPlaceholder: bn ? 'আপনার পাসওয়ার্ড লিখুন' : 'Enter your password',
            showCancelButton: true,
            confirmButtonText: bn ? 'নিশ্চিত করুন' : 'OK',
            cancelButtonText: bn ? 'বাতিল' : 'Cancel',
            inputAttributes: {
                autocapitalize: 'off',
                autocomplete: 'current-password',
            },
        });
        return password;
    },

    fire: (options = {}) => {
        const bn = isBn();
        const base = getBaseOptions();
        return MySwal.fire({
            ...base,
            icon: 'warning',
            iconColor: 'var(--warning)',
            showCancelButton: true,
            confirmButtonText: bn ? 'হ্যাঁ, এগিয়ে যান' : 'Yes, Proceed',
            cancelButtonText: bn ? 'বাতিল' : 'Cancel',
            ...options,
            customClass: {
                ...base.customClass,
                ...(options.customClass || {}),
            },
        });
    },
};

export default SweetAlert;