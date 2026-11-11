import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { CancelBookingModal } from './CancelBookingModal';

describe('Organism: CancelBookingModal Component', () => {
  it('không render khi isOpen = false', () => {
    render(
      <CancelBookingModal
        isOpen={false}
        bookingCode="BK-8F32C0D1"
        onClose={vi.fn()}
        onConfirmCancel={vi.fn()}
      />
    );

    expect(screen.queryByText('Xác nhận hủy buổi chụp')).not.toBeInTheDocument();
  });

  it('render tiêu đề và mã đơn đặt lịch khi isOpen = true', () => {
    render(
      <CancelBookingModal
        isOpen={true}
        bookingCode="BK-8F32C0D1"
        onClose={vi.fn()}
        onConfirmCancel={vi.fn()}
      />
    );

    expect(screen.getByText('Xác nhận hủy buổi chụp')).toBeInTheDocument();
    expect(screen.getByText('BK-8F32C0D1')).toBeInTheDocument();
  });

  it('báo lỗi và chặn submit khi lý do hủy < 5 ký tự', async () => {
    const handleConfirm = vi.fn();
    render(
      <CancelBookingModal
        isOpen={true}
        bookingCode="BK-8F32C0D1"
        onClose={vi.fn()}
        onConfirmCancel={handleConfirm}
      />
    );

    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'Bận' } });

    const submitBtn = screen.getByRole('button', { name: /Xác nhận hủy/i });
    expect(submitBtn).toBeDisabled();

    // Thử submit form trực tiếp
    fireEvent.submit(textarea.closest('form')!);
    expect(screen.getByText('Lý do hủy bắt buộc phải có ít nhất 5 ký tự.')).toBeInTheDocument();
    expect(handleConfirm).not.toHaveBeenCalled();
  });

  it('gọi hàm onConfirmCancel khi nhập lý do hợp lệ (> 5 ký tự)', async () => {
    const handleConfirm = vi.fn().mockResolvedValue(undefined);
    const handleClose = vi.fn();

    render(
      <CancelBookingModal
        isOpen={true}
        bookingCode="BK-8F32C0D1"
        onClose={handleClose}
        onConfirmCancel={handleConfirm}
      />
    );

    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, {
      target: { value: 'Gia đình có việc bận đột xuất không thể sắp xếp tham gia' },
    });

    const submitBtn = screen.getByRole('button', { name: /Xác nhận hủy/i });
    expect(submitBtn).not.toBeDisabled();

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(handleConfirm).toHaveBeenCalledWith(
        'Gia đình có việc bận đột xuất không thể sắp xếp tham gia'
      );
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it('gọi onClose khi người dùng bấm nút Giữ lại lịch', () => {
    const handleClose = vi.fn();
    render(
      <CancelBookingModal
        isOpen={true}
        bookingCode="BK-8F32C0D1"
        onClose={handleClose}
        onConfirmCancel={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Giữ lại lịch/i }));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});

