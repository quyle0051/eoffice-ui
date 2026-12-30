import { pdfPreviewUrl } from '../../shared/pdf-preview-url';
import { HttpClient } from '@angular/common/http';
import { Component, effect, inject, input, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { switchMap } from 'rxjs';

@Component({
    selector: 'app-workflow-preview',
    template: `
        <h3>Công văn và tệp đính kèm</h3>
        @if (name(); as filename) {
            <div class="file">
                <a [href]="url()" target="_blank" rel="noopener">{{ filename }}</a>
                <a [href]="url()" [download]="filename">Tải xuống</a>
            </div>
            @if (pdf(); as source) {
                <iframe [src]="source" title="Xem trước công văn"></iframe>
            } @else if (image(); as source) {
                <img [src]="source" [alt]="filename" (error)="imageFailed()" />
            } @else {
                <p role="status">{{ message() }}</p>
            }
        } @else {
            <p>Văn bản này chưa có tệp đính kèm.</p>
        }
    `,
    styles: `
        :host {
            display: flex;
            flex-direction: column;
            background: #fff;
            border-radius: 10px;
            overflow: hidden;
            min-width: 0;
            height: 90dvh;
            box-shadow: 0 10px 28px #10182830;
        }
        h3 { margin: 0; padding: 15px 20px; font-size: 17px; color: white; background: #1f3a68; }
        .file { display: flex; justify-content: space-between; gap: 16px; padding: 12px 16px; }
        a { color: #164e95; overflow-wrap: anywhere; }
        a:last-child { flex: none; }
        iframe, img { width: 100%; flex: 1; min-height: 0; border: 0; object-fit: contain; background: #edf2f7; }
        p { margin: auto; padding: 24px; color: #455b79; text-align: center; }
        @media (max-width: 900px) { :host { height: 48dvh; } }
    `,
})
export class WorkflowPreview {
    readonly name = input.required<string | null | undefined>();
    readonly url = input.required<string>();
    readonly pdf = signal<SafeResourceUrl | null>(null);
    readonly image = signal<string | null>(null);
    readonly message = signal('');
    private readonly http = inject(HttpClient);
    private readonly sanitizer = inject(DomSanitizer);

    constructor() {
        effect(onCleanup => {
            const filename = this.name()?.trim() ?? '';
            this.pdf.set(null);
            this.image.set(null);
            if (!filename) return;
            if (/\.(png|jpe?g|gif|webp|bmp)$/i.test(filename)) {
                this.image.set(this.url());
                return;
            }
            if (!/\.pdf$/i.test(filename)) {
                this.message.set('Hãy tải tệp xuống để xem bằng ứng dụng phù hợp.');
                return;
            }
            this.message.set('Đang tải công văn…');
            let objectUrl: string | undefined;
            const request = this.http.get(this.url(), { responseType: 'blob', withCredentials: true }).pipe(
                switchMap(async blob => {
                    if (await blob.slice(0, 5).text() !== '%PDF-') throw new Error('Invalid PDF');
                    return blob.slice(0, blob.size, 'application/pdf');
                })
            ).subscribe({
                next: blob => {
                    const preview = pdfPreviewUrl(this.sanitizer, blob);
                    objectUrl = preview.objectUrl;
                    this.pdf.set(preview.safeUrl);
                },
                error: () => this.message.set('Không tải được bản xem PDF. Hãy thử mở tệp riêng.'),
            });
            onCleanup(() => {
                request.unsubscribe();
                if (objectUrl) URL.revokeObjectURL(objectUrl);
            });
        });
    }

    imageFailed() {
        this.image.set(null);
        this.message.set('Không tải được ảnh. Hãy thử mở tệp riêng.');
    }
}
