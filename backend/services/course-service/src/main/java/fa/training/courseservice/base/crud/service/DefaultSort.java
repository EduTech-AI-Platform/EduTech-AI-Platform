package fa.training.courseservice.base.crud.service;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/**
 * Default list ordering for CRUD tables: newest records first.
 * Only applied when the client did not ask for a sort.
 */
public final class DefaultSort {

    public static final Sort NEWEST_FIRST =
            Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));

    private DefaultSort() {
    }

    public static Pageable newestFirstIfUnsorted(Pageable pageable) {
        if (pageable == null || pageable.isUnpaged()) {
            Sort sort = pageable == null || pageable.getSort().isUnsorted() ? NEWEST_FIRST : pageable.getSort();
            return Pageable.unpaged(sort);
        }
        if (pageable.getSort().isSorted()) {
            return pageable;
        }
        return PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), NEWEST_FIRST);
    }
}
