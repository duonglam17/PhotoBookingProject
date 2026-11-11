import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { FormField } from './FormField';

describe('Molecule: FormField Component', () => {
  it('render đầy đủ Label và dấu hoa thị khi required = true', () => {
    render(<FormField label="Địa điểm chụp" required placeholder="Nhập địa chỉ..." />);
    
    expect(screen.getByText('Địa điểm chụp')).toBeInTheDocument();
    expect(screen.getByText('*')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Nhập địa chỉ...')).toBeInTheDocument();
  });

  it('hiển thị thông báo lỗi, đặt aria-invalid và role="alert" khi có errorText', () => {
    render(
      <FormField
        label="Lý do hủy"
        errorText="Lý do hủy bắt buộc phải có ít nhất 5 ký tự."
      />
    );

    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('aria-invalid', 'true');

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Lý do hủy bắt buộc phải có ít nhất 5 ký tự.');
  });

  it('hiển thị helperText khi không có lỗi', () => {
    render(
      <FormField
        label="Ghi chú"
        helperText="Ghi chú thêm về phong cách chụp bạn mong muốn."
      />
    );

    expect(
      screen.getByText('Ghi chú thêm về phong cách chụp bạn mong muốn.')
    ).toBeInTheDocument();
  });
});

