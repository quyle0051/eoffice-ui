/** Giới hạn một tệp tải lên (NFR-05), trùng với spring.servlet.multipart.max-file-size. */
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

/** Tệp đang chọn trong ô input; tệp vượt giới hạn bị bỏ chọn và báo cho người dùng. */
export function pickUploadFile(input: HTMLInputElement): File | null {
    const file = input.files?.[0] ?? null;
    if (file && file.size > MAX_UPLOAD_BYTES) {
        input.value = '';
        alert(`Tệp "${file.name}" vượt quá 50 MB. Hãy chọn tệp nhỏ hơn.`);
        return null;
    }
    return file;
}
