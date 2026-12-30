import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { RoleResponse, RoleService } from '../../services/role.service';
import { UserResponse, UserService } from '../../services/user.service';
import { normalizeText } from '../../shared/text';

@Component({
    selector: 'app-roles',
    imports: [FormsModule, RouterLink],
    templateUrl: './roles.html',
    styleUrl: '../../shared/crud-page.css',
})
export class Roles implements OnInit {
    roles = signal<RoleResponse[]>([]);
    users = signal<UserResponse[]>([]);
    loading = signal(false);
    keyword = signal('');
    pageError = signal('');
    pageSuccess = signal('');

    /** Vai trò đang chỉnh nhưng chưa lưu, theo id người dùng. Không có khóa nghĩa là chưa chỉnh gì. */
    draft = signal<Record<number, string[]>>({});
    /** id người dùng đang được lưu (để khóa nút trong lúc chờ). */
    savingId = signal<number | null>(null);

    filteredUsers = computed(() => {
        const kw = normalizeText(this.keyword().trim());
        if (!kw) return this.users();
        return this.users().filter(
            (u) =>
                normalizeText(u.fullName).includes(kw) ||
                normalizeText(u.email).includes(kw) ||
                u.assignments.some(a => normalizeText([a.departmentName, ...a.positions].join(" ")).includes(kw))
        );
    });

    constructor(
        private roleService: RoleService,
        private userService: UserService,
        private authService: AuthService
    ) { }

    ngOnInit() {
        this.roleService.findAll().subscribe({
            next: (data) => this.roles.set(data),
            error: (err) => this.pageError.set(err.error?.message ?? 'Không thể tải danh sách vai trò'),
        });
        this.load();
    }

    load() {
        this.loading.set(true);
        this.userService.findAll().subscribe({
            next: (data) => {
                this.users.set(data);
                this.draft.set({});
                this.loading.set(false);
            },
            error: (err) => {
                this.loading.set(false);
                this.pageError.set(err.error?.message ?? 'Không thể tải danh sách người dùng');
            },
        });
    }

    /** Số người đang có vai trò này (tính theo dữ liệu đã lưu). */
    countOf(roleName: string): number {
        return this.users().filter((u) => u.roles.includes(roleName)).length;
    }

    isSelf(u: UserResponse): boolean {
        const me = this.authService.user()?.email ?? '';
        return !!me && u.email.toLowerCase() === me.toLowerCase();
    }

    current(u: UserResponse): string[] {
        return this.draft()[u.id] ?? u.roles;
    }

    has(u: UserResponse, role: string): boolean {
        return this.current(u).includes(role);
    }

    dirty(u: UserResponse): boolean {
        const a = [...this.current(u)].sort((x, y) => x.localeCompare(y)).join(',');
        const b = [...u.roles].sort((x, y) => x.localeCompare(y)).join(',');
        return a !== b;
    }

    toggle(u: UserResponse, role: string, event: Event) {
        const checked = (event.target as HTMLInputElement).checked;
        const next = new Set(this.current(u));
        if (checked) {
            next.add(role);
        } else {
            next.delete(role);
        }
        this.draft.update((d) => ({ ...d, [u.id]: [...next] }));
        this.pageSuccess.set('');
    }

    reset(u: UserResponse) {
        this.draft.update((d) => {
            const copy = { ...d };
            delete copy[u.id];
            return copy;
        });
    }

    save(u: UserResponse) {
        const roles = this.current(u);
        if (roles.length === 0) {
            this.pageError.set('Mỗi người dùng cần có ít nhất một vai trò');
            return;
        }

        this.pageError.set('');
        this.pageSuccess.set('');
        this.savingId.set(u.id);
        this.userService.updateRoles(u.id, roles).subscribe({
            next: (updated) => {
                this.savingId.set(null);
                this.users.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
                this.reset(u);
                this.pageSuccess.set(`Đã cập nhật vai trò cho ${updated.fullName}`);
            },
            error: (err) => {
                this.savingId.set(null);
                this.pageError.set(err.error?.message ?? 'Không thể cập nhật vai trò');
            },
        });
    }
}
