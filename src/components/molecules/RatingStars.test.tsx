import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { RatingStars } from './RatingStars';

describe('Molecule: RatingStars Component', () => {
  it('hiển thị số điểm đánh giá và số lượng review', () => {
    render(<RatingStars rating={4.8} reviewCount={35} />);
    expect(screen.getByText('4.8')).toBeInTheDocument();
    expect(screen.getByText('(35)')).toBeInTheDocument();
  });

  it('đặt nhãn aria-label trợ năng chính xác', () => {
    render(<RatingStars rating={5.0} />);
    expect(screen.getByLabelText(/Đánh giá 5 trên 5 sao/i)).toBeInTheDocument();
  });
});

