# Grading service

Spring Boot service for grading and self/peer review. Business endpoints are not
implemented yet. The source package remains `org.example.gradingservice`.

## Shared infrastructure

- `base/crud`: controllers, DTOs, repositories, mappers, validation and query filters.
- `base/dataio`: CSV/Excel/PDF import, export and import templates.
- `exception`: shared error responses and exception handlers.
- `config`: JPA auditing, OpenAPI and method security. The `dev` profile permits
  requests without authentication for local development only.

The base and its dependencies were copied from `assessment-service`, with package
names and the import-entity scanner changed to this service's package.

## Configuration

- Default port: `5002`.
- Service name: `grading-service`.
- Database: PostgreSQL, configured in the local `src/main/resources/application.properties`.
- Eureka URL: `http://localhost:8761/eureka`, unless overridden.
- Swagger UI: `http://localhost:5002/swagger-ui/index.html`.
- OpenAPI: `http://localhost:5002/v3/api-docs`.

For a fresh checkout, create `application.properties` from the checked-in
`application-example.properties`. The example supports `GRADING_DB_URL`,
`GRADING_DB_USERNAME` and `GRADING_DB_PASSWORD`. Existing local properties take
precedence according to their configured values; they are not rewritten by setup.
Local properties containing credentials are ignored by Git.

## Commands

Run these from the `grading-service` directory. Use `sh ./mvnw` if the wrapper
does not have its executable bit set.

```sh
# Compile the service and annotation-processed sources.
rtk proxy sh ./mvnw -DskipTests compile

# Run the context smoke test against H2; PostgreSQL and Eureka are not contacted.
rtk proxy sh ./mvnw test

# Start locally after configuring PostgreSQL and, if used, starting Eureka.
rtk proxy sh ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
```

Without the `dev` profile, Spring Security's default authentication applies.
JWT verification, tenant/data scope and application permissions still need the
team's authentication integration. JPA auditing is enabled, but actor resolution
for `createdBy`/`updatedBy` is not implemented by this setup.

Gateway routing for grading endpoints must be configured once their paths are
agreed; this setup does not change the gateway or other services.
