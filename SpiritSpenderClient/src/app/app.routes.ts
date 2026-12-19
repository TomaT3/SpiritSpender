import { Routes } from '@angular/router';
import { PageNotFoundComponent } from './shared/components/page-not-found/page-not-found.component';

export const routes: Routes = [
  {
    path: 'automatic',
    loadComponent: () => import('./automatic/automatic-main/automatic-main.component').then(m => m.AutomaticMainComponent)
  },
  {
    path: 'setup',
    loadComponent: () => import('./setup/components/setup-main/setup-main.component').then(m => m.SetupMainComponent)
  },
  { path: '', pathMatch: 'full', redirectTo: 'automatic' },
  { path: '**', component: PageNotFoundComponent }
];
