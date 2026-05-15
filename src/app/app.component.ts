import { Component } from '@angular/core';
import { QuestionResponseComponent } from './components/question-response/question-response.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [QuestionResponseComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'ai-debate';
}