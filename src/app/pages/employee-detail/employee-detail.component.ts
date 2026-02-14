import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { Observable, switchMap, map, of } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { EmployeeService, Employee } from '../../services/employee.service';
import { EmployeeTrainingService, EmployeeTrainingRow } from '../../services/employee-training.service';

@Component({
  selector: 'app-employee-detail',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './employee-detail.component.html',
  styleUrls: ['./employee-detail.component.scss']
})
export class EmployeeDetailComponent implements OnInit {
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);

  employeeDocId = '';
  employee$!: Observable<Employee | null>;
  trainingRows$!: Observable<EmployeeTrainingRow[]>;

  constructor(
    private employeeService: EmployeeService,
    private employeeTrainingService: EmployeeTrainingService
  ) {}

  ngOnInit(): void {
    // get :id from route
    this.employee$ = this.route.paramMap.pipe(
      map(p => p.get('id') ?? ''),
      switchMap((id) => {
        this.employeeDocId = id;
        if (!id) return of(null);
        return this.employeeService.getEmployeeByDocId(id);
      })
    );

    this.trainingRows$ = this.route.paramMap.pipe(
      map(p => p.get('id') ?? ''),
      switchMap((id) => id ? this.employeeTrainingService.getByEmployeeDocId(id) : of([]))
    );

    // (optional) keep subscriptions safe if you add any later
    this.employee$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    this.trainingRows$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  formatTime(seconds: number): string {
    const s = Math.max(0, Math.floor(seconds || 0));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    return `${this.pad(hrs)}:${this.pad(mins)}:${this.pad(secs)}`;
  }

  private pad(v: number) {
    return v.toString().padStart(2, '0');
  }
}
