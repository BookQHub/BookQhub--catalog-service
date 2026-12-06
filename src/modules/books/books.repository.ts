import type { Pool } from "pg";

import type { Book, CreateBookInput, UpdateBookInput } from "./books.schema.js";

export class BooksRepository {
  constructor(private readonly db: Pool) {}

  async create(input: CreateBookInput): Promise<Book> {
    const query = `
      INSERT INTO books (
        title,
        description,
        first_publication_year
      )
      VALUES ($1, $2, $3)
      RETURNING
        id,
        title,
        description,
        first_publication_year,
        created_at,
        updated_at
    `;

    const values = [
      input.title,
      input.description ?? null,
      input.first_publication_year ?? null,
    ];

    const result = await this.db.query<Book>(query, values);

    return result.rows[0]!;
  }

  async findById(id: string): Promise<Book | null> {
    const query = `
      SELECT
        id,
        title,
        description,
        first_publication_year,
        created_at,
        updated_at
      FROM books
      WHERE id = $1
        AND deleted_at IS NULL
    `;

    const result = await this.db.query<Book>(query, [id]);

    return result.rows[0] ?? null;
  }

  async findAll(
    limit: number,
    offset: number,
  ): Promise<{ data: Book[]; total: number }> {
    const [booksResult, countResult] = await Promise.all([
      this.db.query<Book>(
        `
          SELECT
            id,
            title,
            description,
            first_publication_year,
            created_at,
            updated_at
          FROM books
          WHERE deleted_at IS NULL
          ORDER BY created_at DESC, id DESC
          LIMIT $1 OFFSET $2
        `,
        [limit, offset],
      ),

      this.db.query<{ total: string }>(
        `
          SELECT COUNT(*) AS total
          FROM books
          WHERE deleted_at IS NULL
        `,
      ),
    ]);

    return {
      data: booksResult.rows,
      total: Number(countResult.rows[0]!.total),
    };
  }

  async update(id: string, input: UpdateBookInput): Promise<Book | null> {
    if (
      input.title === undefined &&
      input.description === undefined &&
      input.first_publication_year === undefined
    ) {
      throw new Error("At least one field must be provided for an update");
    }
    const fields: string[] = [];
    const values: unknown[] = [];

    if (input.title !== undefined) {
      values.push(input.title);
      fields.push(`title = $${values.length}`);
    }

    if (input.description !== undefined) {
      values.push(input.description);
      fields.push(`description = $${values.length}`);
    }

    if (input.first_publication_year !== undefined) {
      values.push(input.first_publication_year);
      fields.push(`first_publication_year = $${values.length}`);
    }

    values.push(id);

    const query = `
      UPDATE books
      SET ${fields.join(", ")}
      WHERE id = $${values.length}
        AND deleted_at IS NULL
      RETURNING
        id,
        title,
        description,
        first_publication_year,
        created_at,
        updated_at
    `;

    const result = await this.db.query<Book>(query, values);

    return result.rows[0] ?? null;
  }

  async softDelete(id: string): Promise<boolean> {
    const query = `
      UPDATE books
      SET deleted_at = NOW()
      WHERE id = $1
        AND deleted_at IS NULL
      RETURNING id
    `;

    const result = await this.db.query(query, [id]);

    return result.rowCount === 1;
  }
}
