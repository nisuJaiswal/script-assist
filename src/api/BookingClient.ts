import { APIRequestContext, APIResponse } from "@playwright/test";

export interface BookingDates {
  checkin: string;
  checkout: string;
}

export interface BookingPayload {
  firstname: string;
  lastname: string;
  totalprice: number;
  depositpaid: boolean;
  bookingdates: BookingDates;
  additionalneeds: string;
}

export interface BookingResponse extends BookingPayload {}

export interface CreateBookingResponse {
  bookingid: number;
  booking: BookingResponse;
}

export class BookingClient {
  constructor(private readonly request: APIRequestContext) {}

  async create(payload: BookingPayload): Promise<APIResponse> {
    return this.request.post("/booking", { data: payload });
  }

  async get(id: number): Promise<APIResponse> {
    return this.request.get(`/booking/${id}`);
  }

  async getIds(): Promise<APIResponse> {
    return this.request.get("/booking");
  }

  async update(
    id: number,
    payload: BookingPayload,
    token: string,
  ): Promise<APIResponse> {
    return this.request.put(`/booking/${id}`, {
      headers: { Cookie: `token=${token}` },
      data: payload,
    });
  }

  async patch(
    id: number,
    payload: Partial<BookingPayload>,
    token: string,
  ): Promise<APIResponse> {
    return this.request.patch(`/booking/${id}`, {
      headers: { Cookie: `token=${token}` },
      data: payload,
    });
  }

  async delete(id: number, token: string): Promise<APIResponse> {
    return this.request.delete(`/booking/${id}`, {
      headers: { Cookie: `token=${token}` },
    });
  }

  async authenticate(
    username = "admin",
    password = "password123",
  ): Promise<string> {
    const response = await this.request.post("/auth", {
      data: { username, password },
    });
    const body = await response.json();
    if (response.status() !== 200 || typeof body.token !== "string") {
      throw new Error(
        `Authentication failed: ${response.status()} ${JSON.stringify(body)}`,
      );
    }
    return body.token;
  }
}

export function bookingPayload(label: string = "QA"): BookingPayload {
  const suffix = `${label}-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  return {
    firstname: `Test${suffix}`,
    lastname: "Automation",
    totalprice: 275,
    depositpaid: true,
    bookingdates: {
      checkin: "2027-01-10",
      checkout: "2027-01-15",
    },
    additionalneeds: "Breakfast",
  };
}
