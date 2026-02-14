import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { Training } from '../../models/training.model';
import { TrainingService } from '../../services/training.service';

@Component({
  selector: 'app-trainings',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './trainings.component.html',
  styleUrls: ['./trainings.component.scss']
})
export class TrainingsComponent {
  trainings$: Observable<Training[]>;

  name = new FormControl('', { nonNullable: true, validators: [Validators.required] });

  saving = false;

  constructor(private trainingService: TrainingService) {
    this.trainings$ = this.trainingService.getTrainings();
  }

  async create() {
    if (this.name.invalid) return;

    this.saving = true;
    try {
      await this.trainingService.addTraining(this.name.value);
      this.name.setValue('');
    } finally {
      this.saving = false;
    }
  }
}
