import { BooksRepository } from "./books.repository.js";

import type { Book, CreateBookInput, UpdateBookInput } from "./books.schema.js";

export class BookNotFoundError extends Error {
  constructor(id: string) {
    super(`Book with ID ${id} was not found`);
    this.name = "BookNotFoundError";
  }
}

export class InvalidBookError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidBookError";
  }
}

export class BooksService {
  constructor(private readonly booksRepository: BooksRepository) {}

  async create(input: CreateBookInput): Promise<Book> {
    const title = input.title.trim();

    if (!title) {
      throw new InvalidBookError(
        "Book title cannot be empty or contain only whitespace",
      );
    }

    return this.booksRepository.create({
      ...input,
      title,
    });
  }

  async findById(id: string): Promise<Book> {
    const book = await this.booksRepository.findById(id);

    if (!book) {
      throw new BookNotFoundError(id);
    }

    return book;
  }

  async findAll(limit: number, offset: number) {
    return this.booksRepository.findAll(limit, offset);
  }

  async update(id: string, input: UpdateBookInput): Promise<Book> {
    if (input.title !== undefined) {
      const title = input.title.trim();

      if (!title) {
        throw new InvalidBookError(
          "Book title cannot be empty or contain only whitespace",
        );
      }

      input = {
        ...input,
        title,
      };
    }

    const book = await this.booksRepository.update(id, input);

    if (!book) {
      throw new BookNotFoundError(id);
    }

    return book;
  }

  async delete(id: string): Promise<void> {
    const deleted = await this.booksRepository.softDelete(id);

    if (!deleted) {
      throw new BookNotFoundError(id);
    }
  }
}
