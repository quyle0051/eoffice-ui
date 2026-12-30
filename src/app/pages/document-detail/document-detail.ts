import { pdfPreviewUrl } from '../../shared/pdf-preview-url';
import { PaperDirective } from './paper-directive';
import { ReplyPicker } from '../../shared/reply-picker/reply-picker';
import { directiveNotesFromTrace } from '../../shared/directive-notes';
import { Component, computed, effect, inject, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, of, EMPTY, catchError, switchMap } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { IncomingDocumentResponse } from '../../services/incoming-document.service';
import { InternalDocumentResponse } from '../../services/internal-document.service';
import { OutgoingDocumentResponse, OutgoingDocumentService, OutgoingRecipientItem } from '../../services/outgoing-document.service';

type Kind = 'incoming' | 'outgoing' | 'internal';
type DocumentFields = IncomingDocumentResponse & Partial<Omit<InternalDocumentResponse, keyof IncomingDocumentResponse>>
    & Partial<Omit<OutgoingDocumentResponse, keyof IncomingDocumentResponse | keyof InternalDocumentResponse>>;
interface Member { id: number; name: string; department: string | null; position: string }
interface Activity {
    id: number; action: string; actor: string; actorId: number; recipient: string | null;
    recipientId: number | null; department: string | null; position: string; note: string; occurredAt: string;
}
interface Work { id: number; title: string; assignee: string; groupName: string; status: string; start: string; end: string }
interface Detail { document: Partial<DocumentFields> & {id: number; subject: string}; participants: Member[]; tasks: Work[]; history: Activity[] }

const names: Record<Kind, string> = { incoming: 'Văn bản đến', outgoing: 'Văn bản đi', internal: 'Văn bản nội bộ' };
const labels: Record<string, string> = {
    PAPER_DIRECTIVE: 'Ghi nhận bút phê giấy',
    NEW: 'Mới vào sổ', WAITING_OFFICE_CHIEF: 'Chờ Chánh văn phòng', WAITING_DIRECTOR: 'Chờ Giám đốc duyệt',
    APPROVED_WAITING_DISPATCH: 'Đã duyệt, chờ phân phối', DISPATCHED: 'Đã chuyển xử lý', COMPLETED: 'Đã hoàn thành',
    REGISTERED: 'Đã đăng ký', ISSUED: 'Đã ban hành', ARCHIVED: 'Đã lưu trữ', APPROVED: 'Bút phê',
    READ: 'Mở đọc lần đầu', DELIVERED: 'Chuyển đến người nhận', DELIVERY_SENT: 'Gửi văn bản', DELIVERY_RECEIVED: 'Xác nhận đã nhận',
    DELIVERY_FAILED: 'Gửi thất bại', SENT: 'Đã gửi', RECEIVED: 'Đã nhận', FAILED: 'Gửi thất bại', PENDING: 'Chờ gửi',
    TRUC_LIEN_THONG: 'Trục liên thông', EMAIL: 'Email công vụ', BUU_DIEN: 'Bưu điện', TRUC_TIEP: 'Trực tiếp',
    IN_PROGRESS: 'Đang xử lý', OVERDUE: 'Quá hạn',
    CANCELLED: 'Đã hủy', CANCELED: 'Đã hủy', POSTPONED: 'Hoãn', PAUSED: 'Tạm hoãn', ON_HOLD: 'Tạm hoãn',
};

