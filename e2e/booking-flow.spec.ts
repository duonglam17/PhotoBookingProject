import { test, expect } from '@playwright/test';

test.describe('E2E: Vòng đời Đơn đặt lịch & Giao diện PDUN.FOTO', () => {
  test.beforeEach(async ({ page }) => {
    // Truy cập ứng dụng chạy tại Vite Dev Server (port 5173)
    await page.goto('/');
  });

  test('US-UI-01: Hiển thị đúng tiêu đề nền tảng và các thành phần Atoms', async ({ page }) => {
    // Kiểm tra logo và tiêu đề
    await expect(page.locator('h1')).toContainText('PDUN.FOTO');
    await expect(page.getByText('Atomic Design System')).toBeVisible();

    // Kiểm tra các biến thể nút bấm
    const primaryBtn = page.getByRole('button', { name: 'Primary', exact: true });
    await expect(primaryBtn).toBeVisible();

    // Bấm nút Toggle Loading
    const toggleBtn = page.getByRole('button', { name: /Toggle Loading/i });
    await toggleBtn.click();

    // Nút Primary phải chuyển sang trạng thái loading (có Spinner)
    await expect(primaryBtn).toHaveAttribute('aria-busy', 'true');
  });

  test('US-NET-01: Chuyển đổi và phản hồi chính xác 3 trạng thái mạng (Network State Boundary)', async ({ page }) => {
    // 1. Chuyển sang trạng thái Loading -> Phải có Skeleton
    await page.getByRole('button', { name: '1. Loading' }).click();
    await expect(page.locator('[aria-busy="true"]').first()).toBeVisible();

    // 2. Chuyển sang trạng thái Lỗi mạng -> Phải thấy thông điệp lỗi và nút Thử lại
    await page.getByRole('button', { name: '2. Lỗi mạng' }).click();
    await expect(page.getByText('Không thể tải dữ liệu')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Thử lại ngay' })).toBeVisible();

    // 3. Chuyển sang trạng thái Danh sách rỗng -> Phải thấy EmptyState
    await page.getByRole('button', { name: '3. Danh sách rỗng' }).click();
    await expect(page.getByText('Chưa có dữ liệu')).toBeVisible();

    // 4. Chuyển sang trạng thái Dữ liệu thành công -> Phải thấy danh sách thợ ảnh
    await page.getByRole('button', { name: '4. Dữ liệu thành công' }).click();
    await expect(page.getByRole('heading', { name: 'Lê Hoàng Long' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Nguyễn Mai Anh' })).toBeVisible();
  });

  test('US-06: Khách hàng mở modal và hủy đơn đặt lịch chụp (kèm kiểm tra validation)', async ({ page }) => {
    // Tìm thẻ đơn đặt lịch có nút Hủy lịch
    const cancelButtons = page.getByRole('button', { name: 'Hủy lịch' });
    await cancelButtons.first().click();

    // Modal hủy lịch phải mở ra
    const modalTitle = page.getByText('Xác nhận hủy buổi chụp');
    await expect(modalTitle).toBeVisible();

    // Kiểm tra validation: Gõ 3 ký tự -> Nút Xác nhận hủy phải bị disabled
    const textarea = page.locator('#cancellation-reason');
    await textarea.fill('Bận');
    const confirmCancelBtn = page.getByRole('button', { name: 'Xác nhận hủy' });
    await expect(confirmCancelBtn).toBeDisabled();

    // Gõ lý do hợp lệ (> 5 ký tự)
    await textarea.fill('Gia đình có việc bận đột xuất vào cuối tuần');
    await expect(confirmCancelBtn).toBeEnabled();

    // Xác nhận hủy lịch
    await confirmCancelBtn.click();

    // Modal đóng lại và đơn chuyển sang trạng thái "Đã hủy"
    await expect(modalTitle).not.toBeVisible();
    await expect(page.getByText('Lý do hủy:').first()).toBeVisible();
  });
});

