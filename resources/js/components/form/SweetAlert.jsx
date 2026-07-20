import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const MySwal = withReactContent(Swal);

const colors = {
    primary: '#567c8d',
    primaryDark: '#2F4156',
    success: '#22C55E',
    warning: '#F59E0B',
    danger: '#EF4444',
    info: '#C8D9E6',
    bgCard: '#FFFFFF'
};

const SweetAlert = {

    confirm: async (title, text, confirmButtonText = 'Yes, Proceed') => {
        return MySwal.fire({
            title: title || 'Are you sure?',
            text: text || "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: colors.primary,
            cancelButtonColor: colors.danger,
            confirmButtonText: confirmButtonText,
            background: colors.bgCard,
            color: colors.primaryDark,
            iconColor: colors.warning,
            customClass: {
                popup: 'rounded-lg border-2 border-[var(--border)] font-[Poppins,sans-serif]',
                title: 'font-black text-lg text-[var(--primary-dark)]',
                confirmButton: 'px-6 py-2 font-bold text-xs ',
                cancelButton: 'px-6 py-2 font-bold text-xs '
            }
        });
    },

    success: (title, text) => {
        MySwal.fire({
            title: title || 'Success!',
            text: text || 'Operation completed successfully.',
            icon: 'success',
            iconColor: colors.primary,
            timer: 2500,
            showConfirmButton: false,
            background: colors.bgCard,
            color: colors.primaryDark,
            customClass: {
                popup: 'rounded-xl border-b-4 border-[var(--success)] font-[Poppins,sans-serif]',
                title: 'font-bold '
            }
        });
    },

    error: (title, text) => {
        MySwal.fire({
            title: title || 'Error!',
            text: text || 'Something went wrong.',
            icon: 'error',
            iconColor: colors.danger,
            confirmButtonColor: colors.danger,
            background: colors.bgCard,
            color: colors.primaryDark,
            customClass: {
                popup: 'rounded-xl border-b-4 border-[var(--danger)] font-[Poppins,sans-serif]',
                title: 'font-bold '
            }
        });
    },

    info: (title, text) => {
        MySwal.fire({
            title: title,
            text: text,
            icon: 'info',
            iconColor: colors.info,
            confirmButtonColor: colors.primary,
            background: colors.bgCard,
            color: colors.primaryDark
        });
    },

    toast: (title, icon = 'success') => {
        const Toast = MySwal.mixin({
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 2000,
            timerProgressBar: true,
            iconColor: colors.primaryDark,
            background: '#c8d9e6',
            color: colors.primaryDark,
            didOpen: (toast) => {
                toast.addEventListener('mouseenter', Swal.stopTimer);
                toast.addEventListener('mouseleave', Swal.resumeTimer);
            }
        });
        Toast.fire({
            icon: icon,
            title: title
        });
    },

    passwordPrompt: async (title = 'Enter Password', text = 'Please enter your password to access this section.') => {
        const { value: password } = await MySwal.fire({
            title: title,
            text: text,
            input: 'password',
            inputPlaceholder: 'Enter your password',
            showCancelButton: true,
            confirmButtonColor: colors.primary,
            cancelButtonColor: colors.danger,
            confirmButtonText: 'OK',
            background: colors.bgCard,
            color: colors.primaryDark,
            inputAttributes: {
                autocapitalize: 'off',
                autocomplete: 'current-password'
            },
            customClass: {
                popup: 'rounded-lg border-2 border-[var(--border)] font-[Poppins,sans-serif]',
                title: 'font-black text-lg text-[var(--primary-dark)]',
                confirmButton: 'px-6 py-2 font-bold text-xs',
                cancelButton: 'px-6 py-2 font-bold text-xs'
            }
        });
        return password;
    },

    fire: (options) => {
        const defaultOptions = {
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#567c8d',
            cancelButtonColor: colors.danger,
            confirmButtonText: 'Yes, Proceed',
            background: colors.bgCard,
            color: colors.primaryDark,
            iconColor: colors.warning,
            customClass: {
                popup: 'rounded-lg border-2 border-[var(--border)] font-[Poppins,sans-serif]',
                title: 'font-black text-lg text-[var(--primary-dark)]',
                confirmButton: 'px-6 py-2 font-bold text-xs',
                cancelButton: 'px-6 py-2 font-bold text-xs'
            }
        };

        let mergedCustomClass = { ...defaultOptions.customClass };
        if (options.customClass) {
            mergedCustomClass = { ...mergedCustomClass, ...options.customClass };
        }

        const mergedOptions = {
            ...defaultOptions,
            ...options,
            customClass: mergedCustomClass
        };

        return MySwal.fire(mergedOptions);
    }
};

export default SweetAlert;