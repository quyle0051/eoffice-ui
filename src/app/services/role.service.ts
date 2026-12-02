import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface RoleResponse {
    id: number;
    /** Mã vai trò, ví dụ ADMIN, CLERK */
    name: string;
    /** Tên hiển thị tiếng Việt */
    label: string;
    description: string;
}

@Injectable({ providedIn: 'root' })
export class RoleService {
    private readonly api = '/api/roles';

    constructor(private http: HttpClient) { }

    findAll(): Observable<RoleResponse[]> {
        return this.http.get<RoleResponse[]>(this.api, { withCredentials: true });
    }
}
