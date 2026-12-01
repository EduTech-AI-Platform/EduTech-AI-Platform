import { createBaseApiService } from "@/shared/api/base-service.api";
import type { BookDTO, BookFilter } from "@/examples/demo/book/types";

const path = "/books";

const base = createBaseApiService<BookDTO, BookFilter>({
  path: path,
});

export const bookApi = Object.assign({}, base, {});
