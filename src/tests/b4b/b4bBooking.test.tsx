import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { B4BAmericaBookingModal } from '../../components/modals/B4BAmericaBookingModal';
import { apiClient } from '../../services/apiClient';

describe('B4BAmericaBookingModal (TASK-041 Phase 2A)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('submits booking via apiClient.createB4bBooking, shows loading state, and confirms on success', async () => {
    const user = userEvent.setup();
    const onBookingConfirmed = vi.fn();
    let resolveReq: (v: { success: boolean; booking: { id: string } }) => void = () => {};
    const createSpy = vi.spyOn(apiClient, 'createB4bBooking').mockImplementation(
      () => new Promise((resolve) => { resolveReq = resolve; }) as ReturnType<typeof apiClient.createB4bBooking>
    );

    render(
      <B4BAmericaBookingModal
        isOpen={true}
        onClose={vi.fn()}
        brandName="B4B America"
        onBookingConfirmed={onBookingConfirmed}
      />
    );

    await user.type(screen.getByPlaceholderText(/michael miller/i), 'Jane Doe');
    await user.type(screen.getByPlaceholderText(/name@company.com/i), 'jane@company.com');
    await user.click(screen.getByRole('button', { name: /confirm training booking/i }));

    expect(screen.getByRole('button', { name: /confirming\.\.\./i })).toBeDisabled();
    expect(createSpy).toHaveBeenCalledTimes(1);

    resolveReq({ success: true, booking: { id: 'b4b_123' } });

    await waitFor(() => {
      expect(onBookingConfirmed).toHaveBeenCalledTimes(1);
    });
  });

  it('displays error alert and does not confirm when createB4bBooking fails', async () => {
    const user = userEvent.setup();
    const onBookingConfirmed = vi.fn();
    vi.spyOn(apiClient, 'createB4bBooking').mockRejectedValueOnce(new Error('Booking service unavailable'));

    render(
      <B4BAmericaBookingModal
        isOpen={true}
        onClose={vi.fn()}
        brandName="B4B America"
        onBookingConfirmed={onBookingConfirmed}
      />
    );

    await user.type(screen.getByPlaceholderText(/michael miller/i), 'Jane Doe');
    await user.type(screen.getByPlaceholderText(/name@company.com/i), 'jane@company.com');
    await user.click(screen.getByRole('button', { name: /confirm training booking/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Booking service unavailable');
    expect(onBookingConfirmed).not.toHaveBeenCalled();
  });
});
