import { Routes } from '@angular/router';
import { EmployeesComponent } from './pages/employees/employees.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { TrainingsComponent } from './pages/trainings/trainings.component';
import { EmployeeDetailComponent } from './pages/employee-detail/employee-detail.component';
import { LoginComponent } from './pages/login/login.component';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
      { path: 'login', component: LoginComponent },
    { path: '', component: DashboardComponent, canActivate: [authGuard] },
    { path: 'employees', component: EmployeesComponent, canActivate: [authGuard] },
    { path: 'trainings', component: TrainingsComponent , canActivate: [authGuard]},
    { path: 'employees/:id', component: EmployeeDetailComponent, canActivate: [authGuard] },
    { path: '**', redirectTo: '' }
];
