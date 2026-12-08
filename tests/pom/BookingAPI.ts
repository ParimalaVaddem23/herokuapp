import { APIRequestContext, APIResponse } from '@playwright/test';
import {
  CreateBookingRequest,
  CreateBookingResponse,
  GetBookingResponse,
  UpdateBookingRequest,
  UpdateBookingResponse,
  DeleteBookingResponse,
  PartialBookingInfo
} from '../interfaces/types';

export class BookingAPI {
  private static readonly ID_GAP = 1_000_000;

  constructor(
    private apiRequest: APIRequestContext,
    private authToken?: string
  ) {}

  /**
   * Creates a new booking
   * @param bookingData - CreateBookingRequest with booking details
   * @returns Promise containing booking creation response
   */
  async createBooking(bookingData: CreateBookingRequest): Promise<CreateBookingResponse> {
    const response = await this.apiRequest.post('/booking', {
      data: bookingData
    });

    if (response.status() !== 200) {
      throw new Error(`Failed to create booking. Status: ${response.status()}`);
    }

    return response.json() as Promise<CreateBookingResponse>;
  }

  /**
   * Gets booking details by ID
   * @param bookingId - The booking ID to retrieve
   * @returns Promise containing booking details
   */
  async getBooking(bookingId: number): Promise<GetBookingResponse> {
    const response = await this.getBookingRaw(bookingId);

    if (response.status() !== 200) {
      throw new Error(`Failed to get booking. Status: ${response.status()}`);
    }

    return response.json() as Promise<GetBookingResponse>;
  }

  /**
   * Gets booking details by ID without validating the response status.
   * Returns the raw, unvalidated Playwright APIResponse (never throws),
   * so callers can assert on non-200 statuses (e.g. 404) and inspect the
   * error body directly.
   * @param bookingId - The booking ID to retrieve
   * @returns Promise containing the raw APIResponse
   */
  async getBookingRaw(bookingId: number): Promise<APIResponse> {
    return this.apiRequest.get(`/booking/${bookingId}`);
  }

  /**
   * Gets all booking IDs
   * @returns Promise containing array of booking info
   */
  async getAllBookings(): Promise<PartialBookingInfo[]> {
    const response = await this.apiRequest.get('/booking');

    if (response.status() !== 200) {
      throw new Error(`Failed to get all bookings. Status: ${response.status()}`);
    }

    return response.json() as Promise<PartialBookingInfo[]>;
  }

  /**
   * Derives a booking ID that does not exist, for negative tests.
   * Performs I/O: calls GET /booking, which is a read-only precondition
   * and is not the behaviour under test.
   *
   * Basis: the highest ID currently listed plus ID_GAP. The ID is absent now
   * and far above any ID plausibly issued (IDs are assumed to be assigned
   * sequentially; the gap, not that assumption, protects against a deleted
   * or concurrently created booking). An empty list counts as a maximum of 0.
   * @returns Promise containing the candidate non-existing booking ID
   */
  async getNonExistingBookingId(): Promise<number> {
    let bookings: PartialBookingInfo[];
    try {
      bookings = await this.getAllBookings();
    } catch (error) {
      const firstLine = String(error instanceof Error ? error.message : error).split('\n')[0];
      throw new Error(
        `Precondition failed: GET /booking (used to derive a non-existing ID) failed. ${firstLine}`
      );
    }

    const maxId = bookings.reduce((max, b) => Math.max(max, b.bookingid), 0);
    const id = maxId + BookingAPI.ID_GAP;

    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new Error(`Derived non-existing booking ID is not a safe positive integer: ${id}`);
    }
    return id;
  }

  /**
   * Updates an existing booking
   * @param bookingId - The booking ID to update
   * @param bookingData - UpdateBookingRequest with updated booking details
   * @returns Promise containing updated booking response
   */
  async updateBooking(
    bookingId: number,
    bookingData: UpdateBookingRequest
  ): Promise<UpdateBookingResponse> {
    if (!this.authToken) {
      throw new Error('Auth token is required for updating bookings');
    }

    const response = await this.apiRequest.put(`/booking/${bookingId}`, {
      headers: {
        Cookie: `token=${this.authToken}`
      },
      data: bookingData
    });

    if (response.status() !== 200) {
      throw new Error(`Failed to update booking. Status: ${response.status()}`);
    }

    return response.json() as Promise<UpdateBookingResponse>;
  }

  /**
   * Deletes a booking
   * @param bookingId - The booking ID to delete
   * @returns Promise containing delete response
   */
  async deleteBooking(bookingId: number): Promise<DeleteBookingResponse> {
    if (!this.authToken) {
      throw new Error('Auth token is required for deleting bookings');
    }

    const response = await this.apiRequest.delete(`/booking/${bookingId}`, {
      headers: {
        Cookie: `token=${this.authToken}`
      }
    });

    if (response.status() !== 201) {
      throw new Error(`Failed to delete booking. Status: ${response.status()}`);
    }

    return {
      status: response.status(),
      statusText: response.statusText()
    } as DeleteBookingResponse;
  }

  /**
   * Partially updates a booking (PATCH)
   * @param bookingId - The booking ID to update
   * @param partialData - Partial booking data to update
   * @returns Promise containing updated booking response
   */
  async partialUpdateBooking(
    bookingId: number,
    partialData: Partial<UpdateBookingRequest>
  ): Promise<UpdateBookingResponse> {
    if (!this.authToken) {
      throw new Error('Auth token is required for updating bookings');
    }

    const response = await this.apiRequest.patch(`/booking/${bookingId}`, {
      headers: {
        Cookie: `token=${this.authToken}`
      },
      data: partialData
    });

    if (response.status() !== 200) {
      throw new Error(`Failed to partially update booking. Status: ${response.status()}`);
    }

    return response.json() as Promise<UpdateBookingResponse>;
  }

  /**
   * Sets the auth token for authenticated operations
   * @param token - The auth token
   */
  setAuthToken(token: string): void {
    this.authToken = token;
  }
}
