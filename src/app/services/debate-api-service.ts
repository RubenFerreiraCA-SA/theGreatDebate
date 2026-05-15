import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  DebateApiRequest,
  DebateApiResponse
} from './debate.models';

@Injectable({
  providedIn: 'root'
})
export class DebateApiService {
  private readonly baseUrl = '/api/debate';

  constructor(private readonly http: HttpClient) {}

  askParty(request: DebateApiRequest): Observable<DebateApiResponse> {
    return this.http.post<DebateApiResponse>(
      `${this.baseUrl}/ask-party`,
      request
    );
  }
}