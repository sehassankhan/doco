import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EmployeeService, Employee } from '../../services/employee.service';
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
export class EmployeesComponent {

  employees$!: Observable<Employee[]>;

  constructor(private employeeService: EmployeeService) {
    this.employees$ = this.employeeService.getEmployees();
    this.employees$.forEach((emp:any)=>{
    console.log("dddd", emp)

    })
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
    totalTimeSeconds: 0
  }));

      await this.employeeService.bulkAddEmployees(employees);
      alert('Upload complete');
    };

    reader.readAsBinaryString(file);
  }
}
