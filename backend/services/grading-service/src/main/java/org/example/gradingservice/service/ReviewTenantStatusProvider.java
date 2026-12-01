package org.example.gradingservice.service;

/** Trusted integration must read current tenant state, not an unverified request parameter. */
public interface ReviewTenantStatusProvider {
    boolean isActive(Long tenantId);
}
