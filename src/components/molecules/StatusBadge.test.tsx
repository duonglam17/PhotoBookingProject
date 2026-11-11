import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { StatusBadge } from './StatusBadge';

describe('Molecule: StatusBadge Component', () => {
  it('ánh xạ đúng nhãn tiếng Việt cho từng trạng thái booking', () => {
    const { rerender } = render(<StatusBadge status="pending" />);
    expect(screen.getByText('Chờ xác nhận')).toBeInTheDocument();

    rerender(<StatusBadge status="confirmed" />);
    expect(screen.getByText('Đã xác nhận')).toBeInTheDocument();

    rerender(<StatusBadge status="in_progress" />);
    expect(screen.getByText('Đang diễn ra')).toBeInTheDocument();

    rerender(<StatusBadge status="completed" />);
    expect(screen.getByText('Đã hoàn thành')).toBeInTheDocument();

    rerender(<StatusBadge status="cancelled" />);
    expect(screen.getByText('Đã hủy')).toBeInTheDocument();
  });
});

