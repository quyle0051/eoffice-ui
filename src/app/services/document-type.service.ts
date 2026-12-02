import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface DocumentTypeResponse {
    id: number;
    name: string;
    abbreviation: string;
    category: string;
}

export interface DocumentTypeRequest {
    name: string;
    abbreviation?: string | null;
    category: string;
}

@Injectable({ providedIn: 'root' })
export class DocumentTypeService {
    private readonly api = '/api/document-types';

    constructor(private http: HttpClient) { }

    findAll(): Observable<DocumentTypeResponse[]> {
        return this.http.get<DocumentTypeResponse[]>(this.api, { withCredentials: true });
    }

    create(req: DocumentTypeRequest): Observable<DocumentTypeResponse> {
        return this.http.post<DocumentTypeResponse>(this.api, req, { withCredentials: true });
    }

    update(id: number, req: DocumentTypeRequest): Observable<DocumentTypeResponse> {
        return this.http.put<DocumentTypeResponse>(`${this.api}/${id}`, req, { withCredentials: true });
    }

    delete(id: number): Observable<void> {
        return this.http.delete<void>(`${this.api}/${id}`, { withCredentials: true });
    }
}