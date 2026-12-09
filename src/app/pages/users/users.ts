import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { DepartmentResponse, DepartmentService } from '../../services/department.service';
import { RoleResponse, RoleService } from '../../services/role.service';
import { UserRequest, UserResponse, UserService, UserStatus } from '../../services/user.service';
import { normalizeText } from '../../shared/text';

@Component({
    selector: 'app-users',
    imports: [FormsModule, RouterLink],
    templateUrl: './users.html',
    styleUrl: '../../shared/crud-page.css',
})
export class Users implements OnInit {
    users = signal<UserResponse[]>([]);
    roles = signal<RoleResponse[]>([]);
    departments = signal<DepartmentResponse[]>([]);
    loading = signal(false);
    pageError = signal('');
    pageSuccess = signal('');

    keyword = signal('');
    statusFilter = signal('');
    roleFilter = signal('');

    // Modal Thêm/Sửa
    showModal = signal(false);
    submitting = signal(false);
    editingId = signal<number | null>(null);
    modalError = signal('');

    formFullName = '';
    formEmail = '';
    formPhone = '';
    formPassword = '';
    formDepartmentId: number | null = null;
    additionalIds: number[] = [];
    editingAppointments = computed(() =>
        this.users().find(user => user.id === this.editingId())?.assignments.filter(unit => unit.positions.length) ?? []
    );
    formStatus: UserStatus = 'ACTIVE';
    formRoles = signal<string[]>([]);

    // Modal Đặt lại mật khẩu
    resetTarget = signal<UserResponse | null>(null);
    resetPassword = '';
    resetConfirm = '';
    resetError = signal('');
    resetting = signal(false);

    filtered = computed(() => {
        const kw = normalizeText(this.keyword().trim());
        const status = this.statusFilter();
        const role = this.roleFilter();
        return this.users().filter((u) => {
            if (status && u.status !== status) return false;
            if (role && !u.roles.includes(role)) return false;
            if (!kw) return true;
            return (
                normalizeText(u.fullName).includes(kw) ||
                normalizeText(u.email).includes(kw) ||
                normalizeText(u.phone).includes(kw) ||
                u.assignments.some(a => normalizeText([a.departmentName, ...a.positions].join(" ")).includes(kw))
            );
        });
    });

    constructor(
        private userService: UserService,
        private roleService: RoleService,
        private departmentService: DepartmentService,
        private authService: AuthService
    ) { }

    ngOnInit() {
        this.roleService.findAll().subscribe({
            next: (data) => this.roles.set(data),
            error: (err) => this.pageError.set(err.error?.message ?? 'Không thể tải danh sách vai trò'),
        });
        this.departmentService.findAll().subscribe({
            next: (data) => this.departments.set(data),
            error: (err) => this.pageError.set(err.error?.message ?? 'Không thể tải danh sách phòng ban'),
        });
        this.load();
    }

    load() {
        this.loading.set(true);
        this.pageError.set('');
        this.userService.findAll().subscribe({
            next: (data) => {
                this.users.set(data);
                this.loading.set(false);
            },
            error: (err) => {
                this.loading.set(false);
                this.pageError.set(err.error?.message ?? 'Không thể tải danh sách người dùng');
            },
        });
    }

    // ---------- Hiển thị ----------

    roleLabel(name: string): string {
        return this.roles().find((r) => r.name === name)?.label ?? name;
    }

    statusLabel(status: UserStatus): string {
        switch (status) {
            case 'ACTIVE':
                return 'Hoạt động';
            case 'INACTIVE':
                return 'Ngừng hoạt động';
            case 'LOCKED':
                return 'Đã khóa';
            default:
                return status;
        }
    }

    isSelf(u: UserResponse): boolean {
        const me = this.authService.user()?.email ?? '';
        return !!me && u.email.toLowerCase() === me.toLowerCase();
    }

    isEditingSelf(): boolean {
        const id = this.editingId();
        const u = this.users().find((x) => x.id === id);
        return !!u && this.isSelf(u);
    }

    // ---------- Thêm / Sửa ----------

    openCreateModal() {
        this.editingId.set(null);
        this.formFullName = '';
        this.formEmail = '';
        this.formPhone = '';
        this.formPassword = '';
        this.formDepartmentId = null;
        this.additionalIds = [];
        this.formStatus = 'ACTIVE';
        this.formRoles.set(this.roles().some((r) => r.name === 'STAFF') ? ['STAFF'] : []);
        this.modalError.set('');
        this.pageSuccess.set('');
        this.showModal.set(true);
        setTimeout(() => document.getElementById('userFullName')?.focus());
    }

