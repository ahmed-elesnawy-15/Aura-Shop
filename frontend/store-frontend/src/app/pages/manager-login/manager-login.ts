
import { Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Auth } from '../../services/auth';
import { CommonModule } from '@angular/common';
import { StoreNavbar } from '../../shared/store-navbar';
import { TranslatePipe } from '../../shared/translate.pipe';

@Component({
  selector: 'app-manager-login',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, StoreNavbar, TranslatePipe],
  templateUrl: './manager-login.html',
  styleUrl: './manager-login.css',
})
export class ManagerLogin {
  email = 'manager@example.com';
  password = '';
  errorMessage = '';
  isLoading = false;

  constructor(
    private auth: Auth,
    private router: Router,
  ) {}

  onLogin(): void {
    this.errorMessage = '';

    if (!this.email.trim() || !this.password) {
      this.errorMessage = 'Please enter your email and password.';
      return;
    }

    this.isLoading = true;

    this.auth.login(this.email.trim(), this.password).subscribe({
      next: (response) => {
        this.auth.saveToken(response.token);
        this.isLoading = false;
        this.router.navigate(['/manager']);
      },
      error: (error) => {
        this.isLoading = false;
        this.errorMessage =
          error.error?.message || 'Login failed. Please try again.';
      },
    });
  }
}
