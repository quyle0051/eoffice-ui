import { MAX_UPLOAD_BYTES } from '../../shared/upload-limit';
import { DatePipe } from '@angular/common';
import { HttpClient, httpResource } from '@angular/common/http';
import { Component, ElementRef, OnDestroy, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import type { PDFDocumentProxy } from 'pdfjs-dist';

interface PaperNote {
    id: number;
    fileName: string;
    recordedAt: string;
    recordedBy: string;
    note: string;
}

interface Point { x: number; y: number }

@Component({
    selector: 'app-paper-directive',
    imports: [DatePipe, FormsModule],
    templateUrl: './paper-directive.html',
    styleUrl: './paper-directive.css',
})
export class PaperDirective implements OnDestroy {
    readonly documentId = input.required<number>();
    readonly saved = output<void>();
    readonly auth = inject(AuthService);
    private readonly http = inject(HttpClient);
    private readonly endpoint = computed(() => '/api/incoming-documents/' + this.documentId() + '/paper-directives');
    readonly entries = httpResource<PaperNote[]>(() => ({url: this.endpoint(), withCredentials: true}));
    readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('pageCanvas');
    readonly busy = signal('');
    readonly message = signal('');
    readonly ready = signal(false);
    readonly page = signal(1);
    readonly count = signal(1);
    readonly crop = signal<{left: number; top: number; width: number; height: number} | null>(null);
    private origin?: Point;
    readonly draft = signal('');
    readonly selecting = signal(false);
    readonly pageMode = signal(false);

    resetSelection() {
        this.origin = undefined;
        this.selecting.set(false);
        this.crop.set(null);
        this.pageMode.set(false);
        this.draft.set('');
        this.message.set('');
    }
    private pdf?: PDFDocumentProxy;
    private destroyed = false;
    file?: File;
    note = '';
    confirmed = false;

    fileUrl(id: number) { return this.endpoint() + '/' + id; }

    clear() {
        void this.pdf?.destroy();
        this.pdf = undefined;
        this.file = undefined;
        this.note = '';
        this.confirmed = false;
        this.ready.set(false);
        this.resetSelection();
        this.message.set('');
        this.page.set(1);
        this.count.set(1);
    }

    ngOnDestroy() {
        this.destroyed = true;
        this.clear();
    }

    async choose(input: HTMLInputElement) {
        const file = input.files?.[0];
        if (!file) return;
        input.value = '';
        if (this.note.trim() && !confirm('Đổi tệp sẽ xóa nội dung đang soạn. Tiếp tục?')) return;
        this.clear();
        if (!file.size || file.size > MAX_UPLOAD_BYTES || !/\.(pdf|png|jpe?g)$/i.test(file.name)) {
            this.message.set('Chọn PDF, PNG hoặc JPG có dung lượng tối đa 50 MB.');
            return;
        }
        this.busy.set('Đang mở tệp…');
        try {
            if (/\.pdf$/i.test(file.name)) {
                const pdfjs = await import('pdfjs-dist');
                pdfjs.GlobalWorkerOptions.workerSrc = new URL('ocr/pdf.worker.min.mjs', document.baseURI).href;
                const pdf = await pdfjs.getDocument({data: await file.arrayBuffer()}).promise;
                if (this.destroyed) { await pdf.destroy(); return; }
                this.pdf = pdf;
                this.count.set(pdf.numPages);
                await this.renderPage(1);
            } else {
                const bitmap = await createImageBitmap(file);
                try {
                    const canvas = this.canvas().nativeElement;
                    const scale = Math.min(1, 3500 / Math.max(bitmap.width, bitmap.height));
                    canvas.width = Math.round(bitmap.width * scale);
                    canvas.height = Math.round(bitmap.height * scale);
                    const context = canvas.getContext('2d')!;
                    context.fillStyle = '#fff';
                    context.fillRect(0, 0, canvas.width, canvas.height);
                    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
                } finally {
                    bitmap.close();
                }
            }
            this.file = file;
            this.ready.set(true);
        } catch {
            this.clear();
            this.message.set('Không mở được tệp. Kiểm tra ảnh hoặc chọn PDF không đặt mật khẩu.');
        } finally {
            this.busy.set('');
        }
    }

    private async renderPage(index: number) {
        const page = await this.pdf!.getPage(index);
        const size = page.getViewport({scale: 1});
        const viewport = page.getViewport({scale: Math.min(3, 3500 / Math.max(size.width, size.height))});
        const canvas = this.canvas().nativeElement;
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({canvas, viewport}).promise;
        this.page.set(index);
        this.resetSelection();
        this.canvas().nativeElement.closest(".scroll")?.scrollTo(0, 0);
    }

    jump(input: HTMLInputElement) {
        const index = input.valueAsNumber;
        if (!Number.isInteger(index) || index < 1 || index > this.count()) {
            this.message.set('Nhập số trang nguyên từ 1 đến ' + this.count() + '.');
            input.focus();
            input.select();
            return;
        }
        input.value = String(index);
        this.message.set('');
        if (index !== this.page() || !this.ready()) void this.changePage(index);
    }

    async changePage(index: number) {
        if (this.busy() || index < 1 || index > this.count()) return;
        this.busy.set('Đang mở trang…');
        this.message.set('');
        this.confirmed = false;
        try {
            await this.renderPage(index);
            this.ready.set(true);
        } catch {
            this.ready.set(false);
            this.message.set('Không đọc được trang này. Hãy chọn trang khác.');
        } finally {
            this.busy.set('');
        }
    }

    private point(event: PointerEvent): Point {
        const rect = this.canvas().nativeElement.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(100, 100 * (event.clientX - rect.left) / rect.width)),
            y: Math.max(0, Math.min(100, 100 * (event.clientY - rect.top) / rect.height)),
        };
    }

    start(event: PointerEvent) {
        if (!this.ready() || this.busy() || !event.isPrimary || event.button !== 0) return;
        event.preventDefault();
        this.resetSelection();
        this.selecting.set(true);
        this.canvas().nativeElement.setPointerCapture(event.pointerId);
        this.origin = this.point(event);
        this.crop.set(null);
    }

    move(event: PointerEvent) {
        if (!this.origin || !event.isPrimary) return;
        const {x, y} = this.point(event);
        const {x: left, y: top} = this.origin;
        this.crop.set({left: Math.min(left, x), top: Math.min(top, y),
            width: Math.abs(x - left), height: Math.abs(y - top)});
    }

    stop(event: PointerEvent) {
        if (!this.origin || !event.isPrimary) return;
        this.move(event);
        this.selecting.set(false);
        this.origin = undefined;
        const box = this.crop();
        if (!box || box.width < 0.5 || box.height < 0.5) {
            this.crop.set(null);
            this.message.set('Giữ chuột và kéo thành khung quanh dòng chữ cần đọc.');
        }
    }

    useDraft() {
        this.note = [this.note.trim(), this.draft()].filter(Boolean).join('\n');
        this.confirmed = false;
        this.draft.set('');
        this.message.set('');
    }

    private sample() {
        const canvas = this.canvas().nativeElement;
        const box = this.crop() ?? {left: 0, top: 0, width: 100, height: 100};
        const width = canvas.width * box.width / 100;
        const height = canvas.height * box.height / 100;
        const scale = Math.min(3, Math.max(1, 1300 / width), 3500 / Math.max(width, height));
        const sample = document.createElement('canvas');
        sample.width = Math.ceil(width * scale) + 32;
        sample.height = Math.ceil(height * scale) + 32;
        const context = sample.getContext('2d')!;
        context.fillStyle = '#fff';
        context.fillRect(0, 0, sample.width, sample.height);
        context.drawImage(canvas, canvas.width * box.left / 100, canvas.height * box.top / 100,
            width, height, 16, 16, sample.width - 32, sample.height - 32);

        // Preserve thin red and blue pen strokes by using the darkest color channel.
        const pixels = context.getImageData(0, 0, sample.width, sample.height);
        const data = pixels.data;
        let colored = 0;
        for (let i = 0; i < data.length; i += 4) {
            const min = Math.min(data[i], data[i + 1], data[i + 2]);
            const max = Math.max(data[i], data[i + 1], data[i + 2]);
            if (max - min > 70) colored++;
            data[i] = data[i + 1] = data[i + 2] = (min - 128) * 1.5 + 128;
        }
        context.putImageData(pixels, 0, 0);
        if (colored > sample.width * sample.height * 0.001 && this.crop()) {
            context.globalCompositeOperation = 'darken';
            context.drawImage(sample, 1, 0);
            context.drawImage(sample, 0, 1);
        }
        return sample;
    }

    async recognize() {
        if (!this.ready() || this.busy() || this.selecting() || (!this.pageMode() && !this.crop())) return;
        this.draft.set('');
        this.busy.set('Đang tải bộ nhận dạng tiếng Việt…');
        this.message.set('');
        this.confirmed = false;
        try {
            const {createWorker} = await import('tesseract.js');
            const root = new URL('ocr/', document.baseURI).href;
            const worker = await createWorker('vie', 1, {
                workerPath: root + 'worker.min.js', corePath: root, langPath: root,
                workerBlobURL: false,
                logger: info => {
                    if (info.status === 'recognizing text') this.busy.set('Đang đọc chữ ' + Math.round(info.progress * 100) + '%');
                },
            });
            try {
                if (this.destroyed) return;
                const sample = this.sample();
                if (this.crop()) {
                    const {PSM} = await import('tesseract.js');
                    const singleLine = sample.width > sample.height * 4;
                    await worker.setParameters({tessedit_pageseg_mode: singleLine ? PSM.SINGLE_LINE : PSM.SINGLE_BLOCK});
                }
                const {data} = await worker.recognize(sample);
                if (this.destroyed) return;
                const text = data.text.trim();
                if (!text || data.confidence < 55) {
                    this.message.set('Chưa đọc rõ chữ. Hãy khoanh riêng từng dòng hoặc nhập tay theo bản scan.');
                } else {
                    this.draft.set(text);
                    this.message.set('Kiểm tra kết quả trước khi đưa vào nội dung bút phê.');
                }
            } finally {
                await worker.terminate();
            }
        } catch {
            this.message.set('Không nhận dạng được chữ. Bạn có thể nhập tay và lưu cùng bản scan.');
        } finally {
            this.busy.set('');
        }
    }

    async save(dialog: HTMLDialogElement) {
        if (!this.file || !this.note.trim() || this.note.length > 5000 || !this.confirmed || this.busy()) return;
        const data = new FormData();
        data.append('file', this.file);
        data.append('note', this.note.trim());
        this.busy.set('Đang lưu…');
        try {
            await firstValueFrom(this.http.post(this.endpoint(), data, {withCredentials: true}));
            if (this.destroyed) return;
            dialog.close();
            this.entries.reload();
            this.saved.emit();
        } catch {
            this.message.set('Chưa xác nhận được kết quả lưu. Hãy kiểm tra lại danh sách trước khi thử lại.');
        } finally {
            this.busy.set('');
        }
    }
}
