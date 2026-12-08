import { test, expect } from './fixtures';
import { BookingAPI } from './pom/BookingAPI';

test.describe('BOOK-2: Retrieve Booking Using Non-Existing Booking ID', () => {
  test('should return 404 for a booking ID that was never created', async ({ apiRequest }) => {
    // Unauthenticated on purpose: no token, and the test creates no data (no cleanup needed)
    const bookingApi = new BookingAPI(apiRequest);

    // Precondition (not under test): the ID is the highest listed ID plus a large gap.
    // Assumes sequential ID assignment; the gap is what protects against a false 200.
    const id = await test.step('Precondition: derive a non-existing ID via GET /booking', () =>
      bookingApi.getNonExistingBookingId()
    );

    // AC1: GET /booking/{id} is sent with a numeric ID that was never created
    const response = await bookingApi.getBookingRaw(id);

    // AC2: the status code is exactly 404
    expect(response.status(), `GET /booking/${id} returned ${response.status()}, expected 404`).toBe(404);
  });
});
