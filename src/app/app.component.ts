import { Component } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  imports: [ RouterModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent{
  constructor(
  private authService: AuthService,
  private router: Router,
  // ...other services
) {}
  async logout() {
  await this.authService.logout();
  await this.router.navigateByUrl('/login');
}
}
