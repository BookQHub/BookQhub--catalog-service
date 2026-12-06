import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Pool } from "pg";

import { BooksRepository } from "../../src/modules/books/books.repository.js";

import type { CreateBookInput } from "../../src/modules/books/books.schema.js";

import { config } from "dotenv";

config();

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL environment variable is required");
}

const pool = new Pool({
  connectionString: testDatabaseUrl,
  max: 5,
});

const booksRepository = new BooksRepository(pool);

const createBook = (overrides: Partial<CreateBookInput> = {}) =>
  booksRepository.create({
    title: "Clean Code",
    description: "A handbook of agile software craftsmanship",
    first_publication_year: 2008,
    ...overrides,
  });

describe("BooksRepository integration tests", () => {
  beforeAll(async () => {
    await pool.query("SELECT 1");
  });

  beforeEach(async () => {
    // Safe only because this is our dedicated test database.
    await pool.query("TRUNCATE TABLE books RESTART IDENTITY CASCADE");
  });

  afterAll(async () => {
    await pool.end();
  });

  describe("create", () => {
    it("should insert a book and generate its UUID", async () => {
      const book = await createBook();

      expect(book.id).toBeDefined();
      expect(book.title).toBe("Clean Code");
      expect(book.description).toBe(
        "A handbook of agile software craftsmanship",
      );
      expect(book.first_publication_year).toBe(2008);
      expect(book.created_at).toBeDefined();
      expect(book.updated_at).toBeDefined();
    });

    it("should support nullable fields", async () => {
      const book = await createBook({
        title: "Untitled Book",
        description: null,
        first_publication_year: null,
      });

      expect(book.description).toBeNull();
      expect(book.first_publication_year).toBeNull();
    });

    it("should reject an invalid publication year", async () => {
      await expect(
        createBook({ first_publication_year: 9999 }),
      ).rejects.toThrow();
    });
  });

  describe("findById", () => {
    it("should retrieve an existing book", async () => {
      const created = await createBook();

      const result = await booksRepository.findById(created.id);

      expect(result).toMatchObject({
        id: created.id,
        title: "Clean Code",
      });
    });

    it("should return null when the book does not exist", async () => {
      const result = await booksRepository.findById(
        "550e8400-e29b-41d4-a716-446655440000",
      );

      expect(result).toBeNull();
    });
  });

  describe("findAll", () => {
    it("should return books with correct pagination and total count", async () => {
      await createBook({ title: "Book A" });
      await createBook({ title: "Book B" });
      await createBook({ title: "Book C" });

      const firstPage = await booksRepository.findAll(2, 0);
      const secondPage = await booksRepository.findAll(2, 2);

      expect(firstPage.data).toHaveLength(2);
      expect(firstPage.total).toBe(3);

      expect(secondPage.data).toHaveLength(1);
      expect(secondPage.total).toBe(3);

      const firstPageIds = firstPage.data.map((book) => book.id);
      const secondPageIds = secondPage.data.map((book) => book.id);

      expect(firstPageIds).not.toEqual(expect.arrayContaining(secondPageIds));
    });
  });

  describe("update", () => {
    it("should update selected fields without overwriting other fields", async () => {
      const created = await createBook();

      const updated = await booksRepository.update(created.id, {
        title: "The Pragmatic Programmer",
      });

      expect(updated?.title).toBe("The Pragmatic Programmer");
      expect(updated?.description).toBe(
        "A handbook of agile software craftsmanship",
      );
      expect(updated?.first_publication_year).toBe(2008);
    });

    it("should allow explicitly setting nullable fields to null", async () => {
      const created = await createBook();

      const updated = await booksRepository.update(created.id, {
        description: null,
      });

      expect(updated?.description).toBeNull();
    });

    it("should return null when updating a nonexistent book", async () => {
      const result = await booksRepository.update(
        "550e8400-e29b-41d4-a716-446655440000",
        { title: "Updated title" },
      );

      expect(result).toBeNull();
    });

    it("should reject an empty update", async () => {
      await expect(
        booksRepository.update("550e8400-e29b-41d4-a716-446655440000", {}),
      ).rejects.toThrow("At least one field must be provided for an update");
    });
  });

  describe("softDelete", () => {
    it("should soft-delete a book", async () => {
      const created = await createBook();

      const deleted = await booksRepository.softDelete(created.id);

      expect(deleted).toBe(true);

      const result = await booksRepository.findById(created.id);

      expect(result).toBeNull();
    });

    it("should return false when deleting an already deleted book", async () => {
      const created = await createBook();

      await booksRepository.softDelete(created.id);

      const result = await booksRepository.softDelete(created.id);

      expect(result).toBe(false);
    });

    it("should exclude deleted books from the listing", async () => {
      const first = await createBook({ title: "Book A" });
      await createBook({ title: "Book B" });

      await booksRepository.softDelete(first.id);

      const result = await booksRepository.findAll(20, 0);

      expect(result.total).toBe(1);
      expect(result.data).toHaveLength(1);
      expect(result.data[0]?.title).toBe("Book B");
    });
  });
});
