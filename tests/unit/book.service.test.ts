import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  BooksService,
  BookNotFoundError,
  InvalidBookError,
} from "../../src/modules/books/books.service.js";

import type { BooksRepository } from "../../src/modules/books/books.repository.js";
import type { Book } from "../../src/modules/books/books.schema.js";

// Mock the repository so these tests don't require PostgreSQL.
const repositoryMock = {
  create: vi.fn(),
  findById: vi.fn(),
  findAll: vi.fn(),
  update: vi.fn(),
  softDelete: vi.fn(),
};

const repository = repositoryMock as unknown as BooksRepository;

const book = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  title: "Clean Code",
  description: "A handbook of agile software craftsmanship",
  first_publication_year: 2008,
  created_at: "2026-12-06T10:00:00.000Z",
  updated_at: "2026-12-06T10:00:00.000Z",
} as unknown as Book;

describe("BooksService", () => {
  let booksService: BooksService;

  beforeEach(() => {
    vi.resetAllMocks();
    booksService = new BooksService(repository);
  });

  describe("create", () => {
    it("should create a book and trim its title", async () => {
      repositoryMock.create.mockResolvedValue(book);

      const result = await booksService.create({
        title: "  Clean Code  ",
        description: "A handbook of agile software craftsmanship",
        first_publication_year: 2008,
      });

      expect(result).toEqual(book);

      expect(repositoryMock.create).toHaveBeenCalledWith({
        title: "Clean Code",
        description: "A handbook of agile software craftsmanship",
        first_publication_year: 2008,
      });
    });

    it("should reject a title containing only whitespace", async () => {
      await expect(
        booksService.create({ title: "   " }),
      ).rejects.toBeInstanceOf(InvalidBookError);

      expect(repositoryMock.create).not.toHaveBeenCalled();
    });
  });

  describe("findById", () => {
    it("should return a book when it exists", async () => {
      repositoryMock.findById.mockResolvedValue(book);

      const result = await booksService.findById(book.id);

      expect(result).toEqual(book);
      expect(repositoryMock.findById).toHaveBeenCalledWith(book.id);
    });

    it("should throw BookNotFoundError when the book does not exist", async () => {
      repositoryMock.findById.mockResolvedValue(null);

      await expect(booksService.findById(book.id)).rejects.toBeInstanceOf(
        BookNotFoundError,
      );
    });
  });

  describe("findAll", () => {
    it("should return books using the requested pagination", async () => {
      const result = {
        data: [book],
        total: 1,
      };

      repositoryMock.findAll.mockResolvedValue(result);

      await expect(booksService.findAll(10, 0)).resolves.toEqual(result);

      expect(repositoryMock.findAll).toHaveBeenCalledWith(10, 0);
    });
  });

  describe("update", () => {
    it("should update a book and trim its title", async () => {
      repositoryMock.update.mockResolvedValue({
        ...book,
        title: "The Pragmatic Programmer",
      });

      const result = await booksService.update(book.id, {
        title: "  The Pragmatic Programmer  ",
      });

      expect(result.title).toBe("The Pragmatic Programmer");

      expect(repositoryMock.update).toHaveBeenCalledWith(book.id, {
        title: "The Pragmatic Programmer",
      });
    });

    it("should reject a title containing only whitespace", async () => {
      await expect(
        booksService.update(book.id, { title: "   " }),
      ).rejects.toBeInstanceOf(InvalidBookError);

      expect(repositoryMock.update).not.toHaveBeenCalled();
    });

    it("should throw BookNotFoundError when the book does not exist", async () => {
      repositoryMock.update.mockResolvedValue(null);

      await expect(
        booksService.update(book.id, { title: "Updated title" }),
      ).rejects.toBeInstanceOf(BookNotFoundError);
    });
  });

  describe("delete", () => {
    it("should soft-delete an existing book", async () => {
      repositoryMock.softDelete.mockResolvedValue(true);

      await expect(booksService.delete(book.id)).resolves.toBeUndefined();

      expect(repositoryMock.softDelete).toHaveBeenCalledWith(book.id);
    });

    it("should throw BookNotFoundError when the book does not exist", async () => {
      repositoryMock.softDelete.mockResolvedValue(false);

      await expect(booksService.delete(book.id)).rejects.toBeInstanceOf(
        BookNotFoundError,
      );
    });
  });
});
