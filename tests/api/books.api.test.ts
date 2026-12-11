import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Pool } from "pg";
import type { FastifyInstance } from "fastify";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL environment variable is required");
}

// Ensure app.ts loads the test database configuration.
process.env.DATABASE_URL = testDatabaseUrl;
process.env.NODE_ENV ??= "test";
process.env.LOG_LEVEL ??= "silent";

const pool = new Pool({
  connectionString: testDatabaseUrl,
  max: 5,
});

let app: FastifyInstance | undefined;

interface BookResponse {
  id: string;
  title: string;
  description: string | null;
  first_publication_year: number | null;
  created_at: string;
  updated_at: string;
}

async function createBook(
  payload: Record<string, unknown> = {
    title: "Clean Code",
    description: "A handbook of software craftsmanship",
    first_publication_year: 2008,
  },
): Promise<BookResponse> {
  const response = await app!.inject({
    method: "POST",
    url: "/api/v1/books",
    payload,
  });

  expect(response.statusCode).toBe(201);

  return response.json() as BookResponse;
}

describe("Books API integration tests", () => {
  beforeEach(async () => {
    await pool.query("TRUNCATE TABLE public.books RESTART IDENTITY CASCADE");

    const result = await pool.query(
      "SELECT COUNT(*)::int AS total FROM public.books",
    );

    console.log("Books after cleanup:", result.rows[0].total);
  });
  beforeAll(async () => {
    const { buildApp } = await import("../../src/app.js");

    app = await buildApp({ pool });
    await app.ready();
  });

  beforeEach(async () => {
    await pool.query("");
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    } else {
      await pool.end();
    }
  });

  describe("POST /api/v1/books", () => {
    it("creates a book and returns 201", async () => {
      const book = await createBook();

      expect(book).toMatchObject({
        title: "Clean Code",
        description: "A handbook of software craftsmanship",
        first_publication_year: 2008,
      });

      expect(book.id).toBeDefined();
      expect(book.created_at).toBeDefined();
      expect(book.updated_at).toBeDefined();
    });

    it("trims whitespace around the title", async () => {
      const book = await createBook({
        title: "  Clean Code  ",
      });

      expect(book.title).toBe("Clean Code");
    });

    it("rejects a whitespace-only title", async () => {
      const response = await app!.inject({
        method: "POST",
        url: "/api/v1/books",
        payload: { title: "   " },
      });

      expect(response.statusCode).toBe(400);
    });

    it("rejects an empty title", async () => {
      const response = await app!.inject({
        method: "POST",
        url: "/api/v1/books",
        payload: { title: "" },
      });

      expect(response.statusCode).toBe(400);
    });

    it("rejects unknown properties", async () => {
      const response = await app!.inject({
        method: "POST",
        url: "/api/v1/books",
        payload: {
          title: "Clean Code",
          unknownField: "unexpected",
        },
      });

      expect(response.statusCode).toBe(400);
    });

    it("rejects a publication year in the future", async () => {
      const response = await app!.inject({
        method: "POST",
        url: "/api/v1/books",
        payload: {
          title: "Future Book",
          first_publication_year: new Date().getFullYear() + 1,
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe("GET /api/v1/books", () => {
    it("returns books with pagination metadata", async () => {
      await createBook({ title: "Book A" });
      await createBook({ title: "Book B" });
      await createBook({ title: "Book C" });

      const response = await app!.inject({
        method: "GET",
        url: "/api/v1/books?limit=2&offset=0",
      });

      expect(response.statusCode).toBe(200);

      const body = response.json();

      expect(body.data).toHaveLength(2);
      expect(body.pagination).toEqual({
        limit: 2,
        offset: 0,
        total: 3,
      });
    });

    it("rejects an invalid pagination limit", async () => {
      const response = await app!.inject({
        method: "GET",
        url: "/api/v1/books?limit=0",
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe("GET /api/v1/books/:id", () => {
    it("returns an existing book", async () => {
      const created = await createBook();

      const response = await app!.inject({
        method: "GET",
        url: `/api/v1/books/${created.id}`,
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        id: created.id,
        title: "Clean Code",
      });
    });

    it("returns 404 when the book does not exist", async () => {
      const response = await app!.inject({
        method: "GET",
        url: "/api/v1/books/550e8400-e29b-41d4-a716-446655440000",
      });

      expect(response.statusCode).toBe(404);
    });

    it("rejects an invalid UUID", async () => {
      const response = await app!.inject({
        method: "GET",
        url: "/api/v1/books/not-a-uuid",
      });

      expect(response.statusCode).toBe(400);
    });
  });

  const NONEXISTENT_UUID = "550e8400-e29b-41d4-a716-446655440000";

  it("normalizes null description to an empty string and restores values", async () => {
    const created = await createBook({
      title: "Refactoring",
      description: "Improving the design of existing code",
    });

    const clearedResponse = await app!.inject({
      method: "PATCH",
      url: `/api/v1/books/${created.id}`,
      payload: { description: null },
    });

    expect(clearedResponse.statusCode).toBe(200);
    expect(clearedResponse.json()).toMatchObject({
      id: created.id,
      title: "Refactoring",
      description: "",
    });

    const restoredResponse = await app!.inject({
      method: "PATCH",
      url: `/api/v1/books/${created.id}`,
      payload: { description: "Second edition notes" },
    });

    expect(restoredResponse.statusCode).toBe(200);
    expect(restoredResponse.json().description).toBe("Second edition notes");
  });

  it("rejects whitespace-only title and coerces numeric title", async () => {
    const created = await createBook();

    const whitespaceResponse = await app!.inject({
      method: "PATCH",
      url: `/api/v1/books/${created.id}`,
      payload: { title: "   " },
    });
    expect(whitespaceResponse.statusCode).toBe(400);

    const numericTitleResponse = await app!.inject({
      method: "PATCH",
      url: `/api/v1/books/${created.id}`,
      payload: { title: 123 },
    });
    expect(numericTitleResponse.statusCode).toBe(200);
    expect(numericTitleResponse.json().title).toBe("123");
  });

  describe("DELETE /api/v1/books/:id", () => {
    it("soft-deletes a book and returns 204 with no body", async () => {
      const created = await createBook();

      const response = await app!.inject({
        method: "DELETE",
        url: `/api/v1/books/${created.id}`,
      });

      expect(response.statusCode).toBe(204);
      expect(response.body).toBe("");

      const getResponse = await app!.inject({
        method: "GET",
        url: `/api/v1/books/${created.id}`,
      });

      expect(getResponse.statusCode).toBe(404);
    });

    it("returns 404 when deleting an already deleted book", async () => {
      const created = await createBook();

      await app!.inject({
        method: "DELETE",
        url: `/api/v1/books/${created.id}`,
      });

      const response = await app!.inject({
        method: "DELETE",
        url: `/api/v1/books/${created.id}`,
      });

      expect(response.statusCode).toBe(404);
    });
  });
});
