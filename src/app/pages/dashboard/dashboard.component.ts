import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Employee, EmployeeService } from '../../services/employee.service';
import { interval, Observable } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TrainingService } from '../../services/training.service';
import { Training } from '../../models/training.model';
import { EmployeeTrainingRow, EmployeeTrainingService } from '../../services/employee-training.service';

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private destroyRef = inject(DestroyRef);
  trainings$!: Observable<Training[]>;
  selectedTrainingId = new FormControl<string>('', { nonNullable: true });

  private trainingsCache: Training[] = [];
  private employeesCache: Employee[] = [];

  // Clock UI
  currentTime = '';
  currentDate = '';

  // Data
  employees$!: Observable<Employee[]>;

  // Selection + Search (Angular 20 friendly)
  search = signal('');
  selected = signal<Record<string, boolean>>({}); // docId => selected

  // (Optional) if you still have any select element bound to a FormControl somewhere
  selectedEmployees = new FormControl<string[]>([]);

  constructor(private employeeService: EmployeeService,
    private trainingService: TrainingService,
    private employeeTrainingService: EmployeeTrainingService) { }
activeClocks$!: Observable<EmployeeTrainingRow[]>;
activeByEmployee = signal<Record<string, EmployeeTrainingRow>>({});

now = signal(Date.now());
  ngOnInit(): void {


    this.updateClock();

    interval(1000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.updateClock());
    this.employees$ = this.employeeService.getEmployees();
    this.trainings$ = this.trainingService.getTrainings();

    this.employees$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(e => (this.employeesCache = e));

    this.trainings$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(t => (this.trainingsCache = t));
      // subscribe active clocks and build a map: employeeDocId -> active clock record
this.activeClocks$ = this.employeeTrainingService.getActiveClocks();

this.activeClocks$
  .pipe(takeUntilDestroyed(this.destroyRef))
  .subscribe((rows) => {
    const map: Record<string, EmployeeTrainingRow> = {};
    for (const r of rows) {
      if (r.employeeDocId && r.lastClockIn) map[r.employeeDocId] = r;
    }
    this.activeByEmployee.set(map);
  });
  }

  // ---------- Search ----------
  setSearch(value: string) {
    this.search.set(value ?? '');
  }

  // ---------- Selection ----------
  toggleSelect(docId: string, checked: boolean) {
    this.selected.update((curr) => ({ ...curr, [docId]: checked }));
  }

  clearSelection() {
    this.selected.set({});
  }

  getSelectedIds(): string[] {
    const map = this.selected();
    return Object.keys(map).filter((k) => map[k]);
  }

  // ---------- Time Formatting ----------
  formatTime(seconds: number): string {
    const s = Math.max(0, Math.floor(seconds || 0));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    return `${this.pad(hrs)}:${this.pad(mins)}:${this.pad(secs)}`;
  }

  private pad(value: number): string {
    return value.toString().padStart(2, '0');
  }

  private updateClock() {
    const now = new Date();

    this.currentTime = now.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    this.currentDate = now.toLocaleDateString(undefined, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  getClockedInCount(employees: Employee[]): number {
    return employees.filter(e => e.lastClockIn != null).length;
  }

  private getSelectedEmployees(): Employee[] {
    const ids = new Set(this.getSelectedIds());
    return this.employeesCache.filter(e => e.id && ids.has(e.id));
  }

  private getSelectedTraining(): Training | undefined {
    const id = this.selectedTrainingId.value;
    return this.trainingsCache.find(t => t.id === id);
  }

  async clockInSelected() {
    const training = this.getSelectedTraining();
    if (!training?.id) {
      alert('Please select a training first.');
      return;
    }

    const employees = this.getSelectedEmployees();
    if (!employees.length) return;

    await this.employeeTrainingService.clockInTraining(training, employees);
    this.clearSelection();
  }

  async clockOutSelected() {
    const trainingId = this.selectedTrainingId.value;
    if (!trainingId) {
      alert('Please select a training first.');
      return;
    }

    const ids = this.getSelectedIds();
    if (!ids.length) return;

    await this.employeeTrainingService.clockOutTraining(trainingId, ids);
    this.clearSelection();
  }

getActiveClock(empDocId: string | undefined): EmployeeTrainingRow | undefined {
  if (!empDocId) return undefined;
  return this.activeByEmployee()[empDocId];
}

elapsedSince(ts: number): number {
  return Math.max(0, Math.floor((this.now() - ts) / 1000));
}
}
