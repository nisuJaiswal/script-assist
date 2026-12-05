import { test, expect } from "@playwright/test";
import {
  BookingClient,
  bookingPayload,
  CreateBookingResponse,
  BookingPayload,
} from "../../src/api/BookingClient";

const missingId = 2147483647;

async function createBooking(
  client: BookingClient,
): Promise<{ id: number; payload: BookingPayload }> {
  const payload = bookingPayload("Booking");
  const response = await client.create(payload);
  expect(response.status(), "create booking status").toBe(200);

  const body = (await response.json()) as CreateBookingResponse;
  expect(body.bookingid).toBeGreaterThan(0);
  expect(body.booking).toEqual(payload);
  return { id: body.bookingid, payload };
}

test.describe("Restful-Booker booking API", () => {
  test("creates and retrieves a booking @smoke", async ({ request }) => {
    const client = new BookingClient(request);
    const created = await createBooking(client);
    try {
      const response = await client.get(created.id);
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body).toEqual(created.payload);

      const idsResponse = await client.getIds();
      expect(idsResponse.status()).toBe(200);
      const ids = (await idsResponse.json()) as Array<{ bookingid: number }>;
      expect(ids.some(({ bookingid }) => bookingid === created.id)).toBe(true);
    } finally {
      const token = await client.authenticate();
      await client.delete(created.id, token);
    }
  });

  test("updates and partially updates a booking @smoke", async ({
    request,
  }) => {
    const client = new BookingClient(request);
    const created = await createBooking(client);
    const token = await client.authenticate();

    try {
      const putPayload: BookingPayload = {
        ...created.payload,
        firstname: "Updated",
        lastname: "Guest",
        totalprice: 450,
        additionalneeds: "Late checkout",
      };
      const putResponse = await client.update(created.id, putPayload, token);
      expect(putResponse.status()).toBe(200);
      expect(await putResponse.json()).toEqual(putPayload);

      const getAfterPut = await client.get(created.id);
      expect(getAfterPut.status()).toBe(200);
      expect(await getAfterPut.json()).toEqual(putPayload);

      const patchResponse = await client.patch(
        created.id,
        { firstname: "Patched", depositpaid: false },
        token,
      );
      expect(patchResponse.status()).toBe(200);
      const patched = await patchResponse.json();
      expect(patched.firstname).toBe("Patched");
      expect(patched.depositpaid).toBe(false);
      expect(patched.lastname).toBe(putPayload.lastname);
      expect(patched.bookingdates).toEqual(putPayload.bookingdates);

      const getAfterPatch = await client.get(created.id);
      expect(getAfterPatch.status()).toBe(200);
      expect(await getAfterPatch.json()).toEqual({
        ...putPayload,
        firstname: "Patched",
        depositpaid: false,
      });
    } finally {
      await client.delete(created.id, token);
    }
  });

  test("deletes a booking and verifies it no longer exists @smoke", async ({
    request,
  }) => {
    const client = new BookingClient(request);
    const created = await createBooking(client);
    const token = await client.authenticate();

    const deleteResponse = await client.delete(created.id, token);
    expect(201).toBe(deleteResponse.status());

    const getResponse = await client.get(created.id);
    expect(getResponse.status()).toBe(404);
    expect(await getResponse.text()).toBe("Not Found");
  });

  test("rejects invalid credentials and missing authentication @regression", async ({
    request,
  }) => {
    const client = new BookingClient(request);

    const authResponse = await request.post("/auth", {
      data: { username: "admin", password: "wrong-password" },
    });
    expect(authResponse.status()).toBe(200);
    expect(await authResponse.json()).toEqual({ reason: "Bad credentials" });

    const created = await createBooking(client);
    try {
      const putResponse = await client.update(created.id, created.payload, "");
      expect(403).toBe(putResponse.status()); // Should be 401 instead of 403

      const patchResponse = await client.patch(
        created.id,
        { firstname: "Unauthorized" },
        "",
      );
      expect(403).toBe(patchResponse.status()); // Should be 401 instead of 403

      const deleteResponse = await client.delete(created.id, "");
      expect(403).toBe(deleteResponse.status()); // Should be 401 instead of 403
    } finally {
      const token = await client.authenticate();
      await client.delete(created.id, token);
    }
  });

  test("handles missing IDs and invalid payloads @regression", async ({
    request,
  }) => {
    const client = new BookingClient(request);

    const missingGet = await client.get(missingId);
    expect(missingGet.status()).toBe(404);

    const missingPut = await request.put(`/booking/${missingId}`, {
      headers: { Cookie: `token=${await client.authenticate()}` },
      data: bookingPayload("Missing"),
    });
    expect(405).toBe(missingPut.status());

    const invalidCreate = await client.create({} as BookingPayload);
    expect(400).toBe(invalidCreate.status());
  });
});
