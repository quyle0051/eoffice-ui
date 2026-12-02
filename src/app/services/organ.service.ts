import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface OrganResponse {
    id: number;
    organId: string;
    organName: string;
    address: string | null;
    email: string | null;
    phone: string | null;
}

export interface OrganRequest {
    organId: string;
    organName: string;
    address?: string | null;
    email?: string | null;
    phone?: string | null;
}

@Injectable({ providedIn: 'root' })
export class OrganService {
    private readonly api = '/api/organs';

    constructor(private http: HttpClient) { }

    findAll(): Observable<OrganResponse[]> {
        return this.http.get<OrganResponse[]>(this.api, { withCredentials: true });
    }

    create(req: OrganRequest): Observable<OrganResponse> {
        return this.http.post<OrganResponse>(this.api, req, { withCredentials: true });
    }

    update(id: number, req: OrganRequest): Observable<OrganResponse> {
        return this.http.put<OrganResponse>(`${this.api}/${id}`, req, { withCredentials: true });
    }

    delete(id: number): Observable<void> {
        return this.http.delete<void>(`${this.api}/${id}`, { withCredentials: true });
    }
}
