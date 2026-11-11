import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { NetworkStateBoundary } from './NetworkStateBoundary';

describe('Molecule: NetworkStateBoundary Component', () => {
  it('1. Trạng thái Loading: Hiển thị Skeleton và thuộc tính aria-busy', () => {
    render(
      <NetworkStateBoundary isLoading={true}>
        <div>Nội dung thực tế</div>
      </NetworkStateBoundary>
    );

    expect(screen.queryByText('Nội dung thực tế')).not.toBeInTheDocument();
    const busyContainer = document.querySelector('[aria-busy="true"]');
    expect(busyContainer).toBeInTheDocument();
  });

  it('2. Trạng thái Lỗi mạng: Hiển thị thông báo lỗi và kích hoạt nút Thử lại (Retry)', () => {
    const handleRetry = vi.fn();
    render(
      <NetworkStateBoundary
        isLoading={false}
        error="Mã lỗi 500: Lỗi kết nối CSDL."
        onRetry={handleRetry}
      >
        <div>Nội dung thực tế</div>
      </NetworkStateBoundary>
    );

    expect(screen.getByText('Không thể tải dữ liệu')).toBeInTheDocument();
    expect(screen.getByText('Mã lỗi 500: Lỗi kết nối CSDL.')).toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: /Thử lại ngay/i });
    fireEvent.click(retryBtn);
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it('3. Trạng thái Rỗng: Tự động render EmptyState khi data là mảng 0 phần tử', () => {
    render(
      <NetworkStateBoundary isLoading={false} data={[]}>
        <div>Nội dung thực tế</div>
      </NetworkStateBoundary>
    );

    expect(screen.getByText('Chưa có dữ liệu')).toBeInTheDocument();
    expect(screen.queryByText('Nội dung thực tế')).not.toBeInTheDocument();
  });

  it('4. Trạng thái Thành công: Render nội dung children khi có dữ liệu', () => {
    const sampleData = [{ id: 1, name: 'Lịch chụp 1' }];
    render(
      <NetworkStateBoundary isLoading={false} data={sampleData}>
        <div>Danh sách lịch chụp thực tế: {sampleData[0].name}</div>
      </NetworkStateBoundary>
    );

    expect(screen.getByText('Danh sách lịch chụp thực tế: Lịch chụp 1')).toBeInTheDocument();
  });
});

