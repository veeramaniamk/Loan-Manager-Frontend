import { Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { LoansComponent } from './pages/loans/loans.component';
import { BankLoansComponent } from './pages/bank-loans/bank-loans.component';
import { PeopleComponent } from './pages/people/people.component';
import { CateringComponent } from './pages/catering/catering.component';
import { ExpensesComponent } from './pages/expenses/expenses.component';
import { AdminComponent } from './pages/admin/admin.component';
import { authGuard, adminGuard, publicGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [publicGuard]
  },
  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [authGuard]
  },
  {
    path: 'loans',
    component: LoansComponent,
    canActivate: [authGuard]
  },
  {
    path: 'bank-loans',
    component: BankLoansComponent,
    canActivate: [authGuard]
  },
  {
    path: 'catering',
    component: CateringComponent,
    canActivate: [authGuard]
  },
  {
    path: 'expenses',
    component: ExpensesComponent,
    canActivate: [authGuard]
  },
  {
    path: 'people',
    component: PeopleComponent,
    canActivate: [authGuard]
  },
  {
    path: 'admin',
    component: AdminComponent,
    canActivate: [authGuard, adminGuard]
  },
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
