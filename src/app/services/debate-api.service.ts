import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiConfigService } from './api-config.service';
import { DebateApiRequest } from '../models/debate-api-request';
import { DebateApiResponse } from '../models/debate-api-response';

@Injectable({
  providedIn: 'root'
})
export class DebateApiService {
  constructor(
    private readonly http: HttpClient,
    private readonly apiConfigService: ApiConfigService
  ) {}

  askParty(request: DebateApiRequest): Observable<DebateApiResponse> {
    return this.http.post<DebateApiResponse>(
      `${this.apiConfigService.getDebateApiBaseUrl()}/ask-party`,
      request
    );
  }
}