package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.domain.*;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.enums.QuestionEnums.*;
import fa.training.assessmentservice.exception.BadRequestException;
import java.text.Normalizer;
import jakarta.persistence.criteria.*;
import org.springframework.data.jpa.domain.Specification;
import java.util.*;

public final class QuestionSpecification {
    private QuestionSpecification() {}

    public static Specification<Question> search(String keyword) {
        if (keyword == null || keyword.isBlank()) return Specification.unrestricted();
        if (keyword.length() > 200) throw new BadRequestException("Search is limited to 200 characters");
        String pattern = "%" + normalize(keyword).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
        return (root, query, cb) -> {
            var sub = query.subquery(UUID.class);
            var revision = sub.from(QuestionRevision.class);
            Predicate match = cb.like(revision.get("searchText"), pattern, '\\');
            try {
                match = cb.or(match, cb.equal(root.get("id"), UUID.fromString(keyword.strip())));
            } catch (IllegalArgumentException ignored) {}
            sub.select(revision.get("id")).where(cb.equal(revision.get("question"), root),
                    cb.equal(revision.get("revisionNumber"), root.get("currentRevisionNumber")), match);
            return cb.exists(sub);
        };
    }

    public static Specification<Question> filters(QuestionFilter filter) {
        return (root, query, cb) -> {
            var predicates = new ArrayList<Predicate>();
            if (filter.getQuizType() != null) {
                var sub = query.subquery(UUID.class);
                var revision = sub.from(QuestionRevision.class);
                sub.select(revision.get("id")).where(cb.equal(revision.get("question"), root),
                        cb.equal(revision.get("revisionNumber"), root.get("currentRevisionNumber")),
                        cb.equal(revision.get("quizType"), filter.getQuizType()));
                predicates.add(cb.exists(sub));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    public static String normalize(String value) {
        if (value == null) return "";
        return Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}+", "")
                .replace('\u0111', 'd').replace('\u0110', 'D').toLowerCase(Locale.ROOT);
    }
}