    openEditModal(u: UserResponse) {
        this.editingId.set(u.id);
        this.formFullName = u.fullName;
        this.formEmail = u.email;
        this.formPhone = u.phone ?? '';
        this.formPassword = '';
        this.formDepartmentId = u.departmentId;
        this.additionalIds = u.assignments.filter(a => a.additional).map(a => a.departmentId);
        this.formStatus = u.status;
        this.formRoles.set([...u.roles]);
        this.modalError.set('');
        this.pageSuccess.set('');
        this.showModal.set(true);
        setTimeout(() => document.getElementById('userFullName')?.focus());
    }

    closeModal() {
        if (this.submitting()) return;
        this.showModal.set(false);
    }

    toggleDepartment(id: number, event: Event) {
        const checked = (event.target as HTMLInputElement).checked;
        this.additionalIds = checked ? [...this.additionalIds, id] : this.additionalIds.filter(value => value !== id);
    }

    toggleFormRole(name: string, event: Event) {
        const checked = (event.target as HTMLInputElement).checked;
        const next = new Set(this.formRoles());
        if (checked) {
            next.add(name);
        } else {
            next.delete(name);
        }
        this.formRoles.set([...next]);
    }

    saveUser() {
        const fullName = this.formFullName.trim();
        const email = this.formEmail.trim();
        const isCreate = this.editingId() === null;

        if (!fullName) {
            this.modalError.set('Họ tên không được để trống');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            this.modalError.set('Email không đúng định dạng');
            return;
        }
        if (isCreate && this.formPassword.length < 6) {
            this.modalError.set('Mật khẩu phải có ít nhất 6 ký tự');
            return;
        }
        if (isCreate && this.formRoles().length === 0) {
            this.modalError.set('Vui lòng chọn ít nhất một vai trò');
            return;
        }

        const payload: UserRequest = {
            fullName,
            email,
            phone: this.formPhone.trim() || null,
            departmentId: this.formDepartmentId ? Number(this.formDepartmentId) : null,
            status: this.formStatus,
            additionalDepartmentIds: this.additionalIds.filter(id => id !== this.formDepartmentId),
        };
        if (isCreate) {
            payload.roles = this.formRoles();
            payload.password = this.formPassword;
        }

        this.submitting.set(true);
        this.modalError.set('');

        const id = this.editingId();
        const request$ = id ? this.userService.update(id, payload) : this.userService.create(payload);

        request$.subscribe({
            next: () => {
                this.submitting.set(false);
                this.showModal.set(false);
                this.pageSuccess.set(isCreate ? 'Đã tạo người dùng mới' : 'Đã cập nhật người dùng');
                this.load();
            },
            error: (err) => {
                this.submitting.set(false);
                this.modalError.set(err.error?.message ?? 'Lưu người dùng thất bại');
            },
        });
    }

    // ---------- Khóa / Mở khóa ----------

    toggleLock(u: UserResponse) {
        const next: UserStatus = u.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
        const text =
            next === 'LOCKED'
                ? `Khóa tài khoản "${u.fullName}"? Người này sẽ không đăng nhập được nữa.`
                : `Mở khóa tài khoản "${u.fullName}"?`;
        if (!window.confirm(text)) return;

        this.pageError.set('');
        this.pageSuccess.set('');
        this.userService.updateStatus(u.id, next).subscribe({
            next: () => {
                this.pageSuccess.set(next === 'LOCKED' ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản');
                this.load();
            },
            error: (err) => this.pageError.set(err.error?.message ?? 'Không thể đổi trạng thái tài khoản'),
        });
    }

    // ---------- Đặt lại mật khẩu ----------

    openResetModal(u: UserResponse) {
        this.resetTarget.set(u);
        this.resetPassword = '';
        this.resetConfirm = '';
        this.resetError.set('');
        this.pageSuccess.set('');
        setTimeout(() => document.getElementById('resetPassword')?.focus());
    }

    closeResetModal() {
        if (this.resetting()) return;
        this.resetTarget.set(null);
    }

    saveReset() {
        const target = this.resetTarget();
        if (!target) return;

        if (this.resetPassword.length < 6) {
            this.resetError.set('Mật khẩu phải có ít nhất 6 ký tự');
            return;
        }
        if (this.resetPassword !== this.resetConfirm) {
            this.resetError.set('Mật khẩu nhập lại không khớp');
            return;
        }

        this.resetting.set(true);
        this.resetError.set('');
        this.userService.resetPassword(target.id, this.resetPassword).subscribe({
            next: () => {
                this.resetting.set(false);
                this.resetTarget.set(null);
                this.pageSuccess.set(`Đã đặt lại mật khẩu cho ${target.fullName}`);
            },
            error: (err) => {
                this.resetting.set(false);
                this.resetError.set(err.error?.message ?? 'Đặt lại mật khẩu thất bại');
            },
        });
    }
}
