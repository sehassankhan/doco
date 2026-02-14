import { Routes } from '@angular/router';
import { EmployeesComponent } from './pages/employees/employees.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { TrainingsComponent } from './pages/trainings/trainings.component';
import { EmployeeDetailComponent } from './pages/employee-detail/employee-detail.component';

export const routes: Routes = [  { path: '', component: DashboardComponent } , { path: 'employees', component: EmployeesComponent },
 { path: 'trainings', component: TrainingsComponent }, { path: 'employees/:id', component: EmployeeDetailComponent },{ path: '**', redirectTo: '' }
];
