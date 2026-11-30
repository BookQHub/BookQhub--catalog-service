import type { FastifyPluginAsync } from "fastify";

import { BooksController } from "./books.controller.js";

import {
  CreateBookSchema,
  UpdateBookSchema,
  BookIdParamsSchema,
  ListBooksQuerySchema,
  BookSchema,
  ListBooksResponseSchema,
} from "./books.schema.js";

const booksRoutes: FastifyPluginAsync = async (app) => {
  const controller = new BooksController(app.db);

  app.post(
    "/books",
    {
      schema: {
        body: CreateBookSchema,
        response: {
          201: BookSchema,
        },
      },
    },
    controller.create.bind(controller),
  );

  app.get(
    "/books",
    {
      schema: {
        querystring: ListBooksQuerySchema,
        response: {
          200: ListBooksResponseSchema,
        },
      },
    },
    controller.findAll.bind(controller),
  );

  app.get(
    "/books/:id",
    {
      schema: {
        params: BookIdParamsSchema,
        response: {
          200: BookSchema,
        },
      },
    },
    controller.findById.bind(controller),
  );

  app.patch(
    "/books/:id",
    {
      schema: {
        params: BookIdParamsSchema,
        body: UpdateBookSchema,
        response: {
          200: BookSchema,
        },
      },
    },
    controller.update.bind(controller),
  );

  app.delete(
    "/books/:id",
    {
      schema: {
        params: BookIdParamsSchema,
      },
    },
    controller.delete.bind(controller),
  );
};

export default booksRoutes;
