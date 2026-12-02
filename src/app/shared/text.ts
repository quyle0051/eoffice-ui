/** Bỏ dấu tiếng Việt và chuyển về chữ thường, để tìm kiếm "nguyen" ra được "Nguyễn". */
export function normalizeText(value: string | null | undefined): string {
    return (value ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase();
}
