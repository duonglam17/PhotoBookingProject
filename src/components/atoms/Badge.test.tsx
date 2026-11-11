import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { Badge } from './Badge';

describe('Atom: Badge Component', () => {
  it('render nội dung text và variant mặc định', () => {
    render(<Badge>Tiêu chuẩn</Badge>);
    expect(screen.getByText('Tiêu chuẩn')).toBeInTheDocument();
  });

  it('áp dụng đúng class khi variant là success, warning, danger', () => {
    const { rerender } = render(<Badge variant="success">Hoàn thành</Badge>);
    expect(screen.getByText('Hoàn thành').className).toContain('text-emerald-700');

    rerender(<Badge variant="warning">Chờ duyệt</Badge>);
    expect(screen.getByText('Chờ duyệt').className).toContain('text-amber-700');

    rerender(<Badge variant="danger">Đã hủy</Badge>);
    expect(screen.getByText('Đã hủy').className).toContain('text-rose-700');
  });

  it('hiển thị chấm tròn chỉ báo khi dot = true', () => {
    render(<Badge variant="success" dot>Có chấm</Badge>);
    const dotElement = document.querySelector('span[aria-hidden="true"]');
    expect(dotElement).toBeInTheDocument();
  });
});