@Component({
    selector: 'app-document-detail', imports: [PaperDirective, ReplyPicker, RouterLink, DatePipe],
    templateUrl: './document-detail.html', styleUrl: './document-detail.css',
})
export class DocumentDetail {
    private readonly route = inject(ActivatedRoute);
    private readonly http = inject(HttpClient);
    private readonly sanitizer = inject(DomSanitizer);
    private readonly outgoing = inject(OutgoingDocumentService);
    protected readonly auth = inject(AuthService);
    readonly kind: Kind = this.route.snapshot.data['kind'];
    readonly title = names[this.kind];
    readonly list = '/documents/' + this.kind;
    readonly returnState = { documentSearch: history.state?.documentSearch };
    readonly returnToPicker = this.kind === 'incoming' && this.returnState.documentSearch?.path === '/tasks/new';
    readonly result = signal<Detail | null>(null);
    readonly directiveNotes = computed(() => {
        const data = this.result();
        if (!data) return '';
        const trace = directiveNotesFromTrace(data.document.traceHeaderList);
        if (trace) return trace;
        return data.history.filter(event => event.action === 'APPROVED' && event.note?.trim())
            .map(event => 'Giám đốc: ' + event.note.trim()).join('\n\n');
    });
    readonly error = signal('');
    readonly busy = signal(false);
    readonly attachment = computed(() => {
        const doc = this.result()?.document;
        return doc?.attachmentName ? '/api/' + this.kind + '-documents/' + doc.id + '/attachment' : null;
    });
    readonly preview = signal<SafeResourceUrl | null>(null);
    readonly previewMessage = signal('');
    readonly paper = viewChild(PaperDirective);
    readonly selectedUrl = signal('');
    readonly files = computed(() => {
        const doc = this.result()?.document;
        const original = this.attachment();
        const files = original && doc?.attachmentName
            ? [{url: original, name: doc.attachmentName, paper: false}] : [];
        const editor = this.paper();
        if (this.kind === 'incoming' && editor && editor.documentId() === doc?.id && editor.entries.hasValue()) {
            for (const item of editor.entries.value()) {
                files.push({url: editor.fileUrl(item.id), name: item.fileName, paper: true});
            }
        }
        return files.map(file => ({
            ...file, pdf: /\.pdf$/i.test(file.name), image: this.kind === 'incoming' && /\.(png|jpe?g)$/i.test(file.name),
        }));
    });
    readonly activeFile = computed(() => this.files().find(file => file.url === this.selectedUrl())
        ?? this.files().find(file => file.pdf || file.image));
    private readonly previewAttachment = computed(() => {
        const file = this.activeFile();
        return file?.pdf || file?.image ? file : null;
    });
    readonly readers = computed(() => {
        const data = this.result();
        if (!data) return [];
        const sent = new Map<number, Activity>();
        const read = new Map<number, Activity>();
        for (const event of data.history) {
            if (event.action === 'DELIVERED' && event.recipientId && !sent.has(event.recipientId)) sent.set(event.recipientId, event);
            if (event.action === 'READ' && !read.has(event.actorId)) read.set(event.actorId, event);
        }
        return data.participants.map(person => {
            const delivery = sent.get(person.id);
            const opened = read.get(person.id);
            return { ...person, sent: delivery?.occurredAt, sender: delivery?.actor,
                read: opened?.occurredAt ?? null };
        });
    });

    constructor() {
        effect(onCleanup => {
            const file = this.previewAttachment();
            const url = file?.url;
            this.preview.set(null);
            this.previewMessage.set(url ? 'Đang tải bản xem trước…' : '');
            if (!file || !url) return;

            let objectUrl: string | undefined;
            const request = this.http.get(url, { responseType: 'blob', withCredentials: true }).pipe(
                switchMap(async blob => {
                    if (file.image) return imagePreviewPdf(blob);
                    if (await blob.slice(0, 5).text() !== '%PDF-') throw new Error('Invalid PDF');
                    return blob;
                })
            ).subscribe({
                next: blob => {
                    const preview = pdfPreviewUrl(this.sanitizer, blob);
                    objectUrl = preview.objectUrl;
                    this.preview.set(preview.safeUrl);
                    this.previewMessage.set('');
                },
                error: () => this.previewMessage.set('Không tải được bản xem trước. Hãy tải tệp về để xem.'),
            });
            onCleanup(() => {
                request.unsubscribe();
                if (objectUrl) URL.revokeObjectURL(objectUrl);
            });
        });

        this.route.paramMap.pipe(switchMap(params => {
            this.result.set(null);
            this.error.set('');
            const id = Number(params.get('id'));
            if (!Number.isSafeInteger(id) || id <= 0) {
                this.error.set('Mã văn bản không hợp lệ.');
                return EMPTY;
            }
            return this.http.post<Detail>(this.endpoint(id) + '/detail-view', {}, { withCredentials: true }).pipe(
                catchError((err: HttpErrorResponse) => {
                    this.error.set(err.status === 403 ? 'Bạn chưa được cấp quyền xem văn bản này.'
                        : err.status === 404 ? 'Không tìm thấy văn bản.' : 'Không tải được chi tiết văn bản.');
                    return EMPTY;
                }));
        }), takeUntilDestroyed()).subscribe(data => this.result.set(data));
    }

