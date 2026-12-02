import { Component, signal } from '@angular/core';
import { Sidebar } from '../sidebar/sidebar';
import { RouterOutlet } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, Sidebar, MatSidenavModule],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  protected isSidebarCollapsed = signal(false);

  protected onSidebarCollapsedChange(collapsed: boolean) {
    this.isSidebarCollapsed.set(collapsed);
  }
}
