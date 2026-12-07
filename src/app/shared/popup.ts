/** Vị trí cho khung thả xuống (lịch, danh sách chọn) hiển thị nổi phía trên mọi thứ khác. */
export interface PopupPos {
    top: number | null;
    bottom: number | null;
    left: number;
    width: number;
    maxHeight: number;
}

/**
 * Tính vị trí khung thả xuống theo ô nhập (host).
 * Dùng position: fixed nên không bị cắt bởi hộp thoại có thanh cuộn.
 * Tự lật lên phía trên nếu phía dưới không đủ chỗ.
 */
export function popupPosition(host: HTMLElement, desiredHeight: number, minWidth = 0): PopupPos {
    const r = host.getBoundingClientRect();
    const margin = 8;
    const below = window.innerHeight - r.bottom - margin;
    const above = r.top - margin;
    const openUp = below < Math.min(desiredHeight, 240) && above > below;
    const room = openUp ? above : below;
    const maxHeight = Math.max(160, Math.min(desiredHeight, room));
    const width = Math.max(r.width, minWidth);
    const left = Math.max(margin, Math.min(r.left, window.innerWidth - width - margin));
    return {
        top: openUp ? null : r.bottom + 4,
        bottom: openUp ? window.innerHeight - r.top + 4 : null,
        left,
        width,
        maxHeight,
    };
}
