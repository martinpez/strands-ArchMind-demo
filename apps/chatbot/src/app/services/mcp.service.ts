import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { McpStatus } from '../contracts/Chat';

@Injectable({ providedIn: 'root' })
export class McpService {
  private apiUrl = 'http://localhost:3000/api/mcp/status';

  constructor(private http: HttpClient) {}

  getStatus(): Observable<McpStatus> {
    return this.http.get<McpStatus>(this.apiUrl);
  }
}
