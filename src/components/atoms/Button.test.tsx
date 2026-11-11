import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { Button } from './Button';

describe('Atom: Button Component', () => {
  it('render đúng nhãn văn bản của nút bấm', () => {
    render(<Button>Xác nhận đặt lịch</Button>);
    expect(screen.getByRole('button', { name: /Xác nhận đặt lịch/i })).toBeInTheDocument();
  });

  it('kích hoạt sự kiện onClick khi người dùng click', () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Bấm vào đây</Button>);

    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('hiển thị Spinner, đặt aria-busy và vô hiệu hóa nút khi loading = true', () => {
    const handleClick = vi.fn();
    render(
      <Button loading onClick={handleClick}>
        Đang xử lý
      </Button>
    );

    const btn = screen.getByRole('button');
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toBeInTheDocument();

    fireEvent.click(btn);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('áp dụng class tương ứng với biến thể destructive', () => {
    render(<Button variant="destructive">Hủy lịch</Button>);
    const btn = screen.getByRole('button');
    expect(btn.className).toContain('bg-rose-600');
  });

  it('bị vô hiệu hóa khi prop disabled = true', () => {
    render(<Button disabled>Không khả dụng</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
  });
});

