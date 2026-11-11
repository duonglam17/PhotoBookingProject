import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { DeliverablesModal } from './DeliverablesModal';

describe('Organism: DeliverablesModal Component', () => {
  it('không render khi isOpen = false', () => {
    render(<DeliverablesModal isOpen={false} isPhotographer={true} bookingCode="BK-8F32C0D1" onClose={vi.fn()} />);
    expect(screen.queryByText('Bàn giao link ảnh sản phẩm')).not.toBeInTheDocument();
  });

  it('thợ ảnh submit link ảnh hợp lệ và gọi onSubmitLinks', async () => {
    const handleSubmit = vi.fn().mockResolvedValue(undefined);
    const handleClose = vi.fn();

    render(
      <DeliverablesModal
        isOpen={true}
        isPhotographer={true}
        bookingCode="BK-8F32C0D1"
        onClose={handleClose}
        onSubmitLinks={handleSubmit}
      />
    );

    const rawInput = screen.getByLabelText(/ảnh gốc/i);
    const editedInput = screen.getByLabelText(/chỉnh sửa/i);

    fireEvent.change(rawInput, { target: { value: 'https://drive.google.com/raw-photos' } });
    fireEvent.change(editedInput, { target: { value: 'https://drive.google.com/edited-photos' } });

    const submitBtn = screen.getByRole('button', { name: /Bàn giao & Hoàn thành/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledWith(
        'https://drive.google.com/raw-photos',
        'https://drive.google.com/edited-photos'
      );
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it('khách hàng xem link ảnh đã bàn giao', () => {
    const deliverables = [
      {
        deliverableId: 1,
        bookingId: 105,
        rawPhotosLink: 'https://drive.google.com/raw-photos',
        editedPhotosLink: 'https://drive.google.com/edited-photos',
        deliveredAt: '2026-11-03T00:00:00Z',
      },
    ];

    render(
      <DeliverablesModal
        isOpen={true}
        isPhotographer={false}
        bookingCode="BK-8F32C0D1"
        deliverables={deliverables}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText('Sản phẩm ảnh của bạn')).toBeInTheDocument();
    expect(screen.getByText('Ảnh đã chỉnh sửa hoàn thiện')).toBeInTheDocument();
    expect(screen.getByText('Ảnh gốc toàn bộ buổi chụp')).toBeInTheDocument();
  });
});
