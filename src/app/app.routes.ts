import { DocumentDetail } from './pages/document-detail/document-detail';
import { Routes } from '@angular/router';
import { Login } from './pages/login/login';
import { Home } from './pages/home/home';
import { Placeholder } from './pages/placeholder/placeholder';
import { MainLayout } from './layout/main-layout/main-layout';
import { DocumentBooks } from './pages/document-books/document-books';
import { IncomingDocuments } from './pages/incoming-documents/incoming-documents';
import { IncomingDocumentForm } from './pages/incoming-document-form/incoming-document-form';
import { IncomingDocumentDispatch } from './pages/incoming-document-dispatch/incoming-document-dispatch';
import { TaskList } from './pages/task-list/task-list';
import { TaskDetail } from './pages/task-detail/task-detail';
import { OutgoingDocuments } from './pages/outgoing-documents/outgoing-documents';
import { OutgoingDocumentForm } from './pages/outgoing-document-form/outgoing-document-form';
import { InternalDocuments } from './pages/internal-documents/internal-documents';
import { InternalDocumentForm } from './pages/internal-document-form/internal-document-form';
import { TaskGroups } from './pages/task-groups/task-groups';
import { Roles } from './pages/roles/roles';
import { roleGuard } from './guards/role.guard';
import { DocumentTypes } from './pages/document-types/document-types';
import { Organs } from './pages/organs/organs';
import { Users } from './pages/users/users';
import { Departments } from './pages/departments/departments';

const CLERK_ROLES = ['ADMIN', 'CLERK'];
const ADMIN_ONLY = ['ADMIN'];

const todo = (path: string, title: string, group: string) => ({
    path,
    component: Placeholder,
    data: { title, group },
});

export const routes: Routes = [
    { path: '', redirectTo: 'login', pathMatch: 'full' },
    { path: 'login', component: Login },
    {
        path: '',
        component: MainLayout,
        children: [
            { path: 'home', component: Home },
            { path: 'documents/incoming/:id/dispatch', component: IncomingDocumentDispatch, canActivate: [roleGuard], data: { roles: CLERK_ROLES } },
            // Quản lý văn bản
            { path: 'documents/incoming/new', component: IncomingDocumentForm, canActivate: [roleGuard], data: { roles: CLERK_ROLES } },
            { path: 'documents/incoming', component: IncomingDocuments },
            { path: 'documents/outgoing', component: OutgoingDocuments },
            { path: 'documents/outgoing/new', component: OutgoingDocumentForm },
            { path: 'documents/outgoing/:id/edit', component: OutgoingDocumentForm },
            { path: 'documents/internal', component: InternalDocuments },
            { path: 'documents/internal/new', component: InternalDocumentForm, canActivate: [roleGuard], data: { roles: CLERK_ROLES } },
            { path: 'documents/internal/:id/edit', component: InternalDocumentForm, canActivate: [roleGuard], data: { roles: CLERK_ROLES } },
            { path: 'documents/incoming/:id', component: DocumentDetail, data: { kind: 'incoming' } },
            { path: 'documents/outgoing/:id', component: DocumentDetail, data: { kind: 'outgoing' } },
            { path: 'documents/internal/:id', component: DocumentDetail, data: { kind: 'internal' } },
            todo('case-files', 'Hồ sơ lưu trữ', 'Quản lý văn bản'),


            // Công việc
            { path: 'tasks/new', component: IncomingDocuments, canActivate: [roleGuard], data: { roles: CLERK_ROLES, pickingForDispatch: true } },
            { path: 'tasks/assigned', component: TaskList },
            { path: 'tasks/supported', component: TaskList },
            { path: 'tasks/supervised', component: TaskList },
            { path: 'tasks/created', component: TaskList },
            { path: 'tasks/:id', component: TaskDetail },
            { path: 'task-groups', component: TaskGroups },

            // Danh mục
            { path: 'document-books', component: DocumentBooks, canActivate: [roleGuard], data: { roles: CLERK_ROLES } },
            { path: 'document-types', component: DocumentTypes, canActivate: [roleGuard], data: { roles: CLERK_ROLES } },
            { path: 'organs', component: Organs, canActivate: [roleGuard], data: { roles: CLERK_ROLES } },

            // Quản trị hệ thống
            { path: 'admin/users', component: Users, canActivate: [roleGuard], data: { roles: ADMIN_ONLY } },
            { path: 'admin/departments', component: Departments, canActivate: [roleGuard], data: { roles: ADMIN_ONLY } },
            { path: 'admin/roles', component: Roles, canActivate: [roleGuard], data: { roles: ADMIN_ONLY } },
            todo('admin/activity-logs', 'Nhật ký hoạt động', 'Quản trị hệ thống'),
        ],
    },

    { path: '**', redirectTo: 'home' },
];