import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class DiagnosisService {
  private baseUrl = 'http://localhost:3000/api';

  constructor(private http: HttpClient) {}

  /** Exporta un informe guardado como markdown */
  exportMarkdown(id: number): Observable<string> {
    return this.http.get(`${this.baseUrl}/export/markdown/${id}`, { responseType: 'text' });
  }
}
