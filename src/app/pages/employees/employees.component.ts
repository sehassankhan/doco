import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EmployeeService, Employee, EmployeeCursor } from '../../services/employee.service';
import { Observable } from 'rxjs';
import * as XLSX from 'xlsx';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-employees',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './employees.component.html',
  styleUrls: ['./employees.component.scss']
})
export class EmployeesComponent implements OnInit{
pageSize = 2;

 employees = signal<Employee[]>([]);
  loading = signal(false);
  error = signal<string>('');

    // pagination state
  cursorStack = signal<EmployeeCursor[]>([]); // history for "Prev"
  cursor = signal<EmployeeCursor>(null);      // current "startAfter" cursor
  nextCursor = signal<EmployeeCursor>(null);  // cursor to go next

  constructor(private employeeService: EmployeeService) {
  }
  ngOnInit(): void {
    this.loadFirst();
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
      const res = await this.employeeService.getEmployeesPage(this.pageSize, this.cursor());
      this.employees.set(res.employees);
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
}
