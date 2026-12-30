import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

/**
 * Tạo địa chỉ xem trước cho iframe. Đây là nơi duy nhất bỏ qua bộ lọc của Angular:
 * địa chỉ luôn là blob tạo tại trình duyệt và bị ép kiểu application/pdf.
 * Nơi gọi phải thu hồi objectUrl bằng URL.revokeObjectURL.
 */
export function pdfPreviewUrl(
    sanitizer: DomSanitizer,
    blob: Blob,
): { objectUrl: string; safeUrl: SafeResourceUrl } {
    const objectUrl = URL.createObjectURL(blob.slice(0, blob.size, 'application/pdf'));
    return { objectUrl, safeUrl: sanitizer.bypassSecurityTrustResourceUrl(objectUrl) };
}
