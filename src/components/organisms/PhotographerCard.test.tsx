import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { PhotographerCard } from './PhotographerCard';
import type { PhotographerProfile } from '../../types';

describe('Organism: PhotographerCard Component', () => {
  const samplePhotographer: PhotographerProfile = {
    photographerId: 1,
    userId: 10,
    fullName: 'Lê Hoàng Long',
    email: 'long.le@example.com',
    phone: '0901234567',
    location: 'Hà Nội',
    experience: '5 năm kinh nghiệm',
    equipment: 'Sony A7 IV, Lens Master',
    portfolioUrl: 'https://images.unsplash.com/sample',
    status: 'active',
    avgRating: 4.9,
    reviewCount: 38,
    startingPrice: 1500000,
  };

  it('render thông tin thợ ảnh, địa điểm, số năm kinh nghiệm và rating', () => {
    render(<PhotographerCard photographer={samplePhotographer} />);
    expect(screen.getByText('Lê Hoàng Long')).toBeInTheDocument();
    expect(screen.getByText('Hà Nội')).toBeInTheDocument();
    expect(screen.getByText('5 năm kinh nghiệm')).toBeInTheDocument();
    expect(screen.getByText('4.9')).toBeInTheDocument();
  });

  it('kích hoạt onBookClick khi người dùng bấm nút Đặt lịch', () => {
    const handleBook = vi.fn();
    render(<PhotographerCard photographer={samplePhotographer} onBookClick={handleBook} />);

    const bookBtn = screen.getByRole('button', { name: /Đặt lịch/i });
    fireEvent.click(bookBtn);
    expect(handleBook).toHaveBeenCalledWith(samplePhotographer);
  });
});

