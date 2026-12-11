import { Static, Type } from "@sinclair/typebox";

// Shared book representation returned by the API.
const currentYear = new Date().getFullYear();
export const BookSchema = Type.Object(
  {
    id: Type.String({ format: "uuid" }),
    title: Type.String({ minLength: 1, maxLength: 500 }),
    description: Type.Union([Type.String(), Type.Null()]),
    first_publication_year: Type.Union([
      Type.Integer({ minimum: 1, maximum: currentYear }),
      Type.Null(),
    ]),
    created_at: Type.String({ format: "date-time" }),
    updated_at: Type.String({ format: "date-time" }),
  },
  { additionalProperties: false },
);

// POST /api/v1/books
export const CreateBookSchema = Type.Object(
  {
    title: Type.String({ minLength: 1, maxLength: 500 }),
    description: Type.Optional(Type.Union([Type.String(), Type.Null()])),
    first_publication_year: Type.Optional(
      Type.Union([
        Type.Integer({ minimum: 1, maximum: currentYear }),
        Type.Null(),
      ]),
    ),
  },
  { additionalProperties: false },
);

// PATCH /api/v1/books/:id
export const UpdateBookSchema = Type.Object(
  {
    title: Type.Optional(Type.String({ minLength: 1, maxLength: 500 })),
    description: Type.Optional(Type.Union([Type.String(), Type.Null()])),
    first_publication_year: Type.Optional(
      Type.Union([
        Type.Integer({ minimum: 1, maximum: currentYear }),
        Type.Null(),
      ]),
    ),
  },
  {
    additionalProperties: false,
    minProperties: 1,
  },
);

// URL parameter validation
export const BookIdParamsSchema = Type.Object({
  id: Type.String({ format: "uuid" }),
});

// GET /api/v1/books
export const ListBooksQuerySchema = Type.Object({
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100, default: 20 })),
  offset: Type.Optional(Type.Integer({ minimum: 0, default: 0 })),
});

// List response
export const ListBooksResponseSchema = Type.Object({
  data: Type.Array(BookSchema),
  pagination: Type.Object({
    limit: Type.Integer(),
    offset: Type.Integer(),
    total: Type.Integer(),
  }),
});

// TypeScript types inferred from schemas
export type Book = Static<typeof BookSchema>;
export type CreateBookInput = Static<typeof CreateBookSchema>;
export type UpdateBookInput = Static<typeof UpdateBookSchema>;
export type BookIdParams = Static<typeof BookIdParamsSchema>;
export type ListBooksQuery = Static<typeof ListBooksQuerySchema>;
