import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
    DepartmentRequest,
    DepartmentResponse,
    DepartmentService,
    UserBrief,
} from '../../services/department.service';
import { UserResponse, UserService } from '../../services/user.service';
import { normalizeText } from '../../shared/text';

import { SearchSelect, ToOptionsPipe } from '../../shared/search-select/search-select';
@Component({
    selector: 'app-departments',
    imports: [FormsModule, RouterLink, SearchSelect, ToOptionsPipe],
    templateUrl: './departments.html',
    styleUrls: ['../../shared/crud-page.css', './departments.css'],
})
export class Departments implements OnInit {
    departments = signal<DepartmentResponse[]>([]);
    users = signal<UserResponse[]>([]);
    loading = signal(false);
    keyword = signal('');
    pageError = signal('');

    // Modal Thêm/Sửa
    showModal = signal(false);
    submitting = signal(false);
    editingId = signal<number | null>(null);
    modalError = signal('');

    formName = '';
    formShortName = '';
    formParentId: number | null = null;
    formHeadId: number | null = null;
    formDeputyIds = signal<number[]>([]);
    formClerkIds = signal<number[]>([]);

    /** Chỉ cho chọn người đang hoạt động làm trưởng phòng, phó phòng, văn thư. */
    activeUsers = computed(() => this.users().filter((u) => u.status === 'ACTIVE'));

    // Ô tìm kiếm nhanh trong hai danh sách tích chọn (không phân biệt dấu)
    deputyKeyword = signal('');
    clerkKeyword = signal('');
    deputyChoices = computed(() => this.matchUsers(this.deputyKeyword(), this.formDeputyIds()));
    clerkChoices = computed(() => this.matchUsers(this.clerkKeyword(), this.formClerkIds()));

    filtered = computed(() => {
        const kw = normalizeText(this.keyword().trim());
        if (!kw) return this.departments();
        return this.departments().filter(
            (d) =>
                normalizeText(d.name).includes(kw) ||
                normalizeText(d.shortName).includes(kw) ||
                normalizeText(d.parentName).includes(kw) ||
                normalizeText(d.head?.fullName).includes(kw)
        );
    });

    constructor(
        private departmentService: DepartmentService,
        private userService: UserService
    ) { }

    membersByDepartment = computed(() => {
        const members = new Map<number, string[]>();
        for (const user of this.users()) {
            for (const unit of user.assignments) {
                const names = members.get(unit.departmentId) ?? [];
                names.push(user.fullName);
                members.set(unit.departmentId, names);
            }
        }
        return members;
    });

    ngOnInit() {
        this.load();
    }

    load() {
        this.userService.findAll().subscribe({
            next: (data) => this.users.set(data),
            error: (err) => this.pageError.set(err.error?.message ?? 'Không thể tải danh sách người dùng'),
        });
        this.loading.set(true);
        this.pageError.set('');
        this.departmentService.findAll().subscribe({
            next: (data) => {
                this.departments.set(data);
                this.loading.set(false);
            },
            error: (err) => {
                this.loading.set(false);
                this.pageError.set(err.error?.message ?? 'Không thể tải danh sách phòng ban');
            },
        });
    }

    private matchUsers(keyword: string, selected: number[]): UserResponse[] {
        const kw = normalizeText(keyword.trim());
        const candidates = this.users().filter(user => user.status === 'ACTIVE' || selected.includes(user.id));
        if (!kw) return candidates;
        return candidates.filter(
            (u) => normalizeText(u.fullName).includes(kw) || normalizeText(u.email).includes(kw)
        );
    }

    names(list: UserBrief[]): string {
        return list.map((u) => u.fullName).join(', ');
    }

    /** Phòng ban cha hợp lệ: không gồm chính nó và các phòng ban con cháu (tránh vòng lặp). */
    parentOptions(): DepartmentResponse[] {
        const currentId = this.editingId();
        const excluded = currentId ? this.descendantIds(currentId) : new Set<number>();
        return this.departments().filter((d) => d.id !== currentId && !excluded.has(d.id));
    }

    private descendantIds(rootId: number): Set<number> {
        const result = new Set<number>();
        const queue = [rootId];
        while (queue.length > 0) {
            const current = queue.shift()!;
            for (const d of this.departments()) {
                if (d.parentId === current && !result.has(d.id)) {
                    result.add(d.id);
                    queue.push(d.id);
                }
            }
        }
        return result;
    }

    // ---------- Thêm / Sửa ----------

    openCreateModal() {
        this.editingId.set(null);
        this.formName = '';
        this.formShortName = '';
        this.formParentId = null;
        this.formHeadId = null;
        this.formDeputyIds.set([]);
        this.formClerkIds.set([]);
        this.deputyKeyword.set('');
        this.clerkKeyword.set('');
        this.modalError.set('');
        this.showModal.set(true);
        setTimeout(() => document.getElementById('deptName')?.focus());
    }

    openEditModal(d: DepartmentResponse) {
        this.editingId.set(d.id);
        this.formName = d.name;
        this.formShortName = d.shortName ?? '';
        this.formParentId = d.parentId;
        this.formHeadId = d.head ? d.head.id : null;
        this.formDeputyIds.set(d.deputies.map((u) => u.id));
        this.formClerkIds.set(d.clerks.map((u) => u.id));
        this.deputyKeyword.set('');
        this.clerkKeyword.set('');
        this.modalError.set('');
        this.showModal.set(true);
        setTimeout(() => document.getElementById('deptName')?.focus());
    }

    closeModal() {
        if (this.submitting()) return;
        this.showModal.set(false);
    }

    toggleId(target: 'deputy' | 'clerk', id: number, event: Event) {
        const checked = (event.target as HTMLInputElement).checked;
        const source = target === 'deputy' ? this.formDeputyIds : this.formClerkIds;
        const next = new Set(source());
        if (checked) {
            next.add(id);
        } else {
            next.delete(id);
        }
        source.set([...next]);
    }

    save() {
        const name = this.formName.trim();
        if (!name) {
            this.modalError.set('Tên phòng ban không được để trống');
            return;
        }

        if (this.formHeadId && this.formDeputyIds().includes(Number(this.formHeadId))) {
            this.modalError.set('Hãy bỏ chọn phó phòng trước khi bổ nhiệm người này làm trưởng phòng.');
            return;
        }

        const payload: DepartmentRequest = {
            name,
            shortName: this.formShortName.trim() || null,
            parentId: this.formParentId ? Number(this.formParentId) : null,
            headId: this.formHeadId ? Number(this.formHeadId) : null,
            deputyIds: this.formDeputyIds(),
            clerkIds: this.formClerkIds(),
        };

        this.submitting.set(true);
        this.modalError.set('');

        const id = this.editingId();
        const request$ = id
            ? this.departmentService.update(id, payload)
            : this.departmentService.create(payload);

        request$.subscribe({
            next: () => {
                this.submitting.set(false);
                this.showModal.set(false);
                this.load();
            },
            error: (err) => {
                this.submitting.set(false);
                this.modalError.set(err.error?.message ?? 'Lưu phòng ban thất bại');
            },
        });
    }

    remove(d: DepartmentResponse) {
        const confirmed = window.confirm(`Bạn có chắc chắn muốn xóa phòng ban "${d.name}"?`);
        if (!confirmed) return;

        this.pageError.set('');
        this.departmentService.delete(d.id).subscribe({
            next: () => this.load(),
            error: (err) => this.pageError.set(err.error?.message ?? 'Không thể xóa phòng ban'),
        });
    }
}
