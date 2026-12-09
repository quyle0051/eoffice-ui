import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED';

export interface DepartmentAssignment {
    departmentId: number;
    departmentName: string;
    primaryUnit: boolean;
    additional: boolean;
    positions: string[];
}

export interface UserResponse {
    id: number;
    fullName: string;
    email: string;
    phone: string | null;
    departmentId: number | null;
    departmentName: string | null;
    assignments: DepartmentAssignment[];
    status: UserStatus;
    roles: string[];
}

export interface UserRequest {
    fullName: string;
    email: string;
    phone?: string | null;
    /** Chỉ gửi khi tạo mới */
    password?: string | null;
    departmentId?: number | null;
    additionalDepartmentIds?: number[];
    status?: UserStatus;
    roles?: string[];
}

@Injectable({ providedIn: 'root' })
export class UserService {
    private readonly api = '/api/users';

    constructor(private http: HttpClient) { }

    findAll(): Observable<UserResponse[]> {
        return this.http.get<UserResponse[]>(this.api, { withCredentials: true });
    }

    create(req: UserRequest): Observable<UserResponse> {
        return this.http.post<UserResponse>(this.api, req, { withCredentials: true });
    }

    update(id: number, req: UserRequest): Observable<UserResponse> {
        return this.http.put<UserResponse>(`${this.api}/${id}`, req, { withCredentials: true });
    }

    updateRoles(id: number, roles: string[]): Observable<UserResponse> {
        return this.http.put<UserResponse>(`${this.api}/${id}/roles`, { roles }, { withCredentials: true });
    }

    updateStatus(id: number, status: UserStatus): Observable<UserResponse> {
        return this.http.put<UserResponse>(`${this.api}/${id}/status`, { status }, { withCredentials: true });
    }

    resetPassword(id: number, newPassword: string): Observable<void> {
        return this.http.put<void>(`${this.api}/${id}/password`, { newPassword }, { withCredentials: true });
    }
}
