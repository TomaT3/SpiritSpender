import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-page-not-found',
  template: '<p>Page not found</p>',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageNotFoundComponent { }
