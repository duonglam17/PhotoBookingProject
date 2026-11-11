import { describe, it, expect, vi, beforeEach } from 'vitest';
import { bookingService } from './bookingService';

describe('bookingService API Client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('gửi đúng payload khi khách hàng tạo đơn đặt lịch (createBooking)', async () => {
    localStorage.setItem('token', 'fake-jwt-token-123');

    const mockResponse = {
      success: true,
      data: {
        bookingId: 105,
        bookingCode: 'BK-8F32C0D1',
        status: 'pending',
      },
    };

    const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => mockResponse,
    } as Response);

    const payload = {
      photographerId: 2,
      packageId: 1,
      bookingDate: '2026-11-20',
      startTime: '09:00:00',
      location: 'Công viên Yên Sở',
      title: 'Chụp kỷ niệm',
      description: 'Gia đình 4 người',
      minBudget: 1500000,
      maxBudget: 2000000,
    };

    const result = await bookingService.createBooking(payload);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toContain('/bookings');
    expect(options?.method).toBe('POST');
    expect((options?.headers as any)['Authorization']).toBe('Bearer fake-jwt-token-123');
    expect(JSON.parse(options?.body as string)).toEqual(payload);
    expect(result).toEqual(mockResponse.data);
  });

  it('gửi PATCH request kèm lý do hủy khi hủy đơn (cancelBooking)', async () => {
    const mockResponse = {
      success: true,
      data: {
        bookingId: 105,
        status: 'cancelled',
        cancellationReason: 'Bận việc gia đình đột xuất',
        cancelledAt: '2026-11-03T03:00:00.000Z',
      },
    };

    const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    } as Response);

    const result = await bookingService.cancelBooking(105, {
      reason: 'Bận việc gia đình đột xuất',
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/bookings/105/cancel'),
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ reason: 'Bận việc gia đình đột xuất' }),
      })
    );
    expect(result.status).toBe('cancelled');
  });

  it('ném ngoại lệ ApiError chuẩn xác khi máy chủ trả về lỗi 400', async () => {
    const mockError = {
      success: false,
      message: 'Không thể hủy đơn đặt lịch ở trạng thái in_progress.',
    };

    vi.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => mockError,
    } as Response);

    await expect(
      bookingService.cancelBooking(105, { reason: 'Bận đột xuất' })
    ).rejects.toMatchObject({
      success: false,
      message: 'Không thể hủy đơn đặt lịch ở trạng thái in_progress.',
      statusCode: 400,
    });
  });

  it('gửi POST deliverables bàn giao link ảnh sản phẩm (submitDeliverables)', async () => {
    const mockResponse = {
      success: true,
      data: {
        deliverableId: 12,
        bookingId: 105,
        rawPhotosLink: 'https://drive.google.com/raw',
        editedPhotosLink: 'https://drive.google.com/retouched',
        status: 'completed',
      },
    };

    const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    } as Response);

    const result = await bookingService.submitDeliverables(105, {
      rawPhotosLink: 'https://drive.google.com/raw',
      editedPhotosLink: 'https://drive.google.com/retouched',
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/bookings/105/deliverables'),
      expect.objectContaining({
        method: 'POST',
      })
    );
    expect(result.status).toBe('completed');
  });
});

