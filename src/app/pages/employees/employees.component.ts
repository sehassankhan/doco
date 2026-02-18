import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EmployeeService, Employee, EmployeeCursor } from '../../services/employee.service';
import { debounceTime, distinctUntilChanged, Observable, Subject } from 'rxjs';
import * as XLSX from 'xlsx';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-employees',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './employees.component.html',
  styleUrls: ['./employees.component.scss']
})
export class EmployeesComponent implements OnInit {
  pageSize = 25;
  private destroyRef = inject(DestroyRef);

  employees = signal<Employee[]>([]);
  loading = signal(false);
  error = signal<string>('');
  search = signal('');
  searchBy = signal<'name' | 'employeeId'>('name');
  statusFilter = signal<'all' | 'active' | 'inactive'>('active'); // default active


  // pagination state
  cursorStack = signal<EmployeeCursor[]>([]); // history for "Prev"
  cursor = signal<EmployeeCursor>(null);      // current "startAfter" cursor
  nextCursor = signal<EmployeeCursor>(null);  // cursor to go next
  private searchInput$ = new Subject<string>();

  constructor(private employeeService: EmployeeService) {
  }
  ngOnInit(): void {
        this.loadFirst();

    this.searchInput$
      .pipe(
        debounceTime(300),        // wait 300ms after typing stops
        distinctUntilChanged(),   // ignore same value
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((value) => {
        this.search.set(value);
        this.applyFilters();
      });
  }

  onSearchInput(value: string) {
    this.searchInput$.next(value.trim());
  }

  onSearchByChange(value: 'name' | 'employeeId') {
  this.searchBy.set(value);
  this.applyFilters();
}

  onStatusChange(value: 'all' | 'active' | 'inactive') {
    this.statusFilter.set(value);
    this.applyFilters();
  }

  async loadFirst() {
    this.cursorStack.set([]);
    this.cursor.set(null);
    await this.loadPage();
  }

  async loadPage() {
    this.loading.set(true);
    this.error.set('');
    try {
      const res = await this.employeeService.getEmployeesPageFiltered(
        this.pageSize,
        this.cursor(),
        {
          status: this.statusFilter(),
          search: this.search(),
          searchBy: this.searchBy()
        }
      ); this.employees.set(res.employees);
      this.nextCursor.set(res.nextCursor);
    } catch (e: any) {
      this.error.set(e?.message ?? 'Failed to load employees');
    } finally {
      this.loading.set(false);
    }
  }
  async next() {
    const nc = this.nextCursor();
    if (!nc) return;

    // push current cursor for back navigation
    this.cursorStack.update((s) => [...s, this.cursor()]);
    this.cursor.set(nc);
    await this.loadPage();
  }

  async prev() {
    const stack = this.cursorStack();
    if (!stack.length) return;

    const prevCursor = stack[stack.length - 1];
    this.cursorStack.set(stack.slice(0, -1));
    this.cursor.set(prevCursor);
    await this.loadPage();
  }
  async onFileChange(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = async (e: any) => {
      const workbook = XLSX.read(e.target.result, { type: 'binary' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(sheet);

      const employees: Employee[] = data
        .filter((row: any) => row.employeeId && row.name)
        .map((row: any) => ({
          employeeId: String(row.employeeId).trim(),
          name: String(row.name).trim(),
          department: row.department ? String(row.department).trim() : '',
          totalTimeSeconds: 0,
          status: row.status
        }));

      await this.employeeService.syncEmployeesFromSheet(employees);
      alert('Upload complete');
    };

    reader.readAsBinaryString(file);
  }

  applyFilters() {
    // reset pagination and reload
    this.cursorStack.set([]);
    this.cursor.set(null);
    this.loadPage();
  }

  async exportToExcel() {
  if (this.loading()) return;

  const employees = this.employees();

  if (!employees.length) {
    alert('No employees to export');
    return;
  }

  const exportData = employees.map(e => ({
    EmployeeID: e.employeeId,
    Name: e.name,
    Department: e.department,
    Status: e.status,
    TotalTimeSeconds: e.totalTimeSeconds ?? 0,
    LastClockIn: e.lastClockIn
      ? new Date(e.lastClockIn).toLocaleString()
      : ''
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(workbook, worksheet, 'Employees');

  const today = new Date().toISOString().slice(0, 10);

  XLSX.writeFile(workbook, `employees_export_${today}.xlsx`);
}

}
