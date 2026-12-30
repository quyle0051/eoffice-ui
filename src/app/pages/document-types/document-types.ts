import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
    DocumentTypeRequest,
    DocumentTypeResponse,
    DocumentTypeService,
} from '../../services/document-type.service';
import { normalizeText } from '../../shared/text';

@Component({
    selector: 'app-document-types',
    imports: [FormsModule, RouterLink],
    templateUrl: './document-types.html',
    styleUrl: '../../shared/crud-page.css',
})
export class DocumentTypes implements OnInit {
    types = signal<DocumentTypeResponse[]>([]);
    loading = signal(false);
    keyword = signal('');
    pageError = signal('');

    showModal = signal(false);
    submitting = signal(false);
    editingId = signal<number | null>(null);
    modalError = signal('');

    formName = '';
    formAbbreviation = '';
    formCategory = '';

    filtered = computed(() => {
        const kw = normalizeText(this.keyword().trim());
        if (!kw) return this.types();
        return this.types().filter(
            (t) =>
                normalizeText(t.name).includes(kw) ||
                normalizeText(t.abbreviation).includes(kw) ||
                normalizeText(t.category).includes(kw)
        );
    });

    /** Các nhóm văn bản đang có, dùng để gợi ý khi nhập (tránh gõ sai chính tả giữa các lần). */
    categories = computed(() => [...new Set(this.types().map((t) => t.category).filter((c) => !!c))].sort((a, b) => (a ?? '').localeCompare(b ?? '')));

    constructor(private typeService: DocumentTypeService) { }

    ngOnInit() {
        this.load();
    }

    load() {
        this.loading.set(true);
        this.pageError.set('');
        this.typeService.findAll().subscribe({
            next: (data) => {
                this.types.set(data);
                this.loading.set(false);
            },
            error: (err) => {
                this.loading.set(false);
                this.pageError.set(err.error?.message ?? 'Không thể tải danh sách loại văn bản');
            },
        });
    }

    openCreateModal() {
        this.editingId.set(null);
        this.formName = '';
        this.formAbbreviation = '';
        this.formCategory = '';
        this.modalError.set('');
        this.showModal.set(true);
        setTimeout(() => document.getElementById('typeName')?.focus());
    }

    openEditModal(t: DocumentTypeResponse) {
        this.editingId.set(t.id);
        this.formName = t.name;
        this.formAbbreviation = t.abbreviation ?? '';
        this.formCategory = t.category;
        this.modalError.set('');
        this.showModal.set(true);
        setTimeout(() => document.getElementById('typeName')?.focus());
    }

    closeModal() {
        if (this.submitting()) return;
        this.showModal.set(false);
    }

    save() {
        const name = this.formName.trim();
        const category = this.formCategory.trim();
        if (!name) {
            this.modalError.set('Tên loại văn bản không được để trống');
            return;
        }
        if (!category) {
            this.modalError.set('Nhóm văn bản không được để trống');
            return;
        }

        const payload: DocumentTypeRequest = {
            name,
            abbreviation: this.formAbbreviation.trim() || null,
            category,
        };

        this.submitting.set(true);
        this.modalError.set('');

        const id = this.editingId();
        const request$ = id ? this.typeService.update(id, payload) : this.typeService.create(payload);

        request$.subscribe({
            next: () => {
                this.submitting.set(false);
                this.showModal.set(false);
                this.load();
            },
            error: (err) => {
                this.submitting.set(false);
                this.modalError.set(err.error?.message ?? 'Lưu loại văn bản thất bại');
            },
        });
    }

    remove(t: DocumentTypeResponse) {
        const confirmed = window.confirm(`Bạn có chắc chắn muốn xóa loại văn bản "${t.name}"?`);
        if (!confirmed) return;

        this.pageError.set('');
        this.typeService.delete(t.id).subscribe({
            next: () => this.load(),
            error: (err) => this.pageError.set(err.error?.message ?? 'Không thể xóa loại văn bản'),
        });
    }
}
