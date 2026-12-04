/// <reference types="node" />

import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    await page.goto('/login');
});

// UI-01: Hien thi form dang nhap
test('UI-01 - Login form is visible', async ({ page }) => {
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Mật khẩu')).toBeVisible();

    await expect(page.getByRole('button', {
        name: 'Đăng nhập'
    })).toBeVisible();
});

// UI-02: Bo trong ca hai truong
test('UI-02 - Empty credentials', async ({ page }) => {
    await expect(page.getByRole('button', {
        name: 'Đăng nhập'
    })).toBeDisabled();
});

// UI-03: Khong nhap mat khau
test('UI-03 - Empty password', async ({ page }) => {
    await page.getByLabel('Email')
        .fill('vanthu@eoffice.com');

    await expect(page.getByRole('button', {
        name: 'Đăng nhập'
    })).toBeDisabled();
});

// UI-04: Mat khau sai
test('UI-04 - Incorrect password', async ({ page }) => {
    await page.getByLabel('Email')
        .fill('vanthu@eoffice.com');

    await page.getByLabel('Mật khẩu')
        .fill('wrong-test-password');

    await page.getByRole('button', {
        name: 'Đăng nhập'
    }).click();

    await expect(page.locator('.error'))
        .toHaveText('Sai email hoặc mật khẩu');

    await expect(page).toHaveURL(/\/login$/);
});

// UI-05: Dang nhap thanh cong
test('UI-05 - Valid login', async ({ page }) => {
    const password = process.env.E2E_PASSWORD;

    if (!password) {
        throw new Error('Missing E2E_PASSWORD');
    }

    await page.getByLabel('Email')
        .fill('vanthu@eoffice.com');

    await page.getByLabel('Mật khẩu')
        .fill(password);

    await page.getByRole('button', {
        name: 'Đăng nhập'
    }).click();

    await expect(page).toHaveURL(/\/home$/);
});
