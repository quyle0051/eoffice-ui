import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { tap } from 'rxjs';

interface Notice {
    message: string;
    error: boolean;
}

@Injectable({ providedIn: 'root' })
export class Notifications {
    readonly items = signal<Notice[]>([]);

    show(message: string, error = false) {
        const notice = { message, error };
        this.items.update(items => [...items, notice]);
        setTimeout(() => this.items.update(items => items.filter(item => item !== notice)), 5000);
    }
}

const messages: Record<string, string> = {
    'submit-chief': 'Đã trình Chánh văn phòng.',
    'forward-director': 'Đã gửi ý kiến và trình Giám đốc.',
    'approve-director': 'Đã lưu bút phê của Giám đốc.',
    dispatch: 'Đã phân phối văn bản.',
    'dispatch-task': 'Đã phân phối văn bản và giao việc.',
    'paper-directives': 'Đã lưu bản bút phê giấy.',
    attachment: 'Đã tải tệp lên.',
    issue: 'Đã phát hành văn bản.',
    archive: 'Đã lưu trữ văn bản.',
    finish: 'Đã kết thúc công việc.',
    status: 'Đã cập nhật trạng thái.',
    subtasks: 'Đã tạo công việc con.',
    posts: 'Đã đăng bài.',
    comments: 'Đã gửi bình luận.',
    roles: 'Đã cập nhật quyền.',
    password: 'Đã đặt lại mật khẩu.',
};

export const notifyActions: HttpInterceptorFn = (request, next) => {
    if (!request.url.startsWith('/api/') || !['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
        return next(request);
    }

    const notifications = inject(Notifications);
    const action = request.url.split('?')[0].split('/').pop() ?? '';
    // Opening a document also uses POST to record its first read.
    const isMutation = request.method !== 'POST' || Object.hasOwn(messages, action)
        || /^\/api\/(incoming-documents|outgoing-documents|internal-documents|departments|document-books|document-types|organs|task-groups|users)$/.test(request.url);
    const fallback = request.method === 'DELETE' ? 'Đã xóa thành công.' : 'Đã lưu thay đổi.';
    return next(request).pipe(tap({
        next: event => {
            if (isMutation && event instanceof HttpResponse) {
                notifications.show(messages[action] ?? fallback);
            }
        },
        error: (error: HttpErrorResponse) => {
            const message = error.error?.message ?? error.error?.detail;
            notifications.show(typeof message === 'string' && message.trim()
                ? message : 'Thao tác thất bại. Vui lòng thử lại.', true);
        },
    }));
};
