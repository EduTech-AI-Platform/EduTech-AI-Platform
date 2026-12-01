package org.example.gradingservice.repository;

import java.math.BigDecimal;
import java.util.UUID;

public interface ManualGradeTotals {

    UUID getGradeId();

    BigDecimal getTotal();

    long getGraded();
}