    statusClass(status?: string | null): string {
        if (['COMPLETED', 'ISSUED', 'ARCHIVED'].includes(status ?? '')) return 'status-done';
        if (['CANCELLED', 'CANCELED'].includes(status ?? '')) return 'status-cancelled';
        if (['POSTPONED', 'PAUSED', 'ON_HOLD'].includes(status ?? '')) return 'status-paused';
        if (['WAITING_OFFICE_CHIEF', 'WAITING_DIRECTOR', 'APPROVED_WAITING_DISPATCH', 'DISPATCHED', 'IN_PROGRESS', 'OVERDUE'].includes(status ?? '')) return 'status-active';
        return 'status-new';
    }

    refreshHistory(id: number) {
        this.update(id, of(null));
    }

    private endpoint(id: number) { return '/api/' + this.kind + '-documents/' + id; }
    label(code?: string | null) { return code ? labels[code] ?? code : '—'; }
    priority(value?: number | null) { return ['Thường', 'Khẩn', 'Thượng khẩn', 'Hỏa tốc'][value ?? 0] ?? '—'; }

    confirmDelivery(recipient: OutgoingRecipientItem) {
        const doc = this.result()?.document;
        if (!doc || !recipient.id || this.busy() || !confirm('Xác nhận ' + recipient.organName + ' đã nhận văn bản?')) return;
        this.update(doc.id, this.outgoing.updateRecipientStatus(doc.id, recipient.id, 'RECEIVED', recipient.trackingNote ?? ''));
    }

    changeState(action: 'issue' | 'archive') {
        const doc = this.result()?.document;
        if (!doc || this.busy() || !confirm(action === 'issue' ? 'Xác nhận ban hành văn bản?' : 'Xác nhận lưu trữ văn bản?')) return;
        const url = this.endpoint(doc.id);
        this.update(doc.id, this.http.post(url + '/' + action, {}, { withCredentials: true }));
    }

    private update(id: number, request: Observable<unknown>) {
        this.busy.set(true);
        this.error.set('');
        const url = this.endpoint(id);
        request.pipe(
            switchMap(() => this.http.get<Detail>(url + '/detail-view', { withCredentials: true }))
        ).subscribe({
            next: data => { if (this.result()?.document.id === id) this.result.set(data); this.busy.set(false); },
            error: () => { this.busy.set(false); this.error.set('Không thể cập nhật hiển thị. Hãy tải lại để kiểm tra trạng thái văn bản.'); },
        });
    }
}


// Build a one-page preview locally. The original attachment stays unchanged.
async function imagePreviewPdf(source: Blob): Promise<Blob> {
    const bitmap = await createImageBitmap(source);
    const canvas = document.createElement('canvas');
    try {
        const scale = Math.min(1, 4096 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    } finally {
        bitmap.close();
    }
    const jpeg = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(data => data?.type === 'image/jpeg' ? resolve(data) : reject(new Error('JPEG unavailable')),
            'image/jpeg', 0.96));
    const {width, height} = canvas;
    canvas.width = canvas.height = 0;
    const scale = 842 / Math.max(width, height);
    const w = (width * scale).toFixed(3);
    const h = (height * scale).toFixed(3);
    const draw = 'q\n' + w + ' 0 0 ' + h + ' 0 0 cm\n/Scan Do\nQ\n';

    // PDF cross-reference offsets count bytes. All text below is ASCII.
    const parts: Blob[] = [];
    const offsets: number[] = [];
    let size = 0;
    function write(...values: BlobPart[]) {
        const chunk = new Blob(values);
        size += chunk.size;
        parts.push(chunk);
    }
    function object(...values: BlobPart[]) {
        offsets.push(size);
        write(offsets.length + ' 0 obj\n', ...values, '\nendobj\n');
    }
    write('%PDF-1.4\n');
    object('<< /Type /Catalog /Pages 2 0 R >>');
    object('<< /Type /Pages /Count 1 /Kids [3 0 R] >>');
    object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + w + ' ' + h +
        '] /Resources << /XObject << /Scan 5 0 R >> >> /Contents 4 0 R >>');
    object('<< /Length ' + draw.length + ' >>\nstream\n', draw, 'endstream');
    object('<< /Type /XObject /Subtype /Image /Width ' + width + ' /Height ' + height +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.size +
        ' >>\nstream\n', jpeg, '\nendstream');
    const xref = size;
    write('xref\n0 6\n0000000000 65535 f \n');
    for (const offset of offsets) write(String(offset).padStart(10, '0') + ' 00000 n \n');
    write('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    return new Blob(parts, {type: 'application/pdf'});
}
