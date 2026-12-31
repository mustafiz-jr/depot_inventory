export const escapeHtml = (value) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

export const sanitizePhone = (value) =>
    String(value ?? '').replace(/[^0-9+*#-]/g, '');

export const isSafeSlug = (value) =>
    typeof value === 'string' && /^[a-z0-9][a-z0-9_-]*$/.test(value);

export const isSafeInternalPath = (value) =>
    typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\');
