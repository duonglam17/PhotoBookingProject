import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { BookingCard } from './BookingCard';
import type { Booking } from '../../types';

describe('Organism: BookingCard Component', () => {
  const sampleBooking: Booking = {
    bookingId: 105,
    bookingCode: 'BK-8F32C0D1',
    userId: 2,
    packageId: 1,
    photographerId: 1,
    photographerName: 'Lê Hoàng Long',
    clientName: 'Nguyễn Văn Tuấn',
    clientPhone: '0988776655',
    packageName: 'Chụp Cặp đôi Ngoại cảnh',
    price: 1800000,
    bookingDate: '2026-11-20',
    startTime: '09:00:00',
    location: 'Phố cổ Hà Nội',
    status: 'pending',
    createdAt: '2026-11-01T10:00:00Z',
  };

  it('render đầy đủ mã đơn, ngày giờ, địa điểm và trạng thái', () => {
    render(<BookingCard booking={sampleBooking} />);
    expect(screen.getByText('BK-8F32C0D1')).toBeInTheDocument();
    expect(screen.getByText('Chụp Cặp đôi Ngoại cảnh')).toBeInTheDocument();
    expect(screen.getByText(/2026-11-20 • 09:00/)).toBeInTheDocument();
    expect(screen.getByText('Phố cổ Hà Nội')).toBeInTheDocument();
    expect(screen.getByText('Chờ xác nhận')).toBeInTheDocument();
  });

  it('hiển thị nút "Hủy lịch" cho khách hàng khi đơn pending', () => {
    const handleCancelClick = vi.fn();
    render(<BookingCard booking={sampleBooking} onCancelClick={handleCancelClick} isPhotographer={false} />);

    const cancelBtn = screen.getByRole('button', { name: /Hủy lịch/i });
    expect(cancelBtn).toBeInTheDocument();

    fireEvent.click(cancelBtn);
    expect(handleCancelClick).toHaveBeenCalledWith(sampleBooking);
  });

  it('hiển thị nút "Xác nhận buổi chụp" cho thợ ảnh khi đơn pending', () => {
    const handleConfirm = vi.fn();
    render(<BookingCard booking={sampleBooking} isPhotographer={true} onConfirm={handleConfirm} />);

    const confirmBtn = screen.getByRole('button', { name: /Xác nhận buổi chụp/i });
    expect(confirmBtn).toBeInTheDocument();

    fireEvent.click(confirmBtn);
    expect(handleConfirm).toHaveBeenCalledWith(105);
  });

  it('hiển thị lý do hủy và thời gian hủy khi đơn có trạng thái cancelled', () => {
    const cancelledBooking: Booking = {
      ...sampleBooking,
      status: 'cancelled',
      cancellationReason: 'Bận việc gia đình đột xuất',
      cancelledAt: '2026-11-03T03:00:00.000Z',
    };

    render(<BookingCard booking={cancelledBooking} />);
    expect(screen.getByText('Bận việc gia đình đột xuất')).toBeInTheDocument();
    expect(screen.getByText(/Thời gian hủy:/)).toBeInTheDocument();
  });
});

