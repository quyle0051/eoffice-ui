import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { OrganRequest, OrganResponse, OrganService } from '../../services/organ.service';
import { normalizeText } from '../../shared/text';

@Component({
    selector: 'app-organs',
    imports: [FormsModule, RouterLink],
    templateUrl: './organs.html',
    styleUrl: '../../shared/crud-page.css',
})
export class Organs implements OnInit {
    organs = signal<OrganResponse[]>([]);
    loading = signal(false);
    keyword = signal('');
    pageError = signal('');

    // Modal Thêm/Sửa
    showModal = signal(false);
    submitting = signal(false);
    editingId = signal<number | null>(null);
    modalError = signal('');

    // Dữ liệu form
    formOrganId = '';
    formOrganName = '';
    formAddress = '';
    formEmail = '';
    formPhone = '';

    filtered = computed(() => {
        const kw = normalizeText(this.keyword().trim());
        if (!kw) return this.organs();
        return this.organs().filter(
            (o) =>
                normalizeText(o.organId).includes(kw) ||
                normalizeText(o.organName).includes(kw) ||
                normalizeText(o.address).includes(kw) ||
                normalizeText(o.email).includes(kw) ||
                normalizeText(o.phone).includes(kw)
        );
    });

    constructor(private organService: OrganService) { }

    ngOnInit() {
        this.load();
    }

    load() {
        this.loading.set(true);
        this.pageError.set('');
        this.organService.findAll().subscribe({
            next: (data) => {
                this.organs.set(data);
                this.loading.set(false);
            },
            error: (err) => {
                this.loading.set(false);
                this.pageError.set(err.error?.message ?? 'Không thể tải danh sách cơ quan, tổ chức');
            },
        });
    }

    openCreateModal() {
        this.editingId.set(null);
        this.formOrganId = '';
        this.formOrganName = '';
        this.formAddress = '';
        this.formEmail = '';
        this.formPhone = '';
        this.modalError.set('');
        this.showModal.set(true);
        setTimeout(() => document.getElementById('organId')?.focus());
    }

    openEditModal(o: OrganResponse) {
        this.editingId.set(o.id);
        this.formOrganId = o.organId;
        this.formOrganName = o.organName;
        this.formAddress = o.address ?? '';
        this.formEmail = o.email ?? '';
        this.formPhone = o.phone ?? '';
        this.modalError.set('');
        this.showModal.set(true);
        setTimeout(() => document.getElementById('organId')?.focus());
    }

    closeModal() {
        if (this.submitting()) return;
        this.showModal.set(false);
    }

    save() {
        const organId = this.formOrganId.trim();
        const organName = this.formOrganName.trim();
        if (!organId) {
            this.modalError.set('Mã định danh không được để trống');
            return;
        }
        if (!/^[A-Za-z0-9._-]+$/.test(organId)) {
            this.modalError.set('Mã định danh chỉ gồm chữ, số và các ký tự . _ -');
            return;
        }
        if (!organName) {
            this.modalError.set('Tên cơ quan, tổ chức không được để trống');
            return;
        }

        const payload: OrganRequest = {
            organId,
            organName,
            address: this.formAddress.trim() || null,
            email: this.formEmail.trim() || null,
            phone: this.formPhone.trim() || null,
        };

        this.submitting.set(true);
        this.modalError.set('');

        const id = this.editingId();
        const request$ = id ? this.organService.update(id, payload) : this.organService.create(payload);

        request$.subscribe({
            next: () => {
                this.submitting.set(false);
                this.showModal.set(false);
                this.load();
            },
            error: (err) => {
                this.submitting.set(false);
                this.modalError.set(err.error?.message ?? 'Lưu cơ quan, tổ chức thất bại');
            },
        });
    }

    remove(o: OrganResponse) {
        const confirmed = window.confirm(`Bạn có chắc chắn muốn xóa "${o.organName}"?`);
        if (!confirmed) return;

        this.pageError.set('');
        this.organService.delete(o.id).subscribe({
            next: () => this.load(),
            error: (err) => this.pageError.set(err.error?.message ?? 'Không thể xóa cơ quan, tổ chức'),
        });
    }
}
