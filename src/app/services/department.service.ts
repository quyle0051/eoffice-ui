import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface UserBrief {
    id: number;
    fullName: string;
    email: string;
}

export interface DepartmentResponse {
    id: number;
    name: string;
    shortName: string | null;
    parentId: number | null;
    parentName: string | null;
    head: UserBrief | null;
    deputies: UserBrief[];
    clerks: UserBrief[];
}

export interface DepartmentRequest {
    name: string;
    shortName?: string | null;
    parentId?: number | null;
    headId?: number | null;
    deputyIds: number[];
    clerkIds: number[];
}

@Injectable({ providedIn: 'root' })
export class DepartmentService {
    private readonly api = '/api/departments';

    constructor(private http: HttpClient) { }

    findAll(): Observable<DepartmentResponse[]> {
        return this.http.get<DepartmentResponse[]>(this.api, { withCredentials: true });
    }

    create(req: DepartmentRequest): Observable<DepartmentResponse> {
        return this.http.post<DepartmentResponse>(this.api, req, { withCredentials: true });
    }

    update(id: number, req: DepartmentRequest): Observable<DepartmentResponse> {
        return this.http.put<DepartmentResponse>(`${this.api}/${id}`, req, { withCredentials: true });
    }

    delete(id: number): Observable<void> {
        return this.http.delete<void>(`${this.api}/${id}`, { withCredentials: true });
    }
}
