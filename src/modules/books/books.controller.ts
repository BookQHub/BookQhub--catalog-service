import type { FastifyReply, FastifyRequest } from "fastify";

import { BooksRepository } from "./books.repository.js";
import {
  BooksService,
  BookNotFoundError,
  InvalidBookError,
} from "./books.service.js";

import type {
  CreateBookInput,
  UpdateBookInput,
  BookIdParams,
  ListBooksQuery,
} from "./books.schema.js";

export class BooksController {
  private readonly booksService: BooksService;

  constructor(db: import("pg").Pool) {
    this.booksService = new BooksService(new BooksRepository(db));
  }

  async create(
    request: FastifyRequest<{ Body: CreateBookInput }>,
    reply: FastifyReply,
  ) {
    try {
      const book = await this.booksService.create(request.body);
      return reply.code(201).send(book);
    } catch (error) {
      return this.handleError(error, reply);
    }
  }

  async findAll(request: FastifyRequest<{ Querystring: ListBooksQuery }>) {
    const limit = request.query.limit ?? 20;
    const offset = request.query.offset ?? 0;

    const result = await this.booksService.findAll(limit, offset);

    return {
      data: result.data,
      pagination: {
        limit,
        offset,
        total: result.total,
      },
    };
  }

  async findById(
    request: FastifyRequest<{ Params: BookIdParams }>,
    reply: FastifyReply,
  ) {
    try {
      const book = await this.booksService.findById(request.params.id);

      return reply.send(book);
    } catch (error) {
      return this.handleError(error, reply);
    }
  }

  async update(
    request: FastifyRequest<{
      Params: BookIdParams;
      Body: UpdateBookInput;
    }>,
    reply: FastifyReply,
  ) {
    try {
      const book = await this.booksService.update(
        request.params.id,
        request.body,
      );

      return reply.send(book);
    } catch (error) {
      console.log(error);
      return this.handleError(error, reply);
    }
  }

  async delete(
    request: FastifyRequest<{ Params: BookIdParams }>,
    reply: FastifyReply,
  ) {
    try {
      await this.booksService.delete(request.params.id);
      reply.send("Book is deleted successfully!");
      return reply.code(204).send();
    } catch (error) {
      return this.handleError(error, reply);
    }
  }

  private handleError(error: unknown, reply: FastifyReply) {
    if (error instanceof BookNotFoundError) {
      return reply.code(404).send({
        error: "Not Found",
        message: error.message,
      });
    }

    if (error instanceof InvalidBookError) {
      return reply.code(400).send({
        error: "Bad Request",
        message: error.message,
      });
    }
    throw error;
  }
}
