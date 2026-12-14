import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, input, model, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

type Kind = 'incoming' | 'outgoing';
export interface ReplyReference {
    kind: Kind;
    id: number;
}

interface Option {
    id: number;
    codeNumber?: string;
    codeNotation?: string;
    subject: string;
    organName?: string;
    issuedDate?: string;
}

@Component({
    selector: 'app-reply-picker',
    imports: [DatePipe, RouterLink],
    templateUrl: './reply-picker.html',
    styleUrl: './reply-picker.css',
})
export class ReplyPicker {
    readonly sourceKind = input.required<Kind>();
    readonly sourceId = input<number | null>(null);
    readonly readOnly = input(false);
    readonly replyTo = model<ReplyReference | null>(null);
    readonly kind = signal<Kind>('incoming');
    readonly page = signal(0);
    readonly filters = signal<{code: string; subject: string} | null>(null);

    readonly selected = httpResource<Option[]>(() => {
        const ref = this.replyTo();
        return ref ? { url: '/api/reply-documents', params: { kind: ref.kind, id: ref.id }, withCredentials: true } : undefined;
    });

    readonly results = httpResource<Option[]>(() => {
        const filters = this.filters();
        if (!filters) return undefined;
        const kind = this.kind();
        const params: Record<string, string | number> = { ...filters, kind, page: this.page() };
        const id = this.sourceId();
        if (id && kind === this.sourceKind()) params['excludeId'] = id;
        return { url: '/api/reply-documents', params, withCredentials: true };
    });

    open(dialog: HTMLDialogElement) {
        this.kind.set(this.replyTo()?.kind ?? (this.sourceKind() === 'incoming' ? 'outgoing' : 'incoming'));
        this.search('', '');
        dialog.showModal();
    }

    search(code: string, subject: string) {
        this.page.set(0);
        this.filters.set({ code: code.trim(), subject: subject.trim() });
    }

    number(doc: Option) {
        return (doc.codeNumber ?? '') + (doc.codeNotation ?? '') || 'Chưa có số, ký hiệu';
    }
}
