import { describe, expect, it } from 'vitest';
import { directiveNotesFromTrace } from './directive-notes';

describe('directiveNotesFromTrace', () => {
    it('keeps leader opinions without dates, names, routes or workflow messages', () => {
        const trace = '[11/12/2026 10:00 - Văn thư A -> B]: Kính trình.\n'
            + '[11/12/2026 10:01 - Chánh VP B -> GĐ C]: Đề nghị xem xét.\n'
            + '[11/12/2026 10:02 - Giám đốc C bút phê]: Cho Phòng A xử lý.\nBáo cáo trước thứ Sáu.\n'
            + '[11/12/2026 10:03 - Văn thư A phân phối cho [Phòng A]]: Giao việc.';
        expect(directiveNotesFromTrace(trace)).toBe('Chánh văn phòng: Đề nghị xem xét.\n\nGiám đốc: Cho Phòng A xử lý.\nBáo cáo trước thứ Sáu.');
    });
    it('preserves manually entered text', () => {
        expect(directiveNotesFromTrace('Giám đốc: Cho Phòng A xử lý.')).toBe('Giám đốc: Cho Phòng A xử lý.');
    });
    it('does not display assignment or completion events as opinions', () => {
        expect(directiveNotesFromTrace('[11/12/2026 10:03 - Văn thư A phân phối giao việc]: Chủ trì: B')).toBe('');
        expect(directiveNotesFromTrace(null)).toBe('');
    });
});
