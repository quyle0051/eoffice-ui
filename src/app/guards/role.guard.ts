import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Chặn vào trang nếu người dùng không có vai trò phù hợp.
 * lớp bảo vệ giao diện. Quyền thật sự được kiểm tra ở backend.
 */
export const roleGuard: CanActivateFn = (route) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const roles = route.data['roles'] as string[] | undefined;

    const check = () => (auth.hasAnyRole(roles) ? true : router.createUrlTree(['/home']));

    if (auth.user()) {
        return check();
    }

    return auth.me().pipe(
        map(() => check()),
        catchError(() => of(router.createUrlTree(['/login'])))
    );
};
