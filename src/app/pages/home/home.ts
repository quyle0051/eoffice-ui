import { Component, OnInit, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService, UserInfo } from '../../services/auth.service';

interface Tile {
  title: string;
  desc: string;
  link: string;
}

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  user = computed(() => this.authService.user());

  /** Ví dụ: "Thứ Bảy, 28/11/2026" (ngày theo dạng dd/MM/yyyy). */
  today = (() => {
    const d = new Date();
    const weekday = d.toLocaleDateString('vi-VN', { weekday: 'long' });
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${weekday}, ${dd}/${mm}/${d.getFullYear()}`;
  })();

  tiles: Tile[] = [
    { title: 'Văn bản đến', desc: 'Xem và xử lý văn bản đến', link: '/documents/incoming' },
    { title: 'Văn bản đi', desc: 'Soạn thảo, trình ký, phát hành', link: '/documents/outgoing' },
    { title: 'Văn bản nội bộ', desc: 'Văn bản trao đổi trong cơ quan', link: '/documents/internal' },
    { title: 'Việc được giao', desc: 'Công việc bạn cần thực hiện', link: '/tasks/assigned' },
    { title: 'Việc tôi giao', desc: 'Theo dõi tiến độ việc đã giao', link: '/tasks/created' },
    { title: 'Hồ sơ lưu trữ', desc: 'Tra cứu hồ sơ công việc', link: '/case-files' },
  ];

  constructor(private authService: AuthService) { }
}